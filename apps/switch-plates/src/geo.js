/* Styrbar icon geometry core: SVG path parsing, placement, triangulation, mesh + file writers.
   Works in the browser (window.Geo) and in node (module.exports). */
(function (root) {
'use strict';

// ---------------- SVG path parsing ----------------
const fail = (key, arg) => { const e = new Error(key + (arg === undefined ? '' : ' ' + arg)); e.key = key; e.arg = arg; return e; };
function parsePath(d, open) {
  let i = 0; const n = d.length;
  const ws = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
  const isNum = () => { ws(); return i < n && /[-+.\d]/.test(d[i]); };
  const num = () => {
    ws(); const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(i, i + 40));
    if (!m) throw fail('eData', i); i += m[0].length; return parseFloat(m[0]);
  };
  const flag = () => { ws(); const c = d[i++]; if (c !== '0' && c !== '1') throw fail('eArc', i); return +c; };
  const subs = []; let segs = null;
  let cx = 0, cy = 0, sx = 0, sy = 0, lastC = null, lastQ = null, cmd = null;
  // a filled subpath is closed even without Z
  const finish = () => { if (!segs || !segs.length) return; if (!open && Math.hypot(cx - sx, cy - sy) > 1e-9) segs.push(['L', cx, cy, sx, sy]); subs.push(segs); };
  const begin = () => { if (!segs) { segs = []; sx = cx; sy = cy; } };
  const close = () => {
    if (segs) { if (Math.hypot(cx - sx, cy - sy) > 1e-9) segs.push(['L', cx, cy, sx, sy]); if (segs.length) { segs.closed = true; subs.push(segs); } segs = null; }
    cx = sx; cy = sy;
  };
  while (true) {
    ws(); if (i >= n) break;
    if (/[A-Za-z]/.test(d[i])) cmd = d[i++];
    else if (!cmd) throw fail('eStart');
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const bx = rel ? cx : 0, by = rel ? cy : 0;
    if (C === 'Z') { close(); lastC = lastQ = null; continue; }
    if (C === 'M') {
      finish(); segs = null;
      cx = bx + num(); cy = by + num(); sx = cx; sy = cy; segs = [];
      cmd = rel ? 'l' : 'L'; lastC = lastQ = null; continue;
    }
    begin();
    if (C === 'L') { const x = bx + num(), y = by + num(); segs.push(['L', cx, cy, x, y]); cx = x; cy = y; lastC = lastQ = null; }
    else if (C === 'H') { const x = (rel ? cx : 0) + num(); segs.push(['L', cx, cy, x, cy]); cx = x; lastC = lastQ = null; }
    else if (C === 'V') { const y = (rel ? cy : 0) + num(); segs.push(['L', cx, cy, cx, y]); cy = y; lastC = lastQ = null; }
    else if (C === 'C' || C === 'S') {
      let x1, y1;
      if (C === 'C') { x1 = bx + num(); y1 = by + num(); }
      else if (lastC) { x1 = 2 * cx - lastC[0]; y1 = 2 * cy - lastC[1]; } else { x1 = cx; y1 = cy; }
      const x2 = bx + num(), y2 = by + num(), x = bx + num(), y = by + num();
      segs.push(['C', cx, cy, x1, y1, x2, y2, x, y]); lastC = [x2, y2]; lastQ = null; cx = x; cy = y;
    } else if (C === 'Q' || C === 'T') {
      let qx, qy;
      if (C === 'Q') { qx = bx + num(); qy = by + num(); }
      else if (lastQ) { qx = 2 * cx - lastQ[0]; qy = 2 * cy - lastQ[1]; } else { qx = cx; qy = cy; }
      const x = bx + num(), y = by + num();
      segs.push(['C', cx, cy, cx + 2 / 3 * (qx - cx), cy + 2 / 3 * (qy - cy), x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x, y]);
      lastQ = [qx, qy]; lastC = null; cx = x; cy = y;
    } else if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), la = flag(), sw = flag();
      const x = bx + num(), y = by + num();
      if (Math.hypot(x - cx, y - cy) > 1e-12) segs.push(['A', cx, cy, x, y, Math.abs(rx), Math.abs(ry), rot, la, sw]);
      cx = x; cy = y; lastC = lastQ = null;
    } else throw fail('eCmd', cmd);
    if (!isNum() && i < n && !/[A-Za-z]/.test(d[i])) { ws(); }
  }
  finish();
  return subs;
}

// SVG endpoint arc -> center parametrisation (general ellipse)
function arcParams(s) {
  let [, x1, y1, x2, y2, rx, ry, rot, la, sw] = s;
  const phi = rot * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
  if (rx < 1e-12 || ry < 1e-12) return null;
  let lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
  if (lam > 1) { const k = Math.sqrt(lam); rx *= k; ry *= k; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den)); if (la === sw) co = -co;
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sw && dt > 0) dt -= 2 * Math.PI; if (sw && dt < 0) dt += 2 * Math.PI;
  const at = t => [cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp];
  return { cx, cy, rx, ry, t1, dt, at, circular: Math.abs(rx - ry) < 1e-9 * Math.max(rx, ry) };
}

// flatten to polylines (SVG units). maxAngle for arcs, nBez per cubic.
function flatten(subs, opt) {
  opt = opt || {}; const maxA = opt.maxAngle || Math.PI / 24, nBez = opt.nBez || 16;
  const out = [];
  for (const segs of subs) {
    const pts = [[segs[0][1], segs[0][2]]];
    for (const s of segs) {
      if (s[0] === 'L') pts.push([s[3], s[4]]);
      else if (s[0] === 'C') {
        const [, x0, y0, x1, y1, x2, y2, x3, y3] = s;
        for (let k = 1; k <= nBez; k++) {
          const t = k / nBez, u = 1 - t;
          pts.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
                    u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
        }
      } else {
        const a = arcParams(s);
        if (!a) { pts.push([s[3], s[4]]); continue; }
        const k = Math.max(2, Math.ceil(Math.abs(a.dt) / maxA));
        for (let j = 1; j <= k; j++) pts.push(j === k ? [s[3], s[4]] : a.at(a.t1 + a.dt * j / k));
      }
    }
    out.push(cleanRing(pts));
  }
  return out.filter(p => p.length >= 3);
}

function cleanRing(pts, eps) {
  eps = eps || 1e-9; const r = [];
  for (const p of pts) { const q = r[r.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > eps) r.push(p); }
  while (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) <= eps) r.pop();
  // drop collinear points
  const o = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[(i - 1 + r.length) % r.length], b = r[i], c = r[(i + 1) % r.length];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (Math.abs(cr) > 1e-12 * Math.max(1, l * l) || r.length <= 3) o.push(b);
  }
  return o.length < pts.length && o.length > 2 ? cleanRing(o, eps) : o;   // removing a spike can leave a duplicate behind
}

function bboxOf(polys) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

// ---------------- placement (DXF frame, mm, y up) ----------------
// opt: {size, maxDim, gap, center:[cx,cy], edges:{top,bottom,left,right}, scale (per icon multiplier)}

// ---------------- outline clean-up (Clipper: union, touching contours, overlaps) ----------------
// Everything that becomes a solid passes through here, so contours never cross or touch each other.
const CL = () => (typeof globalThis !== 'undefined' ? globalThis : root).GeoLib.ClipperLib;
const toI = (rs, k) => rs.map(r => r.map(([x, y]) => ({ X: Math.round(x * k), Y: Math.round(y * k) })));
const fromI = (ps, k) => ps.map(p => cleanRing(p.map(q => [q.X / k, q.Y / k]), 1.5 / k)).filter(r => r.length >= 3);
function boolean(type, A, B, k, evenodd) {
  const C = CL(), c = new C.Clipper(), out = new C.Paths(), f = evenodd ? 0 : 1;
  c.StrictlySimple = true; c.AddPaths(toI(A, k), 0, true); if (B) c.AddPaths(toI(B, k), 1, true);
  c.Execute(C.ClipType[type], out, f, 1); return fromI(out, k);
}
function offset(A, d, k) {
  const C = CL(), o = new C.ClipperOffset(4, k * 1e-3), out = new C.Paths();
  o.AddPaths(toI(A, k), C.JoinType.jtMiter, C.EndType.etClosedPolygon); o.Execute(out, d * k); return fromI(out, k);
}
const segD2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return (p[0] - a[0] - u * dx) ** 2 + (p[1] - a[1] - u * dy) ** 2; };
// contours that meet (or pass within tol of) each other or themselves
function touches(rings, tol) {
  const S = []; rings.forEach((r, q) => r.forEach((p, i) => { const e = r[(i + 1) % r.length]; S.push({ a: p, b: e, q, i, n: r.length, x0: Math.min(p[0], e[0]) - tol, x1: Math.max(p[0], e[0]) + tol, y0: Math.min(p[1], e[1]) - tol, y1: Math.max(p[1], e[1]) + tol }); }));
  S.sort((a, b) => a.x0 - b.x0); const t2 = tol * tol, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length && S[j].x0 <= S[i].x1; j++) {
    const s = S[i], t = S[j]; if (s.y0 > t.y1 || t.y0 > s.y1) continue;
    if (s.q === t.q) { const d = Math.abs(s.i - t.i); if (d <= 1 || d === s.n - 1) continue; }
    if (o(s.a, s.b, t.a) * o(s.a, s.b, t.b) < 0 && o(t.a, t.b, s.a) * o(t.a, t.b, s.b) < 0) return true;
    if (Math.min(segD2(t.a, s.a, s.b), segD2(t.b, s.a, s.b), segD2(s.a, t.a, t.b), segD2(s.b, t.a, t.b)) < t2) {
      // neighbours of a very short edge are close by nature, not a touch
      if (s.q === t.q) { const d = Math.abs(s.i - t.i), g = Math.min(d, s.n - d); if (g <= 3 && Math.min(segD2(t.a, s.b, s.b), segD2(t.b, s.a, s.a)) < 25 * t2) continue; }
      return true;
    }
  }
  return false;
}
// contours that touch in a point or run on top of each other: shrink the icon by a few microns so they come apart
function detach(rings, tol, k) {
  for (const d of [0, 1, 1.7, 2.9, 5, 8]) { const r = d ? offset(rings, -d * tol, k) : rings; if (!touches(r, tol)) return r; }
  return offset(rings, -3 * tol, k);
}
const areaEO = rs => { const { depth } = nest(rs); return rs.reduce((s, r, i) => s + (depth[i] % 2 ? -1 : 1) * Math.abs(area(r)), 0); };
const cache = new Map();
// path data -> cleaned contours in SVG units; exact = the original curves can be used as they are
function analyse(d, evenodd) {
  const key = (evenodd ? 'e' : 'n') + d; let r = cache.get(key); if (r) return r;
  const subs = parsePath(d), raw = flatten(subs, { maxAngle: Math.PI / 36, nBez: 20 });
  if (!raw.length) throw fail('eEmpty');
  const b0 = bboxOf(raw), unit = Math.max(b0.w, b0.h) / 24, k = 1e5 / unit, tol = 0.004 * unit;
  let rings = boolean('ctUnion', raw, null, k, evenodd).filter(q => Math.abs(area(q)) > 1e-3 * unit * unit);
  if (!rings.length) throw fail('eEmpty');
  const exact = raw.length === subs.length && rings.length === raw.length && !touches(raw, tol) && Math.abs(areaEO(raw) - areaEO(rings)) < 1e-3 * unit * unit;
  rings = exact ? raw : detach(rings, tol, k);
  const fine = exact ? flatten(subs, { maxAngle: Math.PI / 90, nBez: 48 }) : rings;
  r = { subs, rings, exact, bb: bboxOf(fine) };
  if (cache.size > 200) cache.clear(); cache.set(key, r); return r;
}
// ---------------- SVG import: shapes with transforms, strokes and fill rules -> one path ----------------
// list: [{d, m:[a,b,c,d,e,f], fill, evenodd, stroke, cap, join}]
function importShapes(list) {
  const f4 = v => String(Math.round(v * 1e4) / 1e4), polyD = rs => rs.map(r => 'M' + r.map(p => f4(p[0]) + ' ' + f4(p[1])).join('L') + 'Z').join('');
  const all = []; let box = null;
  for (const s of list) {
    const [a, b, c, d, e, f] = s.m || [1, 0, 0, 1, 0, 0], M = (x, y) => [a * x + c * y + e, b * x + d * y + f], det = a * d - b * c;
    const simil = Math.abs(a * c + b * d) < 1e-6 * Math.abs(det) && Math.abs(a * a + b * b - c * c - d * d) < 1e-6 * Math.abs(det), k = Math.sqrt(Math.abs(det)); if (!k) continue;
    const src = parsePath(s.d, true), subs = src.map(segs => { const o = [];
      for (const g of segs) {
        if (g[0] === 'L') { o.push(['L', ...M(g[1], g[2]), ...M(g[3], g[4])]); continue; }
        if (g[0] === 'C') { o.push(['C', ...M(g[1], g[2]), ...M(g[3], g[4]), ...M(g[5], g[6]), ...M(g[7], g[8])]); continue; }
        const A = arcParams(g); if (!A) { o.push(['L', ...M(g[1], g[2]), ...M(g[3], g[4])]); continue; }
        const phi = g[7] * Math.PI / 180;
        if (simil) { o.push(['A', ...M(g[1], g[2]), ...M(g[3], g[4]), A.rx * k, A.ry * k, Math.atan2(b * Math.cos(phi) + d * Math.sin(phi), a * Math.cos(phi) + c * Math.sin(phi)) * 180 / Math.PI, g[8], det < 0 ? 1 - g[9] : g[9]]); continue; }
        const n = Math.ceil(Math.abs(A.dt) / (Math.PI / 4)), h = A.dt / n, q = 4 / 3 * Math.tan(h / 4), dv = t => [-A.rx * Math.sin(t) * Math.cos(phi) - A.ry * Math.cos(t) * Math.sin(phi), -A.rx * Math.sin(t) * Math.sin(phi) + A.ry * Math.cos(t) * Math.cos(phi)];
        for (let j = 0; j < n; j++) { const t0 = A.t1 + j * h, t1 = t0 + h, p = A.at(t0), r = A.at(t1), u = dv(t0), v = dv(t1); o.push(['C', ...M(...p), ...M(p[0] + q * u[0], p[1] + q * u[1]), ...M(r[0] - q * v[0], r[1] - q * v[1]), ...M(...r)]); }
      }
      o.closed = segs.closed; return o; });
    all.push({ ...s, subs, w: s.stroke ? s.stroke * k : 0 });
    for (const q of subs) for (const g of q) for (let i = 1; i < (g[0] === 'A' ? 5 : g.length); i += 2) { box = box || [1 / 0, 1 / 0, -1 / 0, -1 / 0]; box = [Math.min(box[0], g[i]), Math.min(box[1], g[i + 1]), Math.max(box[2], g[i]), Math.max(box[3], g[i + 1])]; }
  }
  if (!all.length || !box) throw fail('eEmpty');
  const unit = Math.max(box[2] - box[0], box[3] - box[1]) / 24 || 1, k = 1e5 / unit, C = CL(), fl = sub => flatten([sub], { maxAngle: Math.PI / 36, nBez: 20 })[0];
  const line = sub => { const pts = [[sub[0][1], sub[0][2]]]; for (const g of sub) { if (g[0] === 'L') pts.push([g[3], g[4]]); else { const r = flatten([[g, ['L', g[0] === 'C' ? g[7] : g[3], g[0] === 'C' ? g[8] : g[4], g[1], g[2]]]], { maxAngle: Math.PI / 36, nBez: 20 })[0]; if (r) { const i0 = r.findIndex(p => Math.hypot(p[0] - g[1], p[1] - g[2]) < 1e-6 * unit); for (let i = 1; i < r.length; i++) pts.push(r[(i0 + i) % r.length]); } } } return pts; };
  const pieces = all.map(s => {
    let rs = s.fill ? boolean('ctUnion', s.subs.map(fl).filter(Boolean), null, k, s.evenodd) : [];
    if (s.w) { const o = new C.ClipperOffset(4, k * unit * 2e-3), out = new C.Paths(), J = s.join === 'round' ? 'jtRound' : s.join === 'bevel' ? 'jtSquare' : 'jtMiter';
      for (const q of s.subs) o.AddPaths(toI([line(q)], k), C.JoinType[J], q.closed ? C.EndType.etClosedLine : s.cap === 'round' ? C.EndType.etOpenRound : s.cap === 'square' ? C.EndType.etOpenSquare : C.EndType.etOpenButt);
      o.Execute(out, s.w / 2 * k); rs = boolean('ctUnion', rs.concat(fromI(out, k)), null, k); }
    return rs; });
  const merged = boolean('ctUnion', [].concat(...pieces), null, k), A0 = areaEO(merged);
  if (!merged.length || A0 < 1e-3 * unit * unit) throw fail('eEmpty');
  // keep the original curves when plain filling them gives the same shape
  if (all.every(s => !s.w && s.fill)) {
    const raw = [].concat(...all.map(s => s.subs)), nz = boolean('ctUnion', raw.map(fl).filter(Boolean), null, k);
    if (Math.abs(areaEO(nz) - A0) < 2e-3 * unit * unit) return raw.map(segs => 'M' + f4(segs[0][1]) + ' ' + f4(segs[0][2]) + segs.map(g => g[0] === 'A' ? 'A' + [g[5], g[6], g[7]].map(f4).join(' ') + ' ' + g[8] + ' ' + g[9] + ' ' + f4(g[3]) + ' ' + f4(g[4]) : g[0] + g.slice(3).map(f4).join(' ')).join('') + 'Z').join('');
  }
  return polyD(merged);
}
// smallest distance between two sets of contours, 0 when they overlap
function ringsDist(A, B, stop) {
  const a = bboxOf(A), b = bboxOf(B), g = Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1); if (g > stop) return g;
  if (B.some(r => insideEvenOdd(r[0], A)) || A.some(r => insideEvenOdd(r[0], B))) return 0;
  let m = Infinity; const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (const r of A) r.forEach((p, i) => { const p2 = r[(i + 1) % r.length]; for (const s of B) s.forEach((q, j) => { const q2 = s[(j + 1) % s.length];
    if (o(p, p2, q) * o(p, p2, q2) < 0 && o(q, q2, p) * o(q, q2, p2) < 0) m = 0; else m = Math.min(m, segD2(p, q, q2), segD2(q, p, p2)); }); });
  return Math.sqrt(m);
}
// placed icons -> contours ready for solids: overlapping icons are merged, anything past the edge is trimmed
function solidify(placed, outline) {
  const K = 1e5, EDGE = 0.2, parts = placed.map(p => ({ rings: p.rings || iconContours(p), src: p.exact ? p : null }));
  let inner = null;
  for (const p of parts) if (p.rings.some(r => r.some(q => !pip(q, outline) || outline.some((a, i) => segD2(q, a, outline[(i + 1) % outline.length]) < EDGE * EDGE)))) {
    inner = inner || offset([outline], -EDGE, K); p.rings = detach(boolean('ctIntersection', p.rings, inner, K), 0.002, K); p.src = null; p.trimmed = true;
  }
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    if (!parts[i].rings.length || !parts[j].rings.length || ringsDist(parts[i].rings, parts[j].rings, 0.02) >= 0.02) continue;
    parts[i] = { rings: detach(boolean('ctUnion', parts[i].rings.concat(parts[j].rings), null, K), 0.002, K), src: null }; parts.splice(j, 1); i = -1; break;
  }
  const keep = parts.filter(p => p.rings.length);
  return { parts: keep, rings: keep.flatMap(p => p.rings) };
}

function placeIcon(d, side, opt) {
  const an = analyse(d, opt.evenodd), subs = an.subs, bb = an.bb;
  const rot = ((opt.rot || 0) % 4 + 4) % 4, odd = rot % 2 === 1;
  const w = odd ? bb.h : bb.w, h = odd ? bb.w : bb.h;
  const m = 0.5 * Math.max(w, h) + 0.5 * Math.sqrt(w * h);
  let s = Math.min(opt.size / m, opt.maxDim / Math.max(w, h)) * (opt.scale || 1);
  const midx = (bb.x0 + bb.x1) / 2, midy = (bb.y0 + bb.y1) / 2;
  const [CX, CY] = opt.center, E = opt.edges, g = opt.gap;
  let cx = CX, cy = CY;
  if (side === 'top') cy = E.top - g - h * s / 2;
  else if (side === 'bottom') cy = E.bottom + g + h * s / 2;
  else if (side === 'left') cx = E.left + g + w * s / 2;
  else cx = E.right - g - w * s / 2;
  // quarter turns clockwise (as seen on the face) about the icon's centre; path y points down
  const tf = (x, y) => {
    let dx = x - midx, dy = y - midy;
    for (let k = 0; k < rot; k++) { const t = dx; dx = -dy; dy = t; }
    return [cx + dx * s, cy - dy * s];
  };
  return { subs, exact: an.exact, clean: an.rings, s, tf, cx, cy, w: w * s, h: h * s, side };
}

function iconContours(pl) { return pl.clean.map(r => r.map(([x, y]) => pl.tf(x, y))); }

// DXF LWPOLYLINE vertex lists with exact bulges for circular arcs
function iconLw(pl) {
  const polys = [];
  for (const segs of pl.subs) {
    const v = [];
    const push = (x, y, b) => v.push([...pl.tf(x, y), b || 0]);
    for (const s of segs) {
      if (s[0] === 'L') push(s[1], s[2], 0);
      else if (s[0] === 'C') {
        const [, x0, y0, x1, y1, x2, y2, x3, y3] = s, nB = 24;
        for (let k = 0; k < nB; k++) { const t = k / nB, u = 1 - t;
          push(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3, 0); }
      } else {
        const a = arcParams(s);
        if (!a) { push(s[1], s[2], 0); continue; }
        if (a.circular) {
          const k = Math.max(1, Math.ceil(Math.abs(a.dt) / (Math.PI / 2)));
          for (let j = 0; j < k; j++) { const p = a.at(a.t1 + a.dt * j / k); push(p[0], p[1], Math.tan(-(a.dt / k) / 4)); }
        } else {
          const k = Math.max(8, Math.ceil(Math.abs(a.dt) / (Math.PI / 48)));
          for (let j = 0; j < k; j++) { const p = a.at(a.t1 + a.dt * j / k); push(p[0], p[1], 0); }
        }
      }
    }
    const c = [];
    for (const p of v) { const q = c[c.length - 1]; if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-7) { q[2] = p[2]; continue; } c.push(p); }
    if (c.length > 1 && Math.hypot(c[0][0] - c[c.length - 1][0], c[0][1] - c[c.length - 1][1]) < 1e-7) c.pop();
    if (c.length >= 2) polys.push(c);
  }
  return polys;
}

// ---------------- polygons ----------------
function area(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; }
// note: area>0 => CCW (y up)
function pip(pt, poly) {
  let c = false; const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function nest(polys) {
  const ip = polys.map(p => p[0]);                          // contours never touch, so any contour point tells what surrounds it
  const depth = polys.map((_, i) => polys.reduce((d, q, j) => d + (j !== i && pip(ip[i], q) ? 1 : 0), 0));
  const groups = [];
  polys.forEach((_, i) => { if (depth[i] % 2 === 0) groups.push({ outer: i, holes: [] }); });
  polys.forEach((_, i) => {
    if (depth[i] % 2 === 1) {
      // parent = containing contour with depth one less
      const g = groups.find(g => depth[g.outer] === depth[i] - 1 && pip(ip[i], polys[g.outer]));
      if (g) g.holes.push(i);
    }
  });
  return { groups, depth };
}
function insideEvenOdd(pt, polys) { let c = 0; for (const p of polys) if (pip(pt, p)) c++; return c % 2 === 1; }

// ---------------- triangulation (constrained Delaunay; uses every contour vertex, so no T-junctions) ----------------
// loops: arrays of indices into pts; the filled region follows the even-odd rule
function triangulate(pts, loops) {
  const { Delaunator, Constrainautor } = (typeof globalThis !== 'undefined' ? globalThis : root).GeoLib;
  const ids = [].concat(...loops); if (!ids.length) return [];
  const b = bboxOf([ids.map(i => pts[i])]), m = 2 * Math.max(b.w, b.h) + 1, n = ids.length, xy = new Float64Array(2 * n + 8);
  ids.forEach((i, k) => { xy[2 * k] = pts[i][0]; xy[2 * k + 1] = pts[i][1]; });
  xy.set([b.x0 - m, b.y0 - m * 1.1, b.x1 + m * 1.2, b.y0 - m, b.x1 + m, b.y1 + m * 1.3, b.x0 - m * 1.4, b.y1 + m], 2 * n);   // frame, so no contour point is on the hull
  const del = new Delaunator(xy), con = new Constrainautor(del), wall = new Set(), N = n + 4; let o = 0;
  for (const l of loops) { for (let k = 0; k < l.length; k++) { const p = o + k, q = o + (k + 1) % l.length; con.constrainOne(p, q); wall.add(p < q ? p * N + q : q * N + p); } o += l.length; }
  const T = del.triangles, H = del.halfedges, side = new Int8Array(T.length / 3).fill(-1), st = [];
  for (let e = 0; e < H.length; e++) if (H[e] < 0 && side[(e / 3) | 0] < 0) { side[(e / 3) | 0] = 0; st.push((e / 3) | 0); }
  while (st.length) { const t = st.pop(); for (let k = 0; k < 3; k++) { const e = 3 * t + k, h = H[e]; if (h < 0) continue; const u = (h / 3) | 0; if (side[u] >= 0) continue;
    const p = T[e], q = T[3 * t + (k + 1) % 3]; side[u] = side[t] ^ (wall.has(p < q ? p * N + q : q * N + p) ? 1 : 0); st.push(u); } }
  const out = []; for (let t = 0; t < side.length; t++) if (side[t]) out.push([ids[T[3 * t]], ids[T[3 * t + 1]], ids[T[3 * t + 2]]]);
  return out;
}

// ---------------- mesh building ----------------
class Mesh {
  constructor() { this.V = []; this.T = []; }
  v(x, y, z) { this.V.push([x, y, z]); return this.V.length - 1; }
  tri(a, b, c, n) {
    const A = this.V[a], B = this.V[b], C = this.V[c];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * n[0] + ny * n[1] + nz * n[2] < 0) this.T.push([a, c, b]); else this.T.push([a, b, c]);
  }
}

// base: {V: Float32Array (xyz), T: Uint16Array, L: Uint16Array (outline loop indices on the flat face)}
// faceZ: z of the flat outer face; outward = -z.  contoursDxf: icon rings in DXF frame.
function buildMeshes(base, contoursDxf, mode, depth, faceZ) {
  const toS = ([x, y]) => [x, -y];                         // DXF -> STEP xy
  const rings = contoursDxf.map(r => r.map(toS));
  const lvl = nest(rings).depth, inward = rings.map((r, i) => (area(r) > 0) === (lvl[i] % 2 === 0) ? 1 : -1);   // +1: icon lies left of the contour
  const plate = new Mesh();
  const nb = base.V.length / 3;
  for (let i = 0; i < nb; i++) plate.v(base.V[3 * i], base.V[3 * i + 1], base.V[3 * i + 2]);
  for (let i = 0; i < base.T.length; i += 3) plate.T.push([base.T[i], base.T[i + 1], base.T[i + 2]]);
  const outlineIdx = Array.from(base.L);
  const down = [0, 0, -1], up = [0, 0, 1];
  const z0 = faceZ;
  const cut = mode === 'engrave' || mode === 'inlay';
  const zIn = z0 + depth;

  // plate outer face
  const facePts = [], faceIds = [];
  outlineIdx.forEach(i => { facePts.push([plate.V[i][0], plate.V[i][1]]); faceIds.push(i); });
  const outerLocal = outlineIdx.map((_, k) => k);
  let topRing = [], botRing = [];
  if (cut) {
    rings.forEach(r => {
      topRing.push(r.map(([x, y]) => { facePts.push([x, y]); const id = plate.v(x, y, z0); faceIds.push(id); return facePts.length - 1; }));
      botRing.push(r.map(([x, y]) => plate.v(x, y, zIn)));
    });
    for (const t of triangulate(facePts, [outerLocal].concat(topRing)))
      plate.tri(faceIds[t[0]], faceIds[t[1]], faceIds[t[2]], down);
    // cavity floor (icon region)
    const ipts = [], iids = [];
    const loc = botRing.map(r => r.map(id => { ipts.push([plate.V[id][0], plate.V[id][1]]); iids.push(id); return ipts.length - 1; }));
    for (const t of triangulate(ipts, loc))
      plate.tri(iids[t[0]], iids[t[1]], iids[t[2]], down);
    // walls: normal points into the icon region (the cavity)
    rings.forEach((r, ri) => {
      const T = topRing[ri].map(k => faceIds[k]), B = botRing[ri];
      for (let k = 0; k < r.length; k++) {
        const k2 = (k + 1) % r.length, a = r[k], b = r[k2];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-9) continue;
        const s = inward[ri] / l, n = [-(b[1] - a[1]) * s, (b[0] - a[0]) * s, 0];
        plate.tri(T[k], T[k2], B[k2], n); plate.tri(T[k], B[k2], B[k], n);
      }
    });
  } else {
    for (const t of triangulate(facePts, [outerLocal])) plate.tri(faceIds[t[0]], faceIds[t[1]], faceIds[t[2]], down);
  }

  let icons = null;
  if (mode === 'inlay' || mode === 'raise') {
    icons = new Mesh();
    const zTop = mode === 'inlay' ? z0 : z0 - depth;            // outer side (more negative z)
    const zBot = mode === 'inlay' ? zIn : z0 + 0.02;              // inner side, raised parts sink 0.02 mm into the plate
    const tops = [], bots = [], pts = [];
    rings.forEach(r => { tops.push(r.map(([x, y]) => icons.v(x, y, zTop))); bots.push(r.map(([x, y]) => icons.v(x, y, zBot))); });
    const flatIdx = [], tid = [], bid = [];
    rings.forEach((r, ri) => flatIdx.push(r.map((p, k) => { pts.push(p); tid.push(tops[ri][k]); bid.push(bots[ri][k]); return pts.length - 1; })));
    for (const t of triangulate(pts, flatIdx)) {
      icons.tri(tid[t[0]], tid[t[1]], tid[t[2]], down); icons.tri(bid[t[0]], bid[t[1]], bid[t[2]], up);
    }
    rings.forEach((r, ri) => {
      for (let k = 0; k < r.length; k++) {
        const k2 = (k + 1) % r.length, a = r[k], b = r[k2];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-9) continue;
        const s = -inward[ri] / l, n = [-(b[1] - a[1]) * s, (b[0] - a[0]) * s, 0];   // outward from the solid
        icons.tri(tops[ri][k], tops[ri][k2], bots[ri][k2], n); icons.tri(tops[ri][k], bots[ri][k2], bots[ri][k], n);
      }
    });
  }
  return { plate, icons };
}

// ---------------- writers ----------------
function fmt(x) { return (Math.round(x * 1e5) / 1e5).toString(); }
// objs: [{name, mesh, color:'#RRGGBB', extruder:1|2}] -> one build item.
// Several meshes become ONE object assembled from components (one body, several parts in the slicer).
// Colour: core-spec basematerials (displaycolor) + per-triangle MMU paint for Prusa/Bambu/Orca.
const PAINT = { 1: '4', 2: '8', 3: '0C', 4: '1C' };
const xmlT = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function model3mf(objs, name, cr) {
  const hex = c => (c || '#808080').replace(/^#?([0-9a-f]{6}).*$/i, '#$1').toUpperCase() + 'FF';
  const parts = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">\n<metadata name="Application">Styrbar ikony</metadata>\n<metadata name="Title">' + (name || 'styrbar') + '</metadata>\n' + (cr ? `<metadata name="Designer">${xmlT(cr.author)}</metadata>\n<metadata name="Description">${xmlT(cr.note)}</metadata>\n<metadata name="LicenseTerms">${xmlT(cr.license)}</metadata>\n` : '') + '<resources>\n<basematerials id="1">\n'];
  objs.forEach(o => parts.push(`<base name="${o.name}" displaycolor="${hex(o.color)}"/>\n`));
  parts.push('</basematerials>\n');
  objs.forEach((o, k) => {
    const id = k + 2, ex = o.extruder || k + 1;
    const paint = ex > 1 ? ` paint_color="${PAINT[ex]}" slic3rpe:mmu_segmentation="${PAINT[ex]}"` : '';
    parts.push(`<object id="${id}" name="${o.name}" type="model" pid="1" pindex="${k}"><mesh><vertices>\n`);
    let s = '';
    for (const [x, y, z] of o.mesh.V) s += `<vertex x="${fmt(x)}" y="${fmt(y)}" z="${fmt(z)}"/>\n`;
    parts.push(s, '</vertices><triangles>\n'); s = '';
    for (const [a, b, c] of o.mesh.T) s += `<triangle v1="${a}" v2="${b}" v3="${c}"${paint}/>\n`;
    parts.push(s, '</triangles></mesh></object>\n');
  });
  let top = 2;
  if (objs.length > 1) {
    top = objs.length + 2;
    parts.push(`<object id="${top}" name="${name || 'styrbar'}" type="model"><components>\n`);
    objs.forEach((_, k) => parts.push(`<component objectid="${k + 2}"/>\n`));
    parts.push('</components></object>\n');
  }
  parts.push(`</resources>\n<build>\n<item objectid="${top}"/>\n</build>\n</model>\n`);
  return parts.join('');
}
function make3mf(objs, name, cr) {
  const ct = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  return zip([{ name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rels }, { name: '3D/3dmodel.model', data: model3mf(objs, name, cr) }], true);
}
function stl(mesh, name) {
  const n = mesh.T.length, buf = new ArrayBuffer(84 + 50 * n), dv = new DataView(buf);
  const hdr = ('binary STL ' + (name || '')).slice(0, 79);
  for (let i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i) & 127);
  dv.setUint32(80, n, true); let o = 84;
  for (const [a, b, c] of mesh.T) {
    const A = mesh.V[a], B = mesh.V[b], C = mesh.V[c];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    for (const v of [nx / l, ny / l, nz / l, ...A, ...B, ...C]) { dv.setFloat32(o, v, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Uint8Array(buf);
}
// ---------------- STEP AP214, exact B-rep ----------------
// The plate is the original CAD solid (template from pipeline/step_template.py). Icons are cut into its outer face
// as real pockets: lines give planes, arcs cylinders, other curves extruded surfaces.
const n9 = v => { let s = v.toFixed(9).replace(/0+$/, ''); return s === '-0.' ? '0.' : s; };
// contour of an icon as curve segments in the STEP xy plane (y = -face y)
function curveRings(part) {
  if (!part.src) return part.rings.map(r => r.map((p, i) => { const q = r[(i + 1) % r.length]; return { t: 'L', a: [p[0], -p[1]], b: [q[0], -q[1]] }; }));
  const pl = part.src, T = (x, y) => { const p = pl.tf(x, y); return [p[0], -p[1]]; };
  return pl.subs.map(segs => {
    let out = [];
    for (const s of segs) {
      if (s[0] === 'L') out.push({ t: 'L', a: T(s[1], s[2]), b: T(s[3], s[4]) });
      else if (s[0] === 'C') { const c = { t: 'C', a: T(s[1], s[2]), p: T(s[3], s[4]), q: T(s[5], s[6]), b: T(s[7], s[8]) }; out.push(c); }
      else {
        const A = arcParams(s); if (!A) { out.push({ t: 'L', a: T(s[1], s[2]), b: T(s[3], s[4]) }); continue; }
        const c = T(A.cx, A.cy), a = T(s[1], s[2]), b = T(s[3], s[4]), e = A.at(A.t1 + Math.sign(A.dt) * 1e-3), m = T(e[0], e[1]);
        const ccw = (a[0] - c[0]) * (m[1] - c[1]) - (a[1] - c[1]) * (m[0] - c[0]) > 0, phi = s[7] * Math.PI / 180;
        const big = A.rx >= A.ry, ax = T(A.cx + (big ? Math.cos(phi) : -Math.sin(phi)), A.cy + (big ? Math.sin(phi) : Math.cos(phi)));
        out.push({ t: A.circular ? 'A' : 'E', a, b, c, r: Math.max(A.rx, A.ry) * pl.s, r2: Math.min(A.rx, A.ry) * pl.s, ccw, ax: [(ax[0] - c[0]) / pl.s, (ax[1] - c[1]) / pl.s] });
      }
    }
    out = out.filter(s => Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1]) > 1e-5);
    out.forEach((s, i) => { s.b = out[(i + 1) % out.length].a; });
    return out;
  });
}
const flipSeg = s => ({ ...s, a: s.b, b: s.a, ...(s.t === 'C' ? { p: s.q, q: s.p } : {}), ...(s.ccw === undefined ? {} : { ccw: !s.ccw }) });
// tpl: template text; o: {center (face frame), turns, faceZ, depth, mode, parts, name, colPlate, colIcons}
function stepExact(tpl, o) {
  const lines = tpl.split('\n'), [first, solid, ctx] = lines[0].slice(1).split(' ').map(Number), [cX, cY] = o.center;
  let id = first - 1; const out = []; const add = s => { out.push('#' + (++id) + '=' + s + ';'); return id; };
  const pt = (x, y, z) => add(`CARTESIAN_POINT('',(${n9(x)},${n9(y)},${n9(z)}))`), dir = (x, y, z) => add(`DIRECTION('',(${n9(x)},${n9(y)},${n9(z)}))`);
  const ax = (p, z, x) => add(`AXIS2_PLACEMENT_3D('',#${pt(...p)},#${dir(...z)},#${dir(...x)})`);
  const plane = (p, z, x) => add(`PLANE('',#${ax(p, z, x)})`);
  const UP = [0, 0, 1], X = [1, 0, 0];
  const bounds = [], faces = [], solids = [];
  const zF = o.faceZ, cut = o.mode !== 'raise';
  const curve = (s, z) => {
    if (s.t === 'L') { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); return add(`LINE('',#${pt(...s.a, z)},#${add(`VECTOR('',#${dir((s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l, 0)},1.)`)})`); }
    if (s.t === 'C') return add(`B_SPLINE_CURVE_WITH_KNOTS('',3,(${[s.a, s.p, s.q, s.b].map(p => '#' + pt(...p, z)).join(',')}),.UNSPECIFIED.,.F.,.F.,(4,4),(0.,1.),.UNSPECIFIED.)`);
    if (s.t === 'A') return add(`CIRCLE('',#${ax([...s.c, z], UP, X)},${n9(s.r)})`);
    return add(`ELLIPSE('',#${ax([...s.c, z], UP, [...s.ax, 0])},${n9(s.r)},${n9(s.r2)})`);
  };
  const oe = (e, f) => add(`ORIENTED_EDGE('',*,*,#${e},${f ? '.T.' : '.F.'})`);
  const loop = es => add(`EDGE_LOOP('',(${es.map(([e, f]) => '#' + oe(e, f)).join(',')}))`);
  const rev = es => es.slice().reverse().map(([e, f]) => [e, !f]);
  const face = (ls, srf, sense) => add(`ADVANCED_FACE('',(${ls.map((l, i) => '#' + add(`${i ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',#${loop(l)},.T.)`)).join(',')}),#${srf},${sense ? '.T.' : '.F.'})`);
  // prism over a group [outer, ...holes] between z0 < z1. pocket: same faces turned inside out, open at z0
  const prism = (rings, z0, z1, pocket) => {
    const fs = [], lo = [], hi = [];
    for (const segs of rings) {
      const vp = z => segs.map(s => add(`VERTEX_POINT('',#${pt(...s.a, z)})`)), V0 = vp(z0), V1 = vp(z1), n = segs.length;
      const ec = (V, z) => segs.map((s, k) => add(`EDGE_CURVE('',#${V[k]},#${V[(k + 1) % n]},#${curve(s, z)},${s.ccw === false ? '.F.' : '.T.'})`)), E0 = ec(V0, z0), E1 = ec(V1, z1);
      const U = segs.map((s, k) => add(`EDGE_CURVE('',#${V0[k]},#${V1[k]},#${add(`LINE('',#${pt(...s.a, z0)},#${add(`VECTOR('',#${dir(0, 0, 1)},1.)`)})`)},.T.)`));
      segs.forEach((s, k) => {
        const l = [[E0[k], true], [U[(k + 1) % n], true], [E1[k], false], [U[k], false]]; let srf, sense = true;
        if (s.t === 'L') { const d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); srf = plane([...s.a, z0], [(s.b[1] - s.a[1]) / d, -(s.b[0] - s.a[0]) / d, 0], UP); }
        else if (s.t === 'A') { srf = add(`CYLINDRICAL_SURFACE('',#${ax([...s.c, z0], UP, X)},${n9(s.r)})`); sense = s.ccw; }
        else { srf = add(`SURFACE_OF_LINEAR_EXTRUSION('',#${curve(s, z0)},#${add(`VECTOR('',#${dir(0, 0, 1)},1.)`)})`); if (s.t === 'E') sense = s.ccw; }
        fs.push(pocket ? face([rev(l)], srf, !sense) : face([l], srf, sense));
      });
      lo.push(E0.map(e => [e, true])); hi.push(E1.map(e => [e, true]));
    }
    fs.push(pocket ? face(hi.map(rev), plane([0, 0, z1], UP, X), false) : face(hi, plane([0, 0, z1], UP, X), true));
    if (!pocket) fs.push(face(lo.map(rev), plane([0, 0, z0], UP, X), false));
    return { fs, lo };
  };
  for (const part of o.parts) {
    const poly = part.rings.map(r => r.map(([x, y]) => [x, -y])), cr = curveRings(part), { groups, depth } = nest(poly);
    const orient = (i, ccw) => (area(poly[i]) > 0) === ccw ? cr[i] : cr[i].slice().reverse().map(flipSeg);
    const rim = {};                                       // contour index -> its edges on the outer face
    for (const g of groups) {
      const rs = [orient(g.outer, true), ...g.holes.map(h => orient(h, false))];
      if (cut) { const p = prism(rs, zF, zF + o.depth, true); faces.push(...p.fs); [g.outer, ...g.holes].forEach((i, k) => { rim[i] = p.lo[k]; }); }
      if (o.mode !== 'engrave') { const p = cut ? prism(rs, zF, zF + o.depth, false) : prism(rs, zF - o.depth, zF, false); solids.push(add(`MANIFOLD_SOLID_BREP('icon',#${add(`CLOSED_SHELL('',(${p.fs.map(f => '#' + f).join(',')}))`)})`)); }
    }
    if (cut) {
      const within = i => groups.map(g => g.outer).filter(k => k !== i && depth[k] === depth[i] + 1 && pip(poly[k][0], poly[i]));
      groups.forEach(g => { if (depth[g.outer] === 0) bounds.push(rim[g.outer]); g.holes.forEach(h => faces.push(face([rim[h], ...within(h).map(k => rim[k])], plane([0, 0, zF], UP, X), false))); });
    }
  }
  const bIds = bounds.map(l => add(`FACE_BOUND('',#${loop(l)},.T.)`));
  const rgb = c => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c); return [1, 2, 3].map(i => n9(parseInt(m[i], 16) / 255)).join(','); };
  const style = (c, items) => { const s = add(`PRESENTATION_STYLE_ASSIGNMENT((#${add(`SURFACE_STYLE_USAGE(.BOTH.,#${add(`SURFACE_SIDE_STYLE('',(#${add(`SURFACE_STYLE_FILL_AREA(#${add(`FILL_AREA_STYLE('',(#${add(`FILL_AREA_STYLE_COLOUR('',#${add(`COLOUR_RGB('',${rgb(c)})`)})`)}))`)})`)}))`)})`)}))`); return items.map(i => add(`STYLED_ITEM('',(#${s}),#${i})`)); };
  const st = [...style(o.colPlate, [solid]), ...(solids.length ? style(o.colIcons, solids) : [])];
  add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${st.map(i => '#' + i).join(',')}),#${ctx})`);
  const ext = a => a.map(i => ',#' + i).join(''), nm = String(o.name).replace(/[^\w\- ]/g, '_');
  const q = ((o.turns % 4) + 4) % 4;
  const body = lines.slice(1).map(l => {
    const e = l.indexOf('='), i = l.slice(0, e), b = l.slice(e + 1);
    if (b[1] === ' ' && (b[0] === 'P' || b[0] === 'D')) {
      let [x, y, z] = b.slice(2).split(' ').map(Number); const P = b[0] === 'P', ox = P ? cX : 0, oy = P ? cY : 0;
      let u = x - ox, v = -y - oy; for (let k = 0; k < q; k++) [u, v] = [v, -u];
      return `#${i}=${P ? 'CARTESIAN_POINT' : 'DIRECTION'}('',(${n9(u + ox)},${n9(-(v + oy))},${n9(z)}));`;
    }
    return '#' + i + '=' + b.replace('@BOUNDS', ext(bIds)).replace('@FACES', ext(faces)).replace('@ITEMS', ext(solids)).replace(/^PRODUCT\('[^']*','[^']*'/, `PRODUCT('${nm}','${nm}'`) + ';';
  });
  return ['ISO-10303-21;', 'HEADER;', `FILE_DESCRIPTION(('${nm}'${o.credit ? `,'${o.credit.note}','${o.credit.license}'` : ''}),'2;1');`, `FILE_NAME('${nm}.step','${new Date().toISOString().slice(0, 19)}',('${o.credit ? o.credit.author : ''}'),(''),'Switch Plate Icons','Switch Plate Icons','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 3 1 1 }'));", 'ENDSEC;', 'DATA;', ...body, ...out, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
}
function dxfWithIcons(orig, polys) {
  let t = orig.replace(/\r\n/g, '\n');
  const layer = '0\nLAYER\n5\n51\n100\nAcDbSymbolTableRecord\n100\nAcDbLayerTableRecord\n2\nIKONY\n70\n0\n62\n1\n6\nCONTINUOUS\n';
  const li = t.indexOf('2\nLAYER\n'); const le = t.indexOf('0\nENDTAB', li);
  t = t.slice(0, le) + layer + t.slice(le);
  let h = 0x400; const ents = [];
  for (const p of polys) {
    let e = `0\nLWPOLYLINE\n5\n${(h++).toString(16).toUpperCase()}\n100\nAcDbEntity\n8\nIKONY\n100\nAcDbPolyline\n90\n${p.length}\n70\n1\n`;
    for (const [x, y, b] of p) { e += `10\n${x.toFixed(6)}\n20\n${y.toFixed(6)}\n`; if (Math.abs(b) > 1e-12) e += `42\n${b.toFixed(9)}\n`; }
    ents.push(e);
  }
  const es = t.indexOf('2\nENTITIES\n'); const ee = t.indexOf('0\nENDSEC', es);
  return t.slice(0, ee) + ents.join('') + t.slice(ee);
}
// ---------------- zip (store) ----------------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(); const chunks = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true);
    lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csz = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, csz, true); end.setUint32(16, off, true);
  const all = chunks.concat(central, [new Uint8Array(end.buffer)]);
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0)); let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}

const Geo = { parsePath, flatten, placeIcon, iconContours, iconLw, bboxOf, area, pip, nest, insideEvenOdd, triangulate, buildMeshes, make3mf, stl, stepExact, analyse, solidify, importShapes, ringsDist, touches, arcParams, dxfWithIcons, zip, crc32, cleanRing, Mesh };
if (typeof module !== 'undefined') module.exports = Geo; else root.Geo = Geo;
})(typeof window !== 'undefined' ? window : this);
