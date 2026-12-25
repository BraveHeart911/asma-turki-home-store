/* Order, budget, spacing and delivery logic. Pure functions: no DOM, no storage. Money is integer halalas, lengths are millimetres. */
(function (root) {
const C = {};
/* ---------- cart lines: {k, id, v, q, src, later}. src is the design that owns the line; manual lines have none. ---------- */
C.key = () => 'l' + Math.random().toString(36).slice(2, 10);
C.clean = (cart, BY) => (Array.isArray(cart) ? cart : []).filter(l => l && l.q > 0 && (!BY || BY[l.id])).map(l => ({ k: l.k || C.key(), id: String(l.id), v: l.v || '', q: Math.min(99, l.q | 0), src: l.src || '', later: !!l.later, ...(l.hold ? { hold: true } : {}), ...(l.name ? { name: l.name } : {}) }));
C.add = (cart, id, v = '', q = 1) => { const n = cart.map(l => ({ ...l })), l = n.find(x => x.id === id && x.v === v && !x.src && !x.later && !x.hold); l ? l.q += q : n.push({ k: C.key(), id, v, q, src: '', later: false }); return n.filter(x => x.q > 0); };
C.payable = (cart, BY) => cart.reduce((a, l) => { const p = BY[l.id]; return p && p.stock === 'in' && !l.later && Number.isInteger(p.price) ? a + p.price * l.q : a; }, 0);
const sum = (L, f) => { const m = new Map(); for (const x of L) if (f(x)) { const k = x.id + '|' + x.v + '|' + (x.later ? 1 : 0); m.set(k, (m.get(k) || 0) + x.q); } return m; };
/* The cart a design would produce. Applying the same design twice gives the same cart: the design's own lines are replaced, never appended.
   d = {id, name, lines:[{iid, pid, v, qty, state:'buy'|'later'|'owned', from}], adopted:[cart keys this design opened]} */
C.sync = (cart, d) => {
  const next = cart.map(l => ({ ...l })), own = new Map(), back = new Map();
  for (const x of d.lines) { if (x.state === 'owned' || !(x.qty > 0)) continue; const later = x.state === 'later', m = x.from && next.find(l => l.k === x.from);
    if (m && m.v === (x.v || '') && m.id === x.pid && !!m.later === later) { back.set(m.k, (back.get(m.k) || 0) + x.qty); continue; }
    const k = x.pid + '|' + (x.v || '') + '|' + (later ? 1 : 0); const o = own.get(k) || { id: x.pid, v: x.v || '', later, q: 0 }; o.q += x.qty; own.set(k, o); }
  for (const k of d.adopted || []) { const l = next.find(x => x.k === k); if (l) l.q = back.get(k) || 0; }
  for (const l of next) if (l.src === d.id && !(d.adopted || []).includes(l.k)) { const k = l.id + '|' + l.v + '|' + (l.later ? 1 : 0), o = own.get(k); if (o) { l.q = o.q; l.name = d.name; own.delete(k); } else l.q = 0; }
  for (const o of own.values()) next.push({ k: C.key(), id: o.id, v: o.v, q: o.q, src: d.id, later: o.later, name: d.name });
  return next.filter(l => l.q > 0); };
C.diff = (a, b) => { const A = sum(a, () => true), B = sum(b, () => true), out = []; for (const k of new Set([...A.keys(), ...B.keys()])) { const x = A.get(k) || 0, y = B.get(k) || 0; if (x !== y) { const [id, v, later] = k.split('|'); out.push({ id, v, later: later === '1', from: x, to: y }); } } return out; };
/* ---------- budget: the fewest changes that reach the cap ---------- */
const shape = (a, b) => (Math.abs((a.w || 0) - (b.w || 0)) + Math.abs((a.h || 0) - (b.h || 0))) / 100;
C.like = (p, q) => p.g && p.g === q.g ? 0 : (p.sets || []).some(s => (q.sets || []).includes(s)) ? 6 : p.col && q.col && p.col[0] === q.col[0] ? 10 : p.col && q.col && p.col.some(c => q.col.includes(c)) ? 16 : 40;
C.alts = (p, DB, ok) => DB.filter(q => q.id !== p.id && q.kind === p.kind && q.stock === 'in' && Number.isInteger(q.price) && (!p.w || (q.w && q.h)) && !(q.variants || []).length && (!ok || ok(q))).map(q => ({ q, s: C.like(p, q) + shape(p, q) })).sort((a, b) => a.s - b.s || b.q.price - a.q.price);
C.fit = (items, cap, DB, ok) => { const BY = {}; for (const p of DB) BY[p.id] = p; const L = items.filter(i => BY[i.pid] && BY[i.pid].stock === 'in'), total = L.reduce((a, i) => a + BY[i.pid].price, 0); if (total <= cap) return { ok: true, total, changes: [] };
  const free = L.filter(i => !i.pin), T = new Map(free.map(i => [i.iid, C.alts(BY[i.pid], DB, ok).filter(x => x.q.price < BY[i.pid].price)])), best = [];
  for (const i of free) for (const x of T.get(i.iid)) { const t = total - BY[i.pid].price + x.q.price; if (t <= cap) best.push({ s: x.s, t, c: [{ iid: i.iid, from: i.pid, to: x.q.id }] }); }
  if (!best.length) for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) for (const x of T.get(free[a].iid).slice(0, 30)) for (const y of T.get(free[b].iid).slice(0, 30)) { const t = total - BY[free[a].pid].price - BY[free[b].pid].price + x.q.price + y.q.price; if (t <= cap) best.push({ s: x.s + y.s, t, c: [{ iid: free[a].iid, from: free[a].pid, to: x.q.id }, { iid: free[b].iid, from: free[b].pid, to: y.q.id }] }); }
  const low = i => T.get(i.iid).slice().sort((a, b) => a.q.price - b.q.price)[0];
  if (!best.length) { const c = [], t = free.reduce((s, i) => { const x = low(i); if (x) { c.push({ iid: i.iid, from: i.pid, to: x.q.id }); return s - BY[i.pid].price + x.q.price; } return s; }, total); if (t <= cap && c.length) best.push({ s: 999, t, c }); else return { ok: false, total, changes: [], lowest: t, shortfall: t - cap, pinned: L.filter(i => i.pin).length }; }
  best.sort((a, b) => a.s - b.s || b.t - a.t); const w = best[0]; return { ok: false, total, changes: w.c, next: w.t, save: total - w.t, left: cap - w.t }; };
/* ---------- wall spacing ---------- */
C.hang = o => { const rows = o.rows || 1, cols = Math.ceil(o.n / rows), span = cols * o.w + (cols - 1) * o.gap, high = rows * o.h + (rows - 1) * o.gap, L = o.left || 0, R = o.right || 0, room = o.wall - L - R, x0 = L + (room - span) / 2, bottom = o.cy - high / 2, P = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = x0 + c * (o.w + o.gap), y = bottom + (rows - 1 - r) * (o.h + o.gap); P.push({ n: r * cols + c + 1, x, right: o.wall - x - o.w, bottom: y, top: y + o.h }); }
  return { span, high, x0, marginL: x0, marginR: o.wall - x0 - span, clearL: x0 - L, clearR: o.wall - R - x0 - span, bottom, top: bottom + high, panels: P, fits: span <= room && bottom >= 0 && bottom + high <= o.height, tooWide: span > room, tooHigh: bottom + high > o.height || bottom < 0 }; };
C.printScale = (wall, height, w = 180, h = 170) => { for (const s of [10, 15, 20, 25, 30, 40, 50, 75, 100]) if (wall / s <= w && height / s <= h) return s; return 150; };
/* ---------- working days in Saudi Arabia (Sunday to Thursday); public holidays are not included ---------- */
C.workdays = (from, to) => { let n = 0; const d = new Date(from.getFullYear(), from.getMonth(), from.getDate()), e = new Date(to.getFullYear(), to.getMonth(), to.getDate()); while (d < e && n < 2000) { d.setDate(d.getDate() + 1); if (d.getDay() < 5) n++; } return n; };
/* ---------- delivery route. States: clear (packed size passes this opening straight), clash (cannot pass at any angle), review ---------- */
const sort3 = b => [b.w, b.d, b.h].filter(v => v > 0).sort((x, y) => x - y);
C.segment = (b, seg) => { const s = sort3(b), a = s[0], m = s[1], l = s[2], v = seg.v; const need = seg.need.filter(k => !(v[k] > 0)); if (need.length) return { st: 'review', why: 'missing', need };
  /* with a side unknown, the thinnest side is unknown too, so even a conflict cannot be claimed */
  if (s.length < 3) return { st: 'review', why: 'dims' };
  if (seg.type === 'open') { const x = Math.min(v.w, v.h), y = Math.max(v.w, v.h); if (a > x) return { st: 'clash', slack: x - a, why: 'thin' }; if (a <= x && m <= y) return { st: 'clear', slack: Math.min(x - a, y - m) }; return { st: 'review', why: 'tilt', slack: Math.max(y - m, m <= x ? 0 : x - m) }; }
  if (seg.type === 'turn') { const x = Math.min(v.w, v.w2 || v.w); if (a > x) return { st: 'clash', slack: x - a, why: 'thin' }; return l <= x ? { st: 'clear', slack: x - l } : { st: 'review', why: 'turn', slack: x - l }; }
  if (seg.type === 'cabin') { const c = [v.w, v.d, v.h].sort((x, y) => x - y); if (a > c[0]) return { st: 'clash', slack: c[0] - a, why: 'thin' }; if (l > Math.hypot(...c)) return { st: 'clash', slack: Math.round(Math.hypot(...c) - l), why: 'long' }; return a <= c[0] && m <= c[1] && l <= c[2] ? { st: 'clear', slack: Math.min(c[0] - a, c[1] - m, c[2] - l) } : { st: 'review', why: 'tilt', slack: Math.min(c[1] - m, c[2] - l) }; }
  return { st: 'review' }; };
C.route = (product, packed, segs) => { const known = b => b && sort3(b).length === 3, pack = known(packed), b = pack ? packed : product, R = segs.map(g => { const r = sort3(b).length ? C.segment(b, g) : { st: 'review', why: 'dims' }; return { ...r, id: g.id, st: r.st === 'clear' && !pack ? 'review' : r.st, why: r.st === 'clear' && !pack ? 'packed' : r.why }; });
  const rank = { clash: 0, review: 1, clear: 2 }, lim = R.slice().sort((x, y) => rank[x.st] - rank[y.st] || (x.slack ?? 0) - (y.slack ?? 0))[0]; return { segs: R, limit: lim, pack, st: !R.length ? 'review' : R.some(r => r.st === 'clash') ? 'clash' : R.every(r => r.st === 'clear') ? 'clear' : 'review' }; };
root.Core = C; if (typeof module !== 'undefined') module.exports = C;
})(typeof self !== 'undefined' ? self : globalThis);
