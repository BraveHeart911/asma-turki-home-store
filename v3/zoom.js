// Ratios are relative to the main rear camera. We never synthesize a wider
// view than the actual stream. Unavailable magnification uses a centre crop.
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const rounded=v=>Math.round(v*100)/100;
const label=v=>String(rounded(v))+'×';
export function zoomBar(id){
 return `<div class="cam-zoom" dir="ltr" data-zoom="${id}" role="group" aria-label="زوم الكاميرا">
 <button type="button" id="${id}Minus" aria-label="تصغير عرض الكاميرا" disabled>−</button>
 <input type="range" id="${id}Zoom" aria-label="درجة تقريب الكاميرا" min="1" max="4" step=".01" value="1" disabled>
 <button type="button" id="${id}Plus" aria-label="تقريب الكاميرا" disabled>+</button>
 <output id="${id}ZoomValue" for="${id}Zoom">1×</output>
 <button type="button" id="${id}ResetZoom" aria-label="العودة إلى أوسع مجال متاح" disabled>الأوسع</button>
 </div>`
}
export function attachZoom({video,bar,note,onZoom,switchWide,prepare}){
 const id=bar.dataset.zoom,at=key=>bar.querySelector('#'+id+key);
 const range=at('Zoom'),less=at('Minus'),more=at('Plus'),reset=at('ResetZoom'),value=at('ZoomValue');
 const abort=new AbortController(),events={signal:abort.signal},area=video.parentElement;
 const points=new Map();
 let source=null,min=1,max=4,target=1,applied=1,crop=1,gesture=0,start=1,lastMoved=0;
 let running=false,closed=false,serial=0,pending=false,switching=false;
 function paint(){
 range.value=target;value.value=label(target);range.setAttribute('aria-valuetext',label(target));
 range.style.setProperty('--fill',(target-min)*100/(max-min)+'%');
 range.disabled=!source;less.disabled=reset.disabled=!source||target<=min+.004;more.disabled=!source||target>=max-.004;
 }
 function describe(){
 const wide=min<.99?'الأوسع '+label(min)+' متاح.':'هذا أقصى اتساع متاح للعدسة.';
 const state=crop>1.01?'تقريب رقمي':applied>min+.01?'تقريب الكاميرا':min<.99?'عرض واسع':'إطار كامل';
 note.textContent=state+' · '+(applied<=min+.01?wide:'اضغط «الأوسع» للرجوع.');
 bar.dataset.mode=crop>1.01?'digital':applied>min+.01?'camera':'full'
 }
 // With object-fit:contain it is important to clip to the video rectangle
 // rather than expanding into the letterbox bars.
 function fit(){
 if(closed)return;
 if(crop<=1.0001){video.style.transform='';video.style.clipPath='';return}
 const w=video.clientWidth,h=video.clientHeight;
 if(!w||!h||!video.videoWidth||!video.videoHeight)return;
 const k=Math.min(w/video.videoWidth,h/video.videoHeight)/crop;
 const a=50*(1-video.videoHeight*k/h),b=50*(1-video.videoWidth*k/w);
 video.style.clipPath='inset('+Math.max(0,a)+'% '+Math.max(0,b)+'%)';
 video.style.transform='scale('+crop+')'
 }
 const observer=new ResizeObserver(fit);observer.observe(video);
 video.addEventListener('resize',fit,events);
 function commit(v){
 applied=rounded(v);crop=Math.max(1,applied/source.raw);
 fit();onZoom(applied,crop);describe();
 }
 async function apply(){
 if(closed||!source||running)return;
 running=true;const epoch=serial,src=source;
 try{
 do{
 if(target<src.low-.005&&src.extraWide){
 const goal=target;pause();switchWide(goal);return
 }
 const wanted=target;
 if(src.native){
 const requested=limit(wanted/src.factor,src.lo,src.hi);
 const step=src.step||.01;
 // Round down to a supported hardware setting, then cover any remainder
 // with the same digital crop used for platforms with no zoom API.
 const z=+limit(src.lo+Math.floor((requested-src.lo)/step+1e-5)*step,src.lo,src.hi).toFixed(6);
 if(Math.abs(z-src.zoom)>.0001){
 try{
 await src.track.applyConstraints({advanced:[{zoom:z}]});
 if(closed||serial!==epoch)return;
 const actual=src.track.getSettings?.().zoom;
 if(!Number.isFinite(actual)||actual<=0)throw Error('unconfirmed');
 src.zoom=actual;src.raw=src.factor*actual;
 if(Math.abs(z-actual)>.025)throw Error('ignored')
 }catch{
 if(closed||serial!==epoch)return;
 // On denial or silent refusal retain the observed field of view.
 let real;try{real=src.track.getSettings?.().zoom}catch{}
 if(Number.isFinite(real)&&real>0)src.raw=real*src.factor;
 src.native=false;src.low=src.raw;
 min=src.extraWide?Math.min(.5,src.low):src.low;
 range.min=min;target=Math.max(min,target)
 }
 }
 }
 if(closed||serial!==epoch)return;
 commit(Math.max(src.raw,wanted));
 if(Math.abs(wanted-target)<.001)break
 }while(true)
 }finally{
 if(epoch===serial){running=false;pending=false;target=applied;paint()}
 }
 }
 function seek(input){
 if(closed||!source||!Number.isFinite(input))return;
 target=rounded(limit(input,min,max));lastMoved=performance.now();paint();pending=true;
 if(!running)apply()
 }
 function pause(){
 ++serial;source=null;pending=false;running=false;switching=true;gesture=0;points.clear();paint()
 }
 function set({track,scale,zoom,canZoom,hasWide,goal}){
 ++serial;switching=false;running=false;pending=false;
 let caps={},settings={};try{caps=track.getCapabilities?.()||{};settings=track.getSettings?.()||{}}catch{}
 const z=Number.isFinite(settings.zoom)&&settings.zoom>0?settings.zoom:zoom||1;
 const bound=caps.zoom||{},factor=scale/(zoom||1);
 const native=canZoom&&typeof track.applyConstraints==='function'&&bound.min>0&&bound.max>bound.min&&Number.isFinite(settings.zoom);
 const raw=rounded(z*factor),low=native?rounded(bound.min*factor):raw;
 source={track,zoom:z,lo:bound.min,hi:bound.max,step:bound.step,factor,native,low,raw,extraWide:hasWide&&low>.51};
 min=source.extraWide?Math.min(.5,low):low;
 max=Math.max(4,Math.min(6,native?rounded(bound.max*factor):4),min+1);
 range.min=min;range.max=max;target=raw;commit(raw);paint();
 if(goal!=null&&Math.abs(goal-raw)>.004)seek(Math.max(low,goal))
 }
 function bump(sign){
 const step=target<2||sign<0&&target<=2?.25:.5;
 seek((sign>0?Math.floor(target/step+1e-6)+1:Math.ceil(target/step-1e-6)-1)*step)
 }
 less.onclick=()=>bump(-1);more.onclick=()=>bump(1);reset.onclick=()=>seek(min);
 range.oninput=()=>seek(Number(range.value));
 const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
 function clear(e){points.delete(e.pointerId);if(points.size<2)gesture=0}
 area.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'||!source||points.size>=2)return;
 points.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(points.size===2){
 gesture=Math.max(distance(),4);start=target;
 for(const key of points.keys())try{area.setPointerCapture(key)}catch{}
 }
 },events);
 area.addEventListener('pointermove',e=>{
 if(!points.has(e.pointerId))return;
 points.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(gesture&&points.size===2)seek(start*distance()/gesture)
 },events);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(type,clear,events);
 for(const type of ['gesturestart','gesturechange','gestureend'])area.addEventListener(type,e=>e.preventDefault(),{...events,passive:false});
 return {set,pause,get crop(){return crop},get busy(){return switching||pending||gesture>0},
 get recent(){return performance.now()-lastMoved<750},
 close(){closed=true;pause();abort.abort();observer.disconnect();less.onclick=more.onclick=reset.onclick=range.oninput=null}}
}
