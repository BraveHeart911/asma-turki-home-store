'use strict';
window.BaytSalon=(()=>{
const label={'245987653':'كنبة ميونخ الرئيسية','695786585':'كنبة ميونخ الجانبية','790857771':'كنبة ميلانو الجانبية','534968790':'كنبة أمستردام الجانبية','1349566385':'كنبة ميلانو الرئيسية','851096365':'كرسي أمستردام','1849270979':'كرسي ميلانو','1356951125':'كرسي ميونخ','427655566':'ثلاثية ماربيا','486911130':'طقم لوحات كامبريدج','1667922761':'لوحات تروبيكال','927209594':'الصقر العربي','1889839599':'لوحة أمستردام','1737456825':'العلا','62483199':'لوحات تراث','1690511406':'شجرة عصفور الجنة','1819393531':'شجرة زيتون ١٥٠ سم','2065508795':'شجرة فيكس ١٩٠ سم','1207245054':'شجرة ليمون ١٢٨ سم','1333790520':'شجرة ليمون ١٨٥ سم','1153576729':'شجرة زيتون ١٨٠ سم'};
const name=p=>label[p.id]||'';
const supports=p=>!!(p&&(BaytLens.masks[p.id]||(['tree','table','art','cushion'].includes(p.kind)&&BaytLens.source(p))));
let film,timer,prior=-1,abort;
const records=[[0,245987653,'مجلس ميونخ','التوزيع الأول'],[5,245987653,'كنبة ميونخ الرئيسية','تفاصيل الخشب'],[7.7,1667922761,'لوحات تروبيكال','تسع لوحات'],[10.8,695786585,'كنبة ميونخ الجانبية','تفاصيل التطريز'],[13,695786585,'مجلس ميونخ الفاتح','التوزيع الثاني']];
const stories=[
 ['#set-amsterdam','../site/h/ams-chair.webp','أمستردام','نقشة واحدة تجمع الكرسي واللوحة والمخدة.'],
 ['#p-1737456825','film-ula.webp','العلا','تفاصيل معمارية في لوحة تملأ الجدار.'],
 ['#set-horse','film-horse.webp','الخيل','من ملامح الفرس في اللوحات إلى المنحوتات.']
];
const cats=[['seating','الكنب والكراسي','../site/h/s/790857771.webp'],['art','اللوحات','../site/h/ams-set.webp'],['cushion','المخدات','../site/h/c/1966917248.webp'],['tree','الأشجار','../site/h/tree.webp'],['accessory','الإكسسوارات','../site/h/acc.webp'],['table','الطاولات','../site/h/table.webp']];
const palettes=[
 ['زيتوني',['#4d5743','#b1b499','#dfd7c7'],[[1819393531],[1665800392,'مخدة جامايكا'],[427655566],[70823642,'مخدة ريو']]],
 ['ترابي',['#873f2e','#c58a59','#eee0c7'],[[1187681407,'مزهرية تيرا الكبيرة'],[1684725491,'مخدة الطيور والزهور'],[62483199],[1536344193,'مخدة كامبريدج']]],
 ['أزرق',['#253951','#85bdbd','#e3e6e1'],[[1356951125],[1571328325,'مخدة سي ١٧٥'],[1668723342,'مزهرية لومينا'],[1374485378,'مخدة الفرس الملكي']]]
];
function home({BY,esc,sar,im}){
 const edit=([id,title])=>{
 const p=BY[id],n=esc(title||name(p)||p.t);
 return `<a href="#p-${id}"><div>${im(BaytLens.source(p)||p.img,'')}</div><b>${n}</b><span><bdi>${sar(p.price)}</bdi> ر.س</span></a>`
 };
 const tropical=BY['1667922761'];
 return `<section class="sFilm" aria-label="فيلم المجموعة">
<video id="cinema" muted loop playsinline autoplay preload="auto" poster="film-cover.jpg" aria-label="تنسيق ميونخ، تفاصيل القماش والخشب ولوحات تروبيكال"></video>
<div class="filmCopy"><div class="kicker"><i></i> من مجموعة ميونخ</div><h1>مجلسٌ يشبهك</h1><p>خشب داكن وقماش فاتح، وبينهما لون تختاره أنت.</p>
<div class="heroBtns"><a class="enter" href="#set-munich">اكتشف مجموعة ميونخ <span aria-hidden="true">←</span></a></div></div>
<div class="filmBar"><div class="shot"><button id="toggleMovie" aria-label="إيقاف الفيديو مؤقتًا">Ⅱ</button><div><span id="shotNo" dir="ltr">01 / 05</span><b id="inFrame">مجلس ميونخ</b></div></div>
<div id="filmChapters" dir="ltr">${records.map(([s,p,n],i)=>`<button data-time="${s}" aria-label="لقطة ${i+1}، ${n}"><i></i></button>`).join('')}</div><a class="shopFrame" href="#p-245987653" id="shotShop">تسوّق اللقطة <span>＋</span></a></div>
</section>
<section class="szone shop"><div class="sh"><h2>تسوّق حسب القسم</h2><a href="#menu">كل الأقسام ←</a></div><div class="depts">${cats.map(([id,n,img])=>`<a href="#c-${id}"><img loading="lazy" src="${img}" alt=""><b>${n}</b></a>`).join('')}</div></section>
<section class="szone"><div class="sh"><div><small>من المعرض</small><h2>حكايات من الدار</h2></div></div>
<div class="paths">${stories.map(([link,url,title,body])=>`<a href="${link}"><img loading="lazy" src="${url}" alt=""><b>${title} <span aria-hidden="true">←</span></b><p>${body}</p></a>`).join('')}</div></section>
<section class="trop"><img src="film-tropical.webp" loading="lazy" alt="لوحات تروبيكال فوق كنبة بألوان هادئة"><div><small>لوحات تروبيكال</small><h2>حديقة على جدارك</h2><p>تسع لوحات تكوّن مشهدًا واحدًا بعرض ٢٢٩ سم.</p><a class="btn" href="#p-1667922761">شاهد التفاصيل · <bdi>${sar(tropical.price)}</bdi> ر.س</a></div></section>
<section class="szone curated"><div class="sh"><div><small>اختياراتنا</small><h2>قطع يجمعها لون</h2></div>
<div id="palette" role="group" aria-label="اختر الألوان">${palettes.map(([name,swatches],i)=>`<button type="button" aria-pressed="${!i}" aria-controls="colorEdit${i}"><span aria-hidden="true">${swatches.map(c=>`<i style="background:${c}"></i>`).join('')}</span>${name}</button>`).join('')}</div></div>
${palettes.map(([name,colors,items],i)=>`<div class="sline" id="colorEdit${i}" aria-label="${name}" ${i?'hidden':''}>${items.map(edit).join('')}</div>`).join('')}</section>`
}
function mount(){
 film=document.querySelector('#cinema');if(!film)return;const v=film,$=s=>document.querySelector(s),mobile=matchMedia('(max-width:700px)').matches;
 abort=new AbortController();prior=-1;v.muted=true;v.poster=mobile?'film-mobile.jpg':'film-cover.jpg';
 const tones=[...document.querySelectorAll('#palette button')];
 tones.forEach(b=>b.onclick=()=>tones.forEach(item=>{
 const active=item===b;
 item.setAttribute('aria-pressed',String(active));
 document.getElementById(item.getAttribute('aria-controls')).hidden=!active
 }));
 const motion=matchMedia('(prefers-reduced-motion:reduce)').matches;
 v.autoplay=!motion;v.src=mobile?'film-vertical.mp4':'film-hero.mp4';
 const chapters=[...document.querySelectorAll('#filmChapters button')],toggle=$('#toggleMovie');
 function render(){
 if(!v.isConnected)return;
 const t=v.currentTime,i=Math.max(0,records.filter(([s])=>t>=s).length-1),[start,id,n]=records[i];
 if(i!==prior){
 prior=i;$('#inFrame').textContent=n;$('#shotShop').href='#p-'+id;$('#shotNo').textContent='0'+(i+1)+' / 05';
 $('.filmCopy .kicker').innerHTML='<i></i>'+(i===2?'من مجموعة تروبيكال':'من مجموعة ميونخ');
 }
 chapters.forEach((b,j)=>b.firstChild.style.transform='scaleX('+(j<i?1:j>i?0:(t-start)/((records[i+1]?.[0]||17)-start))+')');
 }
 const show=()=>{toggle.textContent=v.paused?'▶':'Ⅱ';toggle.setAttribute('aria-label',v.paused?'تشغيل الفيديو':'إيقاف الفيديو مؤقتًا')};
 const play=()=>v.play()?.catch(show);toggle.onclick=()=>v.paused?play():v.pause();v.onpause=v.onplay=show;v.ontimeupdate=render;v.onloadedmetadata=render;v.onerror=()=>{v.removeAttribute('autoplay');show()};
 chapters.forEach(b=>b.onclick=()=>{v.currentTime=+b.dataset.time+.02;render()});
 let resume=false;const visibility=()=>{if(document.hidden){resume=!v.paused;v.pause()}else if(resume)play()};
 document.addEventListener('visibilitychange',visibility,{signal:abort.signal});render();show();if(!motion)play()
}
function stop(){abort?.abort();if(film){film.pause();film=null}}
return {home,mount,stop,name,supports};
})();
