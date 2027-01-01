(async () => {
'use strict';
// Single-file build: data is embedded in the page as gzip. Artifact build: the same data is read from the src/ files next to the page.
const file = async f => { const r = await fetch('src/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.text(); };
const PARTS = { mdi: ['vendor/mdi.txt'], three: ['vendor/three.min.js', 'vendor/OrbitControls.min.js'] };
const asset = async id => {
  const el = document.getElementById('a-' + id);
  if (!el) return (await Promise.all(PARTS[id].map(file))).join('\n');
  const bin = atob(el.textContent), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); };
const loadCore = async () => {
  if (document.getElementById('a-core')) return JSON.parse(await asset('core'));
  const [a, b, c, d, e, f] = await Promise.all(['styrbar_data.json', 'rodret_data.json', 'styrbar_step.txt', 'rodret_step.txt', 'obrys_dxf.txt', 'defaults.json'].map(file));
  return { plates: { styrbar: JSON.parse(a), rodret: JSON.parse(b) }, step: { styrbar: c, rodret: d }, dxf: e, defaults: JSON.parse(f) };
};
let CORE;
try { CORE = await loadCore(); } catch (e) { document.getElementById('msg').textContent = 'The app data could not be loaded. Reload the page or update the browser. / Data appky se nepodařilo načíst. Obnov stránku nebo aktualizuj prohlížeč.'; return; }
const PLATES_RAW = CORE.plates, ORIG_DXF = CORE.dxf, DEFAULTS = CORE.defaults;

// ---------- i18n ----------
const I18N = {
  en: {
    home: 'Workshop', credit1: 'Original plates:', credit2: '. License', credit3: '. It also covers the downloaded files: you can share and sell them if you credit the author and keep the license.', undo: 'Undo', redo: 'Redo', get3mf: 'Download 3MF', stage: 'Plate preview', hModel: 'Switch',
    d_styrbar: '4 buttons, 72\u00a0×\u00a072\u00a0mm', d_rodret: '2 buttons, 42\u00a0×\u00a072\u00a0mm',
    hIcons: 'Icon on a button', upload: 'Upload SVG', clearSlot: 'Remove icon', dropHint: 'You can also drop an SVG on the preview or paste its code with Ctrl+V.',
    searchPh: 'Search, for example lamp', slotScale: 'Size of this icon (%)', slotRot: 'Rotation', turnL: 'Turn left 90°', turnR: 'Turn right 90°',
    hPlate: 'Plate', orient: 'Orientation', orientHint: 'Turn the plate until the top icon sits on the button you want on top.',
    size: 'Icon size (mm)', gap: 'Gap from the edge (mm)', maxDim: 'Largest icon dimension (mm)',
    sizeHint: 'Icons are balanced by eye: a narrow one gets more height than a wide one.', reset: 'Reset this plate',
    hCheck: 'Print check', showCheck: 'Show problem spots in the preview',
    hPrint: 'Printing', mode: 'Style', mInlay: 'Flush inlay, two colors', mRaise: 'Raised icons', mEngrave: 'Engraved only, one color',
    depth: 'Depth (mm)', height: 'Height (mm)', nozzle: 'Nozzle (mm)', colPlate: 'Plate', colIcons: 'Icons',
    hint_engrave: 'Print face down. The recesses form in the first layers and need no supports.',
    hint_inlay: 'Print face down. Colors only change in the first layers and no supports are needed.',
    hint_raise: 'The icons stand proud of the face. Printed face down, the plate needs supports.',
    depthMax: 'The plate is {0} mm thick here, so the depth stops at {1} mm.',
    hExport: 'Download', dPlate: 'STL plate', dIcons: 'STL icons', dAll: 'Everything in a zip',
    exportHint: 'In the 3MF, plate and icons are two parts of one object, using filaments 1 and 2. The STEP has exact curves for CAD.',
    backup: 'Back up design', restore: 'Load backup', storeHint: 'The design is saved as you go, in this browser only.', restored: 'Backup loaded.', badBackup: 'This is not a backup from this app.',
    note2d: 'Click an icon to edit it.', note3d: 'Drag to rotate, scroll to zoom.', no3d: 'The 3D preview cannot run in this browser. Export still works.',
    top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right', empty: 'empty',
    libLoading: 'Loading icons…', libLoaded: 'Suggestions for switches. Search covers all {0} MDI icons.', libFail: 'The icons could not be loaded. Upload your own SVG instead.', libNone: 'Nothing found.', libCount: '{0} icons', libFirst: ', first 150 shown',
    noPaths: 'the SVG has no filled shapes or strokes', badPath: 'The icon could not be used: ', badSvg: 'this is not a valid SVG', dropSvg: 'Drop SVG files here.',
    eData: 'invalid path data at character {0}', eArc: 'invalid arc at character {0}', eStart: 'the path does not start with a command', eCmd: 'unknown command {0}', eEmpty: 'the shape is empty',
    ok: 'fine', warn: 'check', bad: 'problem', error: 'error', thinN: 'thin spots: {0}', gapN: 'narrow gaps: {0}', overEdge: 'crosses the edge', nearEdge: 'very close to the edge', hitsNb: 'overlaps another icon', closeNb: 'very close to another icon',
    msgEdge: 'An icon runs past the edge and will be trimmed.', msgNb: 'Icons overlap and will merge into one shape.', msgThin: 'Red areas are thinner than two lines of the {0} mm nozzle. A larger icon helps.', msgGap: 'Orange gaps are narrower than two lines of the {0} mm nozzle and may close up.',
    building: 'Building the model…', saved: 'Saved: {0}', failed: 'Export failed: ', buildFail: 'The model cannot be built: ',
    readme: ['3MF   for the slicer (mm). The face lies at the lowest z, i.e. on the bed.', 'STL   the same as STL files.', 'STEP  for CAD: the original plate with the icons as true curves. Icons are separate colored solids.', 'DXF   outline + icons on layer IKONY (arcs as true arcs).', 'SVG   outline + icons in mm, viewed from the face.'],
    readmeParts: 'One object "{0}" made of two parts: "plate" ({1}, filament 1) and "icons" ({2}, filament 2).',
    modeName: { engrave: 'engraved', inlay: 'two-color inlay', raise: 'raised icons' },
  },
  cs: {
    home: 'Dílna', credit1: 'Původní kryty:', credit2: '. Licence', credit3: '. Platí i pro stažené soubory: můžeš je sdílet i prodávat, když uvedeš autora a zachováš licenci.', undo: 'Zpět', redo: 'Znovu', get3mf: 'Stáhnout 3MF', stage: 'Náhled krytu', hModel: 'Vypínač',
    d_styrbar: '4 tlačítka, 72\u00a0×\u00a072\u00a0mm', d_rodret: '2 tlačítka, 42\u00a0×\u00a072\u00a0mm',
    hIcons: 'Ikona na tlačítku', upload: 'Nahrát SVG', clearSlot: 'Odebrat ikonu', dropHint: 'SVG můžeš také přetáhnout na náhled nebo vložit jako kód přes Ctrl+V.',
    searchPh: 'Hledej česky i anglicky, třeba lampa', slotScale: 'Velikost téhle ikony (%)', slotRot: 'Otočení', turnL: 'Otočit doleva o 90°', turnR: 'Otočit doprava o 90°',
    hPlate: 'Kryt', orient: 'Natočení', orientHint: 'Otáčej krytem, dokud horní ikona nesedí na tlačítku, které chceš mít nahoře.',
    size: 'Velikost ikon (mm)', gap: 'Mezera od okraje (mm)', maxDim: 'Největší rozměr ikony (mm)',
    sizeHint: 'Ikony se srovnávají od oka: úzká dostane víc výšky než široká.', reset: 'Vrátit výchozí kryt',
    hCheck: 'Kontrola tisku', showCheck: 'Ukázat problémová místa v náhledu',
    hPrint: 'Tisk', mode: 'Provedení', mInlay: 'Zapuštěné ikony, dvě barvy v rovině', mRaise: 'Vystouplé ikony', mEngrave: 'Jen vyryté, jedna barva',
    depth: 'Hloubka (mm)', height: 'Výška (mm)', nozzle: 'Tryska (mm)', colPlate: 'Kryt', colIcons: 'Ikony',
    hint_engrave: 'Tiskni lícem dolů. Vybrání vznikne v prvních vrstvách a nepotřebuje podpěry.',
    hint_inlay: 'Tiskni lícem dolů. Barvy se střídají jen v prvních vrstvách a kryt nepotřebuje podpěry.',
    hint_raise: 'Ikony vystupují nad líc. Při tisku lícem dolů potřebuje kryt podpěry.',
    depthMax: 'Kryt je tu silný {0} mm, hloubka proto končí na {1} mm.',
    hExport: 'Stažení', dPlate: 'STL krytu', dIcons: 'STL ikon', dAll: 'Všechno v zipu',
    exportHint: 'V 3MF jsou kryt a ikony jako dvě části jednoho objektu, s filamenty 1 a 2. STEP má přesné křivky pro CAD.',
    backup: 'Zálohovat návrh', restore: 'Načíst zálohu', storeHint: 'Návrh se průběžně ukládá jen v tomhle prohlížeči.', restored: 'Záloha je načtená.', badBackup: 'Tohle není záloha z téhle appky.',
    note2d: 'Klepnutím na ikonu ji vybereš.', note3d: 'Tažením otáčíš, kolečkem přibližuješ.', no3d: '3D náhled v tomhle prohlížeči nejde spustit. Export funguje dál.',
    top: 'Nahoře', bottom: 'Dole', left: 'Vlevo', right: 'Vpravo', empty: 'prázdné',
    libLoading: 'Načítám ikony…', libLoaded: 'Tipy pro vypínače. Hledá se ve všech {0} ikonách MDI.', libFail: 'Ikony se nepodařilo načíst. Nahraj místo nich vlastní SVG.', libNone: 'Nic nenalezeno.', libCount: 'Nalezeno ikon: {0}', libFirst: ', zobrazeno prvních 150',
    noPaths: 'v SVG nejsou žádné plné tvary ani čáry', badPath: 'Ikonu nejde použít: ', badSvg: 'tohle není platné SVG', dropSvg: 'Sem patří soubory SVG.',
    eData: 'neplatná data cesty u znaku {0}', eArc: 'neplatný oblouk u znaku {0}', eStart: 'cesta nezačíná příkazem', eCmd: 'neznámý příkaz {0}', eEmpty: 'tvar je prázdný',
    ok: 'v pořádku', warn: 'zkontroluj', bad: 'problém', error: 'chyba', thinN: 'tenká místa: {0}', gapN: 'úzké mezery: {0}', overEdge: 'přesahuje okraj', nearEdge: 'těsně u okraje', hitsNb: 'překrývá jinou ikonu', closeNb: 'těsně u jiné ikony',
    msgEdge: 'Ikona přesahuje okraj a ořízne se.', msgNb: 'Ikony se překrývají a spojí se do jednoho tvaru.', msgThin: 'Červená místa jsou užší než dvě čáry trysky {0} mm. Pomůže větší ikona.', msgGap: 'Oranžové mezery jsou užší než dvě čáry trysky {0} mm a můžou se slít.',
    building: 'Sestavuju model…', saved: 'Uloženo: {0}', failed: 'Export selhal: ', buildFail: 'Model nejde sestavit: ',
    readme: ['3MF   pro slicer (mm). Líc krytu leží v nejnižším z, tedy na podložce.', 'STL   totéž jako STL.', 'STEP  pro CAD: původní kryt a ikony se skutečnými křivkami. Ikony jsou samostatná barevná tělesa.', 'DXF   obrys + ikony ve vrstvě IKONY (oblouky jako přesné oblouky).', 'SVG   obrys + ikony v mm, pohled na líc.'],
    readmeParts: 'Jeden objekt "{0}" ze dvou dílů: "plate" ({1}, filament 1) a "icons" ({2}, filament 2).',
    modeName: { engrave: 'vyryté', inlay: 'zapuštěné, dvě barvy', raise: 'vystouplé ikony' },
  },
};
let LANG = 'en';
const t = (k, ...a) => { let s = (I18N[LANG][k] ?? I18N.en[k] ?? k); if (typeof s === 'string') a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; };
const num = (x, d = 1) => LANG === 'cs' ? x.toFixed(d).replace('.', ',') : x.toFixed(d);
const intl = n => n.toLocaleString(LANG === 'cs' ? 'cs-CZ' : 'en-US');

// ---------- plates ----------
const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
function makePlate(raw, faceZ, sides, center, baseRot, wall) {
  const pl = { V0: b64(raw.V, Float32Array), base: { V: null, T: b64(raw.T, Uint16Array), L: b64(raw.L, Uint16Array) }, faceZ, sides, baseRot: baseRot || 0, wall, rot: -1 };
  const o0 = Array.from(pl.base.L, i => [pl.V0[3 * i], -pl.V0[3 * i + 1]]), b0 = Geo.bboxOf([o0]);
  pl.center = center || [(b0.x0 + b0.x1) / 2, (b0.y0 + b0.y1) / 2];
  return pl;
}
// turn the plate by k quarter turns clockwise as seen from the face (a rotation, never a mirror)
function setRot(pl, k) {
  k = ((k + pl.baseRot) % 4 + 4) % 4;
  if (pl.rot === k) return;
  const [cX, cY] = pl.center, V = new Float32Array(pl.V0);
  for (let i = 0; i < V.length; i += 3) {
    let X = V[i] - cX, Y = -V[i + 1] - cY;                  // face frame, relative to centre
    for (let q = 0; q < k; q++) { const nx = Y, ny = -X; X = nx; Y = ny; }
    V[i] = X + cX; V[i + 1] = -(Y + cY);
  }
  pl.base.V = V; pl.rot = k;
  pl.outline = Array.from(pl.base.L, i => [V[3 * i], -V[3 * i + 1]]);
  pl.ob = Geo.bboxOf([pl.outline]);
  pl.edges = { top: pl.ob.y1, bottom: pl.ob.y0, left: pl.ob.x0, right: pl.ob.x1 };
}
// authors of the original plates; the exports are derived from them, so they stay under the same license
const CREDIT = {
  styrbar: { title: 'IKEA Styrbar Replacement Faceplate', author: 'jvjv', url: 'https://www.printables.com/model/1554541-ikea-styrbar-replacement-faceplate' },
  rodret: { title: 'IKEA RODRET / SOMRIG Replacement Faceplate', author: 'zeroflow', url: 'https://www.printables.com/model/939679-ikea-rodret-somrig-replacement-faceplate' },
};
for (const c of Object.values(CREDIT)) { c.note = `Based on "${c.title}" by ${c.author}, ${c.url}, modified: icons added`; c.license = 'GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html'; }
const PLATES = {
  styrbar: makePlate(PLATES_RAW.styrbar, -2.5, ['top', 'left', 'right', 'bottom'], [35.999443615361734, -36.000000000000298], 0, 2.1),   // wall = thinnest plate under the icons, mm
  rodret: makePlate(PLATES_RAW.rodret, 0, ['top', 'bottom'], null, 2, 1.55),
};
const slotOf = n => ({ name: n, d: DEFAULTS[n], scale: 1, rot: 0 });
const fresh = {
  styrbar: () => ({ slots: { top: slotOf('ceiling-light'), bottom: slotOf('lightbulb-off'), left: slotOf('television-ambient-light'), right: slotOf('countertop') }, size: 14.5, maxDim: 17, gap: 5, sel: 'top', rot: 1, rotV: 2 }),
  rodret: () => ({ slots: { top: slotOf('ceiling-light'), bottom: slotOf('lightbulb-off') }, size: 14.5, maxDim: 17, gap: 10, sel: 'top', rot: 0, rotV: 2 }),
};
const depthMax = () => state.mode === 'raise' ? 2 : Math.floor((PLATES[state.model].wall - 0.4) * 10 + 1e-6) / 10;
const depthNow = () => Math.min(state.depth, depthMax());

// ---------- state ----------
const state = {
  lang: 'en', model: 'styrbar',
  per: { styrbar: fresh.styrbar(), rodret: fresh.rodret() },
  mode: 'inlay', depth: 0.6, nozzle: 0.4, colPlate: '#f2f2ef', colIcons: '#1c1d21', view: '2d',
};
try {
  const s = JSON.parse(localStorage.getItem('switch-plate-icons') || 'null');
  if (s && s.per) { for (const m of Object.keys(state.per)) if (s.per[m]) { const keep = { rot: state.per[m].rot, rotV: state.per[m].rotV }; Object.assign(state.per[m], s.per[m]); if (s.per[m].rotV !== keep.rotV) Object.assign(state.per[m], keep); } delete s.per; Object.assign(state, s, { view: '2d' }); }
} catch (e) {}
const save = () => { try { localStorage.setItem('switch-plate-icons', JSON.stringify(state)); } catch (e) {} };
LANG = state.lang = Dilna.lang;
const M = () => state.per[state.model];
const PL = () => { const p = PLATES[state.model]; setRot(p, M().rot || 0); return p; };

const $ = id => document.getElementById(id);
const svgIcon = (d, rot) => { let vb = '0 0 24 24'; try { const b = Geo.analyse(d).bb; if (b.x0 < -1 || b.y0 < -1 || b.x1 > 25 || b.y1 > 25 || Math.max(b.w, b.h) < 14) { const q = Math.max(b.w, b.h) * 1.1; vb = [b.x0 + (b.w - q) / 2, b.y0 + (b.h - q) / 2, q, q].join(' '); } } catch (e) {}
  return `<svg viewBox="${vb}" aria-hidden="true"${rot ? ` style="transform:rotate(${rot * 90}deg)"` : ''}><path d="${esc(d)}"/></svg>`; };
const libIcon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- placement ----------
const errText = e => e && e.key ? t(e.key, e.arg) : String(e && e.message || e);
let placed = {}, solidCache = null;
const solid = () => solidCache || (solidCache = Geo.solidify(PL().sides.map(s => placed[s]).filter(p => p && p.rings), PL().outline));
function place(model) {
  const out = {}, m = state.per[model], pl = PLATES[model]; setRot(pl, m.rot || 0);
  for (const side of pl.sides) {
    const sl = m.slots[side]; if (!sl || !sl.d) continue;
    try {
      const p = Geo.placeIcon(sl.d, side, { size: m.size, maxDim: m.maxDim, gap: m.gap, center: pl.center, edges: pl.edges, scale: sl.scale || 1, rot: sl.rot || 0 });
      p.rings = Geo.iconContours(p); out[side] = p;
    } catch (e) { out[side] = { error: errText(e) }; }
  }
  return out;
}
function computePlacement() { solidCache = null; placed = place(state.model); }
const say = (m, bad) => { $('msg').textContent = m; $('msg').style.fontWeight = bad ? 600 : 400; };
const dark = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 130; };

// ---------- print check (raster, 20 px/mm) ----------
const RES = 20;
function edt(mask, w, h) {
  const INF = 1e20, n0 = Math.max(w, h), f = new Float64Array(n0), d = new Float64Array(n0), v = new Int32Array(n0), z = new Float64Array(n0 + 1);
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = mask[i] ? 0 : INF;
  const pass = (n, get, set) => {
    for (let q = 0; q < n; q++) f[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    for (let q = 0; q < n; q++) set(q, d[q]);
  };
  for (let x = 0; x < w; x++) pass(h, y => g[y * w + x], (y, val) => { g[y * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, x => g[y * w + x], (x, val) => { g[y * w + x] = val; });
  return g;
}
function components(mask, w, h, minSide, minArea) {
  const lab = new Int32Array(w * h), keep = new Uint8Array(w * h); let n = 0, count = 0; const st = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || lab[i]) continue;
    n++; st.push(i); lab[i] = n; const px = []; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (st.length) { const p = st.pop(); px.push(p); const x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < w * h && mask[q] && !lab[q] && Math.abs((q % w) - x) <= 1) { lab[q] = n; st.push(q); } }
    if (Math.max(x1 - x0, y1 - y0) + 1 >= minSide && px.length >= minArea) { count++; for (const p of px) keep[p] = 1; }
  }
  return { keep, count };
}
function printCheck(p) {
  const lim = 2 * state.nozzle, r2 = (lim / 2 * RES) ** 2;
  const bx = Geo.bboxOf(p.rings), pad = lim + 1, x0 = bx.x0 - pad, y1 = bx.y1 + pad;
  const w = Math.ceil((bx.w + 2 * pad) * RES), h = Math.ceil((bx.h + 2 * pad) * RES);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.fillStyle = '#000'; cx.beginPath();
  for (const ring of p.rings) ring.forEach(([x, y], k) => { const X = (x - x0) * RES, Y = (y1 - y) * RES; k ? cx.lineTo(X, Y) : cx.moveTo(X, Y); });
  cx.fill('evenodd');
  const img = cx.getImageData(0, 0, w, h).data, ins = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { ins[i] = img[4 * i + 3] > 127 ? 1 : 0; out[i] = 1 - ins[i]; }
  const dOut = edt(out, w, h), er = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) er[i] = dOut[i] > r2 ? 1 : 0;
  const dEr = edt(er, w, h), thin = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) thin[i] = ins[i] && !(dEr[i] <= r2) ? 1 : 0;
  const dIn = edt(ins, w, h), dil = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) dil[i] = dIn[i] <= r2 ? 0 : 1;
  const dD = edt(dil, w, h), gap = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) gap[i] = !ins[i] && dD[i] > r2 ? 1 : 0;
  const minSide = Math.round(1.0 * RES), minArea = Math.round(0.15 * RES * RES);
  const T = components(thin, w, h, minSide, minArea), G = components(gap, w, h, minSide, minArea);
  const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d'); const id = ox.createImageData(w, h);
  const cb = [255, 59, 48], cw = [255, 149, 0];
  for (let i = 0; i < w * h; i++) { const c = T.keep[i] ? cb : G.keep[i] ? cw : null;
    if (c) { id.data[4 * i] = c[0]; id.data[4 * i + 1] = c[1]; id.data[4 * i + 2] = c[2]; id.data[4 * i + 3] = 235; } }
  ox.putImageData(id, 0, 0);
  return { url: o.toDataURL(), x0, y1, w: w / RES, h: h / RES, thin: T.count, gaps: G.count, lim };
}

// ---------- layout checks ----------
function distToOutline(p) {
  const ol = PL().outline; let m = Infinity;
  for (let i = 0, j = ol.length - 1; i < ol.length; j = i++) {
    const a = ol[j], b = ol[i], dx = b[0] - a[0], dy = b[1] - a[1];
    const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); if (d < m) m = d;
  }
  return Geo.pip(p, ol) ? m : -m;
}
function layoutIssues() {
  const issues = {}, sides = PL().sides.filter(s => placed[s] && placed[s].rings);
  for (const s of sides) { let m = Infinity; for (const r of placed[s].rings) for (let k = 0; k < r.length; k += 2) m = Math.min(m, distToOutline(r[k])); issues[s] = { edge: m }; }
  for (let i = 0; i < sides.length; i++) for (let j = i + 1; j < sides.length; j++) {
    const g = Geo.ringsDist(placed[sides[i]].rings, placed[sides[j]].rings, 2);
    for (const s of [sides[i], sides[j]]) issues[s].nb = Math.min(issues[s].nb ?? Infinity, g);
  }
  return issues;
}

// ---------- 2D ----------
let checkCache = {};
const plateSvg = (pl, pls, st) => { const P = p => `${p[0].toFixed(3)},${(-p[1]).toFixed(3)}`, ink = st.mode === 'engrave' ? (dark(st.colPlate) ? '#ffffff55' : '#00000066') : st.colIcons;
  return { P, ink, body: `M${pl.outline.map(P).join('L')}Z`, icon: p => p.rings.map(r => 'M' + r.map(P).join('L') + 'Z').join('') }; };
function draw2d() {
  const sv = $('sv'), pl = PL(), m = M(), ob = pl.ob, q = plateSvg(pl, placed, state), dim = dark(state.colPlate) ? '#ffffffb0' : '#15181ca0', axis = dark(state.colPlate) ? '#ffffff40' : '#15181c38', C = pl.center, E = pl.edges;
  sv.setAttribute('viewBox', `${ob.x0 - 2} ${-ob.y1 - 1.5} ${ob.w + 4} ${ob.h + 4}`);
  let h = `<path d="${q.body}" fill="#0003" transform="translate(.8 1.1)"/><path d="${q.body}" fill="${state.colPlate}" stroke="#ffffff55" stroke-width=".25"/>`;
  h += `<g stroke="${axis}" stroke-width=".18" stroke-dasharray="1.2 .6">` + (pl.sides.includes('left') ? `<line x1="${E.left}" y1="${-C[1]}" x2="${E.right}" y2="${-C[1]}"/>` : '') + `<line x1="${C[0]}" y1="${-E.top}" x2="${C[0]}" y2="${-E.bottom}"/></g>`;
  let over = '';
  for (const side of pl.sides) {
    const p = placed[side]; if (!p || !p.rings) continue;
    const bb = Geo.bboxOf(p.rings), box = `x="${bb.x0 - 1}" y="${-bb.y1 - 1}" width="${bb.w + 2}" height="${bb.h + 2}"`;
    h += `<path class="ico" d="${q.icon(p)}" fill="${q.ink}" fill-rule="evenodd"/>`;
    if ($('showCheck').checked && checkCache[side]) { const c = checkCache[side]; h += `<image href="${c.url}" x="${c.x0}" y="${-c.y1}" width="${c.w}" height="${c.h}" preserveAspectRatio="none" style="image-rendering:pixelated"/>`; }
    const vert = side === 'top' || side === 'bottom', a = vert ? [C[0], side === 'top' ? bb.y1 : bb.y0] : [side === 'left' ? bb.x0 : bb.x1, C[1]], b = vert ? [C[0], E[side]] : [E[side], C[1]], len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const A = [a[0] + (vert ? 2.2 : 0), a[1] + (vert ? 0 : 2.2)], B = [b[0] + (vert ? 2.2 : 0), b[1] + (vert ? 0 : 2.2)], mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], tick = ([x, y]) => vert ? `M${x - .6} ${-y}h1.2` : `M${x} ${-y - .6}v1.2`;
    h += `<path d="M${A[0]} ${-A[1]}L${B[0]} ${-B[1]}${tick(A)}${tick(B)}" fill="none" stroke="${dim}" stroke-width=".16"/><text x="${mid[0] + (vert ? .9 : 0)}" y="${-mid[1] + (vert ? .7 : -.9)}" font-size="2" fill="${dim}"${vert ? '' : ' text-anchor="middle"'}>${num(len)}</text>`;
    h += `<rect class="hit" data-side="${side}" ${box} fill="transparent"/>`;
    const C0 = (bb.x0 + bb.x1) / 2;
    if (m.sel === side) over = `<g pointer-events="none"><rect ${box} fill="none" stroke="#0009" stroke-width=".55"/><rect ${box} fill="none" stroke="#ffd400" stroke-width=".4" stroke-dasharray="1.4 1"/><rect x="${C0 - 8.2}" y="${-bb.y0 + 1.5}" width="16.4" height="3.3" rx=".7" fill="#15181c"/><text x="${C0}" y="${-bb.y0 + 3.95}" text-anchor="middle" font-size="2.3" font-weight="600" fill="#ffd400">${num(p.w)} × ${num(p.h)} mm</text></g>`;
  }
  sv.innerHTML = h + over;
}
function renderModels() {
  $('models').innerHTML = Object.keys(PLATES).map(k => { const pl = PLATES[k], pls = k === state.model ? placed : place(k), q = plateSvg(pl, pls, state), b = pl.ob;
    return `<button data-model="${k}" aria-pressed="${k === state.model}"><svg viewBox="${b.x0 - 1} ${-b.y1 - 1} ${b.w + 2} ${b.h + 2}" aria-hidden="true"><path d="${q.body}" fill="${state.colPlate}" stroke="#808890" stroke-width="1"/>${pl.sides.map(s => pls[s] && pls[s].rings ? `<path d="${q.icon(pls[s])}" fill="${q.ink}" fill-rule="evenodd"/>` : '').join('')}</svg><span><b>${k.toUpperCase()}</b><small>${t('d_' + k)}</small></span></button>`; }).join('');
}

// ---------- checks ----------
function renderChecks() {
  const iss = layoutIssues(), msg = {}; let h = '';
  for (const side of PL().sides) {
    const p = placed[side], sl = M().slots[side], row = (v, lvl, txt) => { h += `<div class="check"><b>${t(side)}</b><div class="v">${v}</div><span class="lv ${lvl}">${txt}</span></div>`; };
    if (!p) { row(t('empty'), '', ''); continue; }
    if (p.error) { row(esc(p.error), 'bad', t('error')); continue; }
    const c = checkCache[side], i = iss[side] || {}, probs = []; let lvl = 'ok'; const add = (k, l, ...a) => { probs.push(t(k, ...a)); if (l === 'bad' || lvl === 'ok') lvl = l; };
    if (c && c.thin) { add('thinN', 'warn', c.thin); msg.thin = 1; }
    if (c && c.gaps) { add('gapN', 'warn', c.gaps); msg.gap = 1; }
    if (i.edge < 0.2) { add('overEdge', 'bad'); msg.edge = 1; } else if (i.edge < 0.8) add('nearEdge', 'warn');
    if (i.nb < 0.02) { add('hitsNb', 'bad'); msg.nb = 1; } else if (i.nb < 2 * state.nozzle) add('closeNb', 'warn');
    row(`${esc(sl.name)}<br>${num(p.w)} × ${num(p.h)} mm${probs.length ? `<p>${probs.join(', ')}</p>` : ''}`, lvl, t(lvl));
  }
  $('checks').innerHTML = h;
  const vis = state.view === '2d' && $('showCheck').checked, nz = String(state.nozzle).replace('.', LANG === 'cs' ? ',' : '.');
  if (msg.nb) say(t('msgNb'), 1); else if (msg.edge) say(t('msgEdge'), 1); else if (msg.thin && vis) say(t('msgThin', nz)); else if (msg.gap && vis) say(t('msgGap', nz)); else say(t(state.view === '2d' ? 'note2d' : 'note3d'));
}

// ---------- static texts ----------
function applyLang() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = t(el.dataset.tp); });
  document.querySelectorAll('[data-ta]').forEach(el => el.setAttribute('aria-label', t(el.dataset.ta)));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANG));
}
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { LANG = state.lang = b.dataset.lang; Dilna.setLang(LANG); applyLang(); update(); if (LIB) search(); else $('libStatus').textContent = t(libFailed ? 'libFail' : 'libLoading'); }));

// ---------- slots ----------
function renderPad() {
  const pl = PL(), m = M(), sl = m.slots[m.sel], has = !!(sl && sl.d);
  $('pad').innerHTML = pl.sides.map(side => { const q = m.slots[side], on = q && q.d; return `<button class="${on ? '' : 'empty'}" data-side="${side}" aria-pressed="${m.sel === side}" title="${on ? esc(q.name) : t('empty')}">${on ? svgIcon(q.d, q.rot || 0) : libIcon('M4 4h16v16H4zM6 6v12h12V6z')}${t(side)}</button>`; }).join('');
  const sc = Math.round((has && sl.scale || 1) * 100); $('slotScale').value = sc; $('slotScaleN').value = sc;
  $('rotVal').textContent = ((m.rot || 0) * 90) + '°'; $('slotRotVal').textContent = ((has && sl.rot || 0) * 90) + '°';
  for (const id of ['slotRotL', 'slotRotR', 'slotScale', 'slotScaleN', 'clearSlot']) $(id).disabled = !has;
}
const pick = side => { M().sel = side; save(); renderPad(); draw2d(); };
$('pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.side); });
$('sv').addEventListener('click', e => { const b = e.target.closest('.hit'); if (b) pick(b.dataset.side); });
function rotate(d) { M().rot = ((M().rot || 0) + d + 4) % 4; update(); aimCamera(); }
$('rotL').addEventListener('click', () => rotate(-1));
$('rotR').addEventListener('click', () => rotate(1));
$('models').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.model = b.dataset.model; syncInputs(); update(); aimCamera(); $('models').querySelector('[aria-pressed=true]').focus(); });
$('reset').addEventListener('click', () => { state.per[state.model] = fresh[state.model](); syncInputs(); update(); aimCamera(); });
$('clearSlot').addEventListener('click', () => { M().slots[M().sel] = null; update(); });
const rotSlot = d => { const sl = M().slots[M().sel]; if (!sl) return; sl.rot = ((sl.rot || 0) + d + 4) % 4; update(); };
$('slotRotL').addEventListener('click', () => rotSlot(-1));
$('slotRotR').addEventListener('click', () => rotSlot(1));
const setScale = v => { const sl = M().slots[M().sel]; if (!sl) return; sl.scale = Math.max(0.6, Math.min(1.4, v / 100)); update(); };
$('slotScale').addEventListener('input', e => setScale(+e.target.value));
$('slotScaleN').addEventListener('change', e => setScale(+e.target.value));

// ---------- library ----------
let LIB = null, libFailed = false;
const lookup = name => { if (!LIB) return null; const e = LIB.find(x => x.name === name); return e ? e.d : null; };
const plain = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Czech search words -> English icon names (matched by the beginning of the word, without diacritics)
const CZ = {};
for (const l of `svetl:lightbulb,light,lamp|lamp:lamp|zarovk:lightbulb|lustr:chandelier,ceiling-light|strop:ceiling|stoln:desk,table|stojac:floor-lamp|nasten:wall-sconce|pas:led-strip|led:led|baterk:flashlight|svick:candle|ventilator:fan|vetrak:fan|zaluzi:blinds|rolet:roller-shade,blinds|zaves:curtains|zatemn:blinds,curtains|okn:window|dver:door|vrat:garage,gate|garaz:garage|zamek:lock|klic:key|zvonek:bell,doorbell|televiz:television|telk:television|radi:radio|hudb:music|reprod:speaker|hlasitost:volume|prehr:play|pauz:pause|kuchyn:countertop,stove,kitchen,fridge|drez:faucet,sink|linka:countertop|sporak:stove|troub:stove,toaster-oven|lednic:fridge|digestor:range-hood|myck:dishwasher|prack:washing-machine|susic:tumble-dryer|kav:coffee|jidl:food,silverware|jideln:silverware,table-chair|stul:table,desk|zidl:chair,seat|obyv:sofa|pohovk:sofa|gauc:sofa|postel:bed|loznic:bed|detsk:baby,teddy|det:baby,teddy|koupeln:shower,bathtub|sprch:shower|van:bathtub|zachod:toilet|wc:toilet|umyvadl:sink,faucet|zrcadl:mirror|schod:stairs|chodb:door,coat|satn:hanger,wardrobe|skrin:wardrobe|kancelar:desk,briefcase|pracovn:desk,laptop|pocitac:laptop,desktop,monitor|tisk:printer|dum:home|domov:home|domu:home|odchod:exit,home-export|prichod:home-import|zahrad:flower,tree,grass|teras:deck,balcony|balkon:balcony|bazen:pool|strom:tree|kvet:flower|slunc:sunny,sun|den:sunny|noc:night,moon|mesic:moon|jas:brightness|tepl:thermometer,heat|topen:radiator,heating|radiator:radiator|klimatiz:air-conditioner|krb:fireplace|ohen:fire|vod:water|vypn:off,power|zapn:power,toggle-switch|vypinac:light-switch,power|zasuvk:power-socket|elektr:flash,power|kamer:camera,cctv|alarm:alarm,shield|budik:alarm|hodin:clock|casovac:timer|sipk:arrow|nahor:arrow-up,chevron-up|dolu:arrow-down,chevron-down|plus:plus|minus:minus|hvezd:star|srdc:heart|pes:dog|kock:cat|aut:car|kol:bicycle|knih:book|hra:gamepad|film:movie,filmstrip|kin:movie,projector,theater|scen:palette,movie-open|barv:palette`.split('|')) { const [k, v] = l.split(':'); CZ[k] = v.split(','); }
const czWords = tk => { if (tk.length < 2) return []; const hit = Object.keys(CZ).filter(k => tk.startsWith(k) || (tk.length > 2 && k.startsWith(tk))); return [].concat(...hit.map(k => CZ[k])); };
async function loadLib() {
  $('libStatus').textContent = t('libLoading');
  try {
    LIB = (await asset('mdi')).split('\n').map(l => { const [name, alias, d] = l.split('\t'); return { name, alias, d }; });
    search();
  } catch (e) { libFailed = true; $('libStatus').textContent = t('libFail'); }
}
const SUGGEST = ['ceiling-light', 'lightbulb-off', 'lightbulb', 'lightbulb-on', 'lamp', 'floor-lamp', 'desk-lamp', 'lava-lamp', 'wall-sconce', 'led-strip-variant', 'television-ambient-light', 'countertop', 'fan', 'blinds', 'power', 'brightness-5', 'brightness-4', 'string-lights', 'track-light', 'chandelier', 'outdoor-lamp', 'bed', 'sofa', 'speaker'];
function search() {
  if (!LIB) return;
  const q = $('q').value.trim().toLowerCase(); let res;
  if (!q) res = SUGGEST.map(n => LIB.find(x => x.name === n)).filter(Boolean);
  else {
    const toks = plain(q).split(/[\s,]+/).filter(Boolean).map(tk => ({ tk, cz: czWords(tk) }));
    // name match first, then Czech words, then the library's aliases
    const score = x => { let sum = 0; for (const { tk, cz } of toks) { const w = '-' + x.name + '-';
      const s = w.includes('-' + tk + '-') ? 0 : w.includes('-' + tk) ? 1 : x.name.includes(tk) && !cz.length ? 2 : cz.some(c => w.includes('-' + c + '-')) ? 1 + 0.3 * cz.findIndex(c => w.includes('-' + c + '-')) : x.name.includes(tk) ? 4 : (' ' + x.alias).includes(' ' + tk) ? 5 : -1; if (s < 0) return -1; sum += s; } return sum * 100 + x.name.length + (x.name === q ? -1e4 : 0); };
    res = LIB.map(x => ({ x, s: score(x) })).filter(o => o.s !== -1).sort((a, b) => a.s - b.s).map(o => o.x);
  }
  $('results').innerHTML = res.slice(0, 150).map(x => `<button class="res" data-name="${x.name}" title="${x.name}" aria-label="${x.name}">${libIcon(x.d)}</button>`).join('');
  $('libStatus').textContent = q && !res.length ? t('libNone') : q ? t('libCount', intl(res.length)) + (res.length > 150 ? t('libFirst') : '') : t('libLoaded', intl(LIB.length));
}
let st; $('q').addEventListener('input', () => { clearTimeout(st); st = setTimeout(search, 120); });
$('results').addEventListener('click', e => {
  const b = e.target.closest('.res'); if (!b) return;
  const prev = M().slots[M().sel];
  M().slots[M().sel] = { name: b.dataset.name, d: lookup(b.dataset.name), scale: prev ? prev.scale : 1, rot: 0 }; update();
});
// SVG document -> list of shapes for Geo.importShapes (transforms, basic shapes, strokes, <use>)
function readSvg(txt) {
  const doc = new DOMParser().parseFromString(txt.includes('xmlns=') || !/<svg/i.test(txt) ? txt : txt.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"'), 'image/svg+xml'), root = doc.documentElement;
  if (doc.querySelector('parsererror') || root.localName !== 'svg') throw new Error(t('badSvg'));
  const list = [], n = (el, k, d = 0) => { const v = parseFloat(el.getAttribute(k)); return isNaN(v) ? d : v; };
  const css = {}; for (const st of doc.querySelectorAll('style')) for (const m of st.textContent.matchAll(/([^{}]+)\{([^}]*)\}/g)) for (const sel of m[1].split(',')) css[sel.trim()] = (css[sel.trim()] || '') + ';' + m[2];
  const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
  const shape = el => { switch (el.localName) {
    case 'path': return el.getAttribute('d');
    case 'rect': { const x = n(el, 'x'), y = n(el, 'y'), w = n(el, 'width'), h = n(el, 'height'); let rx = n(el, 'rx', NaN), ry = n(el, 'ry', NaN); if (isNaN(rx)) rx = isNaN(ry) ? 0 : ry; if (isNaN(ry)) ry = rx; rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      return !w || !h ? '' : rx && ry ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`; }
    case 'circle': case 'ellipse': { const x = n(el, 'cx'), y = n(el, 'cy'), rx = n(el, el.localName === 'circle' ? 'r' : 'rx'), ry = n(el, el.localName === 'circle' ? 'r' : 'ry'); return rx && ry ? `M${x - rx} ${y}A${rx} ${ry} 0 1 1 ${x + rx} ${y}A${rx} ${ry} 0 1 1 ${x - rx} ${y}Z` : ''; }
    case 'line': return `M${n(el, 'x1')} ${n(el, 'y1')}L${n(el, 'x2')} ${n(el, 'y2')}`;
    case 'polygon': case 'polyline': { const p = (el.getAttribute('points') || '').trim(); return p ? 'M' + p.replace(/^(\S+?[\s,]+\S+?)[\s,]+/, '$1L') + (el.localName === 'polygon' ? 'Z' : '') : ''; } } return null; };
  const KEYS = ['fill', 'stroke', 'stroke-width', 'fill-rule', 'stroke-linecap', 'stroke-linejoin', 'display', 'visibility'];
  const walk = (el, m, st, depth) => {
    if (depth > 30 || ['defs', 'clipPath', 'mask', 'symbol', 'marker', 'pattern', 'style', 'title', 'desc', 'metadata', 'script'].includes(el.localName) && !(st.use && el.localName === 'symbol')) return;
    const s = { ...st, use: false }; for (const k of KEYS) { const v = el.getAttribute(k); if (v) s[k] = v; }
    const rules = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).map(c => css['.' + c] || '').join(';') + ';' + (el.getAttribute('style') || '');
    for (const p of rules.split(';')) { const i = p.indexOf(':'), k = p.slice(0, i).trim(); if (i > 0 && KEYS.includes(k)) s[k] = p.slice(i + 1).trim(); }
    if (s.display === 'none' || s.visibility === 'hidden') return;
    const tr = el.transform && el.transform.baseVal && el.transform.baseVal.consolidate(); if (tr) { const q = tr.matrix; m = mul(m, [q.a, q.b, q.c, q.d, q.e, q.f]); }
    if (el.localName === 'use') { const ref = (el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').slice(1), to = ref && doc.getElementById(ref); if (to) walk(to, mul(m, [1, 0, 0, 1, n(el, 'x'), n(el, 'y')]), { ...s, use: true }, depth + 1); return; }
    const d = shape(el);
    if (d) { const fill = s.fill !== 'none' && s.fill !== 'transparent' && el.localName !== 'line', w = s.stroke && s.stroke !== 'none' && s.stroke !== 'transparent' ? parseFloat(s['stroke-width'] || 1) || 0 : 0;
      if (fill || w) list.push({ d, m, fill, evenodd: s['fill-rule'] === 'evenodd', stroke: w, cap: s['stroke-linecap'], join: s['stroke-linejoin'] }); }
    for (const c of el.children) walk(c, m, s, depth + 1);
  };
  walk(root, [1, 0, 0, 1, 0, 0], {}, 0);
  if (!list.length) throw new Error(t('noPaths'));
  return list;
}
function useCustom(txt, name) {
  try {
    txt = txt.trim(); const d = /<svg/i.test(txt) ? Geo.importShapes(readSvg(txt.slice(txt.search(/<svg/i)))) : /<path/i.test(txt) ? Geo.importShapes(readSvg('<svg>' + txt + '</svg>')) : txt;
    Geo.analyse(d); const prev = M().slots[M().sel];
    M().slots[M().sel] = { name: name || 'custom', d, scale: prev ? prev.scale : 1, rot: 0 }; update();
  } catch (e) { say(t('badPath') + errText(e), 1); }
}
const isSvg = f => /svg/i.test(f.type) || /\.svg$/i.test(f.name), fromFile = async f => useCustom(await f.text(), f.name.replace(/\.svg$/i, ''));
$('svgFile').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await fromFile(f); e.target.value = ''; });
addEventListener('paste', e => { const x = e.clipboardData && e.clipboardData.getData('text'); if (x && (/<(svg|path)[\s>]/i.test(x) || (/^\s*[Mm]\s*-?[\d.]/.test(x) && x.length > 12))) { e.preventDefault(); useCustom(x); } });
addEventListener('dragover', e => { e.preventDefault(); $('stage').classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('stage').classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); $('stage').classList.remove('drop'); const hit = e.target.closest && e.target.closest('.hit'), f = [...e.dataTransfer.files].find(isSvg); if (hit) M().sel = hit.dataset.side; if (f) fromFile(f); else say(t('dropSvg'), 1); });

// ---------- settings ----------
const PER_KEYS = ['size', 'gap', 'maxDim'];
const get = k => PER_KEYS.includes(k) ? M()[k] : state[k];
const setv = (k, v) => { if (PER_KEYS.includes(k)) M()[k] = v; else state[k] = v; };
function bind(id) {
  const r = $(id), n = $(id + 'N');
  r.addEventListener('input', () => { n.value = r.value; setv(id, +r.value); update(); });
  n.addEventListener('change', () => { const v = Math.min(+n.max, Math.max(+n.min, +n.value || +n.min)); n.value = v; r.value = v; setv(id, v); update(); });
}
function syncInputs() {
  for (const id of PER_KEYS) { $(id).value = get(id); $(id + 'N').value = get(id); }
  $('depth').max = depthMax(); $('depth').value = depthNow(); $('mode').value = state.mode; $('colPlate').value = state.colPlate; $('colIcons').value = state.colIcons;
  const nz = $('nozzle'), v = String(state.nozzle); if (![...nz.options].some(o => o.value === v)) nz.add(new Option(v)); nz.value = v;
}
PER_KEYS.forEach(bind);
$('depth').addEventListener('change', e => { const v = parseFloat(e.target.value); state.depth = Math.round(Math.min(depthMax(), Math.max(0.2, v || 0.6)) * 100) / 100; e.target.value = state.depth; update(); });
$('nozzle').addEventListener('change', e => { state.nozzle = +e.target.value; update(); });
$('mode').addEventListener('change', e => { state.mode = e.target.value; syncInputs(); update(); });
for (const id of ['colPlate', 'colIcons']) $(id).addEventListener('input', e => { state[id] = e.target.value; save(); remember(); draw2d(); renderModels(); recolor3d(); });
function renderMode() {
  $('depthLbl').textContent = t(state.mode === 'raise' ? 'height' : 'depth');
  $('modeHint').textContent = t('hint_' + state.mode) + (state.mode !== 'raise' && depthNow() >= depthMax() ? ' ' + t('depthMax', num(PLATES[state.model].wall, 2), num(depthMax())) : '');
  $('colIconsF').hidden = state.mode === 'engrave';
}
$('showCheck').addEventListener('change', () => { draw2d(); renderChecks(); });

// ---------- 3D ----------
let three = null, meshTimer = null;
function setView(v) {
  state.view = v;
  $('tab2d').setAttribute('aria-pressed', v === '2d'); $('tab3d').setAttribute('aria-pressed', v === '3d');
  $('sv').toggleAttribute('hidden', v !== '2d'); $('gl').toggleAttribute('hidden', v !== '3d'); 
  renderChecks();
  if (v === '3d') initThree().then(rebuild3d);
}
$('tab2d').addEventListener('click', () => setView('2d'));
$('tab3d').addEventListener('click', () => setView('3d'));
function aimCamera() {
  if (!three) return;
  const pl = PL(), cx = pl.center[0], cy = -pl.center[1], z = pl.faceZ;
  const k = 165 / Math.min(1, three.cam.aspect * 1.02);
  three.cam.position.set(cx, cy + 0.42 * k, z - 0.9 * k); three.ctl.target.set(cx, cy, z); three.ctl.update();
}
async function initThree() {
  if (three) return;
  if (typeof THREE === 'undefined') { try { const sc = document.createElement('script'); sc.textContent = await asset('three'); document.head.appendChild(sc); } catch (e) {} }
  if (three) return;
  if (typeof THREE === 'undefined' || !THREE.OrbitControls) { say(t('no3d'), 1); return; }
  const el = $('gl');
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { say(t('no3d'), 1); return; }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  el.appendChild(renderer.domElement); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 1000);
  cam.up.set(0, -1, 0);
  const ctl = new THREE.OrbitControls(cam, renderer.domElement); ctl.enableDamping = true;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa3b0, 0.72));
  const dl = new THREE.DirectionalLight(0xffffff, 0.46); dl.position.set(-60, 120, -160); scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0xffffff, 0.25); dl2.position.set(120, -40, 80); scene.add(dl2);
  const group = new THREE.Group(); scene.add(group);
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(el); resize();
  const loop = () => { requestAnimationFrame(loop); if (!el.hidden) { ctl.update(); renderer.render(scene, cam); } };
  three = { scene, group, cam, ctl }; aimCamera(); loop();
}
const col3 = c => new THREE.Color(c).convertSRGBToLinear();
function toGeom(m) {
  const pos = new Float32Array(m.T.length * 9); let o = 0;
  for (const [a, b, c] of m.T) for (const v of [a, b, c]) { const p = m.V[v]; pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = p[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const buildAll = () => Geo.buildMeshes(PL().base, solid().rings, state.mode, depthNow(), PL().faceZ);
function rebuild3d() {
  if (!three || state.view !== '3d') return;
  clearTimeout(meshTimer);
  meshTimer = setTimeout(() => {
    let res; try { res = buildAll(); } catch (e) { say(t('buildFail') + errText(e), 1); return; }
    const g = three.group; while (g.children.length) { const c = g.children.pop(); c.geometry.dispose(); }
    const pm = new THREE.Mesh(toGeom(res.plate), new THREE.MeshStandardMaterial({ color: col3(state.colPlate), roughness: 0.75, flatShading: true }));
    pm.userData.role = 'plate'; g.add(pm);
    if (res.icons) { const im = new THREE.Mesh(toGeom(res.icons), new THREE.MeshStandardMaterial({ color: col3(state.colIcons), roughness: 0.6, flatShading: true })); im.userData.role = 'icons'; g.add(im); }
  }, 150);
}
function recolor3d() { if (three) for (const m of three.group.children) m.material.color.copy(col3(m.userData.role === 'icons' ? state.colIcons : state.colPlate)); }

// ---------- export ----------
function svgExport() {
  const pl = PL(), P = p => `${(p[0] - pl.ob.x0 + 0.5).toFixed(4)},${(pl.ob.y1 - p[1] + 0.5).toFixed(4)}`;
  const W = (pl.ob.w + 1).toFixed(2), H = (pl.ob.h + 1).toFixed(2);
  let s = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n`;
  s += `<path id="outline" d="M${pl.outline.map(P).join('L')}Z" fill="none" stroke="#000" stroke-width="0.1"/>\n`;
  for (const p of solid().parts) { const side = p.src ? p.src.side : 'icons';
    s += `<path id="${side}" d="${p.rings.map(r => 'M' + r.map(P).join('L') + 'Z').join('')}" fill="#000" fill-rule="evenodd"/>\n`; }
  return s + '</svg>\n';
}
function dxfExport(polys) {
  if (state.model === 'styrbar' && PL().rot === 0) return Geo.dxfWithIcons(ORIG_DXF, polys);
  // otherwise: reuse the DXF skeleton, replace its entities with the face outline and dashed axes
  const pl = PL(); let tpl = ORIG_DXF.replace(/\r\n/g, '\n');
  const es = tpl.indexOf('2\nENTITIES\n') + '2\nENTITIES\n'.length, ee = tpl.indexOf('0\nENDSEC', es);
  let ents = `0\nLWPOLYLINE\n5\n300\n100\nAcDbEntity\n8\n0\n100\nAcDbPolyline\n90\n${pl.outline.length}\n70\n1\n` + pl.outline.map(([x, y]) => `10\n${x.toFixed(6)}\n20\n${y.toFixed(6)}\n`).join('');
  const line = (h, x1, y1, x2, y2) => `0\nLINE\n5\n${h}\n100\nAcDbEntity\n8\n0\n100\nAcDbLine\n10\n${x1}\n20\n${y1}\n30\n0\n11\n${x2}\n21\n${y2}\n31\n0\n6\nDASHED\n`;
  ents += line('301', pl.center[0], pl.edges.top, pl.center[0], pl.edges.bottom) + line('302', pl.edges.left, pl.center[1], pl.edges.right, pl.center[1]);
  tpl = tpl.slice(0, es) + ents + tpl.slice(ee);
  return Geo.dxfWithIcons(tpl, polys);
}
function readme(name) {
  const pl = PL(), lines = [`${name} — ${t('modeName')[state.mode]}, ${t(state.mode === 'raise' ? 'height' : 'depth').toLowerCase()} ${depthNow()} mm, ${t('nozzle').toLowerCase()} ${state.nozzle} mm`, ''];
  for (const s of pl.sides) if (placed[s] && placed[s].rings) lines.push(`${t(s)}: ${M().slots[s].name} (${placed[s].w.toFixed(1)} x ${placed[s].h.toFixed(1)} mm)`);
  lines.push('', ...t('readme'));
  if (state.mode !== 'engrave') lines.push('', t('readmeParts', name, state.colPlate, state.colIcons));
  lines.push('', CREDIT[name].note, CREDIT[name].license);
  return lines.join('\r\n') + '\r\n';
}
// short, filename-safe icon names in button order: styrbar_ceiling-tv-countertop-off_inlay
const STOP = new Set(['light', 'lights', 'lamp', 'lightbulb', 'ambient', 'variant', 'outline', 'box', 'circle', 'multiple', 'sharp', 'thin']);
const ABBR = { television: 'tv', 'ceiling-fan': 'fan' };
function shortName(n) {
  if (!n) return '';
  if (ABBR[n]) return ABBR[n];
  const w = n.toLowerCase().split('-').filter(Boolean), k = w.filter(x => !STOP.has(x));
  const s = (k.length ? k.slice(0, 2) : w.slice(0, 1)).map(x => ABBR[x] || x).join('');
  return s.replace(/[^a-z0-9]/g, '').slice(0, 14) || 'icon';
}
function fileBase() {
  const order = ['top', 'left', 'right', 'bottom'].filter(s => PL().sides.includes(s));
  const icons = order.map(s => { const sl = M().slots[s]; return sl && sl.d ? shortName(sl.name) : ''; }).filter(Boolean);
  return [state.model, icons.join('-') || 'blank'].join('_');
}
function buildFiles() {
  const name = state.model, { plate, icons } = buildAll();
  const objs = [{ name: 'plate', mesh: plate, color: state.colPlate, extruder: 1 }];
  if (icons) objs.push({ name: 'icons', mesh: icons, color: state.colIcons, extruder: 2 });
  const polys = [].concat(...solid().parts.map(p => p.src ? Geo.iconLw(p.src) : p.rings.map(r => r.map(([x, y]) => [x, y, 0]))));
  const fb = fileBase(), fm = `${fb}_${state.mode}`;
  const files = { '3mf': { name: `${fm}.3mf`, data: Geo.make3mf(objs, fb, CREDIT[name]) }, plate: { name: `${fm}_plate.stl`, data: Geo.stl(plate, 'plate') } };
  if (icons) files.icons = { name: `${fm}_icons.stl`, data: Geo.stl(icons, 'icons') };
  files.step = { name: `${fm}.step`, data: Geo.stepExact(CORE.step[name], { center: PL().center, turns: (M().rot || 0) + PL().baseRot, faceZ: PL().faceZ, depth: depthNow(), mode: state.mode, parts: solid().parts, name: fb, colPlate: state.colPlate, colIcons: state.colIcons, credit: CREDIT[name] }) };
  files.dxf = { name: `${fb}.dxf`, data: dxfExport(polys) };
  files.svg = { name: `${fb}.svg`, data: svgExport() };
  files.readme = { name: 'README.txt', data: readme(name) };
  return files;
}
const DL = [['3mf', '3MF'], ['step', 'STEP'], ['plate', 'dPlate'], ['icons', 'dIcons'], ['dxf', 'DXF'], ['svg', 'SVG'], ['all', 'dAll']];
function renderDl() { $('dlRow').innerHTML = DL.filter(([k]) => k !== 'icons' || state.mode !== 'engrave').map(([k, l]) => `<button data-dl="${k}"${k === '3mf' ? ' class="main"' : ''}>${t(l)}</button>`).join(''); }
async function saveFile(filename, data) {
  const ext = filename.split('.').pop().toLowerCase();
  const type = { svg: 'image/svg+xml', dxf: 'application/dxf', zip: 'application/zip', '3mf': 'model/3mf', stl: 'model/stl', step: 'model/step', stp: 'model/step' }[ext] || 'application/octet-stream';
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  Dilna.save(filename, blob);
  say(t('saved', filename));
}
async function runExport(key) {
  const btns = document.querySelectorAll('[data-dl]');
  btns.forEach(b => b.disabled = true); say(t('building'));
  try {
    await new Promise(r => setTimeout(r, 30));
    const files = buildFiles();
    if (key === 'all') await saveFile(`${fileBase()}_${state.mode}.zip`, new Blob([Geo.zip(Object.values(files))], { type: 'application/zip' }));
    else await saveFile(files[key].name, files[key].data);
  } catch (e) {
    say(t('failed') + errText(e), 1);
  } finally { btns.forEach(b => b.disabled = false); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-dl]'); if (b) runExport(b.dataset.dl); });
// ---------- backup ----------
$('bk').addEventListener('click', () => saveFile('switch-plate-icons-backup.json', JSON.stringify({ app: 'switch-plate-icons', v: 1, ...JSON.parse(snap()) }, null, 1)));
// only known fields with sane values are taken from a backup file
function readBackup(o) {
  if (!o || o.app !== 'switch-plate-icons' || !o.per) throw 0;
  const n = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d, per = {};
  for (const k in fresh) { const f = fresh[k](), q = o.per[k]; if (q) { f.size = n(q.size, 8, 22, f.size); f.gap = n(q.gap, 1, 20, f.gap); f.maxDim = n(q.maxDim, 8, 24, f.maxDim); f.rot = Math.round(n(q.rot, 0, 3, f.rot));
    for (const s in f.slots) { const x = q.slots && q.slots[s]; f.slots[s] = x && typeof x.d === 'string' ? (Geo.analyse(x.d), { name: String(x.name || 'custom').slice(0, 80), d: x.d, scale: n(x.scale, .6, 1.4, 1), rot: Math.round(n(x.rot, 0, 3, 0)) }) : null; } } per[k] = f; }
  return { per, model: PLATES[o.model] ? o.model : 'styrbar', mode: ['inlay', 'raise', 'engrave'].includes(o.mode) ? o.mode : 'inlay', depth: n(o.depth, .2, 2, .6), nozzle: n(o.nozzle, .1, 1.2, .4), colPlate: hex(o.colPlate, '#f2f2ef'), colIcons: hex(o.colIcons, '#1c1d21') };
}
$('ld').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { Object.assign(state, readBackup(JSON.parse(await f.text()))); syncInputs(); update(); aimCamera(); commit(); setTimeout(() => say(t('restored')), 300); } catch (x) { say(t('badBackup'), 1); } });

// ---------- undo ----------
const past = [], future = []; let last = null, undoTimer = null;
const snap = () => JSON.stringify({ model: state.model, per: state.per, mode: state.mode, depth: state.depth, nozzle: state.nozzle, colPlate: state.colPlate, colIcons: state.colIcons }, (k, v) => k === 'sel' ? undefined : v);
const hist = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };
function remember() { clearTimeout(undoTimer); undoTimer = setTimeout(commit, 350); }   // one drag of a slider = one step
function commit() { clearTimeout(undoTimer); const s = snap(); if (last !== null && s !== last) { past.push(last); future.length = 0; if (past.length > 80) past.shift(); } last = s; hist(); }
function jump(from, to) {
  commit(); if (!from.length) return; to.push(last); last = from.pop(); const sel = {}; for (const m in state.per) sel[m] = state.per[m].sel;
  Object.assign(state, JSON.parse(last)); for (const m in state.per) state.per[m].sel = sel[m]; syncInputs(); update(); aimCamera(); hist();
}
$('undo').addEventListener('click', () => jump(past, future)); $('redo').addEventListener('click', () => jump(future, past));
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key) && !/^(search|number|text)$/.test(e.target.type || '')) { e.preventDefault(); if (e.shiftKey || /y/i.test(e.key)) jump(future, past); else jump(past, future); } });

// ---------- main ----------
let checkTimer = null;
function update() {
  save(); remember(); computePlacement(); renderPad(); renderMode(); renderDl(); renderModels(); draw2d(); renderChecks(); rebuild3d();
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => {
    checkCache = {};
    for (const s of PL().sides) if (placed[s] && placed[s].rings) { try { checkCache[s] = printCheck(placed[s]); } catch (e) {} }
    draw2d(); renderChecks();
  }, 200);
}
applyLang(); syncInputs(); update(); commit(); setView('2d'); loadLib();
// SVG files dropped on the launcher: one goes to the selected button, more fill the buttons in order. Undo brings the old icons back.
const got = (await Dilna.take()).filter(isSvg), sides = PL().sides;
if (got.length === 1) await fromFile(got[0]);
else for (let i = 0; i < Math.min(got.length, sides.length); i++) { M().sel = sides[i]; await fromFile(got[i]); }
})();
