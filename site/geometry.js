/* Pure planning maths. Lengths are millimetres, money is integer halalas. No DOM. */
(function (root) {
const G = {};
const rad = a => a * Math.PI / 180;
/* ---- calibration ---- */
G.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
G.mmPerPx = (p, q, mm) => { const d = G.dist(p, q); return d > 0 && mm > 0 ? mm / d : null; };
/* ---- polygons ---- */
G.corners = o => { const c = Math.cos(rad(o.r || 0)), s = Math.sin(rad(o.r || 0)), w = o.w / 2, d = o.d / 2;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [o.x + x * c - y * s, o.y + x * s + y * c]); };
G.inPoly = (p, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j];
  if ((b > p[1]) !== (d > p[1]) && p[0] < (c - a) * (p[1] - b) / (d - b) + a) r = !r; } return r; };
G.segDist = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
G.edgeDist = (p, P) => { let m = 1e9; for (let i = 0; i < P.length; i++) m = Math.min(m, G.segDist(p, P[i], P[(i + 1) % P.length])); return m; };
G.area = P => Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
G.bbox = P => { const x = P.map(p => p[0]), y = P.map(p => p[1]); return { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) }; };
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segX = (a, b, c, d) => { const p = cross(a, b, c), q = cross(a, b, d), r = cross(c, d, a), s = cross(c, d, b), e = 1; return ((p > e && q < -e) || (p < -e && q > e)) && ((r > e && s < -e) || (r < -e && s > e)); };
/* whole footprint inside the room; touching a wall is allowed (1 mm) */
G.contains = (P, Q) => { for (const q of Q) if (!G.inPoly(q, P) && G.edgeDist(q, P) > 1) return false;
  for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!G.inPoly(m, P) && G.edgeDist(m, P) > 1) return false;
    for (let j = 0; j < P.length; j++) if (segX(a, b, P[j], P[(j + 1) % P.length])) return false; }
  for (const p of P) if (G.inPoly(p, Q) && G.edgeDist(p, Q) > 1) return false; return true; };
/* convex overlap (separating axis); touching is not overlap */
G.overlap = (A, B) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n); if (!l) continue;
  const f = Q => { const v = Q.map(q => (q[0] * n[0] + q[1] * n[1]) / l); return [Math.min(...v), Math.max(...v)]; }; const [x, y] = f(A), [z, w] = f(B); if (y <= z + 1 || w <= x + 1) return false; } return true; };
G.polyGap = (A, B) => { if (G.overlap(A, B)) return 0; let m = 1e9; for (const p of A) m = Math.min(m, G.edgeDist(p, B)); for (const p of B) m = Math.min(m, G.edgeDist(p, A)); return m; };
/* ---- walls and doors ---- */
G.wall = (room, i) => { const P = room.poly, a = P[i], b = P[(i + 1) % P.length], L = G.dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-u[1], u[0]]; const m = [(a[0] + b[0]) / 2 + n[0] * 5, (a[1] + b[1]) / 2 + n[1] * 5]; if (!G.inPoly(m, P)) n = [-n[0], -n[1]]; return { a, b, L, u, n }; };
G.onWall = (room, i, s, off = 0) => { const w = G.wall(room, i); return [w.a[0] + w.u[0] * s + w.n[0] * off, w.a[1] + w.u[1] * s + w.n[1] * off]; };
G.swing = (room, d) => { if (d.swing === 'out' || d.type === 'open') return null; const w = G.wall(room, d.edge), h = d.hinge === 'b' ? d.off + d.w : d.off, s = d.hinge === 'b' ? -1 : 1, P = [G.onWall(room, d.edge, h)];
  for (let k = 0; k <= 6; k++) { const t = rad(k * 15); P.push(G.onWall(room, d.edge, h + s * Math.cos(t) * d.w, Math.sin(t) * d.w)); } return P; };
G.rect = z => G.corners({ x: z.x, y: z.y, w: z.w, d: z.d, r: z.r || 0 });
G.fixed = room => (room.columns || []).map((c, i) => ({ id: 'col' + i, name: 'العمود', poly: G.rect(c) }));
/* reasons an item cannot stand where it is */
G.check = (room, it, others) => { const Q = G.corners(it), out = []; if (!(it.w > 0 && it.d > 0)) return [{ k: 'dims' }];
  if (!G.contains(room.poly, Q)) out.push({ k: 'room' });
  for (const f of G.fixed(room)) if (G.overlap(Q, f.poly)) out.push({ k: 'col', name: f.name });
  for (const d of room.doors || []) { const s = G.swing(room, d); if (s && !it.flat && G.overlap(Q, s)) out.push({ k: 'door' }); }
  for (const z of room.zones || []) if (G.overlap(Q, G.rect(z))) out.push({ k: 'zone' });
  if (!it.flat) for (const o of others) if (o.id !== it.id && !o.flat && G.overlap(Q, G.corners(o))) out.push({ k: 'hit', name: o.name, id: o.id }); return out; };
/* free space from a point, along the room axes */
G.free = (room, p, items) => { const B = [...items.filter(o => !o.flat).map(G.corners), ...G.fixed(room).map(f => f.poly), ...(room.doors || []).map(d => G.swing(room, d)).filter(Boolean), ...(room.zones || []).map(G.rect)];
  const bad = q => !G.inPoly(q, room.poly) || B.some(b => G.inPoly(q, b)); const go = (dx, dy) => { let t = 0; while (t < 20000 && !bad([p[0] + dx * (t + 10), p[1] + dy * (t + 10)])) t += 10; return t; };
  const l = go(-1, 0), r = go(1, 0), u = go(0, -1), d = go(0, 1); return { l, r, u, d, w: l + r, h: u + d }; };
/* free stretch of a wall around s, up to `depth` in front of it */
G.wallGap = (room, i, s, items, depth = 300, floor = true) => { const w = G.wall(room, i); let lo = 0, hi = w.L; const cut = (a, b) => { if (b <= s) lo = Math.max(lo, b); else if (a >= s) hi = Math.min(hi, a); else { lo = hi = s; } };
  for (const d of room.doors || []) if (d.edge === i) cut(d.off, d.off + d.w); if (!floor) for (const d of room.windows || []) if (d.edge === i) cut(d.off, d.off + d.w);
  if (floor) for (const Q of [...items.filter(o => !o.flat).map(G.corners), ...G.fixed(room).map(f => f.poly)]) { const v = Q.map(q => [(q[0] - w.a[0]) * w.u[0] + (q[1] - w.a[1]) * w.u[1], (q[0] - w.a[0]) * w.n[0] + (q[1] - w.a[1]) * w.n[1]]); if (Math.min(...v.map(x => x[1])) < depth && Math.max(...v.map(x => x[1])) > 0) cut(Math.min(...v.map(x => x[0])), Math.max(...v.map(x => x[0]))); }
  return { lo, hi, w: Math.max(0, hi - lo) }; };
/* ---- circulation: grid with true distances to obstacles ---- */
G.grid = (room, items, step = 100) => { const b = G.bbox(room.poly), nx = Math.ceil((b.x1 - b.x0) / step), ny = Math.ceil((b.y1 - b.y0) / step), D = new Float32Array(nx * ny);
  const O = [...items.filter(o => !o.flat).map(G.corners), ...G.fixed(room).map(f => f.poly), ...(room.zones || []).map(G.rect)];
  const N = room.poly.length, W = room.poly.map((a, i) => { const c = room.poly[(i + 1) % N]; return [a, c]; });
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const p = [b.x0 + (x + .5) * step, b.y0 + (y + .5) * step]; let m = -1; if (G.inPoly(p, room.poly)) { m = 1e9; for (const [a, c] of W) m = Math.min(m, G.segDist(p, a, c)); for (const Q of O) { if (G.inPoly(p, Q)) { m = -1; break; } m = Math.min(m, G.edgeDist(p, Q)); } } D[y * nx + x] = m; }
  return { D, nx, ny, step, b }; };
G.cell = (g, p) => [Math.max(0, Math.min(g.nx - 1, Math.floor((p[0] - g.b.x0) / g.step))), Math.max(0, Math.min(g.ny - 1, Math.floor((p[1] - g.b.y0) / g.step)))];
/* widest route: returns path plus its true pinch width. The doorway itself and the last steps to a seat (between it and its coffee table) are not measured. */
G.route = (g, from, to, slack = 550, end = 950) => { const [sx, sy] = G.cell(g, from), [tx, ty] = G.cell(g, to), n = g.nx * g.ny, best = new Float32Array(n).fill(-2), len = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1);
  const pos = i => [g.b.x0 + (i % g.nx + .5) * g.step, g.b.y0 + (Math.floor(i / g.nx) + .5) * g.step];
  const val = i => { const p = pos(i); if (g.D[i] < 0) return -1; return G.dist(p, from) < slack || G.dist(p, to) < end ? Math.max(g.D[i], 1500) : g.D[i]; };
  const s = sy * g.nx + sx, t = ty * g.nx + tx; let S = s; if (g.D[s] < 0) { let m = 1e9; for (let i = 0; i < n; i++) if (g.D[i] >= 0) { const d = G.dist(pos(i), from); if (d < m && d < slack) { m = d; S = i; } } if (m === 1e9) return null; }
  let T = t; if (g.D[t] < 0) { let m = 1e9; for (let i = 0; i < n; i++) if (g.D[i] >= 0) { const d = G.dist(pos(i), to); if (d < m && d < slack) { m = d; T = i; } } if (m === 1e9) return null; }
  const run = min => { len.fill(1e9); prev.fill(-1); len[S] = 0; const B = [[S]]; for (let k = 0; k < B.length; k++) { for (const i of B[k] || []) { if (Math.round(len[i] * 2) < k) continue; if (i === T) return true; const x = i % g.nx, y = (i / g.nx) | 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { if (!a && !c) continue; const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= g.nx || Y >= g.ny) continue; const j = Y * g.nx + X; if (val(j) < min) continue; const L = len[i] + (a && c ? 1.5 : 1); if (L < len[j]) { len[j] = L; prev[j] = i; const q = Math.round(L * 2); (B[q] = B[q] || []).push(j); } } } } return false; };
  let lo = 0, hi = 1500; if (!run(1)) return null; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; run(m) ? lo = m : hi = m; } run(Math.max(1, lo)); const path = []; for (let i = T; i >= 0; i = prev[i]) path.unshift(pos(i)); let pinch = null, m = 1e9; for (const p of path) { const [x, y] = G.cell(g, p), i = y * g.nx + x, v = val(i); if (v < m) { m = v; pinch = p; } }
  return { path, width: Math.round(Math.min(lo, m) * 2 / 10) * 10, pinch, length: len[T] * g.step }; };
/* fast screen used while searching: widest corridor from a source to every cell at once */
G.reach = (g, from, slack = 550) => { const n = g.nx * g.ny, W = new Float32Array(n).fill(-1), B = Array.from({ length: 151 }, () => []), pos = i => [g.b.x0 + (i % g.nx + .5) * g.step, g.b.y0 + (((i / g.nx) | 0) + .5) * g.step], val = i => g.D[i] < 0 ? -1 : G.dist(pos(i), from) < slack ? 1500 : Math.min(1500, g.D[i]); for (let i = 0; i < n; i++) if (g.D[i] >= 0 && G.dist(pos(i), from) < slack * .8) { W[i] = 1500; B[150].push(i); }
  for (let k = 150; k >= 0; k--) while (B[k].length) { const i = B[k].pop(); if (Math.floor(W[i] / 10) !== k) continue; const x = i % g.nx, y = (i / g.nx) | 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= g.nx || Y >= g.ny) continue; const j = Y * g.nx + X, v = Math.min(W[i], val(j)); if (v > W[j]) { W[j] = v; B[Math.floor(v / 10)].push(j); } } } return W; };
G.reachAt = (g, W, to, end = 800) => { const c = G.cell(g, to), R = Math.ceil(end / g.step); let m = 0; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const x = c[0] + a, y = c[1] + b; if (x < 0 || y < 0 || x >= g.nx || y >= g.ny || Math.hypot(a, b) * g.step > end) continue; const v = W[y * g.nx + x]; if (v <= m) continue; let free = true; for (let k = 1; k < 4; k++) if (g.D[Math.round(c[1] + b * k / 4) * g.nx + Math.round(c[0] + a * k / 4)] < 0) { free = false; break; } if (free) m = v; } return m * 2; };
G.front = (o, off = 350) => { const a = rad(o.r || 0); return [o.x - Math.sin(a) * (o.d / 2 + off), o.y + Math.cos(a) * (o.d / 2 + off)]; };
G.doorPt = (room, d) => G.onWall(room, d.edge, d.off + d.w / 2, 150);
/* every seat must be reachable from the source at the chosen width */
G.routes = (room, items, from, clr, step = 100) => { const g = G.grid(room, items, step), out = []; for (const o of items) if (o.seats > 0) { const r = G.route(g, from, G.front(o)); out.push({ id: o.id, name: o.name, seats: o.seats, ok: !!r && r.width >= clr, r }); } return out; };
/* the smallest piece whose absence opens the way */
G.blocker = (room, items, from, target, clr) => { let hit = null; for (const o of items) { if (o.flat || o.id === target.id) continue; const r = G.route(G.grid(room, items.filter(q => q !== o)), from, G.front(target)); if (r && r.width >= clr && (!hit || o.w * o.d < hit.a)) hit = { id: o.id, name: o.name, width: r.width, a: o.w * o.d }; } return hit; };
/* ---- arranging ---- */
G.rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
G.spots = (room, o) => { const S = []; room.poly.forEach((_, i) => { const w = G.wall(room, i), r = Math.round(Math.atan2(w.n[1], w.n[0]) * 180 / Math.PI - 90); for (let s = o.w / 2 + 20; s <= w.L - o.w / 2 - 20 + 1; s += Math.max(150, (w.L - o.w - 40) / 8)) { const p = G.onWall(room, i, s, o.d / 2 + 30); S.push({ x: Math.round(p[0]), y: Math.round(p[1]), r }); } }); const b = G.bbox(room.poly); for (let x = b.x0 + 600; x < b.x1 - 400; x += 500) for (let y = b.y0 + 600; y < b.y1 - 400; y += 500) for (const r of [0, 90, 180, -90]) if (G.inPoly([x, y], room.poly)) S.push({ x, y, r }); return S; };
G.score = (room, items, from, clr, goal, ref) => { let s = 0; for (const o of items) s += G.check(room, o, items).length * 5000; if (s) return s + 1e5; const c = items.filter(o => o.seats > 0), cx = c.reduce((a, o) => a + o.x, 0) / (c.length || 1), cy = c.reduce((a, o) => a + o.y, 0) / (c.length || 1);
  for (const o of c) { const f = G.front(o, 0), v = [f[0] - o.x, f[1] - o.y], t = [cx - o.x, cy - o.y], L = Math.hypot(...v) * Math.hypot(...t) || 1, cos = (v[0] * t[0] + v[1] * t[1]) / L; s += (1 - cos) * (goal === 'talk' ? 900 : 350) + Math.hypot(...t) * (goal === 'talk' ? .5 : goal === 'open' ? -.05 : .1); s += Math.max(0, 300 - G.free(room, G.front(o, 60), items.filter(q => q !== o)).w) * 2; }
  for (const o of items) { if (ref && ref[o.id]) s += Math.min(2500, G.dist([o.x, o.y], [ref[o.id].x, ref[o.id].y])) * .12; if (o.d > 0 && o.kind !== 'table') s += Math.min(800, G.edgeDist([o.x, o.y], room.poly) - Math.min(o.w, o.d) / 2) * (goal === 'open' ? .9 : .35); if (o.kind === 'table' && c.length) s += G.dist([o.x, o.y], [cx, cy]) * .4; }
  if (from && from.length) { const g = G.grid(room, items, 150); for (const f of from) { const W = G.reach(g, f); for (const o of c) { const w = G.reachAt(g, W, G.front(o)); s += w >= clr ? (goal === 'open' ? -Math.min(1200, w) * .25 : 0) : 3000 + clr - w; } } } return s; };
/* deterministic local search. Locked and pinned pieces never move. */
G.arrange = (room, items, opt) => { const R = G.rng(opt.seed || 7), I = items.map(o => ({ ...o })), mov = I.filter(o => !o.locked && !o.pinned && !o.flat && o.movable !== false && o.w > 0 && o.d > 0); const ref = {}; items.forEach(o => ref[o.id] = o); let best = G.score(room, I, opt.from, opt.clr, opt.goal, opt.stay ? ref : null); let used = 0; const lim = opt.n || 420; /* evaluation budget, not a clock: same input, same answer on every device */
  for (let pass = 0; pass < 4; pass++) for (const o of mov) { const keep = { x: o.x, y: o.y, r: o.r }; let win = null; const cand = G.spots(room, o).map(s => ({ s, k: R() })).sort((a, b) => a.k - b.k).map(a => a.s).filter(s => !G.check(room, { ...o, ...s }, I).length).slice(0, 45); for (const s of cand) { Object.assign(o, s); const v = G.score(room, I, opt.from, opt.clr, opt.goal, opt.stay ? ref : null); if (v < best - 1) { best = v; win = s; } if (++used > lim) break; } Object.assign(o, win || keep); if (used > lim) return { items: I, score: best }; }
  return { items: I, score: best }; };
/* ---- wall art ---- */
G.artCheck = (room, a, all) => { const w = G.wall(room, a.edge), out = [], A = [a.s - a.w / 2, a.y - a.h / 2, a.s + a.w / 2, a.y + a.h / 2]; if (A[0] < -1 || A[2] > w.L + 1 || A[1] < -1 || A[3] > room.height + 1) out.push({ k: 'wall' }); const X = (B, k, name) => { if (A[0] < B[2] - 1 && A[2] > B[0] + 1 && A[1] < B[3] - 1 && A[3] > B[1] + 1) out.push({ k, name }); };
  for (const d of room.doors || []) if (d.edge === a.edge) X([d.off, 0, d.off + d.w, d.h || 2100], 'door'); for (const d of room.windows || []) if (d.edge === a.edge) X([d.off, d.sill, d.off + d.w, d.sill + d.h], 'window'); for (const o of all) if (o.id !== a.id && o.edge === a.edge) X([o.s - o.w / 2, o.y - o.h / 2, o.s + o.w / 2, o.y + o.h / 2], 'art', o.name); return out; };
/* ---- money and lead time ---- */
G.sum = lines => { let total = 0, unknown = 0; for (const l of lines) Number.isInteger(l.price) ? total += l.price * l.qty : unknown += l.qty; return { total, unknown }; };
G.sar = h => (h / 100).toLocaleString('en-US', { minimumFractionDigits: h % 100 ? 2 : 0, maximumFractionDigits: 2 });
G.maxLead = L => { let m = null, u = 0; for (const l of L) l && l[1] ? m = Math.max(m || 0, l[1]) : u++; return { days: m, unknown: u }; };
root.G = G; if (typeof module !== 'undefined') module.exports = G;
})(typeof self !== 'undefined' ? self : globalThis);
