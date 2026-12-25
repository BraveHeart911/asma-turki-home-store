import {zoomBar} from './zoom.js?v=7.2';
import {rearCamera,lensField} from './camera.js?v=7.2';
import './scan-vision.js?v=7.1';
import {clamp,rad,wrap,optics,fromSensor,measure,jpegFov} from './scan-math.js?v=7.1';
const names=['الأمام','اليمين','الخلف','اليسار'],indices=[0,1,2,3],colors={floor:'#68eed2',ceiling:'#ffd276'};
const num=v=>Number(String(v).trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[،,٫]/g,'.'));
const lensDefault=66,round=n=>Math.round(n),angle=t=>round(t/rad),cm=n=>Number.isFinite(n)?(n/100).toFixed(2)+' م':'غير محدد';
const icon='<svg class="sc-mark" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 12V4h8m14 0h8v8M3 24v8h8m14 0h8v-8M8 13l10-6 10 6v11l-10 5-10-5zM8 13l10 5 10-5m-10 5v11"/></svg>';
// A scale diagram of the proposed empty footprint. It is never a placeholder scan.
function preview(w,l,h,x=0,y=.5,faces=[],welcome=false){
 const W=230*w/Math.max(w,l),L=230*l/Math.max(w,l),H=clamp(h/Math.max(w,l)*190,31,150);
 const project=(u,v,z=0)=>[220+((u-.5)*W-(v-.5)*L)*.78,14+(u*W+v*L)*.355+H-z];
 const corners=[[0,0],[1,0],[1,1],[0,1]],a=corners.map(q=>project(...q)),b=corners.map(q=>project(...q,H));
 const tint=welcome?'#fff4d8':'#143e36',line=welcome?'#d5b77a':'#47776d',floor=welcome?'#345f54':'#e6ddcd';
 const peg=project(x+.5,y),height=H+(W+L)*.355+40;
 const polygon=(pts,c,alpha)=>'<polygon points="'+pts.join(' ')+'" fill="'+c+'" fill-opacity="'+alpha+'" stroke="'+line+'" stroke-width="1.4"/>';
 return '<svg role="img" aria-label="موضع الكاميرا وسط الجدران الأربعة" viewBox="0 0 440 '+height+'">'+
 polygon(a,floor,1)+[0,3,1,2].map(i=>{const j=(i+1)%4;return polygon([a[i],a[j],b[j],b[i]],faces[i]||(welcome?'#f2ead6':'#b4cbbd'),i===0||i===3?(welcome?.17:.7):.12)}).join('')+
 indices.map(i=>{const f=project(...[[.5,0],[1,.5],[.5,1],[0,.5]][i]);return '<path d="M'+peg+'L'+f+'" stroke="'+line+'" stroke-dasharray="4 5" stroke-width="1.6"/><circle cx="'+f[0]+'" cy="'+f[1]+'" r="5" fill="'+line+'"/>'}).join('')+
 '<circle cx="'+peg[0]+'" cy="'+peg[1]+'" r="17" stroke="'+tint+'" fill="none" stroke-width="1.7"/><circle cx="'+peg[0]+'" cy="'+peg[1]+'" r="6" fill="'+tint+'"/>'+
 (welcome?'<path d="M185 75 A54 31 0 1 1 256 75l13 -2m-13 2l1-12" stroke="#ffdd9c" stroke-width="3" fill="none"/><text x="220" y="66" text-anchor="middle" fill="#fffaf3" font-size="20" direction="ltr">360°</text>':'')+'</svg>'
}
function paintColor(s){
 const {pixels:{data,width:w,height:h},floor,ceiling}=s,top=ceiling?.y||h*.14,bottom=floor?.y||h*.9;
 const bins=new Map();
 for(let y=round(top+(bottom-top)*.15);y<top+(bottom-top)*.64;y+=6)for(let x=round(.12*w);x<.88*w;x+=6){
 const p=4*(y*w+x),r=data[p],g=data[p+1],b=data[p+2],v=(r+g+b)/3;
 if(v<58||v>250)continue;
 const key=(r>>5)*64+(g>>5)*8+(b>>5),c=bins.get(key)||[0,0,0,0];c[0]+=r;c[1]+=g;c[2]+=b;c[3]++;bins.set(key,c)
 }
 const max=[...bins.values()].sort((a,b)=>b[3]-a[3])[0];
 return max?'#'+max.slice(0,3).map(v=>round(v/max[3]*.92+16).toString(16).padStart(2,'0')).join(''):'#eadfce'
}
function snapshot(source,kind,pose,fov,crop=1){
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
 if(!w||!h||Math.min(w,h)<110)throw Error('الصورة صغيرة جدًا. اختر لقطة أوضح.');
 const c=document.createElement('canvas'),s=Math.min(1,900/Math.max(w,h),660/w);
 c.width=round(w*s);c.height=round(h*s);
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,(w-w/crop)/2,(h-h/crop)/2,w/crop,h/crop,0,0,c.width,c.height);
 const pixels=ctx.getImageData(0,0,c.width,c.height),data=pixels.data;
 let sum=0,square=0,n=0,fingerprint=[];
 for(let y=5;y<c.height;y+=13)for(let x=5;x<c.width;x+=13){
 const i=(y*c.width+x)*4,v=(data[i]+data[i+1]*2+data[i+2])*.25;
 square+=v*v;sum+=v;n++;fingerprint.push(v)
 }
 if(Math.sqrt(Math.max(0,square/n-(sum/n)**2))<3)throw Error('ما ظهرت حدود واضحة. أظهر الجدار مع الأرض وجرّب إضاءة أفضل.');
 const shot={c,kind,pixels,fingerprint,pose,field:fov,manual:false,hasPose:!!pose};
 analyse(shot,pose?.pitch||0,pose?.roll||0);return shot
}
function analyse(s,pitch,roll){
 Object.assign(s,optics(s.c.width,s.c.height,pitch,roll,s.field));
 Object.assign(s,window.RoomVision.analyze(s.pixels,s));
 s.manual=false;s.color=paintColor(s)
}
function similar(a,b){
 if(!a||!b||a.w!==b.w||a.h!==b.h)return false;
 const u=a.fingerprint,v=b.fingerprint;let d=0;
 for(let j=0;j<u.length;j++)d+=Math.abs(u[j]-v[j]);return d/u.length<1.6
}
const options=(a,n)=>a.map((v,i)=>'<option value="'+i+'" '+(i===n?'selected':'')+'>'+v+'</option>').join('');
export function scanRoom({current,hasPieces,onApply}){
 return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.id='roomScan';dialog.dir='rtl';dialog.lang='ar';dialog.setAttribute('aria-labelledby','scTitle');
 dialog.innerHTML='<div class="sc-nav"><div class="sc-brand">'+icon+'<div><b id="scTitle">امسح مساحتك</b><span id="scPhase"></span></div></div><button id="scLeave" type="button">رجوع للتصميم</button></div><div class="sc-main"></div><input type="file" accept="image/*" id="scFiles" multiple hidden><input type="file" accept="image/*" capture="environment" id="scNative" hidden>';
 document.body.append(dialog);dialog.showModal();
 const $=q=>dialog.querySelector(q),main=$('.sc-main'),photos=[null,null,null,null],abort=new AbortController(),signal=abort.signal;
 let camera=null,near=false,topShot=false;
 let phase='start',height=0,reference=0,fov=lensDefault,active=0,stream=null,liveFrame=0,pose=null,firstHeading=null,closed=false,cameraTicket=0,auto=true,stopped=false,chosen='floor',edits={},roomName='',keep=false,withTint=true,redraw,loading=false;
 const count=()=>photos.filter(Boolean).length,reset=()=>{edits={}};
 function message(t){if($('#scError'))$('#scError').textContent=t}
 function page(p,title,html){phase=p;$('#scPhase').textContent=title;main.innerHTML=html;dialog.scrollTop=0}
 function shutdown(){
 cameraTicket++;camera?.close();camera=null;topShot=false;cancelAnimationFrame(liveFrame);liveFrame=0;
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 const v=$('video');if(v){v.pause();v.srcObject=null}
 window.removeEventListener('deviceorientation',orientation);pose=null
 }
 function exit(){
 if(closed)return;closed=true;abort.abort();shutdown();photos.fill(null);
 dialog.close();dialog.remove();resolve()
 }
 $('#scLeave').onclick=exit;dialog.oncancel=e=>{e.preventDefault();exit()};
 window.addEventListener('hashchange',exit,{signal});window.addEventListener('pagehide',exit,{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='camera'){shutdown();capture(false,'أوقفنا الكاميرا لحماية خصوصيتك. اضغط «تشغيل الكاميرا» للمتابعة.')}},{signal});
 window.addEventListener('resize',()=>{if(phase==='review')requestAnimationFrame(()=>redraw?.())},{signal});
 const err='<div id="scError" class="sc-error" role="alert"></div>';
 function start(){
 shutdown();
 page('start','١ من ٣ · تجهيز الكاميرا',`<div class="sc-hero"><div class="sc-art">${preview(5,4,2.9,0,.5,[],true)}<p>قف قرب الوسط ولفّ يمينًا من نفس النقطة.<br>صوّر كل جدار مرة واحدة.</p></div>
 <div class="sc-start"><div class="sc-label">مسح تجريبي للغرف والمجالس المستطيلة</div><h2 class="sc-heading">أربع لقطات من مكانك</h2>
 <p class="sc-blurb">أمسك الجهاز بالطول ووجّه الكاميرا مباشرة إلى الجدار. يكفي ظهور جزء من التقاء الأرض بالجدار. إذا كان المكان ضيقًا، اختر «قياس قريب» ووجّه المؤشر نحو خط الأرضية. حافظ على ارتفاع العدسة أثناء الدوران.</p>
 <label for="scHeight">ارتفاع العدسة الخلفية عن الأرض</label><div class="sc-unit"><input id="scHeight" inputmode="decimal" placeholder="مثلاً ١٢٠" value="${height||''}"><span>سم</span></div>
 <small>قس المسافة من الأرض إلى عدسة الكاميرا وقت التصوير. نستخدمها لضبط مقياس الغرفة.</small>
 <details ${reference?'open':''}><summary>تحسين الدقة بقياس معروف أو ضبط العدسة</summary><label for="scRef">طول الجدار الأمامي من ركن لركن (اختياري)</label><div class="sc-unit"><input id="scRef" inputmode="decimal" placeholder="العرض الفعلي" value="${reference||''}"><span>سم</span></div>
 <label for="scFov">زاوية رؤية العدسة على الجانب الأطول</label><div class="sc-unit"><input id="scFov" inputmode="decimal" value="${fov}"><span>درجة</span></div>
 <small>نفترض ٦٦° عند غياب معلومات العدسة. استخدم العدسة العادية دون تقريب. القياس المعروف يساعد على تصحيح التقدير.</small></details>
 ${err}<div class="sc-actions"><button class="sc-go" id="scCamera">تشغيل الكاميرا</button><button id="scUpload">اختيار صور</button></div>
 <small>سنطلب إذن الكاميرا وحساس الحركة لتوجيهك. نعالج الصور على جهازك، ونحفظ تصميم المساحة دون الصور. راجع المقاسات قبل الشراء.</small></div></div>`);
 function valid(){
 const n=num($('#scHeight').value),v=num($('#scFov').value),r=num($('#scRef').value);
 if(!(n>=40&&n<=230)){message('أدخل ارتفاع العدسة عن الأرض بالسنتيمتر، بين ٤٠ و٢٣٠.');$('#scHeight').focus();return false}
 if(!(v>=25&&v<=120)||!(r===0||r>=100&&r<=2000)){$('details').open=true;message('تأكد من زاوية العدسة بين ٢٥ و١٢٠ درجة، وعرض الجدار بين ١٠٠ و٢٠٠٠ سم أو اتركه فارغًا.');return false}
 height=n;reference=r;
 if(fov!==v){fov=v;for(const s of photos.filter(Boolean)){if(s.aim)continue;s.field=lensField(v,s.lensRatio||1);analyse(s,s.pitch,s.roll)}}
 reset();return true
 }
 $('#scCamera').onclick=()=>{if(valid())startCamera()};
 $('#scUpload').onclick=()=>{if(valid()){capture(false);$('#scFiles').click()}};
 if(count()){const b=document.createElement('button');b.className='sc-wide';b.textContent='الرجوع إلى اللقطات';b.onclick=()=>{if(valid())count()===4?review():capture(false)};$('.sc-start').append(b)}
 }
 function orientation(e){
 const a=window.screen.orientation?.angle??window.orientation??0;
 const data=fromSensor(e.alpha,e.beta,e.gamma,a);
 if(data){data.at=performance.now();pose=data}
 }
 function currentPose(){return pose&&performance.now()-pose.at<1400?pose:null}
 function strip(){
 $('#scStrip').innerHTML=indices.map((i)=>'<button data-idx="'+i+'" type="button" aria-current="'+(active===i)+'" aria-label="'+names[i]+'">'+(photos[i]?'<canvas width="160" height="105"></canvas><span class="sc-tag">'+(photos[i].floor?'✓':'راجع')+'</span>':'<span class="sc-dash">'+(i+1)+'</span>')+names[i]+'</button>').join('');
 for(const b of $('#scStrip').children){
 const i=+b.dataset.idx,s=photos[i],c=b.querySelector('canvas');
 if(c&&s){const k=Math.max(c.width/s.w,c.height/s.h);c.getContext('2d').drawImage(s.c,(c.width-s.w*k)/2,(c.height-s.h*k)/2,s.w*k,s.h*k)}
 b.onclick=()=>{if(loading||topShot)return;active=i;if(phase==='review'){chosen='floor';updateReview()}else{stopped=true;refreshCapture()}}
 }
 }
 const stripEl='<div id="scStrip" class="sc-strip" aria-label="لقطات الجدران"></div>';
 function refreshCapture(){
 strip();$('#scTarget').textContent='الجدار '+(active+1)+' من ٤ · '+names[active];
 $('#scCount').textContent='اكتملت '+count()+' من ٤';
 $('#scNext').disabled=count()!==4;
 if(phase==='camera'){
 $('#scSnap').textContent=topShot?'قياس ارتفاع السقف':near?'قياس الجدار':'التقاط';
 $('#scNear').checked=near;$('#scNear').disabled=topShot;
 $('#scAuto').disabled=near;$('#scAuto').checked=!near&&auto;
 $('.sc-picture').classList.toggle('sc-aim',near);
 $('#scNext').textContent=topShot?'تخطَّ وأدخل الارتفاع':'مراجعة المساحة';
 if(topShot){$('#scTarget').textContent='السقف · '+names[active];$('#scHint').textContent='ارفع العدسة من مكانك حتى يلامس المؤشر أعلى الجدار نفسه.';return}
 if(near){$('#scHint').textContent='واجه منتصف الجدار ووجّه المؤشر إلى موضع التقاء الأرض بالجدار. حافظ على ارتفاع العدسة.';return}
 }
 $('#scHint').textContent=photos[active]?'اضغط التقاط لاستبدال هذه اللقطة.':active?'لفّ ربع دورة يمينًا وواجه الجدار التالي من نفس المكان.':'واجه الجدار الأمامي واجعل الأرض والجدار واضحين.';
 }
 function capture(camera,msg=''){
 page(camera?'camera':'files','٢ من ٣ · تصوير الجدران',`<div class="sc-head"><h2 class="sc-heading" id="scTarget"></h2><span id="scCount"></span></div>
 ${camera?'<div class="sc-lenses"><select id="scLens" aria-label="عدسة المسح" disabled><option>الكاميرا الخلفية</option></select><label class="sc-opt"><input type="checkbox" id="scNear">قياس قريب</label><small id="scLensInfo"></small></div>':''}
 <div class="sc-work"><div><div class="sc-picture" ${camera?'':'hidden'}><video id="scVideo" disablepictureinpicture autoplay playsinline muted></video><div class="sc-guide"></div><div class="sc-cross"></div></div>
 ${camera?zoomBar('sc')+'<div class="sc-guidance"><span id="scLiveText">وجّه العدسة نحو الأرضية</span><span id="scMotion">جارٍ الاتصال…</span></div>'+err:''}
 ${camera?'<div class="sc-actions"><button id="scSnap" class="sc-go" disabled>التقاط</button><button id="scPause">إيقاف الكاميرا</button></div>':'<div class="sc-art">'+preview(5,4,2.9,0,.5,[],true)+'<p>الأمام ← اليمين ← الخلف ← اليسار</p></div>'}
 ${stripEl}</div>
 <div class="sc-panel"><h3 id="scHint"></h3><p class="sc-blurb">قرّب بإصبعين أو بالشريط، واضغط «الأوسع» لإظهار أكبر مساحة. يكفي جزء من الجدار. عدّل ميل العدسة إلى الأسفل مع ثبات ارتفاعها. في «قياس قريب» نستخدم حساس الحركة ونقيس السقف بلقطة إضافية.</p>
 ${camera?'<label class="sc-opt"><input type="checkbox" id="scAuto" checked>التقاط تلقائي بعد أول صورة عند ثبات الاتجاه</label>':'<div class="sc-actions"><button class="sc-go" id="scResume">تشغيل الكاميرا</button><button id="scNativeBtn">تصوير جدار</button></div>'}
 ${camera?"":err}<div class="sc-actions"><button id="scMore">اختيار صور</button><button class="sc-go" id="scNext">مراجعة المساحة</button></div>
 <small>اختر لقطة واحدة أو أربع صور مرتبة من الأمام باتجاه اليمين. إذا كانت الصور مائلة، عدّل ميل العدسة في المراجعة.</small>
 <button id="scSetup" class="sc-alt">تعديل ارتفاع العدسة أو القياس المرجعي</button></div></div>`);
 refreshCapture();message(msg);
 $('#scMore').onclick=()=>{if(camera){shutdown();capture(false)}$('#scFiles').click()};$('#scNext').onclick=()=>review();
 $('#scSetup').onclick=start;
 if(camera){
 $('#scNear').onchange=e=>{near=e.target.checked;stopped=true;message('');refreshCapture()};
 $('#scPause').onclick=()=>{shutdown();capture(false)};$('#scSnap').onclick=()=>take(false);
 $('#scAuto').checked=!near&&auto;$('#scAuto').onchange=e=>{auto=e.target.checked;stopped=false}
 }else{$('#scResume').onclick=startCamera;$('#scNativeBtn').onclick=()=>$('#scNative').click()}
 }
 async function startCamera(){
 shutdown();const t=cameraTicket;stopped=false;firstHeading=null;
 if(!navigator.mediaDevices?.getUserMedia){capture(false,'التصوير المباشر غير متاح هنا. جرّب سفاري أو اختر أربع صور من جهازك.');return}
 const sensor=window.DeviceOrientationEvent;
 if(sensor?.requestPermission)try{sensor.requestPermission().catch(()=>{})}catch{}
 window.addEventListener('deviceorientation',orientation);
 capture(true);
 try{
 const video=$('video');
 camera=rearCamera({video,select:$('#scLens'),note:$('#scLensInfo'),bar:$('.cam-zoom'),
 change(){stream=null;$('#scSnap').disabled=true},
 ready(feed){stream=feed},
 fail(e){
 if(t!==cameraTicket||closed)return;
 shutdown();capture(false,e.message==='front'?'الكاميرا الخلفية غير متاحة. استخدم «تصوير جدار» أو اختر الصور.':e.message==='ended'?'انقطع التصوير. لقطاتك السابقة موجودة.':'تعذّر تشغيل الكاميرا. اسمح للموقع بالكاميرا في سفاري أو اختر الصور من جهازك.')
 }});
 await camera.open();if(t!==cameraTicket||closed)return;
 let prior,steady=0,then=0;
 const tick=now=>{
 if(t!==cameraTicket||closed)return;
 liveFrame=requestAnimationFrame(tick);if(now-then<75)return;then=now;
 const q=currentPose(),ready=camera?.stable&&video.readyState>=2&&video.videoWidth>0;
 $('#scSnap').disabled=!ready;
 if(!ready){steady=0;return}
 const target=q?.yaw!=null&&firstHeading!=null?wrap(firstHeading+active*90-q.yaw):null;
 const balanced=q&&Math.abs(angle(q.roll))<6&&angle(q.pitch)>-12&&angle(q.pitch)<55;
 let level='ثبّت الجهاز بشكل عمودي',hint='يكفي جزء من خط الأرضية';
 if(q){
 level=Math.abs(angle(q.roll))>6?'عدّل ميل الجهاز الجانبي':angle(q.pitch)>55?'ارفع العدسة قليلًا':angle(q.pitch)<-12?'اخفض العدسة قليلًا':'الميل '+angle(q.pitch)+'°';
 if(target!=null&&Math.abs(target)>6)hint='لفّ '+(target>0?'يمينًا':'يسارًا')+' '+round(Math.abs(target))+'°';
 }else{level='التقاط يدوي · حافظ على استقامة العدسة'}
 const still=q&&prior&&Math.abs(wrap(q.yaw-prior.yaw))<1.2&&Math.abs(q.pitch-prior.pitch)<.022;
 if(near){
 const fresh=q&&performance.now()-q.at<950;
 hint=!fresh?'فعّل الحركة أو ألغِ القياس القريب':topShot?'وجّه المؤشر إلى خط السقف':'وجّه المؤشر إلى خط الأرضية';
 if(fresh&&target!=null&&Math.abs(target)>12)hint='لفّ '+(target>0?'يمينًا':'يسارًا')+' '+round(Math.abs(target))+'°';
 level=fresh?'الميل '+angle(q.pitch)+'°':'';
 }
 if(!near&&!camera.zooming&&auto&&!stopped&&balanced&&still&&target!=null&&Math.abs(target)<6&&!photos[active]){
 steady=steady||now;hint='اثبت لحظة لالتقاط الجدار';if(now-steady>1100){steady=0;take(true);return}
 }else steady=0;
 prior=q;
 $('#scMotion').textContent=level;$('#scLiveText').textContent=hint
 };
 liveFrame=requestAnimationFrame(tick)
 }catch(e){if(closed||t!==cameraTicket)return;shutdown();capture(false,e.message==='front'?'الكاميرا الخلفية غير متاحة. استخدم «تصوير جدار» أو اختر الصور.':'تعذّر تشغيل الكاميرا. اسمح للموقع بالكاميرا في سفاري أو اختر الصور من جهازك.')}
 }
 function accept(s,automatic=false){
 const other=photos.findIndex((p,i)=>i!==active&&similar(s,p));
 if(other!==-1)throw Error('اللقطة مطابقة لجدار '+names[other]+'. وجّه الكاميرا إلى الجدار التالي.');
 if(automatic&&!s.floor)throw Error('خط الأرضية غير واضح. أظهره ثم اضغط «التقاط» لتراجعه بنفسك.');
 photos[active]=s;reset();
 if(s.pose?.yaw!=null&&firstHeading==null)firstHeading=wrap(s.pose.yaw-active*90);
 stopped=false;
 if(count()<4){do{active=(active+1)%4}while(photos[active])}
 }
 function take(automatic){
 if(phase!=='camera'||!stream||!camera?.stable)return;
 const q=currentPose();
 if(near){
 if(!q||performance.now()-q.at>950){message('نحتاج إذن الحركة لتحديد الميل. اسمح به أو ألغِ القياس القريب.');return}
 if(Math.abs(angle(q.roll))>10){message('سوِّ الجهاز جانبيًا واجعل الخط أفقيًا.');return}
 const heading=firstHeading!=null&&q.yaw!=null?wrap(firstHeading+active*90-q.yaw):0;
 if(Math.abs(heading)>15){message('واجه الجدار المطلوب قبل القياس.');return}
 const tilt=q.pitch/rad*(topShot?-1:1);
 if(tilt<4||tilt>74){message(topShot?'ارفع العدسة نحو التقاء السقف بالجدار.':'ميّل العدسة لأسفل نحو التقاء الأرض بالجدار.');return}
 if(topShot){
 const s=photos[active],dist=height/Math.tan(s.pitch);
 const predicted=height-dist*Math.tan(q.pitch);
 if(predicted<200||predicted>600){message('الارتفاع خارج النطاق. راجع نقطة التصويب أو تخطَّ وأدخل المقاس.');return}
 s.topPitch=q.pitch;review();return
 }
 }
 if(!near&&q&&(Math.abs(angle(q.roll))>16||Math.abs(angle(q.pitch))>55)){message('اجعل العدسة في مواجهة الجدار وعدّل ميل الجهاز.');return}
 try{const shot=snapshot($('video'),'camera',q,lensField(fov,camera.ratio),camera.crop);shot.lensRatio=camera.ratio;
 if(near){
 shot.aim=true;shot.floor={y:shot.h/2,slope:Math.tan(q.roll),confidence:1,manual:true};shot.ceiling=null;shot.color=paintColor(shot);
 }
 accept(shot,automatic);if(count()===4){
 if(near){topShot=true;refreshCapture();message('');return}
 review();return}
 refreshCapture();message(shot.floor?'':'لم يظهر خط الأرضية بوضوح. ستتمكن من تحديده عند المراجعة.')
 }catch(e){stopped=true;message(e.message)}
 }
 async function files(e){
 const list=Array.from(e.target.files||[]);e.target.value='';if(!list.length||loading||closed)return;
 if(list.length>4){message('اختر أربع صور فقط، واحدة لكل جدار.');return}
 if(phase==='camera'||phase==='review'&&list.length===4){shutdown();capture(false)}
 if(list.length===4){active=0}
 else if(list.length>1&&list.length>4-count()){message('اختر لقطة واحدة لاستبدال الجدار الحالي أو أربع صور لتحديث المسح.');return}
 loading=true;main.inert=true;message('جارٍ قراءة الصور على جهازك…');
 try{
 for(const [i,file] of list.entries()){
 const url=URL.createObjectURL(file),pic=new Image();pic.src=url;
 try{await pic.decode();if(closed)return;
 let field=fov;
 if(fov===lensDefault&&file.type==='image/jpeg'){
 const fl=jpegFov(await file.slice(0,160000).arrayBuffer());
 if(fl){const q=Math.min(pic.width,pic.height)/Math.max(pic.width,pic.height);field=2*Math.atan(43.2666/(2*fl*Math.hypot(1,q)))/rad}
 }
 if(closed)return;
 if(list.length===4)active=i;
 const s=snapshot(pic,'files',null,field);
 if(list.length===4&&i===0)photos.fill(null);
 accept(s);if(phase==='files')refreshCapture()
 }finally{URL.revokeObjectURL(url)}
 }
 if(count()===4)review();else message('')
 }catch(e){message(e.name==='EncodingError'?'تعذّرت قراءة الصورة. جرّب JPG أو PNG.':e.message||'اختر صورة واضحة.');if(phase==='files')refreshCapture()}
 finally{loading=false;main.inert=false}
 }
 $('#scFiles').onchange=$('#scNative').onchange=files;
 const dims=['width','length','height'],labels=['العرض','الطول','الارتفاع'];
 const input=k=>$('#sc-'+k),read=()=>dims.map(k=>num(input(k).value));
 const good=(v,i)=>v>=(i===2?200:100)&&v<=(i===2?600:2000);
 const estimate=()=>measure(photos,height,reference);
 function review(){
 shutdown();chosen='floor';
 const missing=photos.findIndex(s=>!s.floor);
 active=missing<0?0:missing;
 page('review','٣ من ٣ · مراجعة المساحة',`<div class="sc-head"><h2 class="sc-heading" id="scTarget"></h2><span id="scDist"></span></div>
 <div class="sc-work"><div><div class="sc-picture"><canvas tabindex="0" aria-label="حرّك الخط المختار بالسحب أو بأسهم أعلى وأسفل" id="scImage"></canvas></div>
 <div class="sc-controls">
 <button id="scFloor"><span class="sc-dot" style="background:#3cbfa3"></span>الأرضية</button>
 <button id="scCeil"><span class="sc-dot" style="background:#e8ab40"></span>السقف</button>
 <button id="scDrop">إزالة الخط</button><button id="scDetect">إعادة التحديد</button></div>
 <small id="scExplain"></small>
 ${stripEl}
 <details><summary id="scAngle"></summary><div class="sc-row"><label for="scPitch">ميل العدسة للأسفل بالدرجات</label><output id="scDegrees"></output><input type="range" min="-40" max="75" step=".5" id="scPitch" dir="ltr"></div>
 <small>اجعل الميل صفرًا إذا كانت الكاميرا مستقيمة. تغييره يعيد تحديد الخطوط في هذه الصورة.</small></details>
 <div class="sc-controls"><button id="scRetake">إعادة التصوير</button><button id="scReplace">استبدال الصورة</button><button id="scSetup">ضبط المرجع</button></div></div>
 <div class="sc-panel"><div class="sc-mini"><h3>مساحتك بالمقاسات</h3><span>بالسنتيمتر</span></div>
 <div class="sc-summary" id="scSample"></div>
 <div class="sc-dims">${dims.map((k,i)=>'<label>'+labels[i]+'<input id="sc-'+k+'" placeholder="أدخل" inputmode="decimal" autocomplete="off"></label>').join('')}</div>
 <div class="sc-tip" id="scTip" aria-live="polite"></div>
 <button id="scAutoDims" class="sc-alt" hidden>استعادة المقاسات التلقائية</button>
 <div class="sc-row"><label for="scName">اسم المساحة (اختياري)</label><input id="scName" maxlength="50" placeholder="مثلاً مجلس الضيوف"></div>
 <label class="sc-opt"><input type="checkbox" id="scTint">تقريب ألوان الجدران من الصور</label>
 ${hasPieces?'<label class="sc-opt"><input type="checkbox" id="scKeep">نسخ الأثاث الحالي إلى المساحة الجديدة</label>':''}
 <small>المقاسات تقديرية. راجع الخطوط والأبعاد وعدّلها قبل الاعتماد عليها. يبقى تصميمك السابق محفوظًا.</small>
 ${err}<button class="sc-go sc-wide" id="scResult">إنشاء المساحة وتوزيع الأثاث</button></div></div>`);
 $('#scRetake').onclick=startCamera;$('#scReplace').onclick=()=>$('#scFiles').click();$('#scSetup').onclick=start;
 $('#scName').value=roomName;$('#scName').oninput=e=>roomName=e.target.value;
 $('#scTint').checked=withTint;$('#scTint').onchange=e=>{withTint=e.target.checked;recalc()};
 if(hasPieces){$('#scKeep').checked=keep;$('#scKeep').onchange=e=>keep=e.target.checked}
 $('#scFloor').onclick=()=>{chosen='floor';updateReview()};
 $('#scCeil').onclick=()=>{chosen='ceiling';updateReview()};
 $('#scDrop').onclick=()=>{const s=photos[active];s[chosen]=null;if(chosen==='ceiling')delete s.topPitch;s.color=paintColor(s);updateReview()};
 $('#scDetect').onclick=()=>{const s=photos[active];s.aim=false;delete s.topPitch;analyse(s,s.pitch,s.roll);updateReview()};
 $('#scPitch').oninput=e=>$('#scDegrees').textContent=e.target.value+'°';
 $('#scPitch').onchange=e=>{const s=photos[active];s.aim=false;delete s.topPitch;analyse(s,num(e.target.value)*rad,s.roll);updateReview()};
 for(const k of dims)input(k).oninput=()=>{edits[k]=input(k).value;message('');recalc()};
 $('#scAutoDims').onclick=()=>{reset();recalc()};
 const image=$('#scImage');
 let fit,drag=null;
 redraw=()=>{
 if(phase!=='review'||closed)return;
 const s=photos[active],r=image.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);
 if(!r.width||!r.height)return;
 image.width=round(r.width*d);image.height=round(r.height*d);
 const ctx=image.getContext('2d'),z=Math.min(r.width/s.w,r.height/s.h),w=s.w*z,h=s.h*z,x=(r.width-w)/2,y=(r.height-h)/2;
 fit={x,y,z,w,h};ctx.scale(d,d);ctx.drawImage(s.c,x,y,w,h);
 ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 for(const kind of ['floor','ceiling']){
 const f=s[kind];if(!f)continue;
 const k=f.y*z+y,dy=f.slope*w/2,col=colors[kind],sel=chosen===kind;
 ctx.beginPath();ctx.moveTo(x,k-dy);ctx.lineTo(x+w,k+dy);ctx.strokeStyle='#112620b3';ctx.lineWidth=sel?5:3.5;ctx.stroke();
 ctx.strokeStyle=col;ctx.lineWidth=sel?3:2;ctx.stroke();
 ctx.beginPath();ctx.arc(x+w/2,k,sel?9:6,0,2*Math.PI);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='#163f37';ctx.lineWidth=2;ctx.stroke();
 const py=clamp(k+(kind==='floor'?-21:21),y+14,y+h-14);
 ctx.fillStyle='#122c25eb';ctx.fillRect(x+w-79,py-12,70,24);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='12px Readex, sans-serif';ctx.fillStyle=col;ctx.fillText(kind==='floor'?'الأرضية':'السقف',x+w-44,py)
 }
 };
 function moveLine(v){
 const s=photos[active],floor=chosen==='floor',a=floor?Math.max(1,s.horizon+4):1,b=floor?s.h-1:Math.min(s.h-1,s.horizon-4);
 if(a>b){message('هذا الحد خارج زاوية التصوير. جرّب إعادة التصوير.');return}
 if(chosen==='ceiling')delete s.topPitch;s[chosen]={y:clamp(v,a,b),slope:s[chosen]?.slope??Math.tan(s.roll),confidence:1,manual:true};
 s.manual=true;redraw();recalc()
 }
 function dragLine(e){
 const f=fit,r=image.getBoundingClientRect(),s=photos[active],x=(e.clientX-r.left-f.x)/f.z-s.w/2,y=(e.clientY-r.top-f.y)/f.z;
 if(e.type==='pointerdown'){
 if(Math.abs(x)>s.w/2||y<0||y>s.h)return;
 const other=chosen==='floor'?'ceiling':'floor',line=s[other];
 if(line&&Math.abs(line.y+line.slope*x-y)*f.z<21)chosen=other;
 drag=e.pointerId;image.setPointerCapture(drag)
 }
 if(e.pointerId!==drag)return;
 moveLine(y-x*(s[chosen]?.slope??Math.tan(s.roll)))
 }
 image.onpointerdown=image.onpointermove=dragLine;
 image.onlostpointercapture=image.onpointercancel=image.onpointerup=()=>{drag=null;photos[active].color=paintColor(photos[active]);updateReview()};
 image.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const s=photos[active];moveLine((s[chosen]?.y??s.h*(chosen==='floor'?.8:.2))+(e.key==='ArrowUp'?-1:1)*(e.shiftKey?10:1));s.color=paintColor(s);updateReview()};
 $('#scResult').onclick=()=>{
 const values=read(),bad=values.findIndex((v,i)=>!good(v,i));
 if(bad>=0){message(bad===2?'أدخل الارتفاع بين ٢٠٠ و٦٠٠ سم.':'أدخل '+labels[bad]+' بين ١٠٠ و٢٠٠٠ سم.');input(dims[bad]).focus();return}
 const [w,l,h]=values.map(n=>round(n*10)),{origin}=estimate();
 const data={width:w,length:l,height:h,name:roomName.trim()||'مساحتي الجديدة',keep,origin:{x:round(w*origin.x),y:round(l*origin.y)},source:photos.some(p=>p.kind==='camera')?'camera':'files'};
 if(withTint)data.wallColors=photos.map(s=>s.color);
 try{onApply(data);exit()}catch(e){console.error(e);message('تعذّر إنشاء المساحة، حاول مرة أخرى.')}
 };
 updateReview()
 }
 function updateReview(){
 const s=photos[active];strip();
 $('#scTarget').textContent='الجدار '+(active+1)+' · '+names[active];
 $('#scAngle').textContent=(s.aim?'قياس قريب · ':'')+'ميل العدسة '+angle(s.pitch)+'° · '+(s.hasPose?'قياس الجهاز':'تعديل يدوي')+' · زاوية الرؤية '+angle(s.field*rad)+'°';
 $('#scPitch').value=s.pitch/rad;$('#scDegrees').textContent=$('#scPitch').value+'°';
 $('#scFloor').setAttribute('aria-pressed',chosen==='floor');$('#scCeil').setAttribute('aria-pressed',chosen==='ceiling');
 $('#scDrop').disabled=!s[chosen]&&!(chosen==='ceiling'&&Number.isFinite(s.topPitch));
 $('#scExplain').textContent=chosen==='ceiling'&&Number.isFinite(s.topPitch)?'تم قياس السقف بلقطة مستقلة. يمكنك تعديل الارتفاع في المقاسات.':(s[chosen]?'اسحب الخط إلى ':'المس الصورة لتحديد ')+(chosen==='floor'?'ملتقى الجدار بالأرض.':'ملتقى الجدار بالسقف.')+' إذا كان الحد مخفيًا، أدخل المقاس يدويًا.';
 message('');redraw();recalc()
 }
 function recalc(){
 const m=estimate(),a=m.a[active],tips=[];
 $('#scDist').textContent=a.dist?'بعد الجدار عنك ≈ '+cm(a.dist*m.k):'راجع خط الأرضية';
 for(const key of dims)if(!(key in edits))input(key).value=m[key]?round(m[key]):'';
 $('#scAutoDims').hidden=!Object.keys(edits).length;
 const [w,l,h]=read();
 const ok=[w,l,h].every(good);
 $('#scSample').innerHTML=ok?preview(w,l,h,m.origin.x,m.origin.y,withTint?photos.map(s=>s.color):[]):'';
 const missing=indices.filter(i=>!m.a[i].dist);
 if(missing.length)tips.push('حدّد خط الأرضية في '+missing.map(i=>names[i]).join(' و')+' أو أدخل المقاس الناقص.');
 if(photos.some(s=>Number.isFinite(s.topPitch)))tips.push('حسبنا الارتفاع من قياس السقف الإضافي.');
 if(photos.some(s=>s.kind==='camera'&&!s.hasPose&&!s.aim))tips.push('تعذّرت قراءة الميل. اضبط زاوية كل صورة مائلة.');
 if(!m.height)tips.push('حدّد خط السقف في لقطة واضحة أو أدخل الارتفاع.');
 if(m.inconsistent)tips.push('اختلف ارتفاع السقف بين الصور. راجع خطوط السقف وميل العدسة.');
 if(m.tilt||!missing.length&&m.weak)tips.push('راجع الخطوط المائلة وغير الواضحة.');
 if(reference&& !('width' in edits))tips.push('عرض الجدار الأمامي حسب قياسك '+reference+' سم.');
 if(!ok&&w&&l&&h)tips.push('راجع الأبعاد الخارجة عن النطاق قبل الاستمرار.');
 $('#scTip').textContent=tips.join(' ')
 }
 start()
 })
}
