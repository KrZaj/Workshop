// node test.js        plates x rotations x modes, overlapping and trimmed icons: closed meshes + consistent STEP topology
// node test.js all    additionally every icon of the library (about 20 s)
const fs = require('fs'), path = require('path'), F = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
require('./vendor/geolib.min.js'); const G = global.Geo = require('./geo.js');
global.atob = s => Buffer.from(s, 'base64').toString('binary');
const src = F('app.js'), PLATES_RAW = { styrbar: JSON.parse(F('styrbar_data.json')), rodret: JSON.parse(F('rodret_data.json')) };
eval(src.slice(src.indexOf('const b64 ='), src.indexOf('const slotOf =')).replace('const PLATES =', 'global.PLATES ='));
const D = JSON.parse(F('defaults.json')), STEP = { styrbar: F('styrbar_step.txt'), rodret: F('rodret_step.txt') };
// directed edges must pair up exactly once each way
const open = m => { const de = new Map(); let bad = 0; for (const [a, b, c] of m.T) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = p * 1e6 + q; de.set(k, (de.get(k) || 0) + 1); }
  for (const [k, c] of de) { const p = Math.floor(k / 1e6), q = k % 1e6; if (c !== 1 || de.get(q * 1e6 + p) !== 1) bad++; } return bad; };
const area0 = (m, z) => m.T.reduce((s, t) => { const [A, B, C] = t.map(i => m.V[i]); return [A, B, C].some(p => Math.abs(p[2] - z) > 1e-6) ? s : s + Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / 2; }, 0);
// STEP: every reference resolves, every edge of a shell is used once forwards and once backwards
function stepErrors(txt) {
  const E = new Map(); for (const m of txt.matchAll(/^#(\d+)=(.*);$/gm)) E.set(+m[1], m[2]); let bad = 0; const refs = b => [...b.matchAll(/#(\d+)/g)].map(m => +m[1]);
  for (const b of E.values()) for (const r of refs(b)) if (!E.has(r)) bad++;
  for (const b of E.values()) { if (!b.startsWith('CLOSED_SHELL(')) continue; const use = new Map();
    for (const f of refs(b)) for (const fb of refs(E.get(f)).slice(0, -1)) for (const l of refs(E.get(fb))) for (const o of refs(E.get(l))) { const oe = E.get(o), e = refs(oe)[0], k = oe.endsWith('.T.)') !== E.get(fb).endsWith('.F.)') ? 'f' : 'b'; const u = use.get(e) || { f: 0, b: 0 }; u[k]++; use.set(e, u); }
    for (const u of use.values()) if (u.f !== 1 || u.b !== 1) bad++; }
  return bad;
}
let fail = 0;
const ICONS = { styrbar: { top: 'ceiling-light', left: 'television-ambient-light', right: 'countertop', bottom: 'lightbulb-off' }, rodret: { top: 'lava-lamp', bottom: 'desk-lamp' } };
for (const model of ['styrbar', 'rodret']) for (const k of [0, 1, 2, 3]) for (const [label, gap, size] of [['normal', model === 'rodret' ? 10 : 5, 14.5], ['overlap', model === 'rodret' ? 24 : 26, 20], ['trimmed', -6, 14.5]]) {
  const pl = PLATES[model]; setRot(pl, k);
  const placed = pl.sides.map(s => G.placeIcon(D[ICONS[model][s]], s, { size, maxDim: 24, gap, center: pl.center, edges: pl.edges, scale: 1, rot: k })), sol = G.solidify(placed, pl.outline);
  for (const mode of ['engrave', 'inlay', 'raise']) {
    const { plate, icons } = G.buildMeshes(pl.base, sol.rings, mode, 0.6, pl.faceZ);
    const st = G.stepExact(STEP[model], { center: pl.center, turns: k + pl.baseRot, faceZ: pl.faceZ, depth: 0.6, mode, parts: sol.parts, name: 'x', colPlate: '#ffffff', colIcons: '#000000' });
    const a = open(plate) + (icons ? open(icons) : 0), b = stepErrors(st); fail += a + b; if (process.env.STEP_OUT) fs.writeFileSync(path.join(process.env.STEP_OUT, `${model}_${k}_${label}_${mode}.step`), st);
    if (a || b) console.log(model, 'rot', k, label, mode, 'open edges', a, 'STEP errors', b);
  }
}
console.log(fail ? 'FAIL' : 'plates: all meshes watertight, all STEP shells closed');
if (process.argv[2] === 'all') {
  const base = { V: new Float32Array([-21, -36, 0, 21, -36, 0, 21, 36, 0, -21, 36, 0]), T: [], L: [0, 1, 2, 3] }, out = [[-21, 36], [21, 36], [21, -36], [-21, -36]]; let n = 0, bad = [];
  for (const l of F('vendor/mdi.txt').split('\n')) { const [name, , d] = l.split('\t'); n++;
    try { const s = G.solidify([G.placeIcon(d, 'top', { size: 14.5, maxDim: 17, gap: 10, center: [0, 0], edges: { top: 35.5, bottom: -35.5, left: -20.5, right: 20.5 }, scale: 1 })], out), m = G.buildMeshes(base, s.rings, 'inlay', 0.6, 0);
      if (open(m.icons) || open(m.plate) !== 4 || Math.abs(area0(m.icons, 0) + area0(m.plate, 0) - 42 * 72) > 0.01) bad.push(name); } catch (e) { bad.push(name + ' ' + e.message); } }
  console.log('library:', n, 'icons,', bad.length, 'bad', bad.slice(0, 10).join(', ')); fail += bad.length;
}
process.exit(fail ? 1 : 0);
