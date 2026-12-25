/* Synthetic geometry only. Runs in Node and inside the review screen. */
(function (root) { const G = root.G || require('./geometry.js'); const T = [];
const t = (n, f) => T.push({ n, f }), rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]], room = (p, o = {}) => ({ poly: p, height: 2800, doors: [], windows: [], columns: [], zones: [], ...o }), it = (id, x, y, w, d, r = 0, o = {}) => ({ id, name: id, x, y, w, d, r, seats: 0, ...o });
t('خط 500 بكسل = 5 م يعطي 10 مم لكل بكسل', () => G.mmPerPx([100, 100], [400, 500], 5000) === 10);
t('قياس 200 سم يشغل 200 بكسل على المخطط الأصلي', () => 2000 / G.mmPerPx([0, 0], [500, 0], 5000) === 200);
t('التكبير والتحريك لا يغيّران المقاس', () => { const v = { k: .37, x: 40, y: -9 }, a = [1000, 1000], b = [3000, 1000], s = p => [p[0] * v.k + v.x, p[1] * v.k + v.y], i = p => [(p[0] - v.x) / v.k, (p[1] - v.y) / v.k]; return Math.abs(G.dist(i(s(a)), i(s(b))) - 2000) < 1e-6; });
const L = [[0, 0], [6000, 0], [6000, 3000], [3000, 3000], [3000, 5000], [0, 5000]];
t('غرفة حرف L: القطعة داخل الزاوية الناقصة مرفوضة', () => G.check(room(L), it('a', 4500, 4000, 800, 800), []).some(x => x.k === 'room') && !G.check(room(L), it('a', 1500, 4000, 800, 800), []).length);
t('قطعة تعبر الزاوية الداخلية مرفوضة', () => G.check(room(L), it('a', 3000, 3000, 1500, 1500), []).some(x => x.k === 'room'));
t('قطعة مدوّرة 45° تتجاوز الجدار مرفوضة', () => !G.check(room(rect(4000, 4000)), it('a', 500, 2000, 1000, 1000), []).length && G.check(room(rect(4000, 4000)), it('a', 500, 2000, 1000, 1000, 45), []).length === 1);
t('الباب المسدود ينكشف', () => { const R = room(rect(5000, 4000), { doors: [{ edge: 0, off: 500, w: 900, hinge: 'a', swing: 'in' }] }); return G.check(R, it('a', 900, 500, 800, 800), []).some(x => x.k === 'door') && !G.check(R, it('a', 3500, 500, 800, 800), []).length; });
t('تصادم قطعتين ينكشف واللمس مسموح', () => { const R = room(rect(5000, 4000)), b = it('b', 2000, 1000, 1000, 1000); return G.check(R, it('a', 2900, 1000, 1000, 1000), [b]).length === 1 && !G.check(R, it('a', 3000, 1000, 1000, 1000), [b]).length; });
const S = room(rect(6000, 4000), { doors: [{ edge: 3, off: 1500, w: 1000, hinge: 'a', swing: 'out' }] }), seat = it('seat', 5400, 2000, 900, 900, 90, { seats: 1 });
t('ممر الضيافة ينقطع عند الحاجز ونعرف السبب', () => { const w = it('wall', 3000, 1800, 400, 3600), I = [seat, w], f = G.doorPt(S, S.doors[0]); const r = G.routes(S, I, f, 800)[0]; const b = G.blocker(S, I, f, seat, 800); return !r.ok && b && b.id === 'wall' && G.routes(S, [seat], f, 800)[0].ok; });
t('عرض أضيق نقطة محسوب (900 مم ± خلية)', () => { const I = [seat, it('p', 3000, 1550, 400, 3100)], r = G.routes(S, I, G.doorPt(S, S.doors[0]), 700)[0]; return r.r.width >= 700 && r.r.width <= 900; });
t('القطعة المقفلة لا تتحرك في الاقتراحات', () => { const I = [{ ...seat, locked: true }, it('c', 1500, 3400, 700, 700, 0, { seats: 1 })], o = G.arrange(S, I, { from: [G.doorPt(S, S.doors[0])], clr: 800, goal: 'talk', n: 80 }).items[0]; return o.x === seat.x && o.y === seat.y && o.r === seat.r; });
t('نفس المدخلات تعطي نفس الترتيب', () => { const I = [seat, it('c', 1500, 3400, 700, 700, 0, { seats: 1 }), it('t', 3000, 2000, 900, 900)], f = () => JSON.stringify(G.arrange(S, I, { from: [G.doorPt(S, S.doors[0])], clr: 800, goal: 'talk', n: 90 }).items); return f() === f(); });
t('لوحة أعرض من الجدار مرفوضة', () => G.artCheck(room(rect(2000, 3000)), { id: 1, edge: 0, s: 1000, y: 1500, w: 2420, h: 1450 }, []).length === 1);
t('قطعتان 267.13 = 534.26 وقطعتان 344.35 = 688.70 والفرق 154.44', () => { const a = G.sum([{ price: 26713, qty: 2 }]).total, b = G.sum([{ price: 34435, qty: 2 }]).total; return a === 53426 && b === 68870 && b - a === 15444; });
t('أطول مدة تبقى 21 يوم عمل', () => G.maxLead([[7, 10], [null, 21]]).days === 21);
t('السعر المجهول لا يُحسب صفرًا', () => { const s = G.sum([{ price: null, qty: 1 }, { price: 100, qty: 1 }]); return s.total === 100 && s.unknown === 1; });
root.TESTS = () => T.map(x => { let ok = false, e = ''; try { ok = x.f() === true; } catch (q) { e = q.message; } return { name: x.n, ok, e }; });
if (typeof module !== 'undefined' && require.main === module) { const r = root.TESTS(); r.forEach(x => console.log(x.ok ? 'PASS' : 'FAIL', x.name, x.e)); process.exit(r.every(x => x.ok) ? 0 : 1); }
})(typeof self !== 'undefined' ? self : globalThis);
