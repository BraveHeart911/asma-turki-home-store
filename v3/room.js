'use strict';
/* A shared perspective editor for the film, catalogue and calibrated room. */
window.RoomUI=function({$,esc,sar,im,look,mem,keep,toast,sync,planner,by,db,cart}){
const P=id=>by()[id],supports=BaytSalon.supports,lens=BaytLens,money=n=>sar(n)+' ر.س',cl=(x,a,b)=>Math.min(b,Math.max(a,x)),clone=x=>JSON.parse(JSON.stringify(x));
const kinds={sofa:'الكنب',art:'اللوحات',cushion:'المخدات',tree:'الأشجار',chair:'الكراسي',table:'الطاولات'};
const cache={},name=p=>BaytSalon.name(p)||p.t||p.name,kind=o=>P(o?.pid)?.kind;
let cut=.52, D,selected,prev=[],start,scope,active=false,frame,cv,box,ro,latest,imported,msg,project,stop,revision,compare=false,drawn=[],beforePan=0;
const fetchPicture=n=>{if(!n||cache[n])return;const i=new Image();cache[n]=i;i.onload=request;i.onerror=()=>delete cache[n];i.src=window.__bayt?.url(n)||n};
const cur=()=>D.parts.find(o=>o.id===selected), uid=()=>Core.key();
const sample=(light=false)=>({id:'room-design-01',width:5500,length:4600,height:3180,name:'تنسيق المجلس',cam:0,pan:0,zoom:1,light:1,parts:[
 {id:'main',pid:light?'695786585':'245987653',x:0,y:640},
 {id:'print',pid:'427655566',x:0,y:10,z:1220},
 {id:'left',pid:'1819393531',x:-1850,y:610},
 {id:'right',pid:'1690511406',x:1810,y:490},
 {id:'c1',pid:light?'1658537587':'1665800392',parent:'main',side:-.339},
 {id:'c2',pid:light?'1658537587':'70823642',parent:'main',side:.339}
]});
function fromPlan(m){msg=m}
function lift(m){
 const a=m.room,xx=a.poly.map(q=>q[0]),yy=a.poly.map(q=>q[1]),lo=Math.min(...xx),top=Math.min(...yy),width=Math.max(...xx)-lo,length=Math.max(...yy)-top;
 const d={...sample(),name:a.name,id:a.id,finish:a.finish,style:a.style,width,length,height:a.height||2800,lo,top,parts:[],plan:true,adopted:a.adopted||[],measured:!a.unmeasured};
 for(let item of [...a.items,...a.art,...a.loose,...a.kids]){
 let p=P(item.pid);if(!p||item.owned)continue;
 const point=item.anchor?.daily||item;
 let x=point.x!=null?point.x-lo-width/2:0,y=point.y!=null?point.y-top:630;
 if(p.kind!=='art'&&Math.abs(x)>width/2)x=0;
 if(p.kind==='art'){x=(item.s??width/2)-width/2;y=5}
 let slot={id:item.id,pid:p.id,v:item.v||'',x,y,z:p.kind==='art'?Math.max(0,(item.y??1650)-(p.h||200)/2):0,side:-.3,parent:item.parent,qty:item.qty||1,orig:true,from:item.from,lock:item.locked||item.pinned,owned:!!item.owned,later:!!item.later,a:point.a||point.r||0,edge:item.edge||0};
 if(p.kind==='cushion'){
   slot.parent=slot.parent||d.parts.find(x=>x.iid===item.lensParent&&item.lensParent)?.id||d.parts.find(q=>kind(q)==='sofa')?.id;
   let n=d.parts.filter(q=>kind(q)==='cushion'&&q.parent===slot.parent).length;
   slot.side=item.lensSide??[-.332,.332,0,-.168,.168][n%5]
  }
  slot.iid=item.iid;
 d.parts.push(slot)
 }
 if(m.pid&&!m.id&&P(m.pid)&&!d.parts.find(o=>o.pid===m.pid))d.parts.push({id:uid(),pid:m.pid,x:0,y:P(m.pid).kind==='art'?5:600,z:P(m.pid).kind==='art'?1100:0,v:m.v||''});
 return d
}
// Suggest a composition for an empty room. Dimensions are an initial filter only.
function suggest(d){
 let available=d.width;
 const obstacles=[...(msg.room.windows||[]),...(msg.room.doors||[])].filter(o=>!o.edge).sort((a,b)=>a.off-b.off);
 let left=0,right=0,cursor=0;
 for(let o of [...obstacles,{off:d.width,w:0}]){if(o.off-cursor>right-left){left=cursor;right=o.off}cursor=Math.max(cursor,o.off+o.w)}
 available=right-left;
 let offset=(left+right-d.width)/2;
 const fixtures=sample(available<3200).parts;
 const pick=(id,pid,x,z,y)=>{let p=P(pid);if(!p||p.stock!=='in')return;d.parts.push({id,pid,x,z,y})};
 if(available>=2000){
  const sofa=available>=2850?'245987653':'695786585';
  pick('main',sofa,offset,0,Math.min(600,d.length/4));
  for(let side of [-.32,.32])d.parts.push({id:side<0?'c1':'c2',pid:side<0?'1665800392':'70823642',parent:'main',side});
 }
 const art=['427655566','927209594','1640909923'].find(pid=>P(pid).w+150<available&&P(pid).h+1190<d.height);
 if(art)pick('print',art,offset,Math.min(d.height-P(art).h-100,1330),5);
 if(available>3940)pick('left','1819393531',offset-available*.33,0,570);
 if(available>4450&&d.height>2280)pick('right','1690511406',offset+available*.33,0,430);
 d.suggested=true
}
function arrange(st){
 let list=[];
 for(const o of st.parts){
   let p=P(o.pid);if(!supports(p)||o.v||o.owned)continue;
   const o2={...o,p};
   if(p.kind==='cushion'){
     let on=st.parts.find(q=>q.id===o.parent&&kind(q)==='sofa')||st.parts.find(q=>kind(q)==='sofa');
     if(!on)continue;
     o2.x=on.x+(o.side||0)*P(on.pid).w;o2.y=on.y+70;o2.z=on.pid==='245987653'?357:380;o2.angle=(o.side||0)*.25
   }
   list.push(o2);
 }
 return list;
}
function request(){if(!active||frame)return;frame=requestAnimationFrame(()=>{frame=0;paint()})}
function paint(){
 if(!active||!cv.isConnected)return;const state=D;
 const w=cv.clientWidth,h=cv.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
 if(!w||!h)return;
 if(cv.width!==Math.round(w*ratio)||cv.height!==Math.round(h*ratio)){cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio)}
 const c=cv.getContext('2d');if(!c)return;
 c.setTransform(ratio,0,0,ratio,0,0);const list=arrange(state);
 list.forEach(s=>fetchPicture(lens.source(s.p)));fetchPicture('../site/h/s/695786585.webp');
 let area=Math.min(state.width,Math.max(3400,state.width*.98));
 
 let adj=state.cam>0?.94:1;
 const view={...state,cam:D.cam,light:D.light,pan:D.pan,zoom:D.zoom*adj*(state.length<2700?.79:.94),frame:Math.max(3200,area),lift:.06};
 latest=lens.draw(c,w,h,view,list,cache);drawn=latest.hits;
 if(compare){
 const left=arrange(start);left.forEach(s=>fetchPicture(lens.source(s.p)));
 c.save();c.beginPath();c.rect(0,0,w*cut,h);c.clip();lens.draw(c,w,h,{...view,finish:start.finish},left,cache);c.restore();
 }
 const pin=$('#spot');let hit=drawn.find(o=>o.id===selected);
 pin.hidden=!hit||compare;
 if(hit){pin.style.left=cl(hit.left+hit.bw*.68,19,w-19)+'px';pin.style.top=cl(hit.top+hit.bh*.33,24,h-24)+'px'}
}
const cost=d=>d.parts.reduce((a,o)=>a+(P(o.pid)?.stock==='in'&&!o.owned&&!o.later?P(o.pid).price*(o.qty||1):0),0);
function push(){prev.push(clone(D));if(prev.length>30)prev.shift();D.rev=(D.rev||0)+1;compare=false}
function save(){keep('room-last',D)}
function select(o){selected=o?.id||'';if(o)scope=kind(o);compare=false}
function swap(pid,add=false){
 let old=cur(),p=P(pid);
 if(!p||(p.stock!=='in'&&p.kind!=='table')||!supports(p))return;
 if(old&&kind(old)===p.kind&&!add){
 if(old.lock)return toast('القطعة مثبّتة. فكّ التثبيت من المخطط أولاً');
 if(old.pid===pid)return;
 push();old.pid=pid;old.v='';if(p.kind==='art')old.z=Math.max(0,Math.min(D.height-p.h-100,1220));
 }else{
 if(p.kind==='cushion'&&!D.parts.some(q=>kind(q)==='sofa'))return toast('أضف كنبة أولاً عشان نضع المخدة عليها');
 const parent=D.parts.find(q=>kind(q)==='sofa'),count=D.parts.filter(q=>kind(q)===p.kind).length;
 const o={pid,id:uid(),x:p.kind==='tree'?-D.width*.32:p.kind==='chair'?D.width*.32:count?(count%2?1:-1)*D.width*.27:0,y:p.kind==='art'?5:p.kind==='table'?D.length*.35:p.kind==='chair'?D.length*.31:620,z:p.kind==='art'?Math.max(0,Math.min(D.height-p.h-120,1160)):0};
 if(p.kind==='cushion'){o.parent=parent.id;o.side=[-.33,.33,0,-.17,.17][count%5]}
 push();D.parts.push(o);select(o)
 }
}
function refresh(){
 let q=cur(),p=P(q?.pid),original=cost(start),total=cost(D),diff=total-original,wall=D.width;
 let opts=db().filter(p=>kind({pid:p.id})===scope&&supports(p)&&!p.variants?.length&&(p.stock==='in'||p.kind==='table'));
 const list=$('#stagePieces');
 const last=list.scrollLeft;
 $('#compareRange').hidden=!compare;$('#compareLabels').hidden=!compare;
 $('#compareRange').style.setProperty('--split',(cut*100)+'%');
 $('#looks').hidden=!!D.plan&&!D.suggested;
 $('#stageBuy').disabled=compare;
 document.querySelectorAll('[data-decor]').forEach(b=>b.setAttribute('aria-pressed',String((D.style||'garden')===b.dataset.decor)));
 list.innerHTML=D.parts.map(o=>`<button data-slot="${esc(o.id)}" aria-label="${esc(name(P(o.pid)))}" aria-pressed="${o.id===selected}">${im(supports(P(o.pid))?lens.source(P(o.pid)):P(o.pid).img,name(P(o.pid)))}${o.qty>1?'<small>×'+o.qty+'</small>':''}</button>`).join('')||'<p>اختر قطعة للبدء</p>';
 list.scrollLeft=last;
 $('#stageHeaders').innerHTML=Object.entries(kinds).map(([k,n])=>`<button data-kind="${k}" aria-pressed="${scope===k}">${n}</button>`).join('');
 const curPrice=p?.price||0;
 const oldList=$('#choice').scrollTop;
 $('#choice').innerHTML=opts.map(a=>`<button data-switch="${a.id}" aria-pressed="${q?.pid===a.id}">${im(lens.source(a),name(a))}<span><b>${esc(name(a))}</b><small>${a.w?Math.round(a.w/10)+' سم · ':''}${a.stock==='in'?money(a.price):'للمعاينة · نافدة'}</small>${p&&p.stock==='in'&&a.stock==='in'&&a.price!==curPrice?`<em>${curPrice>a.price?'توفّر':'تزيد'} ${money(Math.abs(curPrice-a.price))}</em>`:''}</span></button>`).join('')||'<p class="fine">هذه الفئة غير متاحة للشراء حاليًا. تقدر تستعرض تفاصيلها في المتجر.</p>';
 $('#choice').scrollTop=oldList;
 if(scope==='table'&&!q)$('#chosen').textContent='الطاولات نافدة. تقدر تجربها فقط.';
 $('#chosen').innerHTML=q?`<a href="#p-${p.id}">${esc(name(p))} ↗</a><span>${p.stock!=='in'?'نافدة · للعرض':q.later?'مؤجّلة':money(p.price)}</span><button data-room="delete" aria-label="إزالة القطعة" ${q.lock?'disabled':''}>حذف</button>`:'اختر قطعة لإضافتها';
 $('#roomCost').textContent=money(total);
 $('#stageCount').textContent=D.parts.filter(o=>!o.later&&P(o.pid).stock==='in').reduce((s,o)=>s+(o.qty||1),0)+' قطع · قبل الشحن';
 $('#delta').textContent=diff?(diff<0?'وفّرت ':'زيادة ')+money(Math.abs(diff)):'';
 $('#stageBuy').disabled=!total||compare;
 $('#undoView').disabled=!prev.length;
 $('#fitState').textContent=p?.w&&p.kind==='sofa'?(p.w>wall?'أعرض من الجدار بـ '+Math.round((p.w-wall)/10)+' سم':'يتبقّى من عرض الجدار '+Math.round((wall-p.w)/10)+' سم إجمالًا')+' · العمق غير موثّق':p&&!supports(p)?'القطعة بالقائمة فقط، لا تتوفر صورة مناسبة لها.':'';
 $('#planTitle').textContent=D.name;
 $('#measureView').textContent=(D.measured?'':'مثال · ')+Math.round(D.width/10)+' × '+Math.round(D.length/10)+' سم';
 $('#reviewHint').textContent=D.suggested?'اقتراح مبدئي حسب عرض الغرفة. تأكد من الممرات والعمق في المخطط.':D.plan?'تصوّر أمامي تقريبي لأبعاد الغرفة. اتجاه القطع والفتحات والزوايا تُراجع على المخطط.':'منظور تقريبي بصور القطع الأصلية. راجع القياسات قبل الطلب.';
 $('#measureView').disabled=!!D.plan;$('#syncPlan').textContent=D.plan?'ارجع لمخططي':'وزّعها بالمخطط';
 $('#stagePlus').hidden=!q||q.lock||p.stock!=='in'||!supports(p);
 $('[data-room="compare"]').setAttribute('aria-pressed',compare);
 $('[data-room="compare"]').textContent=compare?'ارجع لتنسيقي':'قبل التعديل';
 $('[data-room="night"]').textContent=D.light?'إضاءة مسائية':'ضوء النهار';
 $('#editAction').textContent=scope==='table'?'للمعاينة فقط · لا تُحسب في المجموع':q?'بدّل القطعة':'أضف للتنسيق';
 document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.camera===D.cam));
 look($('#main'));save();request();
}
function sendBack(){
 if(D.plan&&imported&&msg&&D.id===msg.room.id){
 const changes=[];
 for(let o of imported.parts.filter(a=>a.orig)){
 let n=D.parts.find(x=>x.id===o.id);if(!n)changes.push({id:o.id,remove:true});else if(n.pid!==o.pid)changes.push({id:o.id,pid:n.pid,v:n.v||'',q:o.qty||1});
 }
 for(let o of D.parts.filter(x=>!x.orig&&P(x.pid).stock==='in'))changes.push({iid:'lens:'+uid()+':'+o.id,pid:o.pid,v:o.v||'',q:o.qty||1,side:o.side,parent:o.parent,x:D.lo+D.width/2+o.x,y:D.top+o.y,at:kind(o)==='art'?{edge:0,s:D.width/2+o.x,y:o.z+P(o.pid).h/2}:undefined});
 planner({ath:'inside-return',roomId:D.id,style:D.style||'garden',finish:D.finish,changes})
 }else{
 const lines=D.parts.filter(o=>P(o.pid).stock==='in').map(o=>({iid:o.id,pid:o.pid,parent:o.parent,side:o.side,q:o.qty||1,v:o.v||'',x:D.width/2+o.x,y:o.y,at:kind(o)==='art'?{edge:0,s:D.width/2+o.x,y:o.z+(P(o.pid).h||0)/2}:undefined}));
 if(!lines.length){location.hash='#plan';return}
 planner({ath:'open',lensKey:D.id,finish:D.finish,style:D.style,ceil:D.height,name:D.name,w:D.width,h:D.length,measured:D.measured,key:'lens:'+D.id+':'+D.parts.map(o=>o.pid+'-'+Math.round(o.x||0)).join('.'),lines});
 }
 location.hash='#plan'
}
function tap(e){
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.decor){
   if(D.plan&&!D.suggested)return;
   const looks={garden:['245987653','427655566','1665800392','70823642'],blue:['695786585','486911130','1658537587','1658537587'],date:['790857771','927209594','1812148224','1739828427']};
   const ids=looks[d.decor].slice();if(P(ids[0]).w>D.width)ids[0]='695786585';if(P(ids[1]).w>D.width||P(ids[1]).h>D.height-1080)ids[1]='927209594';if(!ids)return;
   push();D.style=d.decor;D.finish=({garden:'cream',blue:'olive',date:'blush'})[d.decor];
   for(const [i,k] of ['main','print','c1','c2'].entries()){
     let item=D.parts.find(q=>q.id===k);if(item&&!item.lock){item.pid=ids[i];if(k==='print')item.z=Math.max(0,Math.min(D.height-P(item.pid).h-110,1220))}
   }
   select(D.parts.find(x=>x.id==='main')||D.parts[0])
 }
 else if(d.slot){select(D.parts.find(o=>o.id===d.slot));$('#choice').scrollTop=0}
 else if(d.kind){scope=d.kind;select(D.parts.find(o=>kind(o)===scope));$('#choice').scrollTop=0;$('#choice').scrollLeft=0}
 else if(d.switch){swap(d.switch)}
 else if(d.camera!=null){D.cam=+d.camera;D.pan=0;D.zoom=1}
 else if(d.room){
 switch(d.room){
 case 'compare':
 if(!compare&&JSON.stringify(start.parts)===JSON.stringify(D.parts)&&start.finish===D.finish)return toast('بدّل كنبة أو لوحة أولًا، ثم قارن بين التنسيقين');
 cut=.52;$('#compareRange').value=52;compare=!compare;break;
 case 'wide':box.classList.toggle('wide');b.textContent=box.classList.contains('wide')?'رجوع':'ملء الشاشة';request();return;
 case 'night':D.light=1-D.light;break;
 case 'zoom':D.zoom=cl(D.zoom+.1,.57,1.75);break;
 case 'out':D.zoom=cl(D.zoom-.1,.57,1.75);break;
 case 'undo':if(prev.length){D=prev.pop();compare=false;select(D.parts.find(o=>o.id===selected)||D.parts[0])}break;
 case 'delete':if(cur()&&!cur().lock){push();D.parts=D.parts.filter(x=>x.id!==selected&&x.parent!==selected);selected=''}break;
 case 'pin':if(cur())location.hash='#p-'+cur().pid;return;
 case 'save':save();return toast('حفظنا التنسيق على هذا الجهاز');
 case 'plus':if(cur())swap(cur().pid,true);break;
 case 'size':return resizeRoom();
 case 'plan':return sendBack();
 case 'pay':return sync([{id:D.id,rev:D.rev||0,name:'تنسيق الغرفة',adopted:D.adopted||[],lines:D.parts.filter(o=>!o.owned&&P(o.pid).stock==='in').map(o=>({iid:o.id,from:o.from,pid:o.pid,qty:o.qty||1,v:o.v||'',state:o.later?'later':'buy'}))}]);
 default:return;
 }
 }else return;refresh();
}
function resizeRoom(){
 let dlg=$('#dlg');dlg.innerHTML=`<form id="roomMeasure"><h2>مقاسات غرفتك</h2><p class="fine">بالسنتيمتر. غيّر المقاسات وشوف التوزيع من جديد.</p>${[['width','عرض الجدار',100,2000],['length','عمق الغرفة',180,2000],['height','ارتفاع السقف',200,600]].map(([k,label,min,max])=>`<label>${label}<input required type="number" inputmode="numeric" name="${k}" min="${min}" max="${max}" value="${Math.round(D[k]/10)}"></label>`).join('')}<button class="btn" type="submit">طبّق المقاسات</button><button class="u" type="button" id="cancelSize">إلغاء</button></form>`;
 dlg.showModal();$('#cancelSize').onclick=()=>dlg.close();$('#roomMeasure').onsubmit=e=>{e.preventDefault();push();let a=new FormData(e.target);for(let k of ['width','length','height'])D[k]=+a.get(k)*10;D.measured=true;D.name='غرفتي';dlg.close();refresh()}
}
function mount(arg){
 active=true;let p=P(arg);const saved=mem('room-last',null);let fresh=D&&D.route===arg&&arg!=='plan';
 if(!fresh){
 if(arg==='plan'&&msg){D=lift(msg);imported=clone(D);if(!D.parts.length&&!msg.room.items.length)suggest(D)}
 else if((!arg||arg==='saved')&&saved?.parts&&saved.parts.every(x=>P(x.pid))){D=saved;if(D.plan&&(!msg||msg.room.id!==D.id))D.plan=false}
 else D=sample(arg==='light');
 D.route=arg;
 if(p&&supports(p)){
   let target=D.parts.find(x=>kind(x)===p.kind);select(target);swap(p.id)
 }
 start=clone(D);prev=[];
 }
 select(D.parts.find(o=>o.id===msg?.id&&D.plan)||D.parts.find(o=>o.pid===((D.plan&&msg?.pid)||arg))||D.parts.find(o=>kind(o)==='sofa')||D.parts[0]);scope=kind(cur())||'sofa';compare=false;
 cv=$('#baytRoom');box=$('#roomBox');box.onclick=tap;
 $('#compareRange').oninput=e=>{cut=Number(e.target.value)/100;e.target.style.setProperty('--split',e.target.value+'%');request()};
 box.onkeydown=e=>{if(e.key==='Escape'){box.classList.remove('wide');$('#wideAction').textContent='ملء الشاشة';request()}};
 ro=new ResizeObserver(request);ro.observe(cv);
 let drag;
 cv.onpointerdown=e=>{
 if(compare)return;
 const rect=cv.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 const hit=drawn.slice().reverse().find(o=>x>o.left&&x<o.left+o.bw&&y>o.top&&y<o.top+o.bh);
 if(hit)select(D.parts.find(a=>a.id===hit.id));drag={x:e.clientX,y:e.clientY,hit,origin:hit?.x||0,pan:D.pan,side:cur()?.side||0};cv.setPointerCapture(e.pointerId);refresh()
 };
 cv.onpointermove=e=>{
 if(!drag)return;let dx=e.clientX-drag.x;
 if(Math.abs(dx)<4&&!drag.on)return;
 if(!drag.on){if(drag.hit&&!D.plan&&!cur()?.lock)push();drag.on=true}
 if(drag.hit&&!D.plan&&!cur()?.lock){
 const q=cur();if(!q)return;
 if(kind(q)==='cushion')q.side=cl(drag.side+dx/drag.hit.k/2200,-.42,.42);
 else {let limit=Math.max(0,D.width/2-(P(q.pid).w||400)/2);q.x=cl(drag.origin+dx/drag.hit.k,-limit,limit)}
 }else D.pan=cl(drag.pan-dx/cv.clientWidth*3,-1.2,1.2);request()
 };
 cv.onpointerup=cv.onpointercancel=()=>{drag=null;save()};
 refresh();
}
function unmount(){if(!active)return;active=false;ro?.disconnect();cancelAnimationFrame(frame);frame=0;save()}
const html=()=>`<section id="roomBox">
<div class="roomHead"><div><h1 id="planTitle">مجلس ميونخ</h1><button class="u" data-room="size" id="measureView">مقاسات الغرفة</button></div><div><a href="#plan">مخطط بيتي</a><button data-room="save">حفظ</button><button id="undoView" data-room="undo">تراجع</button></div></div>
<div class="roomGrid"><div class="roomLeft"><div id="lensBox"><canvas id="baytRoom" aria-label="منظور الغرفة، اختر قطعة من الصورة أو الشريط أسفلها"></canvas><input type="range" id="compareRange" min="4" max="96" value="52" dir="ltr" aria-label="قارن التنسيق الأول بالحالي" hidden><div id="compareLabels" hidden><b>بعد</b><b>قبل</b></div><button data-room="pin" id="spot" aria-label="تفاصيل القطعة المختارة" hidden>＋</button><div class="camera"><button data-camera="0">من المدخل</button><button data-camera="1">من الجلسة</button></div><div class="zoomers"><button data-room="zoom" aria-label="تقريب">＋</button><button data-room="out" aria-label="إبعاد">−</button></div><div class="cameraFoot"><button id="wideAction" data-room="wide">ملء الشاشة</button><button data-room="night">إضاءة مسائية</button><button data-room="compare">قبل التعديل</button></div></div><div class="hint"><span id="reviewHint"></span><span>المس القطعة لتبديلها، واسحب الخلفية لتغيير المنظور.</span></div><div id="stagePieces"></div></div>
<div class="roomDesk"><div id="looks"><button data-decor="garden">ماربيا</button><button data-decor="blue">زيتوني</button><button data-decor="date">مساء الرياض</button></div><div id="chosen"></div><div id="fitState"></div><div id="stageHeaders"></div>
<div class="editRow"><b id="editAction">بدّل القطعة</b><button id="stagePlus" data-room="plus">＋ أضف نسخة</button></div><div id="choice"></div>
<div class="roomTotal"><div><span id="stageCount"></span><strong id="roomCost" aria-live="polite"></strong><small id="delta"></small></div>
<button data-room="pay" class="btn" id="stageBuy">أضف التنسيق للسلة</button><button class="u" id="syncPlan" data-room="plan">وزّعها بالمخطط</button></div></div></div>
</section>`;
return {view:{html,mount},unmount,fromPlan}
};
