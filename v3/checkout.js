'use strict';
window.OrderUI = function OrderUI({ $, esc, sar, im, look, mem, keep, toast, setCart, getCart, by, needs, lead }) {
  // Only catalogue references enter the local receipt. No names, plans, notes or user images.
  const key = 'demo-orders-v1';
  const fulfil = {
    home: ['توصيل للمنزل', 'عنوان افتراضي في الرياض، حيّ المثال، منزل ١٢', 'خرج للتوصيل', 'تم التسليم'],
    pickup: ['استلام من المعرض', 'نقطة استلام افتراضية في الرياض', 'جاهز للاستلام', 'تم الاستلام']
  };
  const stages = o => ['تأكيد الطلب', 'تجهيز القطع', ...fulfil[o.mode].slice(2)];
  const dated = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const money = n => `<span class="oc-money"><bdi dir="ltr">${sar(n)}</bdi> ر.س</span>`;
  const total = lines => lines.reduce((n, l) => n + l.price * l.q, 0);
  const count = lines => {
    const n = lines.reduce((n, l) => n + l.q, 0);
    return n === 1 ? 'قطعة واحدة' : n === 2 ? 'قطعتان' : n <= 10 ? `${n} قطع` : `${n} قطعة`;
  };
  const valid = l => l && /^\d+$/.test(l.id) && typeof l.v === 'string' &&
    Number.isSafeInteger(l.q) && l.q > 0 && l.q <= 99 && Number.isSafeInteger(l.price) && l.price > 0;
  const validRecord = o => o && /^AT-\d{6}$/.test(o.id) && Number.isSafeInteger(o.at) && o.at > 0 &&
    o.at < 8640000000000000 && ['home', 'pickup'].includes(o.mode) && Number.isInteger(o.step) && o.step >= 0 && o.step <= 3 &&
    Array.isArray(o.lines) && o.lines.length && o.lines.every(valid) && Number.isSafeInteger(total(o.lines));
  let fallback = null, mode = 'home', snapshot = '';
  function read() {
    const a = fallback ?? mem(key, []);
    return Array.isArray(a) ? a.filter(validRecord) : [];
  }
  function write(orders) {
    keep(key, orders);
    fallback = JSON.stringify(mem(key, [])) === JSON.stringify(orders) ? null : orders;
  }
  const storage = () => fallback ? 'تعذّر حفظ السجل في المتصفح. يبقى متاحًا حتى إعادة تحميل هذه الصفحة.' : 'هذا السجل محفوظ في هذا المتصفح فقط.';
  const notice = 'تجربة فقط. لن نخصم أي مبلغ أو نرسل طلبًا إلى المتجر.';
  const frame = (title, body, back = '#orders', label = 'طلباتي') =>
    `<div class="oc"><a class="oc-back" href="${back}"><span aria-hidden="true">→</span> ${label}</a>
      <header class="oc-head"><p>تجربة الطلب</p><h1>${title}</h1></header>${body}</div>`;
  const empty = (title, text, href, label) => frame(title,
    `<section class="oc-empty"><p>${text}</p><a class="oc-btn" href="${href}">${label}</a></section>`, '#home', 'المتجر');
  function picture(l) {
    const p = by()[l.id];
    if (!p) return '';
    const specific = l.v && p.variants?.find(v => v.n === l.v)?.img;
    if (l.v && !specific) return '';
    return specific || p.img ? im(specific || p.img, '') : '';
  }
  function rows(lines, live) {
    return `<ul class="oc-lines">${lines.map(l => {
      const p = by()[l.id], photo = picture(l);
      return `<li class="oc-line">
        <div class="oc-thumb">${photo || '<span>لا توجد صورة</span>'}</div>
        <div>${p ? `<a href="#p-${l.id}"><bdi>${esc(p.t)}</bdi></a>` : 'قطعة من مجموعة سابقة'}
          ${l.v ? `<p>الرسمة <bdi>${esc(l.v)}</bdi></p>` : ''}
          <p>الكمية ${l.q}${l.q > 1 ? ` × ${money(l.price)}` : ''}</p>
          ${live && p?.lead ? `<p>التجهيز التقديري ${esc(lead(p))}</p>` : ''}</div>
        <strong>${money(l.price * l.q)}</strong>
      </li>`;
    }).join('')}</ul>`;
  }
  function amount(lines, m) {
    return `<div class="oc-amount">
      <div><span>إجمالي القطع</span><span>${count(lines)}</span></div>
      <strong>${money(total(lines))}</strong>
      <p>شامل الضريبة${m === 'home' ? '، قبل الشحن. تكلفة التوصيل غير محسوبة في التجربة.' : '. اخترت الاستلام من المعرض في هذه التجربة.'}</p>
    </div>`;
  }
  function current() {
    const all = getCart(), db = by();
    const active = all.filter(l => !l.later && db[l.id]?.stock === 'in');
    const rest = all.filter(l => l.later || db[l.id]?.stock !== 'in');
    const lines = active.map(l => {
      const p = db[l.id], v = p.variants?.find(x => x.n === l.v);
      return { id: String(l.id), v: v?.n || '', q: l.q, price: p.price };
    });
    return { active, rest, lines, signature: JSON.stringify([lines, active.map(l => l.k), rest.map(l => [l.k, l.q])]) };
  }
  function checkoutHtml() {
    const {active, rest, lines, signature} = current();
    snapshot = signature;
    if (!active.length) return rest.length
      ? empty('لا توجد قطع جاهزة للطلب', 'القطع المؤجلة والنافدة باقية في سلتك.', '#cart', 'العودة للسلة')
      : empty('سلتك فارغة', 'اختر قطعك المفضلة لبدء التجربة.', '#home', 'تصفّح المتجر');
    if (active.some(needs)) return empty('باقي اختيار الرسمة', 'اختر الرسمة لكل قطعة قبل تأكيد الطلب.', '#cart', 'اختيار الرسمة');
    if (!lines.every(valid) || !Number.isSafeInteger(total(lines)))
      return empty('راجع بيانات القطع', 'تعذّر التحقق من الكمية أو السعر. راجع السلة قبل المتابعة.', '#cart', 'راجع السلة');
    return frame('مراجعة الطلب', `<div class="oc-grid" id="oc-check">
      <div>
        <fieldset class="oc-options"><legend>كيف تستلم قطعك؟</legend>
          ${Object.entries(fulfil).map(([k, [name, hint]]) =>
            `<label><input type="radio" name="oc-mode" value="${k}" ${mode === k ? 'checked' : ''}>
            <span><strong>${name}</strong><small>${hint}</small></span></label>`).join('')}
        </fieldset>
        <div class="oc-row"><h2>اختياراتك</h2><a class="oc-link" href="#cart">تعديل السلة</a></div>
        ${rows(lines, true)}
        ${rest.length ? '<p class="oc-note">تركنا القطع المؤجلة أو النافدة في السلة، واستبعدناها من المجموع.</p>' : ''}
      </div>
      <aside class="oc-panel" aria-label="ملخص الطلب">
        <div id="oc-amount" aria-live="polite">${amount(lines, mode)}</div>
        <p class="oc-note">${notice}</p>
        <button type="button" id="oc-confirm" class="oc-btn">تأكيد الطلب التجريبي</button>
        <a class="oc-link" href="#cart">العودة للسلة</a>
      </aside></div>`, '#cart', 'السلة');
  }
  function checkoutMount() {
    const root = $('#oc-check');
    if (!root) return;
    const seen = snapshot, lines = current().lines, confirm = $('#oc-confirm', root);
    let busy = false;
    $('.oc-options', root).onchange = () => {
      mode = $('input:checked', root).value === 'pickup' ? 'pickup' : 'home';
      $('#oc-amount', root).innerHTML = amount(lines, mode);
    };
    confirm.onclick = () => {
      if (busy || !root.isConnected) return;
      busy = true;
      confirm.disabled = true;
      const now = current();
      if (now.signature !== seen || !now.lines.length || now.active.some(needs) || !now.lines.every(valid) || !Number.isSafeInteger(total(now.lines))) {
        toast('تغيّرت سلتك. راجع القطع والمجموع ثم أكّد الطلب.');
        location.hash = '#cart';
        return;
      }
      const all = read();
      let number = 100000 + Math.floor(Math.random() * 900000);
      while (all.some(o => o.id === 'AT-' + number)) number = number === 999999 ? 100000 : number + 1;
      const id = 'AT-' + number;
      write([{ id, at: Date.now(), mode, step: 0, lines: now.lines }, ...all]);
      setCart(now.rest);
      mode = 'home';
      location.hash = '#orders-' + id;
    };
  }
  function historyHtml(all) {
    if (!all.length) return empty('طلباتك التجريبية', 'ما عندك طلبات تجريبية في هذا المتصفح حتى الآن.', '#home', 'تصفّح المتجر');
    return frame('طلباتك التجريبية', `<p class="oc-note">${storage()} ${notice}</p><ul class="oc-history">${all.map(o =>
      `<li><a href="#orders-${o.id}">
        <div class="oc-thumb">${picture(o.lines[0]) || '<span>تفاصيل الطلب</span>'}</div>
        <div><strong><bdi dir="ltr">${o.id}</bdi></strong><p>${dated.format(o.at)} · ${count(o.lines)}</p>
        <p>${stages(o)[o.step]} · ${fulfil[o.mode][0]}</p></div>
        <div>${money(total(o.lines))}<span class="oc-more">عرض الطلب ←</span></div></a></li>`).join('')}</ul>`, '#home', 'المتجر');
  }
  function progress(o) {
    const steps = stages(o);
    return `<h2>تتبّع تجريبي</h2><ol class="oc-steps">${steps.map((s, i) =>
        `<li ${i === o.step ? 'aria-current="step"' : ''} class="${i <= o.step ? 'oc-done' : ''}">
          <span aria-hidden="true">${i < o.step ? '✓' : i + 1}</span>${s}</li>`).join('')}</ol>
      ${o.step < 3 ? `<button id="oc-next" class="oc-btn" type="button">محاكاة المرحلة التالية</button>`
        : '<p class="oc-note">اكتملت المحاكاة. لم يُرسل أي طلب حقيقي.</p>'}
      <a class="oc-link" href="#orders">كل الطلبات التجريبية</a>`;
  }
  function ordersHtml(id) {
    const all = read();
    if (!id) return historyHtml(all);
    const o = all.find(r => r.id === id);
    if (!o) return empty('الطلب غير موجود', 'هذا الطلب غير محفوظ في المتصفح الحالي.', '#orders', 'عرض طلباتي');
    return frame(o.step ? 'تفاصيل طلبك التجريبي' : 'تم تأكيد طلبك التجريبي',
      `<div class="oc-grid"><div>
        <div class="oc-description"><strong>طلب <bdi dir="ltr">${o.id}</bdi></strong><span>${dated.format(o.at)}</span></div>
        <p class="oc-note">${notice} ${storage()}</p>
        <div class="oc-method"><strong>${fulfil[o.mode][0]}</strong><p>${fulfil[o.mode][1]}</p></div>
        <h2>تفاصيل القطع</h2>${rows(o.lines, false)}${amount(o.lines, o.mode)}
        <a class="oc-link" href="#home">متابعة التسوّق</a>
      </div><aside class="oc-panel" id="oc-track" tabindex="-1" aria-live="polite" data-step="${o.step}">${progress(o)}</aside></div>`);
  }
  function ordersMount(id) {
    const root = $('#oc-track');
    if (!root || !id) return;
    root.onclick = e => {
      if (!e.target.closest('#oc-next') || !root.isConnected) return;
      const all = read(), o = all.find(r => r.id === id);
      if (!o) { location.hash = '#orders'; return; }
      if (o.step === Number(root.dataset.step) && o.step < 3) {
        o.step++;
        write(all);
      }
      root.dataset.step = String(o.step);
      root.innerHTML = progress(o);
      root.focus({ preventScroll: true });
    };
  }
  return { checkout: {html: checkoutHtml, mount: checkoutMount}, orders: {html: ordersHtml, mount: ordersMount} };
};
