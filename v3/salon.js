'use strict';
window.BaytSalon=(()=>{
const label={'245987653':'كنبة ميونخ الرئيسية','695786585':'كنبة ميونخ الجانبية','790857771':'كنبة ميلانو الجانبية','534968790':'كنبة أمستردام الجانبية','1349566385':'كنبة ميلانو الرئيسية','851096365':'كرسي أمستردام','1849270979':'كرسي ميلانو','1356951125':'كرسي ميونخ','427655566':'ثلاثية ماربيا','486911130':'طقم لوحات كامبريدج','1667922761':'لوحات تروبيكال','927209594':'الصقر العربي','1889839599':'لوحة أمستردام','1737456825':'العلا','62483199':'لوحات تراث','1690511406':'شجرة عصفور الجنة','1819393531':'شجرة زيتون ١٥٠ سم','2065508795':'شجرة فيكس ١٩٠ سم','1207245054':'شجرة ليمون ١٢٨ سم','1333790520':'شجرة ليمون ١٨٥ سم','1153576729':'شجرة زيتون ١٨٠ سم'};
const name=p=>label[p.id]||'';
const supports=p=>!!(p&&(BaytLens.masks[p.id]||(['tree','table','art','cushion'].includes(p.kind)&&BaytLens.source(p))));
let film,timer,prior=-1,abort;
const records=[[0,245987653,'مجلس ميونخ','التوزيع الأول'],[5,245987653,'كنبة ميونخ الرئيسية','تفاصيل الخشب'],[7.7,1667922761,'لوحات تروبيكال','تسع لوحات'],[10.8,695786585,'كنبة ميونخ الجانبية','تفاصيل التطريز'],[13,695786585,'مجلس ميونخ الفاتح','التوزيع الثاني']];
const tiles=[['#plan','film-green.webp','ارفع مخطّط بيتك','حدّد جدارًا واحدًا ووزّع قطعك بالمقاس.'],['#sofa-862322921','film-full.webp','على كنبتك','جرّب المخدات على صورة تختارها من جوالك.'],['#gallery','film-ula.webp','ابدأ من الجدار','عدّل العرض وشاهد كيف تتغيّر اللوحات.']];
const cats=[['seating','الكنب والكراسي','../site/h/s/790857771.webp'],['art','اللوحات','film-horse.webp'],['cushion','المخدات','../site/h/c/1966917248.webp'],['tree','الأشجار','../site/h/tree.webp'],['accessory','الإكسسوارات','../site/h/acc.webp'],['table','الطاولات','../site/h/table.webp']];
function home({BY,esc,sar,im}){return `<section class="sFilm" aria-label="فيلم المجموعة">
<video id="cinema" muted loop playsinline autoplay preload="auto" poster="film-cover.jpg" aria-label="تنسيق ميونخ، تفاصيل القماش والخشب ولوحات تروبيكال"></video>
<div class="filmCopy"><div class="kicker"><i></i> من مجموعة ميونخ</div><h1>مجلسٌ يشبهك</h1><p>ادخل المشهد وبدّل القطع على ذوقك.</p>
<div class="heroBtns"><a class="enter" id="enterSet" href="#room-film">ادخل المجلس <span>←</span></a><a href="#plan">ارفع مخطّطك</a></div></div>
<div class="filmBar"><div class="shot"><button id="toggleMovie" aria-label="إيقاف الفيديو مؤقتًا">Ⅱ</button><div><span id="shotNo" dir="ltr">01 / 05</span><a href="#p-245987653" id="inFrame">مجلس ميونخ</a></div></div>
<div id="filmChapters" dir="ltr">${records.map(([s,p,n],i)=>`<button data-time="${s}" aria-label="لقطة ${i+1}، ${n}"><i></i></button>`).join('')}</div><a class="shopFrame" href="#p-245987653" id="shotShop">تسوّق اللقطة <span>＋</span></a></div>
</section>
<section class="szone"><div class="sh"><div><small>استوديو البيت</small><h2>وش ودّك تغيّر؟</h2></div><div style="display:flex;gap:12px;flex-wrap:wrap"><a href="#room-majlis">مجلس من كل الجهات ←</a><a href="#room-saved">آخر تنسيق لي ←</a></div></div>
<div class="paths">${tiles.map(([link,url,title,body])=>`<a href="${link}"><img loading="lazy" src="${url}" alt=""><b>${title} <span>←</span></b><p>${body}</p></a>`).join('')}</div></section>
<section class="szone shop"><div class="sh"><div><small>دليل القطع</small><h2>تسوّق على ذوقك</h2></div><a href="#menu">كل الأقسام ←</a></div><div class="depts">${cats.map(([id,n,img])=>`<a href="#c-${id}"><img loading="lazy" src="${img}" alt=""><b>${n}</b></a>`).join('')}</div></section>
<section class="trop"><img src="film-tropical.webp" loading="lazy" alt="لوحات تروبيكال في صورة المتجر"><div><small>مجموعة اللوحات</small><h2>حديقة على جدارك</h2><p>تسع لوحات تشكّل منظرًا واحدًا. جرّبها بعرض ٢٢٩ سم على جدار غرفتك.</p><a class="btn" href="#room-1667922761">جرّبها في المجلس</a><a class="u" href="#p-1667922761">شاهد اللوحة · ${sar(BY['1667922761'].price)} ر.س</a></div></section>
<section class="szone"><div class="sh"><div><small>تفاصيل من الفيلم</small><h2>اختر قطعة من المجلس</h2></div><a href="#room-film">نسّقها معًا ←</a></div><div class="sline">${['245987653','427655566','70823642','1819393531'].map(id=>{let p=BY[id];return `<a href="#p-${id}">${im(BaytLens.source(p),p.t)}<b>${esc(name(p)||p.t)}</b><span>${sar(p.price)} ر.س</span></a>`}).join('')}</div></section>`}
function mount(){
 film=document.querySelector('#cinema');if(!film)return;const v=film,$=s=>document.querySelector(s),mobile=matchMedia('(max-width:700px)').matches;
 abort=new AbortController();prior=-1;v.muted=true;v.poster=mobile?'film-mobile.jpg':'film-cover.jpg';
 const motion=matchMedia('(prefers-reduced-motion:reduce)').matches;
 v.autoplay=!motion;v.src=mobile?'film-vertical.mp4':'film-hero.mp4';
 const chapters=[...document.querySelectorAll('#filmChapters button')],toggle=$('#toggleMovie');
 function render(){
 if(!v.isConnected)return;
 const t=v.currentTime,i=Math.max(0,records.filter(([s])=>t>=s).length-1),[start,id,n]=records[i];
 if(i!==prior){
 prior=i;$('#inFrame').textContent=n;$('#inFrame').href=$('#shotShop').href='#p-'+id;$('#shotNo').textContent='0'+(i+1)+' / 05';
 $('#enterSet').href=i===2?'#room-1667922761':i>=3?'#room-light':'#room-film';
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
