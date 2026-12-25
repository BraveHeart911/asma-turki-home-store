import {zoomBar} from './zoom.js?v=7.2';
import {rearCamera,lensField} from './camera.js?v=7.2';
import {fromSensor,rad,clamp,wrap} from './scan-math.js?v=7.1';

export function sizeLabel(item){
 const cm=x=>Math.round(x)/10;
 if(item.kind==='sofa')return 'عرض الكنبة '+cm(item.w)+' سم · مقياس ثابت';
 return 'العرض '+cm(item.w)+' سم · مقياس ثابت'
}
export function sizeNote(item){
 const fit=window.BaytSpace.sofaSize(item.p);
 if(!fit)return 'المقاسات تقريبية.';
 const d='العمق '+Math.round(item.d/10),h='الارتفاع '+Math.round(item.h/10);
 return d+' سم · '+h+' سم'+(fit.estimatedD||fit.estimatedH?' · تقدير من الصور':'')+(fit.weak?'، دقة العمق أقل.':'.')
}
// Project the unscaled 3D mesh onto the complete camera frame. A tap intersects
// the ground plane using lens height and attitude. Rotation only, no SLAM.
export function liveView({host,renderer,item,root,scene,camera,point,onClose}){
 const section=document.createElement('section');
 section.id='liveFurniture';
 section.innerHTML=`<header><div><b id="lfSize"></b><small id="lfNote"></small></div><button id="lfBack">رجوع</button></header>
 <div id="lfStage"><div id="lfFrame"><video playsinline autoplay muted></video></div></div>
 <footer>
 ${zoomBar('lf')}<div id="lfPrompt"  role="status">جارٍ تشغيل الكاميرا…</div>
 <div id="lfSettings"><label>ارتفاع العدسة عن الأرض <span><input id="lfHeight" inputmode="decimal" placeholder="سم" autocomplete="off"> سم</span></label>
 <select id="lfLens" aria-label="العدسة الخلفية" disabled><option>الكاميرا الخلفية</option></select>
 <button id="lfRotate" disabled>تدوير ٤٥°</button><button id="lfReset" disabled>إعادة الوضع</button></div>
 <small id="lfInfo"></small><small>معاينة تقديرية من مكانك. الزوم يغيّر المشهد كاملًا.</small></footer>`;
 const at=s=>section.querySelector(s),stage=at('#lfStage'),frame=at('#lfFrame'),video=at('video'),height=at('#lfHeight'),canvas=renderer.domElement;
 const prompt=t=>at('#lfPrompt').textContent=t;
 at('#lfSize').textContent=sizeLabel(item);
 at('#lfNote').textContent=sizeNote(item);
 host.append(section);host.dataset.live='true';frame.append(canvas);canvas.hidden=true;
 const abort=new AbortController(),events={signal:abort.signal};
 const model=root.children[0].clone();model.position.set(0,0,0);model.rotation.set(0,0,0);scene.add(model);
 const shadow=root.children[1]?.clone();
 if(shadow){shadow.position.set(0,.002,0);shadow.rotation.y=0;scene.add(shadow)}
 let closed=false,placed=false,view=null,pose=null,zero=null,turn=0,dirty=true,raf=0,last=0,observer;
 const oldShadow=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;renderer.setClearAlpha(0);
 const readHeight=()=>Number(height.value.trim().replace(/[٠-٩]/g,v=>'٠١٢٣٤٥٦٧٨٩'.indexOf(v)).replace(/[٫,]/g,'.'))/100;
 const heightOK=()=>readHeight()>=.4&&readHeight()<=2.3;
 const instruction=()=>!heightOK()?'أدخل ارتفاع عدسة الكاميرا عن الأرض بالسنتيمتر.':pose?'المس الأرض عند مركز القطعة. لفّ الجهاز من مكانك.':'ثبّت العدسة بشكل مستقيم والمس الأرض أسفل منتصف الصورة.';
 function reset(){
 placed=false;canvas.hidden=true;at('#lfRotate').disabled=at('#lfReset').disabled=true;zero=null;turn=0;
 prompt(instruction())
 }
 function close(){
 if(closed)return;
 closed=true;cancelAnimationFrame(raf);abort.abort();observer?.disconnect();view?.close();
 renderer.shadowMap.enabled=oldShadow;renderer.setClearAlpha(1);
 canvas.hidden=false;host.prepend(canvas);section.remove();delete host.dataset.live;onClose()
 }
 const orientation=e=>{
 const a=fromSensor(e.alpha,e.beta,e.gamma,window.screen.orientation?.angle??window.orientation??0);
 if(!a)return;
 if(!pose&&placed)reset();
 pose=a;dirty=true;
 if(!placed&&heightOK()&&view?.stable&&zero===null){zero=a.yaw;prompt(instruction())}
 };
 function configure(){
 if(closed||!view||!video.videoWidth||!stage.clientWidth)return;
 const w=video.videoWidth,h=video.videoHeight;
 const z=Math.min(stage.clientWidth/w,stage.clientHeight/h),W=Math.round(w*z),H=Math.round(h*z);
 if(W<1||H<1)return;
 frame.style.width=W+'px';frame.style.height=H+'px';
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1,Math.sqrt(1450000/(W*H))));
 renderer.setSize(W,H,false);
 const field=lensField(66,view.ratio)*rad;
 camera.aspect=w/h;camera.fov=2*Math.atan(Math.tan(.5*field)*h/Math.max(w,h))/rad;camera.updateProjectionMatrix();
 if(placed){orient();renderer.render(scene,camera)}
 dirty=true
 }
 function orient(){
 camera.position.set(0,readHeight(),0);
 const heading=pose?.yaw!=null&&zero!=null?wrap(pose.yaw-zero)*rad:0;
 camera.rotation.set(-(pose?.pitch||0),-heading,pose?.roll||0,'YXZ');
 camera.updateMatrixWorld(true)
 }
 function draw(time){
 if(closed)return;
 raf=requestAnimationFrame(draw);
 if(!placed||!dirty||time-last<32||!view?.stable)return;
 last=time;dirty=false;orient();
 renderer.render(scene,camera);canvas.hidden=false
 }
 function place(e){
 if(!view?.stable||!e.isPrimary||!video.videoWidth)return;
 if(!heightOK()){prompt(instruction());height.focus();return}
 height.blur();
 const rect=frame.getBoundingClientRect();
 zero=pose?.yaw??null;orient();
 point.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height,.5).unproject(camera).sub(camera.position).normalize();
 const distance=-camera.position.y/point.y;
 if(!Number.isFinite(distance)||distance<0||distance>15||Math.abs(pose?.roll||0)>.52){
 reset();prompt('سوِّ الجهاز والمس نقطة على الأرض أسفل الصورة.');return
 }
 point.multiplyScalar(distance).add(camera.position);
 if(Math.hypot(point.x,point.z)<item.d/2000+.1){reset();prompt('اختر نقطة أبعد قليلًا على الأرض.');return}
 model.position.copy(point);model.rotation.y=turn;
 if(shadow){shadow.position.set(point.x,.002,point.z);shadow.rotation.y=turn}
 at('#lfRotate').disabled=at('#lfReset').disabled=false;placed=true;dirty=true;
 prompt('المس الأرض لنقل القطعة. حجم المجسّم ثابت، ويتغيّر منظوره مع المسافة.')
 }
 at('#lfBack').onclick=close;at('#lfReset').onclick=reset;
 at('#lfRotate').onclick=()=>{turn+=Math.PI/4;model.rotation.y=turn;if(shadow)shadow.rotation.y=turn;dirty=true};
 // Two fingers can never move or resize a piece, even when the first touch lands on the floor.
 let tap=null;
 frame.addEventListener('pointerdown',e=>{tap=e.isPrimary?e:null;if(tap)frame.setPointerCapture(e.pointerId)},events);
 frame.addEventListener('pointercancel',()=>{tap=null},events);
 frame.addEventListener('pointerup',e=>{
 const down=tap;tap=null;
 if(down&&e.pointerId===down.pointerId&&Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)<14)place(e)
 },events);height.oninput=reset;
 host.addEventListener('cancel',e=>{e.preventDefault();e.stopImmediatePropagation();close()},{...events,capture:true});
 window.addEventListener('pagehide',close,events);window.addEventListener('hashchange',close,events);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()},events);
 if(window.DeviceOrientationEvent?.requestPermission)try{DeviceOrientationEvent.requestPermission().catch(()=>{})}catch{}
 window.addEventListener('deviceorientation',orientation,events);
 video.addEventListener('resize',configure,events);observer=new ResizeObserver(configure);observer.observe(stage);
 view=rearCamera({video,select:at('#lfLens'),note:at('#lfInfo'),bar:at('.cam-zoom'),zoomed:configure,change(){canvas.hidden=true;prompt('جارٍ ضبط العدسة…')},
 ready(){configure();if(!placed)reset();else prompt('المقاس ثابت. غيّر الزوم أو المس الأرض لنقل القطعة.')},fail(){view.close();at('#lfInfo').textContent='';prompt('تعذّر تشغيل الكاميرا الخلفية. اسمح لسفاري بالكاميرا أو ارجع لعارض آبل.')}});
 view.open();raf=requestAnimationFrame(draw);
 return close
}
