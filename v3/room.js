'use strict';
window.RoomUI=function({$,esc,sar,im,look,mem,keep,toast,sync,planner,by,db,cart,src}){
const M=BaytSpace, P=id=>by()[id],cl=(x,a,b)=>Math.max(a,Math.min(x,b)),clone=x=>JSON.parse(JSON.stringify(x)),uid=()=>Core.key(),money=v=>sar(v)+' ر.س',cm=v=>Math.round(v/10);
let D,selected,host,frame=0,cv,box,picker,resize,active=false,view,start,previous=[],next=[],comp=false,split=.5,context,original,drag,desiredSeat,lastRoot;
const photos=new Map(),media=new Map(),names=['الأمام','اليمين','الخلف','اليسار'];
const product=o=>P(o?.pid),kind=o=>product(o)?.kind||o?.kind,seat=o=>['sofa','chair'].includes(kind(o)),desc=o=>o?.name||BaytSalon.name(product(o)||{})||product(o)?.t||'قطعة من عندي';
const item=id=>D.parts.find(o=>o.id===id),cur=()=>item(selected),dims=o=>M.bounds(o,product(o)),variation=o=>product(o)?.variants?.find(v=>v.n===o.v);
const salable=o=>!o.owned&&product(o)?.stock==='in'&&!variation(o)?.out&&(!product(o).variants?.length||!!variation(o)),cost=s=>s.parts.reduce((n,o)=>n+(salable(o)&&!o.later?product(o).price*(o.qty||1):0),0);
const count=s=>s.reduce((n,o)=>n+(o.qty||1),0);
function imageKey(o){
 const p=product(o);if(o.photo)return 'photo:'+o.photo;if(!p)return '';
 return variation(o)?.img||BaytLens.source(p)|| (p.id==='534968790'?'../site/h/s/534968790.webp':p.img);
}
const library=new Promise(resolve=>{try{let req=indexedDB.open('ath-v3-owned',1);req.onupgradeneeded=()=>req.result.createObjectStore('photos');req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null)}catch{resolve(null)}});
async function localPhoto(id,data){let db=await library;if(!db)return null;return new Promise(done=>{try{let table=db.transaction('photos',data?'readwrite':'readonly').objectStore('photos'),r=data?table.put(data,id):table.get(id);r.onsuccess=()=>done(r.result);r.onerror=()=>done(null)}catch{done(null)}})}
function getPhoto(key){
 if(!key)return null;
 if(photos.has(key))return photos.get(key);
 photos.set(key,null);
 (async()=>{
 let local=key.startsWith('photo:'),u=local?media.get(key)||await localPhoto(key.slice(6)):/^(?:cut-|film-|\.\.\/site\/h\/)/.test(key)?key:await src(key);
 if(!u)return;
 let img=new Image();img.onload=()=>{photos.set(key,img);request();if(local&&active)strip()};img.onerror=()=>photos.delete(key);img.src=u;
 })().catch(()=>photos.delete(key));return null
}
function sample(light=false,full=false){
 let st={id:'room-design-01',name:full?'مجلس الضيافة':'مجلس ميونخ',width:full?6100:5500,length:full?5400:4600,height:3180,light:1,finish:'cream',parts:[
 {id:'main',pid:light?'695786585':'245987653',x:0,y:640,a:0},
 {id:'print',pid:'427655566',edge:0,s:full?3050:2750,z:1240},
 {id:'left',pid:'1819393531',x:full?-1970:-1850,y:610},
 {id:'right',pid:'1690511406',x:full?1920:1810,y:490},
 {id:'c1',pid:light?'1658537587':'1665800392',parent:'main',side:-.31},
 {id:'c2',pid:light?'1658537587':'70823642',parent:'main',side:.31}
 ]};
 if(full)st.parts.push({id:'west',pid:'695786585',x:-2460,y:2510,a:270},{id:'east',pid:'695786585',x:2460,y:2510,a:90},
 {id:'e1',pid:'70823642',parent:'east',side:-.27},{id:'w1',pid:'1665800392',parent:'west',side:.27},
 {id:'back',pid:'1356951125',x:1380,y:4600,a:160},{id:'back2',pid:'1356951125',x:-1380,y:4600,a:200},
 {id:'wall1',pid:'1889839599',edge:1,s:2510,z:1220},{id:'wall2',pid:'486911130',edge:2,s:3050,z:1120},
 {id:'wall3',pid:'927209594',edge:3,s:2890,z:1180},
 {id:'rug',kind:'rug',owned:true,name:'مساحة الزل',x:0,y:2610,w:3400,d:2400,h:12,shade:'#bcb19b'},
 {id:'coffee',pid:'2138696098',x:0,y:2550,a:0},{id:'vase',pid:'707605797',parent:'coffee',side:0});
 return st
}
function select(o,focus=false){
 selected=o?.id||'';if(seat(o))host=o.id;else if(seat(item(o?.parent)))host=o.parent;
 if(focus&&o&&product(o))picker?.focus(kind(o),'add');
}
function record(){previous.push(clone(D));if(previous.length>35)previous.shift();next=[];D.rev=(D.rev||0)+1;comp=false}
let draftKey='room-last';
function save(){if(!D)return;D.view={...view};keep(draftKey,D)}
function undo(redo){const a=redo?next:previous,b=redo?previous:next;if(a.length){b.push(clone(D));D=a.pop();select(cur()||D.parts[0]);comp=false;refresh()}}
function wallIndex(){return Math.round(M.wrap(view?.yaw||0)/90)%4}
function constrain(o){
 if(!o)return;
 const [w,d,h]=dims(o);
 if(kind(o)==='art'){o.edge=(o.edge||0)%M.floorPoly(D).length;const edge=M.wall(D,o.edge);o.s=w>edge.L?edge.L/2:cl(o.s??(o.x||0)+D.width/2,w/2,edge.L-w/2);o.z=cl(o.z??1150,0,Math.max(0,D.height-h));return}
 if(o.parent)return;
 let a=(o.a||0)*Math.PI/180,s=Math.abs(Math.sin(a)),c=Math.abs(Math.cos(a)),dx=Math.max(0,(D.width-w*c-d*s)/2),dy=Math.max(0,(D.length-w*s-d*c)/2);
 o.x=cl(o.x??0,-dx,dx);o.y=cl(o.y??D.length/2,D.length/2-dy,D.length/2+dy);
 if(D.poly&&window.G){
  const inside=(x,y)=>G.contains(D.poly,G.corners({x,y,w,d,r:o.a||0}));
  if(!inside(o.x,o.y)){
    let best,dist=Infinity;
    for(let i=0;i<=18;i++)for(let j=0;j<=18;j++){
     let x=dx*(i/9-1),y=D.length/2+dy*(j/9-1),r=(x-o.x)**2+(y-o.y)**2;
     if(r<dist&&inside(x,y)){best=[x,y];dist=r}
    }
    if(best)[o.x,o.y]=best
  }
 }
}
function parents(k){return D.parts.filter(o=>k==='cushion'?seat(o):kind(o)==='table')}
const children=o=>D.parts.filter(t=>t.parent===o.id);
function spread(o){
 const group=children(o).filter(x=>!x.lock);const n=group.length;if(!n)return;
 const [w]=dims(o),max=cl(.5-230/w,.18,.38);
 group.forEach((a,i)=>{a.side=n===1?0:(2*i/(n-1)-1)*max});
}
function attach(o,target){
 o.parent=target?.id;if(target){spread(target);if(kind(o)==='cushion')host=target.id}
 else {o.x=0;o.y=D.length*.48;o.z=0}
}
function stageObject(o,state){
 let p=product(o),[w,d,h]=dims(o),k=kind(o),a={...o,w,d,h,p,kind:k,img:getPhoto(imageKey(o)),a:o.a||0,z:o.z||0,x:o.x??0,y:o.y??state.length/2};
 if(k==='art'){let e=M.wall(state,o.edge||0);[a.x,a.y]=e.at(o.s??(o.x||0)+state.width/2,24);a.a=e.a}
 if(o.parent){
 let base=state.parts.find(b=>b.id===o.parent);
 if(base){let [bw,bd,bh]=dims(base),pillow=k==='cushion',siblings=state.parts.filter(b=>b.parent===o.parent),i=siblings.indexOf(o);
 let side=o.side??0,r=Math.max(0,Math.ceil(siblings.length/Math.max(1,Math.floor(bw/440)))-1),row=r?i%(r+1):0;
 [a.x,a.y,a.z]=M.place(base,side*bw,pillow?(row*.125-.006)*bd:0,pillow?(base.pid==='245987653'?350:380)+row*48:bh);
 a.a=base.a||0
 }}
 return a
}
function arrange(s){return s.parts.map(o=>stageObject(o,s))}
function request(){if(active&&!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})}
function paint(){
 if(!active||!cv?.isConnected)return;
 let W=cv.clientWidth,H=cv.clientHeight,k=Math.min(devicePixelRatio||1,1.85);if(!W||!H)return;
 if(cv.width!==Math.round(W*k)||cv.height!==Math.round(H*k)){cv.width=Math.round(W*k);cv.height=Math.round(H*k)}
 let g=cv.getContext('2d');if(!g)return;g.setTransform(k,0,0,k,0,0);
 let vp={...view,floor:getPhoto('../site/h/s/695786585.webp'),mark:!comp&&!box.classList.contains('quiet')};
 context=M.render(g,W,H,D,vp,arrange(D),selected);
 if(comp){g.save();g.beginPath();g.rect(0,0,W*split,H);g.clip();M.render(g,W,H,start,{...vp,mark:false},arrange(start),'');g.restore()}
}
function changeView(mode,yaw,anchor){
 let s=[item(anchor),item(host)].find(seat)||D.parts.find(seat);
 if(mode==='seat'&&!s){toast('أضف كنبة أو كرسي أولًا عشان تختار مكان جلوسك');return}
 if(mode==='seat'){host=s.id;view.seat=s.id;view.yaw=M.wrap((s.a||0)+180)}
 else view.yaw=yaw??(mode==='bird'?32:0);
 view.mode=mode;view.zoom=1;comp=false;controls();request();save()
}
function orient(o,wall){
 const e=M.wall(D,wall);let [w,d]=dims(o);o.a=e.a;
 [o.x,o.y]=e.at(e.L/2,d*.5+120);constrain(o)
}
function position(o){
 const k=kind(o),walls=M.floorPoly(D).length,current=wallIndex()%walls,rest=D.parts.filter(a=>a.id!==o.id),num=rest.filter(q=>kind(q)===k).length;
 if(k==='art'){let i=current;if(view.mode==='top'||view.mode==='bird'){i=Array.from({length:walls},(_,k)=>(current+k)%walls).find(j=>!rest.some(r=>kind(r)==='art'&&(r.edge||0)===j))??i}
 const e=M.wall(D,i);o.edge=i;let n=rest.filter(x=>kind(x)==='art'&&x.edge===i).length;o.s=e.L*(n===0?.5:n%2?.22:.78);o.z=Math.min(1210,D.height-dims(o)[2]-50);constrain(o);return}
 if(seat(o)){
 let order=Array.from({length:walls},(_,i)=>([0,1,3,2][i]??i)+current).map(i=>i%walls);
 const good=i=>!rest.some(t=>seat(t)&&Math.abs(M.wall(D,i).side(t.x,t.y))<950);
 let w=order.find(good)??current;orient(o,w);if(!good(w)){o.x=D.width*(num%2?.19:-.19);o.y=D.length*.64;constrain(o)}return
 }
 if(['cushion','scent','accessory'].includes(k)){
 let group=parents(k),a=group.find(p=>p===cur())||group.find(p=>p.id===cur()?.parent)||group.find(p=>p.id===host)||group[0];
 if(a){attach(o,a);return}
 }
 o.x=k==='tree'?(num%2?.35:-.35)*D.width:(num%2?1:-1)*Math.min(num*.14,.35)*D.width;
 o.y=k==='tree'?(num%4<2?.15:.84)*D.length:D.length*(k==='table'&&num?.68:.5);
 if(k==='rug'){o.x=0;o.y=D.length*.5}
 o.a=0;constrain(o)
}
function put(pid,v='',swap=false){
 const p=P(pid);if(!p)return false;
 if(p.kind==='cushion'&&!parents('cushion').length){toast('اختر كنبة أو كرسي للمخدة أولًا');return false}
 const old=cur();if(swap&&(!old||old.lock||old.owned||kind(old)!==p.kind)){toast('حدّد قطعة من نفس النوع أولًا');return false}
 if(p.variants?.length&&!p.variants.some(t=>t.n===v)){toast('اختر النقشة أولًا');return false}
 record();let o;
 if(swap){o=old;Object.assign(o,{pid,v});delete o.w;delete o.h;delete o.d;constrain(o);if(seat(o))spread(o)}
 else {o={id:uid(),pid,v};D.parts.push(o);position(o)}
 select(o);if(!swap&&view.mode==='wall'&&kind(o)==='art'){view.yaw=M.wall(D,o.edge).a}
 if(!swap&&view.mode!=='top'&&view.mode!=='bird'&&seat(o)&&D.parts.filter(seat).length>1){changeView('bird')}
 if(p.kind==='cushion'&&view.mode!=='top'&&view.mode!=='bird'&&o.parent){let base=item(o.parent);if(view.mode==='seat'||Math.abs(M.wrap(view.yaw-base.a+180)-180)>60)changeView('wall',base.a||0)}
 refresh();let n=o.parent&&p.kind==='cushion'?children(item(o.parent)).length:0;
 toast((swap?'تم التبديل':n?'على هذه الجلسة '+n+' مخدات':'أضفنا '+desc(o))+(salable(o)?'':' · للمعاينة فقط'));return true
}
function owned(o){
 record();const n={id:uid(),owned:true,...o};D.parts.push(n);position(n);select(n);if(n.kind==='rug'&&view.mode!=='top'&&view.mode!=='bird')changeView('bird');refresh();toast('أضفناها للمعاينة فقط. ما تدخل في السلة');return true
}
function remove(){
 const o=cur();if(!o||o.lock)return;
 if(children(o).some(t=>t.lock))return toast('عليها قطعة مثبّتة في المخطط');
 const list=children(o);if(list.length&&!confirm('حذف '+desc(o)+' والقطع الموضوعة عليها؟'))return;
 record();D.parts=D.parts.filter(q=>q!==o&&q.parent!==o.id);const base=item(o.parent);if(base)spread(base);select(base||D.parts[0]);if(view.seat===o.id)changeView('top');refresh()
}
function duplicate(){
 const o=cur();if(!o)return;
 if(o.owned){const a={...o};for(let k of ['id','iid','orig','lock'])delete a[k];return owned(a)}
 put(o.pid,o.v||'')
}


function fromPlan(m){lastRoot=m}
function lift(m){
 const r=m.room,xs=r.poly.map(t=>t[0]),ys=r.poly.map(t=>t[1]),lo=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-lo,length=Math.max(...ys)-top;
 D={id:r.id,name:r.name,finish:r.finish||'cream',light:1,lo,top,width,length,plan:true,adopted:r.adopted||[],measured:!r.unmeasured,height:r.height||2800,poly:r.poly.map(([x,y])=>[x-lo-width/2,y-top]),windows:r.windows,doors:r.doors,columns:r.columns,parts:[],style:r.style};
 let all=[...r.items,...r.art,...r.loose,...r.kids];
 for(let line of all){
 const p=P(line.pid);if(!p&& !line.owned)continue;
 const k=p?.kind||line.kind,aa=line.anchor?.[r.mode]||line.anchor?.daily||line;
 let o={id:line.id,iid:line.iid,pid:line.pid,v:line.v||'',x:aa.x==null?0:aa.x-lo-width/2,y:aa.y==null?Math.min(length*.36,800):aa.y-top,a:aa.a??aa.r??0,
 parent:line.parent||line.lensParent,side:line.lensSide,qty:line.qty||1,lock:!!(line.locked||line.pinned||line.owned),from:line.from,later:!!line.later,orig:true};
 if(line.owned)Object.assign(o,{name:line.name||'قطعة بالمخطط',kind:k||'custom',owned:true,fixture:true});
 for(let f of ['w','d','h'])if(line[f]>0)o[f]=line[f];
 if(k==='art'){o.edge=line.edge||0;o.s=line.s??M.wall(D,o.edge).L/2;o.z=Math.max(0,(line.y??1750)-dims(o)[2]/2)}
 D.parts.push(o)
 }
 for(const x of r.studioExtras||[])if(x.id&&!item(x.id)&&(x.owned||P(x.pid)))D.parts.push(clone(x));
 for(let o of D.parts){
 if(o.parent&&!item(o.parent))o.parent=D.parts.find(x=>x.iid&&x.iid===o.parent)?.id;
 if(kind(o)==='cushion'&&!o.parent)o.parent=D.parts.find(seat)?.id;
 }
 for(let o of D.parts){
 if(o.parent&&o.side==null){let groups=children(item(o.parent)),n=groups.indexOf(o);o.side=groups.length>1?-.33+n*.66/(groups.length-1):0}
 }
 original=clone(D);
 if(m.pid&&P(m.pid)&&!m.id&&!D.parts.find(a=>a.pid===m.pid)){
 let o={pid:m.pid,id:uid(),v:m.v||''};D.parts.push(o);position(o)
 }
 if(!D.parts.length){
 const candidates=(r.windows||[]).concat(r.doors||[]).filter(t=>!t.edge).sort((a,b)=>a.off-b.off),end=M.wall(D,0).L;
 let left=0,span=0,from=0;for(let a of candidates.concat({off:end,w:0})){if(a.off-from>span){span=a.off-from;left=from}from=Math.max(from,a.off+a.w)}
 if(span>2120&&D.length>1820){
 let set=sample(span<2750).parts,offset=left+span/2;
 for(let o of set){if(kind(o)==='tree'&&span<4550||kind(o)==='art'&&(span<dims(o)[0]+90||dims(o)[2]+1250>D.height))continue;
 if(o.x!=null)o.x+=offset-width/2;if(kind(o)==='art')o.s=offset;D.parts.push(o);constrain(o)}
 D.suggested=true;
 }
 }
}
function sendBack(){
 let returning=D.plan&&original&&D.id===original.id;
 let lines=[],studioExtras=[],changes=[];
 for(let o of D.parts){
 if(o.fixture)continue;
 if(!salable(o)&&(!o.orig||product(o)?.stock!=='in'||variation(o)?.out)){studioExtras.push({...o,orig:false,kind:kind(o)});if(returning&&o.orig)changes.push({id:o.id,remove:true});continue}
 let x=Number.isFinite(o.x)?Math.round(o.x+D.width/2+(returning?D.lo:0)):undefined,y=Number.isFinite(o.y)?Math.round(o.y+(returning?D.top:0)):undefined;
 let line={iid:o.iid||o.id,pid:o.pid,v:o.v||'',q:o.qty||1,parent:o.parent||null,side:o.side,x,y,a:o.a||0,later:o.later||false,at:kind(o)==='art'?{edge:o.edge||0,s:o.s,y:o.z+dims(o)[2]/2}:undefined};
 if(returning){
 const initial=original.parts.find(a=>a.id===o.id&&a.orig);if(!initial||JSON.stringify(o)!==JSON.stringify(initial))changes.push({...line,id:initial?.id})
 }else lines.push(line)
 }
 let common={finish:D.finish,style:D.style||'garden',studioExtras};
 if(returning){
 for(let a of original.parts)if(a.orig&&!a.fixture&&!item(a.id))changes.push({id:a.id,remove:true});
 planner({...common,ath:'inside-return',roomId:D.id,changes})
 }else{
 const key='lens:'+D.id+':'+JSON.stringify([lines,studioExtras,D.width,D.length,D.finish]);
 planner({...common,ath:'open',lensKey:D.id,name:D.name,w:D.width,h:D.length,ceil:D.height,measured:D.measured,key,lines})
 }
 location.hash='#plan'
}
function strip(){
 const list=$('#rPieces');if(!list)return;
 const off=list.scrollLeft;
 list.innerHTML=D.parts.map(o=>{
 const t=desc(o),key=imageKey(o),src=o.photo?photos.get(key)?.src:null;
 return `<button type="button" data-piece="${esc(o.id)}" title="${esc(t)}" aria-label="${esc(t)}" aria-pressed="${o.id===selected}">${src&&src.startsWith('data:image/')?`<img src="${esc(src)}" alt="">`:o.owned?`<span>${kind(o)==='rug'?'زلّ':'قطعتي'}</span>`:im(key,t)}${!salable(o)?'<i></i>':''}${o.qty>1?`<b>×${o.qty}</b>`:''}</button>`
 }).join('')||'<small>غرفتك فاضية. ابدأ بإضافة الأثاث من الكتالوج.</small>';
 list.scrollLeft=off;
 const a=list.querySelector('[aria-pressed=true]');if(a){let r=a.getBoundingClientRect(),b=list.getBoundingClientRect();if(r.left<b.left)list.scrollLeft+=r.left-b.left;else if(r.right>b.right)list.scrollLeft+=r.right-b.right}
 look(list)
}
function controls(){
 const seated=view.mode==='seat',top=view.mode==='top';
 box.querySelectorAll('[data-cam]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cam===view.mode&&(view.mode!=='wall'||+b.dataset.angle===wallIndex()*90)));
 $('#rLive').textContent=top?'اسحب القطع لتوزيعها':seated?'من مقعدك · اسحب للنظر حولك':view.mode==='bird'?'اسحب الخلفية لتدور حول الغرفة':'اسحب لتغيير الزاوية أو حرّك قطعة';
 const seatSelect=$('#rSeats');seatSelect.hidden=!seated;
 let seats=D.parts.filter(seat);seatSelect.innerHTML=seats.map((o,i)=>`<option value="${esc(o.id)}" ${o.id===view.seat?'selected':''}>${i+1} · ${esc(desc(o))}</option>`).join('');
 $('#rNight').textContent=D.light===0?'نهار':'مساء';
 $('#rAngle').textContent=top?'':Math.round(M.wrap(view.yaw))+'°';
 $('#rCompare').setAttribute('aria-pressed',comp);$('#rSplit').hidden=!comp;$('#rSplit').style.setProperty('--divider',(split*100)+'%');
 for(let b of box.querySelectorAll('[data-action=spin],[data-action=unspin]'))b.hidden=top;
 $('#rCart').disabled=comp||!cost(D);
}
function refresh(){
 let q=cur(),p=product(q),k=kind(q),chairs=D.parts.filter(seat),current=D.parts.filter(o=>salable(o)&&!o.later),extra=count(D.parts)-count(current);
 if(!seat(item(host)))host=chairs[0]?.id;
 if(view.mode==='seat'&&!item(view.seat)){view.mode='bird';view.yaw=32}
 $('#rName').textContent=D.name;
 $('#rSize').textContent=(D.measured?'':'مثال · ')+cm(D.width)+' × '+cm(D.length)+' سم';$('#rSize').disabled=!!D.plan;
 $('#rCount').textContent=count(current)+' قطعة للشراء'+(extra?' · '+extra+' خارج المجموع':'');
 $('#rPrice').textContent=money(cost(D));let delta=cost(D)-cost(start);
 $('#rDiff').textContent=delta?(delta<0?'وفّرت ':'زيادة ')+money(Math.abs(delta)):'قبل الشحن';
 $('#rPlan').textContent=D.plan?'حدّث مخططي':'مخطط بيتي';
 $('#rUndo').disabled=!previous.length;$('#rRedo').disabled=!next.length;
 let actions=$('#rSelection'),editable=q&&!q.lock;
 let info='';
 if(q){
 const [w,d,h]=dims(q),approx=p&&(!p.w&&!q.w||!q.d&&!p.d&&k!=='art'&&k!=='cushion');
 const text=cm(w)+' × '+cm(k==='art'||k==='cushion'?h:d)+' سم';
 const parentsList=parents(k);
 const placeMenu=k==='art'?`<select id="rEdge" aria-label="اختر جدار اللوحة">${M.floorPoly(D).map((_,i)=>`<option value="${i}" ${(q.edge||0)===i?'selected':''}>${names[i]||'جدار '+(i+1)}</option>`).join('')}</select>`:['cushion','accessory','scent'].includes(k)&&parentsList.length?`<select id="rParent" aria-label="ضعها على">${parentsList.map((v,i)=>`<option value="${esc(v.id)}" ${q.parent===v.id?'selected':''}>${i+1} · ${esc(desc(v))}</option>`).join('')}</select>`:'';
 const b=(a,t,title='')=>`<button data-action="${a}" ${title?'aria-label="'+title+'"':''}>${t}</button>`;
 const childN=children(q).filter(a=>kind(a)==='cushion').length;
 const warn=w>(k==='art'?M.wall(D,q.edge).L:D.width)||k!=='art'&&d>D.length;
 actions.innerHTML=`<div class="r-product"><strong>${p?`<a href="#p-${q.pid}">${esc(desc(q))} ↗</a>`:esc(desc(q))}</strong><small>${warn?'أكبر من المساحة · ':''}${salable(q)?money(p.price):'معاينة فقط'} · ${text}${approx?' تقريبًا':''}${childN?' · '+childN+' مخدات':''}</small></div><div class="r-actions">${editable?placeMenu+(seat(q)?b('pillow','＋ مخدة'):'')+(!q.parent?b('place','الموقع'):'')+(q.owned?b('edit','المقاس'):b('swap','تبديل'))+(!q.parent&&k!=='art'?b('rotate','↻ ٩٠°','تدوير القطعة ٩٠ درجة'):'')+b('copy','نسخ','أضف نسخة')+b('remove','حذف','حذف القطعة'):'مثبّتة بالمخطط'}</div>`;
 if(k==='cushion'&&item(q.parent)){const parent=item(q.parent),cushions=children(parent);if(cushions.reduce((s,a)=>s+dims(a)[0],0)>dims(parent)[0])info='عرض المخدات أكبر من الكنبة. وزّعها على كنبة ثانية من القائمة.'}
 }else actions.innerHTML='<span>المس أي قطعة في الغرفة أو اختر صورتها بالأسفل.</span>';
 $('#rNotice').textContent=info||(D.suggested?'اقتراح مبدئي. راجع الأبواب والممرات بالمخطط.':'الزوايا والأعماق غير المصوّرة تقريبية. النقطة الذهبية تعني معاينة فقط.');
 strip();controls();picker?.update({p,allowSwap:!!(editable&&p),hasTarget:!!chairs.length});save();request()
}
function formDialog(title,html,onApply,action='تطبيق'){
 const dialog=$('#dlg');dialog.innerHTML=`<form id="rForm"><h2>${title}</h2>${html}<p class="bad" role="alert"></p><div class="r-row"><button class="btn" type="submit">${action}</button><button type="button" class="u" data-cancel>إلغاء</button></div></form>`;
 const form=$('#rForm');dialog.showModal();form.querySelector('[data-cancel]').onclick=()=>dialog.close();
 form.onsubmit=async e=>{e.preventDefault();let submit=form.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;try{if(await onApply(new FormData(form),form)!==false)dialog.close()}catch(err){form.querySelector('.bad').textContent='تعذّر تطبيق التعديل. راجع المدخلات أو جرّب صورة أصغر.'}finally{submit.disabled=false}};
 return form
}
const dim=(n,t,x,min=10,max=2000)=>`<label>${t} (سم)<input type="number" inputmode="decimal" step=".1" name="${n}" required min="${min}" max="${max}" value="${cm(x)}"></label>`;
function roomSize(){
 if(D.plan)return;
 formDialog('مقاسات غرفتك',dim('width','العرض',D.width,100)+dim('length','الطول',D.length,100)+dim('height','الارتفاع',D.height,200,600),v=>{
 record();const x=+v.get('width')*10/D.width,y=+v.get('length')*10/D.length;
 for(let k of ['width','length','height'])D[k]=+v.get(k)*10;
 for(let o of D.parts){if(kind(o)==='art')o.s*=o.edge%2?y:x;else if(!o.parent){o.x*=x;o.y*=y}constrain(o)}
 D.measured=true;D.name='غرفتي';changeView('top');refresh()
 })
}
function ownedEditor(type,editing=null,photo=true){
 const rug=type==='rug',tt=rug?'الزلّة':'قطعتي',old=editing||{},inputs=dim('w','العرض',old.w||(rug?2000:1000))+dim('d',rug?'الطول':'العمق',old.d||(rug?3000:600))+(rug?'':dim('h','الارتفاع',old.h||900));
 const f=formDialog(editing?'تعديل '+tt:'أضف '+tt,`<p class="fine">الصورة تبقى على جهازك. ${rug?'اختر صورة للزلّة من الأعلى.':'لأفضل نتيجة اختر صورة بخلفية شفافة.'}</p><label>صورة من جهازك<input type="file" name="image" accept="image/png,image/jpeg,image/webp" ${!editing&&photo?'required':''}></label><label>الاسم<input name="title" maxlength="44" value="${esc(old.name||tt)}"></label>${inputs}${rug?`<label>لون المساحة بدون صورة<input type="color" name="shade" value="${esc(old.shade||'#b9a18a')}"></label>`:''}`,async (v,form)=>{
 let file=v.get('image'),photo=editing?.photo;
 if(file?.size){
 if(file.size>18000000){form.querySelector('.bad').textContent='اختر صورة أصغر من ١٨ ميغابايت';return false}
 let url=URL.createObjectURL(file),img=new Image();img.src=url;
 try{await img.decode();const a=document.createElement('canvas'),ratio=Math.min(1,1200/Math.max(img.width,img.height));a.width=Math.max(1,Math.round(img.width*ratio));a.height=Math.max(1,Math.round(img.height*ratio));a.getContext('2d').drawImage(img,0,0,a.width,a.height);
 photo=uid();let data=a.toDataURL('image/webp',.91);media.set('photo:'+photo,data);if(!await localPhoto(photo,data))toast('الصورة مؤقتة لأن المتصفح منع الحفظ')
 }finally{URL.revokeObjectURL(url)}
 }
 const o={kind:type,photo,w:+v.get('w')*10,d:+v.get('d')*10,h:rug?12:+v.get('h')*10,name:v.get('title').trim()||tt,shade:v.get('shade')};
 if(editing){record();Object.assign(editing,o);constrain(editing);refresh()}else owned(o)
 },editing?'حفظ':'أضف للغرفة');
 if(rug&&!editing){const w=$('#furnish [name=d0]'),d=$('#furnish [name=d1]');if(+w?.value>0)f.elements.w.value=w.value;if(+d?.value>0)f.elements.d.value=d.value}
}


function chooseDesign(){
 const form=formDialog('ابدأ من هنا',`<div class="r-start">${[['full','مجلس متكامل','جلسات على أربع جهات مع زلّ وطاولة للمعاينة'],['empty','غرفة فارغة','أدخل المقاس واختر كل قطعة بنفسك'],['garden','ماربيا','كنبة ميونخ وثلاثية ماربيا'],['blue','زيتوني','كنبة جانبية ولوحات كامبريدج'],['date','مساء الرياض','كنبة ميلانو ولوحة الصقر العربي']].map(([v,n,t],i)=>`<label><input type="radio" name="layout" value="${v}" ${!i?'checked':''}><span><b>${n}</b><small>${t}</small></span></label>`).join('')}</div><p class="fine">يمكنك التراجع عن تغيير التنسيق. المخطط المحفوظ يبقى على جهازك.</p>`,v=>{
 let n=v.get('layout');record();const old=D;
 D=sample(n==='blue',n==='full');D.id='room-design-'+uid();
 if(n==='date'){D.parts[0].pid='790857771';D.parts[1].pid='927209594';D.parts[4].pid='1812148224';D.parts[5].pid='1739828427';D.finish='blush'}
 if(n==='blue'){D.finish='olive';D.parts[1].z=1100}
 if(n==='empty'){D.parts=[];D.name='غرفتي';D.width=old.width;D.length=old.length;D.height=old.height;D.measured=old.measured}
 D.route=old.route;select(D.parts[0]);start=clone(D);changeView(n==='full'?'bird':n==='empty'?'top':'wall');refresh();picker.focus('sofa','add');
 if(n==='empty')setTimeout(roomSize,0)
 },'ابدأ التنسيق')
}
function adjust(o){
 let [w,d,h]=dims(o),wall=kind(o)==='art',a=wall?M.wall(D,o.edge):null;
 let content=wall?dim('s','مركز اللوحة من بداية الجدار',o.s,0,cm(a.L))+dim('z','أسفل اللوحة من الأرض',o.z,0,cm(D.height)):dim('x','المركز من يسار المخطط',o.x+D.width/2,0,cm(D.width))+dim('y','المركز من أعلى المخطط',o.y,0,cm(D.length))+'<label>زاوية الدوران بالدرجات<input type="number" name="angle" min="-360" max="360" value="'+Math.round(o.a||0)+'" required></label>';
 formDialog('مكان القطعة',content,v=>{record();if(wall){o.s=+v.get('s')*10;o.z=+v.get('z')*10}else{o.x=+v.get('x')*10-D.width/2;o.y=+v.get('y')*10;o.a=M.wrap(+v.get('angle'))}constrain(o);if(o.id===view.seat)view.yaw=M.wrap(o.a+180);refresh()});
}
let tour;
async function enterTour(focus=false){
 const button=$('#enterTour');if(!button||button.disabled||tour)return;
 button.disabled=true;button.textContent='جارٍ التحميل…';
 const current=box;
 try{
 const mod=await import('./tour.js?v=5.4');
 if(!active||current!==box)return;
 tour=mod.openTour({D,arrange:()=>arrange(D),src,getPhoto,localPhoto,imageKey,selected,focus,done:()=>tour=null});
 }catch(e){console.error(e);toast('تعذّر فتح الجولة، أعد المحاولة')}
 finally{button.disabled=false;button.textContent='تجوّل واجلس'}
}
function tool(ev){
 let b=ev.target.closest('button');if(!b||b.closest('#furnish'))return;let d=b.dataset,q=cur();
 if(d.cam){changeView(d.cam,d.angle!=null?+d.angle:undefined);return}
 if(d.piece){select(item(d.piece));comp=false;refresh();if(product(cur()))picker.focus(kind(cur()),'add');return}
 switch(d.action){
 case 'tour':enterTour();break;
 case 'new':return chooseDesign();
 case 'spin':case 'unspin':view.yaw=M.wrap(view.yaw+(d.action==='spin'?30:-30));break;
 case 'zoom':view.zoom=cl(view.zoom+.12,.62,2.1);break;
 case 'out':view.zoom=cl(view.zoom-.12,.62,2.1);break;
 case 'reset':view.zoom=1;view.yaw=view.mode==='bird'?32:view.mode==='seat'?M.wrap((item(view.seat)?.a||0)+180):view.mode==='top'?0:wallIndex()*90;break;
 case 'wide':box.classList.toggle('immersive');$('#rExpand').textContent=box.classList.contains('immersive')?'تصغير':'تكبير العرض';break;
 case 'compare':comp=!comp;split=.5;$('#rSplit').value=50;break;
 case 'night':D.light=D.light===0?1:0;break;
 case 'finish':record();D.finish=d.tone;break;
 case 'save':save();toast(mem(draftKey,null)?.id===D.id?'حفظنا تنسيقك على هذا الجهاز':'التخزين غير متاح في المتصفح');return;
 case 'plan':return sendBack();
 case 'size':return roomSize();
 case 'pillow':case 'swap':case 'rug':
   picker.focus(d.action==='rug'?'rug':d.action==='pillow'?'cushion':kind(q),d.action==='swap'?'swap':'add');
   if(matchMedia('(max-width:900px)').matches)$('#furnish').scrollIntoView({block:'center',behavior:'smooth'});return;
 case 'place':if(q&&!q.lock&&!q.parent)return adjust(q);return;
 case 'rotate':if(!q||q.lock)return;record();q.a=M.wrap((q.a||0)+90);constrain(q);if(view.seat===q.id)view.yaw=M.wrap(q.a+180);break;
 case 'copy':return duplicate();
 case 'edit':return ownedEditor(q.kind,q,false);
 case 'remove':return remove();
 case 'undo':return undo(false);
 case 'redo':return undo(true);
 case 'cart':return sync([{id:D.id,rev:D.rev||0,name:D.name,adopted:D.adopted||[],lines:D.parts.filter(salable).map(o=>({iid:o.iid||o.id,from:o.from,pid:o.pid,v:o.v||'',qty:o.qty||1,state:o.later?'later':'buy'}))}]);
 default:return
 }
 refresh()
}
function change(e){
 const o=cur(),v=e.target.value;
 if(e.target.id==='rSeats')return changeView('seat',null,v);
 if(!o||o.lock)return;
 if(e.target.id==='rEdge'){
 record();o.edge=+v;let edge=M.wall(D,o.edge);o.s=edge.L/2;constrain(o);if(view.mode==='wall')changeView('wall',edge.a);refresh()
 }else if(e.target.id==='rParent'){
 const base=item(v);if(!base)return;let old=item(o.parent);record();attach(o,base);if(old)spread(old);if(seat(base))host=base.id;if(view.mode!=='top')changeView('bird');refresh()
 }}
function pick(x,y){
 let all=context?.hits||[];
 function contains(hit){let {A,x:l,y:t,w,h}=hit;if(x<l-3||x>l+w+3||y<t-3||y>t+h+3)return false;
 if(A.length===4){let inShape=false;for(let i=0,j=A.length-1;i<A.length;j=i++){
 const [a,b]=A[i],[c,d]=A[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inShape=!inShape
 }return inShape||Math.min(w,h)<12}return true}
 return [...all].reverse().find(contains)
}
function dragStart(e){
 if(comp||!context||e.button>0||drag)return;
 let r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=pick(x,y);
 let obj=hit&&item(hit.id);if(obj)select(obj);
 let movable=obj&&!obj.lock&&view.mode!=='seat';
 if(kind(obj)==='rug'&&view.mode==='wall')movable=false;
 let z=hit?.o?.z||0,base=context.unproject(x,y,z);
 drag={id:e.pointerId,startX:x,startY:y,hit:obj,movable,rect:r,origin:obj&&clone(hit.o),yaw:view.yaw,base,wall:kind(obj)==='art'?context.onWall(x,y,obj.edge):null};
 cv.setPointerCapture(e.pointerId);request()
}
function dragMove(e){
 if(!drag||drag.id!==e.pointerId||!context)return;
 const g=drag,x=e.clientX-g.rect.left,y=e.clientY-g.rect.top,dx=x-g.startX,dy=y-g.startY;
 if(Math.hypot(dx,dy)<4&&!g.moved)return;
 if(!g.moved&&g.movable)record();g.moved=true;
 let o=g.hit;
 if(!g.movable){if(view.mode!=='top'){view.yaw=M.wrap(g.yaw+dx/cv.clientWidth*190*(view.mode==='seat'?-1:1));controls()}request();return}
 if(kind(o)==='art'){
 let w=M.wall(D,o.edge||0);
 if(context.top){let pt=context.unproject(x,y);if(!pt)return;let nearest=M.floorPoly(D).map((_,i)=>M.wall(D,i)).map((a,i)=>({a,i,dist:Math.abs(a.side(...pt))})).sort((a,b)=>a.dist-b.dist)[0];o.edge=nearest.i;o.s=nearest.a.offset(...pt)}
 else {let at=context.onWall(x,y,o.edge);if(at&&g.wall){o.s=g.origin.s+at[0]-g.wall[0];o.z=g.origin.z+at[1]-g.wall[1]}}
 }else if(o.parent&&item(o.parent)){
 let b=item(o.parent),bb=(b.a||0)*Math.PI/180;
 const m=context.pt([g.origin.x,g.origin.y,g.origin.z||0])[2]*dims(b)[0];
 o.side=cl((g.origin.side||0)+((view.mode==='top'?dx*Math.cos(bb)+dy*Math.sin(bb):dx)/m),-.45,.45)
 }else{
 let current=context.unproject(x,y,g.origin.z||0),base=g.base;
 if(view.mode==='wall'){
 let k=context.pt([g.origin.x,g.origin.y,g.origin.z||0])[2];o.x=g.origin.x+(dx*context.c-dy*context.s*1.75)/k;o.y=g.origin.y+(dx*context.s+dy*context.c*1.75)/k
 }else if(base&&current){o.x=g.origin.x+current[0]-base[0];o.y=g.origin.y+current[1]-base[1]}
 }
 constrain(o);request()
}
function dragEnd(e){
 if(!drag||drag.id!==e.pointerId)return;
 const a=drag;drag=null;refresh();if(!a.moved&&a.hit&&product(a.hit))picker.focus(kind(a.hit),'add')
}
function mount(arg){
 active=true;
 const personal=mem('room-last',null),example=mem('room-majlis',null),p=P(arg);
 const regular=!arg||arg==='saved'||!!p;
 // Opening the showcase must never replace the visitor's own room.
 const useExample=arg==='majlis'||(regular&&!personal&&!!example)||
   (arg==='plan'&&example?.id&&lastRoot?.room?.id===example.id);
 draftKey=useExample?'room-majlis':'room-last';
 const saved=useExample?example:personal;
 cv=$('#baytRoom');box=$('#rStudio');frame=0;context=null;drag=null;comp=false;
 view={mode:'wall',yaw:0,zoom:1};
 let reuse=D&&arg===D.route&&arg!=='plan';
 if(!reuse){
 previous=[];next=[];host=undefined;selected='';original=null;
 if(arg==='plan'&&lastRoot){view={mode:'bird',yaw:32,zoom:1};lift(lastRoot)}
 else if((regular||arg==='majlis')&&saved?.parts&&saved.parts.every(x=>P(x.pid)||x.owned)){
 D=saved;if(D.plan&&(!lastRoot||lastRoot.room?.id!==D.id))D.plan=false;
 }else {D=sample(arg==='light',!arg||arg==='saved'||arg==='majlis');if(arg==='majlis')D.id='room-design-majlis';if(!arg||arg==='saved'||arg==='majlis')view={mode:'bird',yaw:32,zoom:1}}
 if(D.plan&&lastRoot&&!original){let retained=D;lift(lastRoot);D=retained}
 D.route=arg;
 for(let o of D.parts){
 if(kind(o)==='art'&&o.s==null){o.edge=o.edge||0;o.s=(o.x||0)+D.width/2}
 if(o.a==null)o.a=0;
 }
 view=D.view||view;start=clone(D);
 }else view=D.view||view;
 select(D.parts.find(a=>a.id===lastRoot?.id&&D.plan)||D.parts.find(a=>a.pid===arg)||D.parts.find(seat)||D.parts[0]);
 box.onclick=tool;box.onchange=change;
 picker=BaytPicker({root:$('#furnish'),db,im,look,esc,sar,toast,add:(id,v)=>put(id,v,false),swap:(id,v)=>put(id,v,true),rug:(w,d)=>owned({kind:'rug',w:w*10,d:d*10,h:12,name:'زلّة '+w+' × '+d+' سم'}),upload:type=>ownedEditor(type)});
 cv.onpointerdown=dragStart;cv.onpointermove=dragMove;cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=dragEnd;
 cv.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();let q=cur();
 if(q&&!q.lock&&view.mode==='top'&&!q.parent&&kind(q)!=='art'){record();let step=e.shiftKey?250:50;q.x+=(+(e.key==='ArrowRight')-(e.key==='ArrowLeft'))*step;q.y+=(+(e.key==='ArrowDown')-(e.key==='ArrowUp'))*step;constrain(q)}
 else if(view.mode!=='top')view.yaw=M.wrap(view.yaw+(e.key==='ArrowRight'?15:-15));
 refresh()
 };
 $('#rSplit').oninput=e=>{split=+e.target.value/100;e.target.style.setProperty('--divider',split*100+'%');request()};
 box.onkeydown=e=>{if(e.key==='Escape'&&box.classList.contains('immersive'))$('#rExpand').click()};
 resize=new ResizeObserver(request);resize.observe(cv);
 if(p&&!reuse&&!D.parts.some(a=>a.pid===p.id)){let old=D.parts.find(a=>kind(a)===p.kind&&!a.lock);select(old);if(!p.variants?.length)put(p.id,'',false);picker.focus(p.kind)}
 refresh();
 if(p&&new URLSearchParams(location.search).has('tour')){
 history.replaceState(null,'',location.pathname+location.hash);enterTour(true)
 }
}
function unmount(){tour?.();if(!active)return;active=false;resize?.disconnect();picker?.destroy();cancelAnimationFrame(frame);frame=0;save()}
const icon=(path)=>`<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`;
const html=()=>`<section id="rStudio">
<div class="r-header"><div><h1 id="rName">صمّم غرفتك</h1><button data-action="size" id="rSize"></button></div>
<div><button data-action="new" class="r-strong">تنسيق جديد</button><button id="rUndo" data-action="undo" title="تراجع" aria-label="تراجع">${icon('M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6')}</button><button id="rRedo" data-action="redo" title="إعادة" aria-label="إعادة">${icon('m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6')}</button><button data-action="save">حفظ</button><button data-action="plan" id="rPlan">مخطط بيتي</button></div></div>
<div class="r-board">
<div class="r-stage"><div class="r-cams" aria-label="اختر زاوية المشاهدة">
<button data-cam="top">${icon('M3 3h18v18H3zM3 10h9v11M16 9h5') } من فوق</button>
<button data-cam="bird">${icon('M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5m-10 5v10')} مجسّم</button>
<button data-cam="seat">${icon('M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')} من الجلسة</button>
${names.map((n,i)=>`<button data-cam="wall" data-angle="${i*90}">${n}</button>`).join('')}
</div>
<div class="r-frame">
<canvas id="baytRoom" tabindex="0" aria-label="غرفتك. حرّك القطع أو اسحب الخلفية لتغيير زاوية النظر"></canvas>
<div class="r-frame-head"><button id="enterTour" data-action="tour">تجوّل واجلس</button><select aria-label="مكان الجلوس" id="rSeats" hidden></select><button data-action="wide" id="rExpand">تكبير العرض</button></div>
<div class="r-orbit" dir="ltr"><button data-action="unspin" aria-label="تدوير المشهد لليسار">↶</button><button data-action="reset" id="rAngle" title="إعادة ضبط المشهد" aria-label="إعادة ضبط المشهد"></button><button data-action="spin" aria-label="تدوير المشهد لليمين">↷</button></div>
<div class="r-magnify"><button aria-label="قرّب" data-action="zoom">＋</button><button aria-label="أبعد" data-action="out">−</button></div>
<input type="range" min="3" max="97" dir="ltr" id="rSplit" aria-label="قارن التصميمين" hidden>
</div>
<div class="r-utility"><span id="rLive"></span><div class="r-tones"><button title="بيج" aria-label="بيج" data-action="finish" data-tone="cream"></button><button title="زيتوني" aria-label="زيتوني" data-action="finish" data-tone="olive"></button><button title="وردي" aria-label="وردي" data-action="finish" data-tone="blush"></button></div><button id="rNight" data-action="night">مساء</button><button id="rCompare" data-action="compare">قبل وبعد</button></div>
<div id="rPieces" aria-label="قطع غرفتك"></div>
<div id="rSelection"></div><small id="rNotice"></small></div>
<aside class="r-shelf">
<div class="r-shelfHead"><h2>اختر الأثاث</h2><button data-action="rug">الزّل بالمقاس</button></div>
<div id="furnish"></div>
<div class="r-total"><div><small id="rCount"></small><strong id="rPrice" aria-live="polite"></strong><small id="rDiff"></small></div><button class="btn" data-action="cart" id="rCart">أضف التنسيق للسلة</button></div>
</aside></div></section>`;
return {view:{html,mount},unmount,fromPlan}
}

