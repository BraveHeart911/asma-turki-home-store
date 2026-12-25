'use strict';
/* The room and the shop share product records, prices and photographs. */
window.BaytPicker = function ({root,db,im,look,esc,sar,add,swap,rug,upload,toast}) {
  const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
  const labels={all:'الكل',sofa:'كنب',chair:'كراسي',cushion:'مخدات',table:'طاولات',rug:'الزّل',art:'لوحات',tree:'أشجار',accessory:'تحف',scent:'فواحات'};
  const searchWords={
    sofa:'كنبة اريكة اريكات صوفا كنب couch sofas',chair:'كرسي مقعد مقاعد كراسي chairs',
    cushion:'مخدة مخدات وسادة وسائد خدادية خداديات كوشن pillow pillows cushions',
    table:'طاولة طاولات table', rug:'الزل زل زلية سجاد سجادة بساط carpets rugs',
    art:'لوحة لوحات جدار جدارية رسمة artwork paintings frames',tree:'شجرة اشجار نبات نباتات شجر زرع plants',
    accessory:'اكسسوار اكسسوارات تحف تحفة ديكور ديكورات accessories',scent:'فواحة فواحات معطر معطرات عطر عطور diffuser'
  };
  const translate={green:'اخضر خضراء زيتي',red:'احمر حمراء وردي',gold:'ذهبي ترابي',blue:'ازرق زرقاء',light:'فاتح',dark:'داكن غامق',munich:'ميونخ',amsterdam:'امستردام',milano:'ميلانو',cambridge:'كامبريدج كامبردج',ananbo:'انانبو',horse:'حصان خيل',coffee:'قهوة وسط',side:'جانبية جانبي',console:'كونسول',vase:'مزهرية فازة',olive:'زيتون',lemon:'ليمون',palm:'نخلة',crystal:'كريستال',tropical:'تروبيكال',parrot:'ببغاء',bird:'طير طيور',floral:'ورود',garden:'حديقة'};
  const numberText=v=>String(v).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const norm=v=>numberText(v).toLowerCase().replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\s/،,.()×_–-]+/g,' ').trim();
  const title=p=>window.BaytSalon?.name(p)||p.t||p.name;
  const available=(p,v)=>p.stock==='in'&&!v?.out;
  const products=db().filter(p=>Object.hasOwn(searchWords,p.kind)&&p.kind!=='rug');
  const byId=new Map(products.map(p=>[p.id,p]));
  const names=new Map(products.map(p=>{
    const words=[p.id,title(p),p.name,p.t,p.kind,...(p.sets||[]),...(p.col||[]),...(p.variants||[]).map(v=>v.n)].join(' ').toLowerCase();
    const ar=Object.entries(translate).filter(([k])=>words.includes(k)).map(([,a])=>a).join(' ');
    return [p.id,norm([words,ar,searchWords[p.kind],labels[p.kind],p.w/10||'',p.h/10||'',p.d/10||''].join(' '))];
  }));
  const icon=(path,size=16)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const icons={
    search:icon('<circle cx="10.5" cy="10.5" r="6.8"/><path d="M16 16l5 5"/>',19),
    upload:icon('<path d="M3 16v4h18v-4M12 15V3m-5 5 5-5 5 5"/>'),
    plus:icon('<path d="M12 4v16M4 12h16"/>'),
    swap:icon('<path d="M3 8h17l-4-4M21 16H4l4 4"/>')
  };
  let category='sofa',target,canSwap=false,hasSeat=true,replaceMode=false;
  const choices=new Map(), pageSize=24;
  let results=[],shown=0;
  let dims=[200,300];
  const events=new AbortController();
  const on=(node,ev,fn)=>node.addEventListener(ev,fn,{signal:events.signal});
  root.dir='rtl';
  root.innerHTML=`
    <div class="fp-search">
      <label>${icons.search}<input type="search" aria-label="ابحث في جميع قطع المتجر" placeholder="ابحث عن قطعة أو لون أو مقاس" autocomplete="off" enterkeyhint="search"></label>
      <button type="button" data-fp="own" aria-label="أضف قطعة من صورك">${icons.upload} قطعتي</button>
    </div>
    <div class="fp-kinds" role="group" aria-label="أقسام الأثاث">
      ${Object.entries(labels).map(([k,n])=>`<button type="button" data-fp-kind="${k}" ${k==='rug'?'aria-label="الزّل والسجاد" title="الزّل والسجاد"':k==='accessory'?'aria-label="تحف وإكسسوارات" title="تحف وإكسسوارات"':''}>${n}</button>`).join('')}
    </div>
    <div class="fp-tools">
      <div class="fp-modes" role="group" aria-label="ماذا تريد أن تفعل؟">
        <button type="button" data-fp="add">${icons.plus} إضافة</button>
        <button type="button" data-fp="swap">${icons.swap} تبديل</button>
      </div>
      <span class="fp-count" role="status"></span>
      <select aria-label="ترتيب القطع وتوفّرها" class="fp-order">
        <option value="featured">المختارات</option>
        <option value="in">المتوفّر فقط</option>
        <option value="low">الأقل سعرًا</option>
        <option value="high">الأعلى سعرًا</option>
        <option value="small">الأصغر عرضًا</option>
      </select>
    </div>
    <div class="fp-list" aria-label="خيارات الأثاث" role="region" tabindex="0"></div>`;
  const list=$('.fp-list'), search=$('input[type=search]'),order=$('.fp-order'),count=$('.fp-count');
  function setControls(){
    $$('[data-fp-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fpKind===category)));
    $('[data-fp="add"]').setAttribute('aria-pressed',String(!replaceMode));
    const sw=$('[data-fp="swap"]');
    sw.setAttribute('aria-pressed',String(replaceMode));
    sw.disabled=!canSwap;
    sw.title=canSwap?'بدّل '+title(target):'اختر قطعة من الغرفة لتبديلها';
    $('.fp-tools').hidden=category==='rug';
    root.classList.toggle('fp-replacing',replaceMode);
  }
  function updateCards(){
    $$('[data-fp-id]').forEach(el=>el.classList.toggle('fp-current',!!target&&el.dataset.fpId===target.id));
    const seat=$('.fp-seat');
    if(seat)seat.hidden=hasSeat;
  }
  function update({p,allowSwap,hasTarget}={}){
    target=p;
    canSwap=!!(allowSwap&&p&&byId.has(p.id));
    hasSeat=!!hasTarget;
    if(replaceMode&&(!canSwap||category!==target.kind)) {replaceMode=false;render(true);return;}
    setControls();
    updateCards();
  }
  function measure(p){
    const values=(['art','cushion'].includes(p.kind)?[p.w,p.h]:[p.w,p.d,p.h]).filter(Boolean);
    if(!values.length)return 'بدون مقاس منشور';
    const prefix=values.length===1?(p.w?'عرض ':p.h?'ارتفاع ':'عمق '):'';
    return prefix+'<bdi dir="ltr">'+values.map(v=>v/10).join(' × ')+'</bdi> سم';
  }
  function variant(p){
    const variants=p.variants||[];
    return variants.find(v=>v.n===choices.get(p.id))||variants.find(v=>!v.out)||variants[0];
  }
  function card(p){
    const v=variant(p),hasStock=available(p,v),n=title(p),action=replaceMode?'بدّل':'أضف';
    const photo=v?.img||p.cu||p.img;
    const variation=v?`<select class="fp-variant" data-fp-variant="${p.id}" aria-label="خيارات ${esc(n)}" dir="auto">${p.variants.map(opt=>`<option value="${esc(opt.n)}" ${opt===v?'selected':''}>${esc(opt.n)}${opt.out?' · نافد':''}</option>`).join('')}</select>`:'';
    return `<div class="fp-card${target?.id===p.id?' fp-current':''}" data-fp-id="${p.id}">
      <button type="button" data-fp-pick="${p.id}" aria-label="${action} ${esc(v?.n||n)}${!hasStock?' للمعاينة فقط':''}" title="${esc(n)}">
        <span class="fp-photo">${im(photo,n)}${!hasStock?'<span class="fp-preview">نافد · للمعاينة</span>':''}</span>
        <span class="fp-copy"><bdi dir="auto">${esc(n)}</bdi><span class="fp-size">${measure(p)}</span></span>
        <span class="fp-act"><span>${hasStock?'<bdi>'+sar(p.price)+'</bdi> ر.س':'للتجربة فقط'}</span>
          <strong>${replaceMode?icons.swap:icons.plus}${action}</strong>
        </span>
      </button>${variation}</div>`;
  }
  function more(moveFocus=false){
    const old=shown;
    const next=results.slice(old,old+pageSize);
    list.querySelector('.fp-more')?.remove();
    const grid=list.querySelector('.fp-grid');
    grid.insertAdjacentHTML('beforeend',next.map(card).join(''));
    shown+=next.length;
    if(shown<results.length)list.insertAdjacentHTML('beforeend',`<button type="button" data-fp="more" class="fp-more">عرض ${Math.min(pageSize,results.length-shown)} قطعة أخرى ↓</button>`);
    if(moveFocus&&grid.children[old])grid.children[old].querySelector('button').focus({preventScroll:true});
    look(list);
  }
  function rugView(){
    list.innerHTML=`<section class="fp-rugs"><h3>الزّل والسجاد</h3>
      <p>جرّب مقاس الزلّة في غرفتك، أو ارفع صورتها. الزلّة من عندك وما تدخل في المجموع.</p>
      <div class="fp-presets">${[[160,230],[200,300],[250,350],[300,400]].map(([a,b])=>`<button type="button" data-fp-rug="${a},${b}" dir="ltr">${a} × ${b}</button>`).join('')}</div>
      <form class="fp-rug-form">
        <div class="fp-dims">${['العرض','الطول'].map((n,i)=>`<label>${n} (سم)<input name="d${i}" type="text" required inputmode="decimal" value="${esc(dims[i])}" dir="ltr"></label>`).join('')}</div>
        <div class="fp-rug-actions"><button type="submit">${icons.plus} أضف بالمقاس</button><button type="button" data-fp="rug-photo">${icons.upload} ارفع صورة الزلّة</button></div>
      </form></section>`;
    markSize();
  }
  function markSize(){
    $$('[data-fp-rug]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fpRug===dims.join(','))));
  }
  function render(preserve=false) {
    const oldScroll=preserve?list.scrollTop:0;
    const oldCount=preserve?shown:0;
    setControls();
    if(category==='rug'){rugView();list.scrollTop=0;return;}
    let terms=norm(search.value).split(' ').filter(Boolean).map(s=>s.length>3?s.replace(/^ال/,''):s);
    results=products.filter(p=>(category==='all'||p.kind===category)&&(order.value!=='in'||p.stock==='in')&&terms.every(w=>names.get(p.id).includes(w)));
    const priority=p=>['sofa','chair','cushion','table','tree','art','accessory','scent'].indexOf(p.kind);
    const scores={
      low:(a,b)=>a.price-b.price,high:(a,b)=>b.price-a.price,small:(a,b)=>(a.w||Infinity)-(b.w||Infinity),
      featured:(a,b)=>Number(b.stock==='in')-Number(a.stock==='in')||priority(a)-priority(b)
    };
    results.sort(scores[order.value]||scores.featured);
    count.textContent=results.length+' '+(results.length>2&&results.length<11?'قطع':'قطعة');
    shown=0;
    if(!results.length){
      list.innerHTML=`<div class="fp-empty"><p>${order.value==='in'?'ما فيه قطع متوفّرة بهذي الخيارات.':'ما لقينا قطعة بهذا الاسم.'}</p>
        <button type="button" data-fp="reset">${order.value==='in'?'اعرض القطع للمعاينة':'اعرض كل القطع'}</button>
        <button type="button" data-fp="own">أضف قطعة من صورك</button></div>`;
    }else{
      list.innerHTML=(replaceMode?`<p class="fp-note">اختر بديلًا عن <bdi>${esc(title(target))}</bdi></p>`:'')+
        (category==='cushion'?'<button type="button" class="fp-seat" data-fp="seat">أضف كنبة أو كرسي أولًا ←</button>':'')+
        '<div class="fp-grid"></div>';
      updateCards();more();while(shown<Math.min(oldCount,results.length))more();
    }
    list.scrollTop=oldScroll;
  }
  function focus(kind,mode='add'){
    replaceMode=mode==='swap'&&canSwap;
    category=replaceMode?target.kind:Object.hasOwn(labels,kind)?kind:'all';
    search.value='';order.value='featured';
    render();
  }
  on(search,'input',()=>{
    const q=norm(search.value);
    if(!replaceMode)category=/^(ال)?(زل|زليه|سجاد|سجاده|بساط|rugs?|carpets?)$/.test(q)?'rug':'all';
    render();
  });
  on(order,'change',()=>render());
  on(root,'change',e=>{
    const id=e.target.dataset.fpVariant;if(!id)return;
    const p=byId.get(id);
    choices.set(id,e.target.value);
    const old=e.target.closest('.fp-card');
    old.outerHTML=card(p);
    const el=$('[data-fp-id="'+id+'"]');
    look(el);el.querySelector('select').focus({preventScroll:true});
  });
  on(root,'input',e=>{
    if(e.target.closest('.fp-rug-form')){
      dims=$$('.fp-dims input').map(i=>numberText(i.value).trim().replace(/[٫,]/g,'.'));
      markSize();
    }
  });
  on(root,'submit',e=>{
    if(!e.target.matches('.fp-rug-form'))return;
    e.preventDefault();
    const values=dims.map(Number);
    if(values.some(v=>!Number.isFinite(v)||v<10||v>2000))return toast('أدخل العرض والطول بين 10 و2000 سم');
    rug(...values);
  });
  on(root,'click',e=>{
    const b=e.target.closest('button');if(!b||!root.contains(b))return;
    const d=b.dataset;
    if(d.fpKind)return focus(d.fpKind,replaceMode&&target?.kind===d.fpKind?'swap':'add');
    if(d.fpRug){
      dims=d.fpRug.split(',').map(Number);
      $$('.fp-dims input').forEach((el,i)=>el.value=dims[i]);
      markSize();return;
    }
    if(d.fpPick){
      const p=byId.get(d.fpPick);
      if(!p)return;
      if(p.kind==='cushion'&&!hasSeat&&!replaceMode)return toast('أضف كنبة أو كرسي أولًا، ثم اختر المخدات');
      const v=variant(p)?.n||'';
      if(replaceMode){
        if(!canSwap||p.kind!==target.kind)return;
        if(swap(p.id,v)!==false){replaceMode=false;render(true);}
      }else add(p.id,v);
      return;
    }
    switch(d.fp){
      case 'more':return more(true);
      case 'add':if(replaceMode){replaceMode=false;render(true);}return;
      case 'swap':return focus(target?.kind,'swap');
      case 'own':return upload('custom');
      case 'rug-photo':return upload('rug');
      case 'seat':return focus('sofa');
      case 'reset':return focus(order.value==='in'?category:'all',replaceMode?'swap':'add');
    }
  });
  render();
  return {update,focus,destroy(){events.abort();root.replaceChildren();}};
};
