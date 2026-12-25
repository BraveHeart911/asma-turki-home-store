/* World dimensions in mm. X = east, Y = south, Z = elevation. */
window.BaytSpace=(()=>{
const rad=Math.PI/180,cl=(x,a,b)=>Math.max(a,Math.min(x,b)),wrap=a=>(a%360+360)%360;
const extraMasks={'534968790':[82,124,742,356,'M82 396 L82 265 Q96 227 150 226 L150 175 Q230 119 450 127 Q773 124 752 225 L816 259 L824 424 L807 479 L785 479 L777 442 H124 L110 479 L96 479 Z'],'1349566385':[16,52,403,160,'M16 193 L17 136 L25 96 L50 89 L66 52 L367 52 L382 88 L408 96 L419 146 L417 213 L404 213 L401 202 L30 202 L27 212 L16 212 Z']};
// Visual estimates in millimetres at the seller's reference width.
// Columns: width, depth, height, weak depth evidence. The width in store.json
// wins. If a measured depth or height is ever supplied it wins independently.
// Heights use apparent frame height / width, adjusted for projection.
// Munich main has a rear three-quarter view with orthogonal base edges.
// The side close-ups constrain the Munich and Milano side lengths. For
// front-only photos, foreshortening of the seat is only a rough depth prior.
const photoSizes={
 '245987653':[2500,870,910,false],
 '695786585':[2000,870,960,false],
 '790857771':[2000,940,990,false],
 '534968790':[2000,880,900,true],
 '1349566385':[2700,1000,1010,true]
};
function sofaSize(p){
 const ref=photoSizes[p?.id];
 if(!ref||p?.kind!=='sofa'||!(p.w>0))return null;
 const k=p.w/ref[0];
 return {w:p.w,d:p.d||Math.round(ref[1]*k),h:p.h||Math.round(ref[2]*k),weak:ref[3]&&!p.d,estimatedD:!p.d,estimatedH:!p.h}
}
const bounds=(o,p)=>{const fit=sofaSize(p);if(fit)return [fit.w,fit.d,fit.h];const k=p?.kind||o.kind,l=({'798360236':[1200,1200,450],'518960554':[1550,1170,450],'2074410439':[1200,1200,430],'1900763842':[1000,580,530]})[p?.id]||({sofa:[2200,910,923],chair:[830,820,940],table:[1000,640,490],tree:[440,440,1600],cushion:[480,180,480],art:[740,55,920],rug:[3000,2000,14],accessory:[230,190,310],scent:[155,130,260],custom:[950,700,900]})[k]||[500,500,500];
return (k==="sofa"&&p?[p.w||l[0],p.d||l[1],p.h||l[2]]:[o.w||p?.w||l[0],o.d||p?.d||l[1],o.h||p?.h||l[2]]).map(v=>Math.max(1,Number(v)))};
function floorPoly(D){let w=D.width/2,l=D.length;return D.poly||[[-w,0],[w,0],[w,l],[-w,l]]}
function wall(D,n=0){let P=floorPoly(D),k=(n%P.length+P.length)%P.length,A=P[k],B=P[(k+1)%P.length],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;return {L,a:wrap(Math.atan2(dy,dx)/rad),at:(s,t=0,z=0)=>[A[0]+ux*s-uy*t,A[1]+uy*s+ux*t,z],offset:(x,y)=>(x-A[0])*ux+(y-A[1])*uy,side:(x,y)=>(y-A[1])*ux-(x-A[0])*uy}}
function place(o,x,y,z=0){let ca=Math.cos(o.a*rad||0),sa=Math.sin(o.a*rad||0);return [o.x+x*ca-y*sa,o.y+x*sa+y*ca,(o.z||0)+z]}
function camera(D,V,W,H,objects){
 const top=V.mode==='top',seat=V.mode==='seat',bird=V.mode==='bird',seatObj=seat&&objects.find(o=>o.id===V.seat);
 const az=V.yaw*rad,s=Math.sin(az),c=Math.cos(az),w=D.width,l=D.length,h=D.height,z=cl(V.zoom||1,.58,2.3);
 const cx=W/2,cy=top?H*.50:bird?H*.54:H*.495,dim=w*Math.abs(c)+l*Math.abs(s),len=l*Math.abs(c)+w*Math.abs(s);
 const dist=bird?Math.hypot(w,l)*1.66:len*.65,eye=V.altitude|| (seat?1100:bird?dist*1.06:1520),tilt=V.tilt??(bird?.77:seat?.085:Math.atan(310/dist)),ct=Math.cos(tilt),st=Math.sin(tilt);
 const [xx,yy]=V.location|| (seatObj?place(seatObj,0,seatObj.d*.025):[0,l*.5]);
 const ex=seat?xx:xx-s*dist,ey=seat?yy:yy+c*dist;
 const F=(bird?Math.min(W/Math.max(1,dim*1.15),H/(len*.72+h*.72+240))*Math.hypot(dist,eye)*.94:seat?Math.min(W*.66,H*1.36):Math.min(W/(dim+340),H/(h+130))*(dist+len*.5)*.9)*z;
 const unit=Math.min((W-60)/w,(H-58)/l)*z,limit=80;
 function cam([x,y,b]){let f=(x-ex)*s-(y-ey)*c;return [(x-ex)*c+(y-ey)*s,(eye-b)*ct-f*st,f*ct+(eye-b)*st]}
 function pt(p){if(top)return [cx+p[0]*unit,cy+(p[1]-l/2)*unit,unit,1e5-p[2]];let [a,b,d]=cam(p),q=F/Math.max(limit,d);return [cx+a*q,cy+b*q,q,d]}
 function poly(points){if(top)return points.map(pt);let out=[],last=points.at(-1),fd=cam(last)[2];for(let p of points){let d=cam(p)[2];if((d>=limit)!=(fd>=limit)){let t=(limit-fd)/(d-fd);out.push(pt(p.map((v,i)=>last[i]+(v-last[i])*t)))}if(d>=limit)out.push(pt(p));last=p;fd=d}return out}
 function ray(x,y){if(top)return {o:[(x-cx)/unit,l/2+(y-cy)/unit,10000],v:[0,0,-1]};const a=(x-cx)/F,b=(y-cy)/F,f=ct-b*st;return {o:[ex,ey,eye],v:[a*c+f*s,a*s-f*c,-(b*ct+st)]}}
 function unproject(x,y,z=0){let {o,v}=ray(x,y),t=(z-o[2])/v[2];return t>0&&isFinite(t)?[o[0]+t*v[0],o[1]+t*v[1]]:null}
 function onWall(x,y,edge){let {o,v}=ray(x,y),w=wall(D,edge),k=w.side(o[0],o[1]),t=-k/(w.side(o[0]+v[0],o[1]+v[1])-k);return t>0&&isFinite(t)?[w.offset(o[0]+v[0]*t,o[1]+v[1]*t),o[2]+v[2]*t]:null}
 return {pt,poly,ray,unproject,onWall,top,bird,seat,seatObj,c,s,ex,ey,eye,dist,unit}
}
function render(c,W,H,D,V,objects,selected){
const cam=camera(D,V,W,H,objects),{pt,poly,top,seat,bird,ex,ey}=cam,ht=D.height,night=D.light===0;
let hits=[],plane=floorPoly(D),floor=plane.map(p=>[...p,0]);
function path(A){c.beginPath();A.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function paint(A,col,stroke,width=1){if(A.length<3)return;path(A);if(col){c.fillStyle=col;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function fill(a,col,line,w){paint(poly(a),col,line,w)}
function stroke(a,col,w){let b=poly(a);if(!b.length)return;c.beginPath();b.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function grad(y1,y2,...cols){const g=c.createLinearGradient(0,y1,0,y2);cols.forEach((k,i)=>g.addColorStop(i/(cols.length-1),k));return g}
function glow(x,y,rx,ry,col){if(!isFinite(rx+ry)||rx<=0||ry<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,'#46311c00');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
function shape(o,x,y,w,d,z){return [[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([a,b])=>place(o,a,b,z))}
function box(o,x,y,w,d,z,h,pal,showTop=true){
 let A=shape(o,x,y,w,d,z),B=shape(o,x,y,w,d,z+h);
 if(!top)for(let i=0;i<4;i++){let j=(i+1)%4,a=A[i],b=A[j];if((b[0]-a[0])*(ey-a[1])-(b[1]-a[1])*(ex-a[0])<0)fill([B[i],B[j],b,a],pal[i===2?0:i%2?1:2],pal[3],.65)}
 if(showTop&&(top||cam.eye>z+h+(o.z||0)))fill(B,pal[4]||pal[0],pal[3],.6);
}
function record(o,A){if(A.length<3)return;let xs=A.map(t=>t[0]),ys=A.map(t=>t[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 if(w<1||h<1||x>W||y>H||x+w<0||y+h<0)return;
 hits.push({id:o.id,A,x,y,w,h,o});
}
function texture(m,Q,crop,quality=1){
 if(!m?.width||Q.length!==4||Q.some(p=>p[3]<72))return;
 let [x,y,w,h]=crop||[0,0,m.width,m.height];
 if(!w||!h)return;
 const [a,b,d,e]=Q;
 function pt2(u,v){return [0,1].map(k=>(1-v)*(a[k]*(1-u)+b[k]*u)+v*(e[k]*(1-u)+d[k]*u))}
 function tri(A,B,C,x,y,w,h){
 const [ax,ay]=A,dx=B[0]-ax,dy=B[1]-ay,fx=C[0]-ax,fy=C[1]-ay;
 if(Math.abs(dx*fy-dy*fx)<.03)return;
 c.save();c.transform(dx,dy,fx,fy,ax,ay);c.beginPath();c.moveTo(-.003,-.003);c.lineTo(1.013,-.003);c.lineTo(-.003,1.013);c.closePath();c.clip();
 if(w<0){c.translate(1,1);c.scale(-1,-1)}
 c.drawImage(m,x,y,Math.abs(w),Math.abs(h),-.003,-.003,1.006,1.006);c.restore()
 }
 if(Math.abs(a[0]+d[0]-e[0]-b[0])+Math.abs(a[1]+d[1]-e[1]-b[1])<.8){
 c.save();c.transform(b[0]-a[0],b[1]-a[1],e[0]-a[0],e[1]-a[1],a[0],a[1]);c.drawImage(m,x,y,w,h,0,0,1,1);c.restore();return
 }
 const n=quality;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  let A=pt2(i/n,j/n),B=pt2((i+1)/n,j/n),C=pt2(i/n,(j+1)/n),E=pt2((i+1)/n,(j+1)/n),xx=x+w*i/n,yy=y+h*j/n;
  tri(A,B,C,xx,yy,w/n,h/n);tri(E,C,B,xx,yy,-w/n,-h/n)
 }
}
function face(o,x,y,z,w,h){return [[x,y,z+h],[x+w,y,z+h],[x+w,y,z],[x,y,z]].map(P=>place(o,...P))}
function mat(m,A,opacity=1,crop,n=2){c.save();c.globalAlpha*=opacity;texture(m,A.map(pt),crop,n);c.restore()}
function halo(o,factor=.94){
 const [x,y,k,d]=pt(place(o,0,0));if(d<100||x<-W||x>W*2)return;
 const angle=(o.a||0)*rad,proj=Math.abs(Math.sin(angle-V.yaw*rad)),w=top?o.w:(o.w*(1-proj)+o.d*proj);
 glow(x,y,w*k*.81*factor,Math.max(10,o.d*k*(top?.77:bird?.52:.34)*factor),'#37261599')
}
const shades={cream:['#eee6d7','#d9cbb5','#b0a28e'],olive:['#d6d8c6','#a4a58d','#797e65'],blush:['#f1dfcd','#d5bba7','#a78f7e']}[D.finish]||['#eee6d7','#d9cbb5','#b0a28e'];
c.save();c.fillStyle=top||bird?'#eeeae1':grad(0,H,'#b4a593','#f2ebdd','#d1c1ac');c.fillRect(0,0,W,H);
const floorScreen=poly(floor);
c.save();if(top||bird){c.shadowColor='#4b362a55';c.shadowBlur=18;c.shadowOffsetY=9}
paint(floorScreen,grad(0,H,'#a69988','#c4b7a3','#e3d9c6'));c.restore();
c.save();path(floorScreen);c.clip();
if(!top&&!bird&&V.floor?.width){let img=V.floor;c.globalAlpha=.3;c.drawImage(img,0,510,900,139,0,H*.4,W,H*.6);c.globalAlpha=1}
if(top||bird){
for(let x=-D.width/2;x<D.width/2;x+=680)stroke([[x,0,0],[x,D.length,0]],'#66544323',.75);
for(let y=0;y<D.length;y+=900)stroke([[-D.width/2,y,0],[D.width/2,y,0]],'#66544322',.65)}
glow(W*.75,H*.7,W*.56,H*.44,'#fff9e8ab');c.restore();
const edges=plane.map((p,i)=>wall(D,i));
edges.forEach((e,i)=>{
 const at=e.at,L=e.L;let thick=top?cl(cam.unit*72,3,8):1;
 if(top){stroke([at(0),at(L)],'#5b554b',thick);return}
 if(e.side(ex,ey)<=0)return;
 const quad=(x,y,w,h)=>[at(x,0,y+h),at(x+w,0,y+h),at(x+w,0,y),at(x,0,y)];
 let q=quad(0,0,L,ht),t=poly(q);if(t.length<3)return;
 const Y=pt(at(L/2,0,ht))[1],base=pt(at(L/2))[1];
 c.save();path(t);c.clip();
 paint(t,grad(Y,base,shades[2],shades[0],shades[1],shades[1],shades[2]));
 if(D.finish==='cream'&&D.scan?.wallColors?.[i]){c.globalAlpha=.86;paint(t,D.scan.wallColors[i]);c.globalAlpha=1}
 if(i%2)paint(t,'#513b2421');
 const bays=D.scan?0:cl(Math.round(L/1500),1,14);
 for(let j=0;j<bays;j++)for(let [y,h] of [[172,570],[936,ht-1100]]){
 let x=j*L/bays+62,w=L/bays-124;
 for(let [f,col,size] of [[0,'#4e351b47',1.2],[10,'#ffffff9c',1.2],[30,'#50392138',.9],[37,'#fff9eb8b',1]])fill(quad(x+f,y+f,w-2*f,h-2*f),null,col,size);
 }
 for(let [y,h] of D.scan?[[0,85],[ht-65,65]]:[[0,106],[802,55],[ht-79,79]])fill(quad(0,y,L,h),grad(pt(at(L/2,0,y+h))[1],pt(at(L/2,0,y))[1],'#41331f55','#f7f0dc99','#93775e88'),'#3e281b3d',.6);
 const m=pt(at(L*.63,0,ht*.61));glow(m[0],m[1],Math.min(2*W,m[2]*L*.69),Math.min(2*H,m[2]*ht*.75),night?'#ffc17288':'#fff9edaf');
 for(let t=0;t<3;t++){let u=L*(.62+t*.14);fill([at(u,0,ht),at(u+L*.12,0,ht),at(u-1160),at(u-1160-L*.12)],'#fff5d51d')}
 c.restore();
 if(bird)stroke([at(0,0,ht),at(L,0,ht)],'#85796c',2)
});
for(let [k,openings] of [['door',D.doors],['window',D.windows]])for(let a of openings||[]){
 const e=edges[a.edge];if(!e)continue;
 const x=a.off,w=a.w,y=k==='door'?0:(a.sill||900),h=a.h||(k==='door'?2100:1350);
 if(top){stroke([e.at(x),e.at(x+w)],k==='door'?'#f5efe2':'#75a9b9',7);if(k==='door')stroke([e.at(x),e.at(x,w*.96)],'#956643',2);continue}
 if(e.side(ex,ey)<=0)continue;
 fill([e.at(x,0,y),e.at(x+w,0,y),e.at(x+w,0,y+h),e.at(x,0,y+h)],k==='door'?'#947b5f':'#e5f3f4','#877966',4);
 stroke([e.at(x+w*.5,0,y),e.at(x+w*.5,0,y+h)],'#bda890',3)
}
for(let o of objects.filter(o=>o.kind==='rug')){
 let A=shape(o,-o.w/2,-o.d/2,o.w,o.d,9),B=poly(A);
 paint(B, o.shade||'#b9a18a','#79644e',1);if(o.img)mat(o.img,A,1,null,1);else {
 for(let inset of [20,60,70])fill(shape(o,-o.w/2+inset,-o.d/2+inset,o.w-inset*2,o.d-inset*2,10),null,'#fff8e58c',1.2);
 for(let x=-o.w/2+20;x<o.w/2;x+=23)for(let side of [-1,1])stroke([place(o,x,side*o.d/2),place(o,x,side*(o.d/2+27))],'#cab89ee0',.9);
 }
 record(o,B)
}
function ownMask(o){return BaytLens.masks[o.pid]||extraMasks[o.pid]}
function imageCard(o,m,q,mask){
 if(!m?.width)return;
 if(mask&&typeof Path2D!=='undefined'){
  let [x,y,w,h,s]=mask,[a,b,,e]=q.map(pt);
  if(Math.min(a[3],b[3],e[3])<80)return;
  c.save();c.transform((b[0]-a[0])/w,(b[1]-a[1])/w,(e[0]-a[0])/h,(e[1]-a[1])/h,a[0],a[1]);c.translate(-x,-y);
  c.clip(new Path2D(s));c.drawImage(m,0,0);c.restore()
 }else mat(m,q,1,null,2)
}
function seatMesh(o){
 let {w,d,h,img:m,pid}=o,A=(o.a||0)*rad,cos=Math.cos(A),sin=Math.sin(A),cx=(ex-o.x)*cos+(ey-o.y)*sin,cy=(ey-o.y)*cos-(ex-o.x)*sin;
 let mask=ownMask(o),direct=!top&&!bird&&cy>0&&Math.abs(cx)<cy*.51;
 if(direct&&mask&&m?.width){
 const h1=w*mask[3]/mask[2],q=face(o,-w/2,0,0,w,h1);
 imageCard(o,m,q,mask);record(o,poly(q));return
 }
 const main=pid==='245987653',blue=pid==='1356951125',wood=main||pid==='790857771'||blue;
 let base=blue?'#29354a':main?'#555d5a':pid==='790857771'?'#d9c4b6':'#ddd5c6';
 let pad=blue?'#37405b':main?'#e6dfd4':pid==='790857771'?'#e3d1c8':'#e4ddd1';
 const a=blue?'#ad8b55':wood?'#734433':'#c9bbac',dark='#493222',line='#4d38293b';
 let cloth=[pad,blue?'#222942':'#b3a494',base,line,pad],frame=[base,main?'#474844':blue?'#23293d':'#ab9b8d',base,line,base];
 const sides=[-1,1].sort((a,b)=>cx*(a-b)),arm=Math.min(w*.09,128),height=Math.min(460,h*.49);
 if(!top)for(let i of [-1,1])for(let j of [-1,1])box(o,i*(w/2-74)-26,j*(d/2-78)-26,52,52,0,127,[a,dark,dark,line,a]);
 box(o,-w/2,-d/2,w,d,100,height-214+12,cloth);
 const back=()=>{box(o,-w/2,-d/2,w,d*.2,height-120,h-height+110,frame);box(o,-w/2,-d/2,w,d*.2,h-24,24,[base,base,base,line,wood?a:pad]);
 if(cy>0&&!top&&m?.width&&mask){let [x,y,W0,H0]=mask;mat(m,face(o,-w/2+arm,-.3*d,height,w-2*arm,h-height-27),.96,[x+W0*.12,y+H0*.055,W0*.76,H0*.31])}};
 const armrest=side=>{let x=side===-1?-w/2:w/2-arm;box(o,x,-d*.33,arm,d*.83,height*.45,h*.64-height*.45,frame);box(o,x,-d*.33,arm,d*.83,h*.64,28,[a,a,a,line,wood?a:pad])};
 if(cy>=0||top)back();armrest(sides[0]);
 let seats=w>1480?2:1,b=(w-2*arm)/seats;
 for(let i=0;i<seats;i++){
   let x=-w/2+arm+i*b,sp=shape(o,x+5,-d*.30,b-10,d*.8,height);
   box(o,x+5,-d*.30,b-10,d*.81,height-132,132,cloth);
   if(m?.width&&mask){let [u,v,M,N]=mask;mat(m,sp,.78,[u+M*(.13+.4*i),v+N*(blue?.45:.431),M*.31,N*.123])}
   fill(sp,'#fff8ed0c','#55433252',1);
   stroke([place(o,x+12,-d*.275,height),place(o,x+b-14,-d*.275,height)],'#33281940',2)
 }
 armrest(sides[1]);if(!top&&cy<0)back();
 if(top){record(o,poly(shape(o,-w/2,-d/2,w,d,0)));return}
 const path=poly([...shape(o,-w/2,-d/2,w,d,0),...shape(o,-w/2,-d/2,w,d,h)]);record(o,path)
}
function drawArt(o){
 const {w,h,img:m}=o,edge=edges[o.edge||0];if(!edge)return;
 if(top){let q=poly(shape(o,-w/2,-42,w,85,0));paint(q,'#94683e','#fffefa',1);record(o,q);return}
 if(edge.side(ex,ey)<=0)return;
 let q=face(o,-w/2,0,0,w,h),pts=poly(q);
 c.save();c.shadowBlur=11;c.shadowOffsetY=4;c.shadowColor='#44311d79';
 if(!o.p?.front||!m)paint(pts,'#d4c9ad','#907351',1);
 else {c.strokeStyle='#927652';c.lineWidth=1.5;path(pts);c.stroke()}c.restore();
 mat(m,q,1,null,1);record(o,pts)
}
function prop(o){
 let {w,h,d,kind:k,img:m}=o,pot=k==='tree',tab=k==='table',pill=k==='cushion',a=(o.a||0)*rad;
 if(top||bird&&tab){
 let q=shape(o,-w/2,-d/2,w,d,h);
 if(tab){
 const walnut=o.pid==='2138696098',frame=walnut?['#5b3525','#492719','#4d2d1e','#301c10','#683d29']:['#8f7151','#7a5840','#9a7d5f','#5d402b','#bfa481'];
 box(o,-w/2,-d/2,w,d,Math.max(0,h-95),95,walnut?['#e4d5bc','#dfceb9','#dbcbb5','#543625','#583521']:frame);
 if(!top){if(walnut)box(o,-w/2,-d/2,w,d,61,36,frame);for(let i of [-1,1])for(let j of [-1,1])box(o,i*(w*.5-30)-26,j*(d*.5-30)-26,52,52,0,h-12,frame)}
 }
 if(pill||pot)q=shape(o,-w/2,-Math.min(w,d*1.55)/2,w,Math.min(w,d*1.55),h);
 if(!m)fill(q,'#c2ac8d','#836b50',1);
 if(tab&&m)mat(m,q,1,[m.width*.31,m.height*.134,m.width*.38,m.height*.127],1);
 else mat(m,q);
 record(o,poly(q));return
 }
 const K=pt(place(o,0,0)),ang=cam.seat?Math.atan2(o.x-ex,ey-o.y)/rad:V.yaw;
 if(K[3]<155)return;
 if(pill){
  const front=(ey-o.y)*Math.cos(a)-(ex-o.x)*Math.sin(a);
  if(front<-o.w/3&&!bird)return;
 }
 if(pot){w=m?.height?h*m.width/m.height:Math.max(w,h*.46)}
 else if(tab){let beta=Math.abs(Math.sin(a-ang*rad));w=w*(1-beta)+d*beta;h=h+d*(bird?.35:.18)}
 else if(pill&&m)h=w*m.height/m.width;
 const u={...o,a:pill?o.a:ang};
 if(!pot&&!pill&&!tab&&m?.height){let aspect=m.width/m.height;w=Math.min(w,h*aspect);h=w/aspect;if(!o.p?.cut)u.a=ang}
 let q=face(u,-w/2,0,0,w,h);
 if(pill){let tilt=cl((o.side||0)*.23,-.25,.25);q[0][2]+=tilt*w;q[1][2]-=tilt*w}
 const Q=poly(q);
 if(m?.width)imageCard(o,m,q);else paint(Q,'#d4c6b299','#b09874');
 record(o,Q)
}
let rest=objects.filter(o=>o.kind!=='rug'&&(!seat||!(o.id===V.seat||o.parent===V.seat)));
const depth=o=>pt(place(o,0,0))[3],order=o=>o.kind==='art'?0:o.parent?2:1;
rest=rest.filter(o=>top||depth(o)>90).sort((a,b)=>top?order(a)-order(b):depth(b)-depth(a)||order(a)-order(b));
for(let o of rest)if(!o.parent&&o.kind!=='art')halo(o);
let visible=new Set(rest.map(o=>o.id));
function object(o){
 if(o.kind==='art')drawArt(o);else if(o.kind==='chair'||o.kind==='sofa')seatMesh(o);else prop(o);
 for(let ch of rest)if(ch.parent===o.id&&ch.id!==o.id)prop(ch)
}
for(let o of rest)if(!o.parent||!visible.has(o.parent))object(o);
if(top){
 const [x1,y1]=pt([-D.width/2,0,0]),[x2,y2]=pt([D.width/2,D.length,0]);c.fillStyle='#494c40';c.textAlign='center';c.font='500 12px Readex, sans-serif';
 c.fillText(Math.round(D.width/10)+' سم',W/2,y1-10);c.save();c.translate(x1-12,H/2);c.rotate(-Math.PI/2);c.fillText(Math.round(D.length/10)+' سم',0,0);c.restore();
 if(D.columns)for(let o of D.columns)fill(shape({x:o.x-D.width/2-(D.lo||0),y:o.y-(D.top||0)},-o.w/2,-o.d/2,o.w,o.d,0),'#837e72','#635849')
}
if(night){c.fillStyle='rgba(32,24,28,.41)';c.fillRect(0,0,W,H);glow(W*.62,H*.52,W*.55,H*.7,'#ffc37a55')}
if(!top&&!bird){let g=c.createRadialGradient(W*.51,H*.5,H*.19,W*.5,H*.5,Math.max(W,H)*.74);g.addColorStop(0,'#2a200e00');g.addColorStop(1,'#26150649');c.fillStyle=g;c.fillRect(0,0,W,H)}
let hit=hits.find(h=>h.id===selected);
if(hit&&V.mark){
 c.save();let {x,y,w,h}=hit;if(top){path(hit.A);c.lineWidth=3;c.strokeStyle='#fffdf4';c.stroke();c.strokeStyle='#355c48';c.lineWidth=1.75;c.stroke()}
 else {let l=cl(x+w*.68,13,W-13),t=cl(y+h*.22,14,H-14);c.beginPath();c.arc(l,t,7,0,Math.PI*2);c.fillStyle='#264234';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}
 c.restore()
}
c.restore();return {...cam,hits}
}
return {render,wall,place,bounds,wrap,floorPoly,camera,sofaSize}
})();
