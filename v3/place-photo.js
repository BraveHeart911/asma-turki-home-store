import {rearCamera} from './camera.js?v=7.2';
import {zoomBar} from './zoom.js?v=7.2';

// Use the same optics and centre crop as the measuring camera. The result
// goes to the existing local photo editor, never to a network endpoint.
export function photograph(){
 return new Promise(resolve=>{
 const dialog=document.createElement('dialog'),abort=new AbortController(),events={signal:abort.signal};
 dialog.id='roomScan';dialog.dir='rtl';dialog.className='place-photo';dialog.setAttribute('aria-label','تصوير المكان مع الزوم');
 dialog.innerHTML=`<div class="sc-nav"><div class="sc-brand"><b>صوّر المكان</b></div><button id="phBack">رجوع</button></div>
 <div class="ph-content"><div class="sc-picture"><video id="scVideo" autoplay muted playsinline disablepictureinpicture></video></div>
 <div class="ph-options">${zoomBar('ph')}<div class="sc-lenses"><select id="phLens" disabled aria-label="عدسة الصورة"><option>الكاميرا الخلفية</option></select><small id="phInfo" role="status"></small></div>
 <small>أظهر الأرضية وشيئًا تعرف عرضه لضبط المقياس بعد التصوير.</small>
 <div id="phError" role="alert" class="sc-error"></div><button id="phSnap" class="sc-go sc-wide" disabled>التقاط الصورة</button></div></div>`;
 document.body.append(dialog);dialog.showModal();
 const at=q=>dialog.querySelector(q),video=at('video'),snap=at('#phSnap'),error=at('#phError');
 let done=false;
 function finish(file=null){
 if(done)return;done=true;abort.abort();camera.close();dialog.close();dialog.remove();resolve(file)
 }
 let camera,retry=false;
 function start(){
 retry=false;snap.disabled=true;error.textContent='';snap.textContent='التقاط الصورة';
 camera=rearCamera({video,bar:at('.cam-zoom'),select:at('#phLens'),note:at('#phInfo'),
 change(){snap.disabled=true},ready(){snap.disabled=false},
 fail(){camera.close();retry=true;snap.disabled=false;snap.textContent='إعادة تشغيل الكاميرا';at('#phInfo').textContent='';error.textContent='تعذّر فتح الكاميرا. تأكد من الإذن أو ارجع لاختيار صورة محفوظة.'}});
 camera.open()
 }
 at('#phBack').onclick=()=>finish();
 dialog.oncancel=e=>{e.preventDefault();finish()};
 for(const type of ['pagehide','hashchange'])window.addEventListener(type,()=>finish(),events);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()},events);
 snap.onclick=()=>{
 if(retry){start();return}
 if(!camera.stable||!video.videoWidth){error.textContent='انتظر حتى يثبت الزوم ثم التقط الصورة.';return}
 snap.disabled=true;error.textContent='';
 const w=video.videoWidth,h=video.videoHeight,z=camera.crop,canvas=document.createElement('canvas');
 const k=Math.min(1,2000/Math.max(w,h));canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
 try{
 canvas.getContext('2d').drawImage(video,(w-w/z)*.5,(h-h/z)*.5,w/z,h/z,0,0,canvas.width,canvas.height);
 canvas.toBlob(blob=>{
 if(done)return;
 if(blob)finish(blob);else{snap.disabled=false;error.textContent='تعذّر حفظ اللقطة. حاول مرة أخرى.'}
 },'image/jpeg',.95)
 }catch{snap.disabled=false;error.textContent='لم تجهز الصورة. جرّب مرة أخرى.'}
 };
 start()
 })
}
