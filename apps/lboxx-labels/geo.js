// Geometrie štítků: SVG/text -> 2D polygony (Clipper) -> sítě -> 3MF / STL. Jednotky mm, +y nahoru, líc štítku je z = 1.8.
const Geo = (() => {
  const S = 1e4, C = ClipperLib, NZ = C.PolyFillType.pftNonZero, TOP = 1.8;
  const fonts = {}, shapeCache = new Map();
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const addFont = (name, buf) => { const f = opentype.parse(buf); f.cap = f.charToGlyph('H').getPath(0, 0, 1000).getBoundingBox().y1 * -1 || 700; fonts[name] = f; };
  for (const n in FONTS) addFont(n, b64(FONTS[n]));

  const bool = (type, a, b, tree) => {
    const c = new C.Clipper(); c.StrictlySimple = true;
    c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true);
    const out = tree ? new C.PolyTree() : new C.Paths(); c.Execute(type, out, NZ, NZ); return out;
  };
  const T = C.ClipType, union = a => bool(T.ctUnion, a), minus = (a, b) => bool(T.ctDifference, a, b), and = (a, b) => bool(T.ctIntersection, a, b);
  const offset = (p, mm) => { const o = new C.ClipperOffset(2, .01 * S), r = new C.Paths(); o.AddPaths(p, C.JoinType.jtRound, C.EndType.etClosedPolygon); o.Execute(r, mm * S); return r; };
  const area = p => p.reduce((s, q) => s + C.Clipper.Area(q), 0) / S / S;
  const bounds = p => { const b = { x0: 1 / 0, y0: 1 / 0, x1: -1 / 0, y1: -1 / 0 }; for (const q of p) for (const t of q) { b.x0 = Math.min(b.x0, t.X); b.x1 = Math.max(b.x1, t.X); b.y0 = Math.min(b.y0, t.Y); b.y1 = Math.max(b.y1, t.Y); } return b; };
  const map = (p, f) => p.map(q => q.map(t => { const [x, y] = f(t.X, t.Y); return { X: Math.round(x), Y: Math.round(y) }; }));

  // --- SVG ---
  const cx = document.createElement('canvas').getContext('2d');
  const light = col => {
    if (!col || /^(currentcolor|url|var|inherit)/i.test(col)) return 0;
    cx.fillStyle = '#000'; cx.fillStyle = col; const m = /^#(..)(..)(..)$/.exec(cx.fillStyle); if (!m) return 0;
    const [r, g, b] = m.slice(1).map(h => parseInt(h, 16)); return (.299 * r + .587 * g + .114 * b) / 2.55;
  };
  const nodeScale = n => { let k = 1; for (; n && n.getAttribute; n = n.parentNode) { try { const m = n.transform && n.transform.baseVal.consolidate(); if (m) k *= Math.sqrt(Math.abs(m.matrix.a * m.matrix.d - m.matrix.b * m.matrix.c)); } catch (e) {} } return k; };
  function svgShape(text, thr) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw Error('Tohle není platné SVG.');
    const note = doc.querySelector('text') ? 'Texty uvnitř SVG se přeskakují. V editoru je nejdřív převeď na křivky.' : doc.querySelector('image') ? 'Vložené bitmapy v SVG se přeskakují.' : '';
    doc.querySelectorAll('clipPath,mask,pattern,marker,metadata,script,foreignObject,text,image,title,desc').forEach(n => n.remove());
    doc.querySelectorAll('[display=none],[visibility=hidden]').forEach(n => n.remove());
    const parsed = new THREE.SVGLoader().parse(new XMLSerializer().serializeToString(doc)), ops = [];
    let ext = 0; const see = pts => { for (const p of pts) ext = Math.max(ext, Math.abs(p.x), Math.abs(p.y)); return pts; };
    for (const p of parsed.paths) {
      const st = p.userData.style, subs = p.subPaths.map(s => { const pts = see(s.getPoints(24)); return { pts, closed: s.autoClose || (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) }; }).filter(s => s.pts.length);
      if (st.opacity === 0 || st.visibility === false) continue;
      if (st.fill !== undefined && st.fill !== 'none' && st.fill !== 'transparent' && st.fillOpacity !== 0) ops.push({ subs, l: light(st.fill), eo: st.fillRule === 'evenodd' });
      const w = parseFloat(st.strokeWidth) * nodeScale(p.userData.node);
      if (st.stroke && st.stroke !== 'none' && st.stroke !== 'transparent' && st.strokeOpacity !== 0 && w > 0) ops.push({ subs, l: light(st.stroke), w, cap: st.strokeLineCap, join: st.strokeLineJoin });
    }
    if (!ops.length) throw Error(note || 'V SVG nejsou žádné plné tvary ani čáry.');
    const k = 2e6 / (ext || 1), ints = pts => pts.map(p => ({ X: Math.round(p.x * k), Y: Math.round(-p.y * k) }));
    const run = t => {
      let acc = [];
      for (const o of ops) {
        let g;
        if (o.w) {
          const co = new C.ClipperOffset(4, 400), J = C.JoinType, E = C.EndType, j = o.join === 'round' ? J.jtRound : o.join === 'bevel' ? J.jtSquare : J.jtMiter; g = new C.Paths();
          for (const s of o.subs) co.AddPath(ints(s.pts), j, s.closed ? E.etClosedLine : o.cap === 'round' ? E.etOpenRound : o.cap === 'square' ? E.etOpenSquare : E.etOpenButt);
          co.Execute(g, o.w / 2 * k);
        } else g = C.Clipper.SimplifyPolygons(o.subs.map(s => ints(s.pts)), o.eo ? C.PolyFillType.pftEvenOdd : NZ);
        acc = o.l > t ? (acc.length ? minus(acc, g) : acc) : union(acc.concat(g));
      }
      return acc;
    };
    let p = run(thr); if (Math.abs(area(p)) < 1e-9) p = run(101); // celé světlé SVG ber jako plné
    return { p, note };
  }

  // --- text ---
  function textShape(text, fontName) {
    const f = fonts[fontName] || fonts[Object.keys(fonts)[0]], lines = text.split('\n'), K = 1e3, out = [], lh = f.cap * 1.5;
    lines.forEach((ln, i) => {
      const paths = []; let cur, px = 0, py = 0; const bez = (n, fn) => { for (let j = 1; j <= n; j++) cur.push(fn(j / n)); };
      for (const c of f.getPath(ln, 0, 0, 1000).commands) {
        if (c.type === 'M') paths.push(cur = [[c.x, c.y]]);
        else if (c.type === 'L') cur.push([c.x, c.y]);
        else if (c.type === 'Q') { const a = px, b = py; bez(10, t => { const u = 1 - t; return [u * u * a + 2 * u * t * c.x1 + t * t * c.x, u * u * b + 2 * u * t * c.y1 + t * t * c.y]; }); }
        else if (c.type === 'C') { const a = px, b = py; bez(14, t => { const u = 1 - t; return [u ** 3 * a + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * b + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y]; }); }
        if (c.type !== 'Z') { px = c.x; py = c.y; }
      }
      const g = union(paths.map(q => q.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(-y * K) })))); if (!g.length) return;
      const b = bounds(g), mid = (b.x0 + b.x1) / 2; out.push(...map(g, (x, y) => [x - mid, y - i * lh * K]));
    });
    return { p: out, unit: f.cap * K, cy: (f.cap - (lines.length - 1) * lh) / 2 * K, note: [...text].some(c => c !== '\n' && !f.charToGlyphIndex(c)) ? 'Některé znaky tohle písmo nemá.' : '' };
  }

  // tvar prvku bez ořezu; crop = [vlevo, nahoře, vpravo, dole] jako podíly 0–1 celé kresby
  function shape(it) {
    const key = it.type === 'icon' ? 'i' + it.thr + it.svg : 't' + it.font + '|' + it.text; let s = shapeCache.get(key);
    if (!s) { try { s = it.type === 'icon' ? svgShape(it.svg, it.thr) : textShape(it.text, it.font); } catch (e) { s = { p: [], note: e.message }; } if (shapeCache.size > 200) shapeCache.clear(); shapeCache.set(key, s); }
    return s;
  }
  const cropOf = it => it.type === 'icon' && Array.isArray(it.crop) && it.crop.length === 4 && it.crop.every(Number.isFinite) ? it.crop : null;
  function cropped(it) {
    const s = shape(it), c = cropOf(it); if (!c || !s.p.length) return s;
    const b = bounds(s.p), w = b.x1 - b.x0, h = b.y1 - b.y0, X = f => Math.round(b.x0 + f * w), Y = f => Math.round(b.y1 - f * h);
    const p = and(s.p, [[{ X: X(c[0]), Y: Y(c[3]) }, { X: X(c[2]), Y: Y(c[3]) }, { X: X(c[2]), Y: Y(c[1]) }, { X: X(c[0]), Y: Y(c[1]) }]]);
    return { ...s, p, note: p.length ? s.note : 'Ve výřezu nic nezbylo. Zvětši ho nebo zruš ořez.' };
  }
  // celá kresba pro editor ořezu, delší strana má 100 jednotek
  function art(it) { const s = shape(it); if (!s.p.length) return null; const b = bounds(s.p), w = b.x1 - b.x0, h = b.y1 - b.y0, k = 100 / Math.max(w, h, 1); return { w: w * k, h: h * k, d: s.p.map(q => 'M' + q.map(t => ((t.X - b.x0) * k).toFixed(2) + ' ' + ((b.y1 - t.Y) * k).toFixed(2)).join('L') + 'Z').join('') }; }

  // prvek -> polygony na štítku; výška je u ikony výška kresby, u textu výška verzálek
  function item(it) {
    const s = cropped(it);
    if (!s.p.length) return { p: [], h: 0, w: 0, note: s.note };
    // nejdřív otočit, pak měřit: výška ikony i největší šířka platí pro otočený tvar
    const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), b0 = bounds(s.p), mx = (b0.x0 + b0.x1) / 2, cy = s.unit ? s.cy : (b0.y0 + b0.y1) / 2;
    const r = map(s.p, (x, y) => [(x - mx) * c - (y - cy) * d, (x - mx) * d + (y - cy) * c]), b = bounds(r), unit = s.unit || (b.y1 - b.y0) || 1, ox = s.unit ? 0 : (b.x0 + b.x1) / 2, oy = s.unit ? 0 : (b.y0 + b.y1) / 2;
    let h = it.h; const wid = (b.x1 - b.x0) / unit; if (it.fit && wid * h > it.maxW) h = it.maxW / wid;
    const k = h * S / unit; let p = map(r, (x, y) => [(x - ox) * k, (y - oy) * k]); if (it.grow) p = offset(p, it.grow);
    p = map(p, (x, y) => [x + it.x * S, y + it.y * S]);
    return { p, h, w: wid * h, note: s.note, b: bounds(p) };
  }

  // varianty desky: full = vcelku, split = dvě půlky s mezerou uprostřed
  const V = {}; for (const k in BODIES) { const o = BODIES[k].map(b => b.top.map(i => ({ X: Math.round(b.v[i][0] * S), Y: Math.round(b.v[i][1] * S) }))); V[k] = { bodies: BODIES[k], outline: o, safe: offset(o, -.6) }; }
  const kind = l => l.split ? 'split' : 'full', GAP = Math.min(...V.split.safe.flat().map(p => Math.abs(p.X))) / S; // půlka pásu, kam se nesmí grafika
  function label(lb, nozzle) {
    const parts = lb.items.map(item), all = union(parts.flatMap(q => q.p)), full = Math.abs(area(all));
    let g = and(all, V[kind(lb)].safe); const cut = full - Math.abs(area(g));
    g = C.Clipper.CleanPolygons(offset(offset(g, .02), -.02 + .005), .004 * S).filter(q => q.length > 2 && Math.abs(C.Clipper.Area(q)) > .004 * S * S);
    const thin = offset(minus(g, offset(offset(g, -nozzle / 2), nozzle / 2 + .02)), -.03).filter(q => Math.abs(C.Clipper.Area(q)) > .06 * S * S), thinA = Math.abs(area(thin));
    const gap = !!lb.split && parts.some(q => q.p.length && Math.abs(area(and(q.p, [[{ X: -GAP * S, Y: -4e5 }, { X: GAP * S, Y: -4e5 }, { X: GAP * S, Y: 4e5 }, { X: -GAP * S, Y: 4e5 }]]))) > .05);
    return { parts, g, thin, thinA, gap, clipped: cut > .05 };
  }

  // --- síť ---
  function tree(g) {
    const ring = n => n.Contour().map(p => [p.X / S, p.Y / S]), res = [];
    const walk = n => { for (const o of n.Childs()) { res.push({ o: ring(o), h: o.Childs().map(ring) }); o.Childs().forEach(walk); } };
    walk(bool(T.ctUnion, g, null, true)); return res;
  }
  const sarea = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  class Mesh {
    constructor() { this.v = []; this.f = []; this.m = new Map(); }
    pt(x, y, z) { const k = x.toFixed(4) + ',' + y.toFixed(4) + ',' + z.toFixed(4); let i = this.m.get(k); if (i === undefined) { i = this.v.length; this.v.push([x, y, z]); this.m.set(k, i); } return i; }
    tri(a, b, c) { if (a !== b && b !== c && a !== c) this.f.push([a, b, c]); }
    cap(o, holes, z, up) {
      const pts = [...o], hi = []; for (const h of holes) { hi.push(pts.length); pts.push(...h); }
      const id = pts.map(p => this.pt(p[0], p[1], z)), t = earcut(pts.flat(), hi);
      for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], s = sarea([pts[a], pts[b], pts[c]]); (s > 0) === up ? this.tri(id[a], id[b], id[c]) : this.tri(id[a], id[c], id[b]); }
    }
    wall(r, ccw, z0, z1, flip) {
      if ((sarea(r) > 0) !== ccw) r = [...r].reverse();
      r.forEach((p, i) => { const q = r[(i + 1) % r.length], a = this.pt(p[0], p[1], z0), b = this.pt(q[0], q[1], z0), c = this.pt(q[0], q[1], z1), d = this.pt(p[0], p[1], z1); flip ? (this.tri(a, c, b), this.tri(a, d, c)) : (this.tri(a, b, c), this.tri(a, c, d)); });
    }
    prism(t, z0, z1) { for (const { o, h } of t) { this.cap(o, h, z1, true); this.cap(o, h, z0, false); this.wall(o, true, z0, z1); h.forEach(x => this.wall(x, false, z0, z1)); } return this; }
  }
  // mode: inlay = zapuštěná druhá barva, raised = vystouplá, engrave = jen vyrytá
  // které půlky se exportují; prázdný štítek jde ven vždycky celý
  const used = (t, v, st, split) => { const u = v.outline.map(o => { const r = o.map(p => [p.X / S, p.Y / S]); return t.some(q => inside(mid(q.o), r)); }); return !split || !st.usedOnly || !u.some(Boolean) ? u.map(() => true) : u; };
  const halves = (l, g, st) => { const v = V[kind(l)], u = l.split && st.usedOnly ? used(tree(g), v, st, true) : v.outline.map(() => true); return v.outline.map((o, i) => ({ d: d([o]), on: u[i] })); };
  function half(body, B, all, st) {
    const out = B.top.map(i => B.v[i].slice(0, 2)), id = B.v.map(p => body.pt(...p)), t = all.filter(q => inside(mid(q.o), out));
    for (const f of B.f) body.tri(id[f[0]], id[f[1]], id[f[2]]);
    if (st.mode === 'raised' || !t.length) return body.cap(out, [], TOP, true);
    const z = TOP - st.depth, inner = new Set(t.flatMap(q => q.h)), level0 = t.filter(q => !isInHole(q, t));
    body.cap(out, level0.map(q => q.o), TOP, true);
    for (const h of inner) body.cap(h, t.filter(q => parentHole(q, t) === h).map(q => q.o), TOP, true);
    for (const { o, h } of t) { body.cap(o, h, z, true); body.wall(o, true, z, TOP, true); h.forEach(x => body.wall(x, false, z, TOP, true)); }
  }
  function meshes(g, st, split) {
    const body = new Mesh(), t = tree(g);
    const v = V[split ? 'split' : 'full'], use = used(t, v, st, split); v.bodies.forEach((B, i) => { if (use[i]) half(body, B, t, st); });
    const gfx = !t.length || st.mode === 'engrave' ? null : st.mode === 'raised' ? new Mesh().prism(t, TOP, TOP + st.raise) : new Mesh().prism(t, TOP - st.depth, TOP);
    return { body, gfx };
  }
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const parentHole = (q, t) => { let best = null; for (const u of t) if (u !== q) for (const h of u.h) if (inside(mid(q.o), h) && (!best || Math.abs(sarea(h)) < Math.abs(sarea(best)))) best = h; return best; };
  const isInHole = (q, t) => !!parentHole(q, t), mid = r => [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2];

  // --- export ---
  const down = st => st.faceDown && st.mode !== 'raised';
  const place = (m, st, dx, dy) => m.v.map(([x, y, z]) => down(st) ? [x + dx, -y + dy, TOP - z] : [x + dx, y + dy, z + 2.2]);
  function stl(m, st) {
    const v = place(m, st, 0, 0), buf = new ArrayBuffer(84 + 50 * m.f.length), d = new DataView(buf); d.setUint32(80, m.f.length, true);
    m.f.forEach((f, i) => { const o = 84 + 50 * i, [a, b, c] = f.map(j => v[j]), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; [...n.map(x => x / l), ...a, ...b, ...c].forEach((x, k) => d.setFloat32(o + 4 * k, x, true)); });
    return new Uint8Array(buf);
  }
  const xml = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';').replace(/[\x00-\x1f]/g, ' ');
  function mf(list, st, names = ['Tělo', 'Grafika']) {
    let id = 1, res = '', items = '', cfg = ''; const n = list.length;
    list.forEach((L, i) => {
      const { body, gfx } = L, ps = [[body, names[0], 1]]; if (gfx) ps.push([gfx, names[1], 2]); const ids = [];
      const dx = 128 + Math.floor(i / 4) * 170, dy = 128 + ((Math.min(n, 4) - 1) / 2 - i % 4) * 58;
      for (const [m] of ps) { res += `<object id="${id}" type="model"><mesh><vertices>${place(m, st, 0, 0).map(p => `<vertex x="${+p[0].toFixed(5)}" y="${+p[1].toFixed(5)}" z="${+p[2].toFixed(5)}"/>`).join('')}</vertices><triangles>${m.f.map(f => `<triangle v1="${f[0]}" v2="${f[1]}" v3="${f[2]}"/>`).join('')}</triangles></mesh></object>`; ids.push(id++); }
      res += `<object id="${id}" name="${xml(L.name)}" type="model"><components>${ids.map(x => `<component objectid="${x}"/>`).join('')}</components></object>`;
      items += `<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${dx} ${dy} 0" printable="1"/>`;
      cfg += `<object id="${id}"><metadata key="name" value="${xml(L.name)}"/><metadata key="extruder" value="1"/>${ps.map((p, j) => `<part id="${ids[j]}" subtype="normal_part"><metadata key="name" value="${xml(p[1])}"/><metadata key="extruder" value="${p[2]}"/></part>`).join('')}</object>`; id++;
    });
    const H = '<?xml version="1.0" encoding="UTF-8"?>\n', e = fflate.strToU8;
    return fflate.zipSync({
      '[Content_Types].xml': e(H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>'),
      '_rels/.rels': e(H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
      '3D/3dmodel.model': e(H + `<model unit="millimeter" xml:lang="cs" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Designer">JFKonstruiert, KrZaj</metadata><metadata name="Description">Label plate: L-Boxx mini side label by JFKonstruiert, https://www.printables.com/model/783993-l-boxx-mini-side-label (modified)</metadata><metadata name="LicenseTerms">CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/</metadata><resources>${res}</resources><build>${items}</build></model>`),
      'Metadata/model_settings.config': e(H + `<config>${cfg}</config>`)
    });
  }
  const d = (p, f = 3) => p.map(q => 'M' + q.map(t => (t.X / S).toFixed(f) + ' ' + (-t.Y / S).toFixed(f)).join('L') + 'Z').join('');
  const svg = g => { const b = bounds(g), n = x => (x / S).toFixed(3), w = n(b.x1 - b.x0), h = n(b.y1 - b.y0); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${n(b.x0)} ${n(-b.y1)} ${w} ${h}"><path fill-rule="evenodd" d="${d(g)}"/></svg>`; };
  return { S, TOP, fonts, addFont, item, art, cropOf, label, meshes, stl, mf, svg, d, outline: l => d(V[kind(l)].outline), GAP, halves, down };
})();
