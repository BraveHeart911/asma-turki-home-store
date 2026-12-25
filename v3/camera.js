import {attachZoom} from './zoom.js?v=7.2';
// Keep the full stream and only offer zoom values or lenses exposed by the browser.
const rear=/rear|back|environment|خلف|arrière|trasera|rück|posteriore/i;
const front=/front|user|أمام|امام|facetime|avant|selfie/i;
const ultra=/ultra[ -]?wide|ultraweit|ultra grand|فائق.{0,12}(عري|واس|اتساع)|واسع.{0,12}(فائق|جد)|0[.,]5\s*[x×]|٠[٫.]٥/i;
const stop=feed=>feed?.getTracks().forEach(t=>t.stop());
function info(t){
 let s={},c={};try{s=t.getSettings?.()||{}}catch{}try{c=t.getCapabilities?.()||{}}catch{}
 return {s,c}
}
export function lensField(field,ratio){
 return Math.min(150,Math.max(1,360/Math.PI*Math.atan(Math.tan(field*Math.PI/360)/ratio)))
}
export function rearCamera({video,select,note,ready,fail,change,bar,zoomed}){
 let run=0,stream=null,dead=false,ratio=1,choices=[],base,devices=[],initialZoom,stable=false;
 const zoomUI=bar&&attachZoom({video,bar,note,switchWide:v=>setup('wide',v),onZoom(v){
 ratio=v;if(stable)zoomed?.()
 }});
 const selectOption=(key,title,id,scale=1,zoom)=>({key,title,id,scale,zoom});
 const current=t=>t===run&&!dead;
 const add=q=>{if(!choices.some(o=>o.key===q.key))choices.push(q)};
 async function connect(id,t){
 const constraint={resizeMode:{ideal:'none'},width:{ideal:1280},height:{ideal:960},aspectRatio:{ideal:4/3}};
 if(id)constraint.deviceId={exact:id};else constraint.facingMode={ideal:'environment'};
 const feed=await navigator.mediaDevices.getUserMedia({audio:false,video:constraint});
 if(!current(t)){stop(feed);return}
 const track=feed.getVideoTracks()[0],{s}=info(track);
 if(id&&s.deviceId&&s.deviceId!==id){stop(feed);throw Error('device')}
 if(!track||s.facingMode==='user'||front.test(track.label||'')&&!rear.test(track.label||'')){stop(feed);throw Error('front')}
 stream=feed;
 track.addEventListener('ended',()=>{if(!dead&&stream===feed)fail(Error('ended'))},{once:true});
 return track
 }
 async function setup(request,goal){
 if(dead)return;
 const t=++run;stable=false;zoomUI?.pause();select.disabled=true;note.textContent='جارٍ ضبط الكاميرا الخلفية…';change?.();
 try{
 let track=stream?.getVideoTracks()[0];
 if(!track)track=await connect(null,t);
 if(!current(t))return;
 let {s,c}=info(track);
 if(!choices.length){
 try{devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&!front.test(d.label)&&(rear.test(d.label)||ultra.test(d.label)))}catch{}
 if(!current(t))return;
 base=s.deviceId||devices.find(d=>d.label===track.label)?.deviceId;
 const label=track.label||devices.find(d=>d.deviceId===base)?.label||'';
 const isUltra=ultra.test(label),min=c.zoom?.min,max=c.zoom?.max;
 const zoomOK=Number.isFinite(min)&&min>0&&Number.isFinite(max)&&max>min&&typeof track.applyConstraints==='function';
 initialZoom=zoomOK?Math.max(min,Math.min(max,s.zoom>1&&min>=1&&/(triple|dual wide|ثلاثي)/i.test(label)?s.zoom:1)):undefined;
 const nativeScale=isUltra?.5:1;
 const extra=devices.find(d=>d.deviceId!==base&&ultra.test(d.label));
 if(zoomOK&&min<initialZoom-.001)add(selectOption('wide','عدسة واسعة',base,nativeScale*min/initialZoom,min));
 else if(extra&&base&&!isUltra)add(selectOption('wide','عدسة واسعة',extra.deviceId,.5));
 add(selectOption('normal',isUltra?'عدسة واسعة':'الكاميرا الخلفية',base,nativeScale,initialZoom));
 if(base)for(const d of devices)if(!choices.some(q=>q.id===d.deviceId)&&!/telephoto|مقربة/i.test(d.label))add(selectOption('device:'+choices.length,d.label,d.deviceId,ultra.test(d.label)?.5:1))
 }
 let opt=choices.find(q=>q.key===request)||choices[0],warning='';
 const switchTo=async id=>{
 const old=stream;stream=null;stop(old);video.srcObject=null;
 return await connect(id,t)
 };
 if(opt.id&&s.deviceId!==opt.id&&!(s.deviceId==null&&track.label===devices.find(d=>d.deviceId===opt.id)?.label)){
 try{track=await switchTo(opt.id)}catch(e){
 if(!current(t))return;
 choices=choices.filter(q=>q!==opt);opt=choices.find(q=>q.key==='normal')||choices[0];
 track=await connect(null,t);warning='تعذّر فتح العدسة المختارة. '
 }
 }
 if(!current(t))return;
 ratio=opt.scale;
 if(opt.zoom!=null){
 try{
 await track.applyConstraints({advanced:[{zoom:opt.zoom}]});
 if(!current(t))return;
 const actual=info(track).s.zoom;
 if(!Number.isFinite(actual)||Math.abs(actual-opt.zoom)>.025)throw Error('zoom')
 }catch{
 if(!current(t))return;
 if(opt.key==='wide'){
 choices=choices.filter(q=>q!==opt);opt=choices.find(q=>q.key==='normal');ratio=opt.scale;
 try{await track.applyConstraints({advanced:[{zoom:initialZoom}]})}catch{}
 }else if(choices.some(q=>q.key==='wide')&&info(track).s.zoom===choices[0].zoom){opt=choices[0];ratio=opt.scale}
 warning='لم تؤكد الكاميرا تغيير التقريب. '
 }
 }
 if(!current(t))return;
 if(video.srcObject!==stream){
 // Let a just-opened dialog lay out its inline video before starting it.
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 if(!current(t))return;
 video.muted=true;video.playsInline=true;video.srcObject=stream;
 // Some WebKit sessions stall before the first frame. Reattach the same
 // stream once without acquiring another camera or prompting again.
 for(let attempt=0;attempt<2;attempt++){
 let timeout;
 try{
 await Promise.race([video.play(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('video')),attempt?7500:3500)})]);
 break
 }catch(e){
 if(!current(t))return;
 if(!video.paused&&video.readyState>=2&&video.videoWidth)break;
 if(attempt||e.name==='NotAllowedError')throw e;
 video.pause();video.srcObject=null;video.srcObject=stream
 }finally{clearTimeout(timeout)}
 }
 }
 if(!current(t))return;
 select.replaceChildren(...choices.map(o=>new Option(o.title,o.key)));
 select.value=opt.key;select.disabled=choices.length<2;
 note.textContent=warning+(ratio<1?'العدسة الواسعة · مجال الرؤية تقديري.':choices.length>1?'اختر العدسة الأنسب من القائمة.':'نعرض الإطار كاملًا. لم يوفر المتصفح عدسة أوسع.');
 zoomUI?.set({track,scale:opt.scale,zoom:opt.zoom,canZoom:!warning,hasWide:choices.some(o=>o.key==='wide'&&o.id!==opt.id),goal});
 if(warning)note.textContent=warning+note.textContent;
 stable=true;ready?.(stream,ratio)
 }catch(e){if(current(t))fail(e)}
 }
 select.onchange=()=>setup(select.value);
 return {open:()=>setup(),get ratio(){return ratio},get crop(){return zoomUI?.crop||1},get zooming(){return zoomUI?.recent||zoomUI?.busy},get stable(){return stable&&!zoomUI?.busy},close(){
 dead=true;++run;zoomUI?.close();stable=false;select.onchange=null;stop(stream);stream=null;video.pause();video.srcObject=null
 }}
}
