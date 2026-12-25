/* Measured architectural projection. Each visible item is a front photograph of
   its SKU. A cutout is used as a photographic layer, never a substitute mesh. */
(function(g){
const masks={
'695786585':[75,78,752,362,'M82 440 L81 410 L78 410 L78 327 Q69 316 90 208 Q142 201 151 151 Q166 85 246 78 L654 78 Q736 80 748 148 Q760 202 810 208 Q830 281 825 325 L823 410 H821 V440 H805 L796 410 H105 L95 440 Z'],
'245987653':[48,119,804,300,'M48 419 L55 237 Q85 218 105 225 Q126 195 134 120 H765 Q773 196 794 225 Q811 218 844 237 L852 419 H839 L830 363 H456 V391 H445 L443 363 H70 L60 419 Z'],
'790857771':[82,91,736,373,'M82 464 V266 Q82 231 95 224 L134 204 Q159 192 165 111 H173 Q171 91 185 93 Q325 101 440 91 Q448 91 452 97 Q457 90 467 92 Q583 100 717 93 Q730 90 730 111 H737 Q742 191 766 204 L804 224 Q818 230 818 266 V463 H805 L799 422 H102 L95 464 Z'],
'1356951125':[202,34,387,442,'M211 474 L210 393 Q195 372 207 362 L207 274 L211 261 L207 148 L221 145 Q229 129 245 135 Q258 108 263 34 Q388 44 535 35 Q540 117 550 137 Q566 132 576 148 L588 151 L583 266 L586 363 Q594 379 579 394 L577 476 H560 L562 410 L556 389 H233 L229 408 V474 Z']};
const source=p=>p.sofa?'../site/h/s/'+p.id+'.webp':p.id==='1356951125'?'film-chair.webp':p.cu||((p.front||p.cut||'').replace('cut/','cut-'));
function draw(ctx,W,H,config,objs,images){
const c=ctx,r=config,lit=r.light??1,cam=r.cam??0,shift=r.pan??0,w=r.width||5300,L=r.length||4400,ht=r.height||3000;
const CX=W*(r.center??.5),eye=1440-cam*390,Z=Math.max(1800,L*(.98-.18*cam)),ox=shift*w*.24;
const F=Math.min(W/(r.frame||Math.max(w*.91,3550)),H/Math.max(ht*1.07,3100))*(r.zoom||1)*L;
const cy=H*(.494-(r.lift||0))+(ht*.481-eye)*F/Z,pt=(x,y,z)=>{let k=F/Math.max(120,Z-y);return [CX+(x-ox)*k+ox*F/Z,cy+(eye-z)*k,k]};
const X=x=>pt(x,0,0)[0],Y=y=>pt(0,0,y)[1],min=X(-w/2),max=X(w/2),top=Y(ht),base=Y(0),u=F/Z;
const f=(q,x,y,b,h)=>{c.fillStyle=q;c.fillRect(x,y,b,h)},grad=(x,y,xx,yy,...a)=>{let z=c.createLinearGradient(x,y,xx,yy);a.forEach((s,i)=>z.addColorStop(i/(a.length-1),s));return z};
const poly=(fill,...ps)=>{c.fillStyle=fill;c.beginPath();ps.forEach(([x,y],i)=> i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
function halo(x,y,rx,ry,v){if(rx<=0||ry<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);let h=c.createRadialGradient(0,0,0,0,0,1);h.addColorStop(0,v);h.addColorStop(1,'transparent');f(h,-1,-1,2,2);c.restore()}
const color=r.finish==='olive'?['#504f3f','#8c8c6d','#b4ac8b']:r.finish==='blush'?['#a48373','#d4b09f','#f4d7c2']:['#aca08c','#dbceba','#f3e8d5'];
c.save();f('#dfd4c2',0,0,W,H);f(grad(0,top-80,0,top+15,'#9b917f','#ded4c2','#b7a691'),0,0,W,Math.max(0,top));
f(grad(min,base*.8,max,top,...color),0,Math.max(0,top),W,base-Math.max(0,top));
// Relief, light and floor are architectural context, independent of product geometry.
function relief(x,y,b,h,d){let a=d*u;if(b<10||h<10)return;for(let [p,co] of [[0,'#3a271736'],[.3,'#fff5df75'],[.85,'#50382220'],[1.15,'#fffae752']]){c.strokeStyle=co;c.lineWidth=Math.max(.45,a*(p===.3?.4:.3));c.strokeRect(x+p*a,y+p*a,b-2*p*a,h-2*p*a)}}
f(grad(0,top,0,top+90*u,'#624f3447','#ffffff15','#5a432107'),min,top,max-min,98*u);
let b=Math.min(3000,w*.62);
for(let [p,q] of [[-w/2,-b/2],[-b/2,b/2],[b/2,w/2]]){for(let [a,h] of [[200,590],[990,ht-1170]])relief(X(p+68),Y(h+a),(q-p-136)*u,h*u,18)}
f(grad(0,Y(928),0,Y(855),'#5643302a','#fff3db60','#eddcbd30','#61544040','#fff5dc08'),min,Y(928),max-min,73*u);
f(grad(0,Y(128),0,base,'#3d2d1950','#f4ebdd68','#f9f4eb35','#86766033','#48362060'),min,Y(128),max-min,130*u);
f(grad(0,base,0,H,'#9f9080','#cfc0ab','#dcd0bd'),0,base,W,H-base);
const floor=images['../site/h/s/695786585.webp'];
if(floor&&H>base){c.save();c.globalAlpha=.38;c.drawImage(floor,0,492,900,157,0,base,W,H-base);c.restore()}
for(const [xx,wallX] of [[min,-w/2],[max,w/2]]){
let side=xx===min?-1:1,van=pt(wallX,Z*.94,0),high=pt(wallX,Z*.94,ht);
if((side<0&&xx<0)||(side>0&&xx>W))continue;
poly(grad(xx,0,xx+side*W*.23,0,'#a39580','#d5c8b6'),[xx,top],[xx,base],van,high);
let low=pt(wallX,Z*.94,115);poly('#efe7d55a',[xx,Y(115)],[xx,base],van,low);
}
c.save();c.beginPath();c.rect(min,top,max-min,base-top);c.clip();
let glint=X(1000+(r.sun||0)*620);let d=grad(glint-W*.68,top,glint+W*.1,base,'#30220c22','#37291124','#fff3c922','#fff5d845','#fff1ca16');
f(d,min,top,max-min,base-top);
for(let i=-2;i<=3;i++){let x=glint+i*W*.24;let m=grad(x,0,x+W*.32,W*.36,'#87684000','#63422310','#edcd8100');poly(m,[x+W*.55,top],[x+W*.72,top],[x,base],[x-W*.17,base])}
c.restore();halo(CX,base,W*.6,H*.065,'#3f2d191c');
let hits=[];
const sorted=objs.slice().sort((a,b)=>a.y-b.y);
for(let item of sorted){
 const p=item.p,tag=p.id,m=masks[tag],img=images[source(p)]; if(!img||!img.width)continue;
 const wall=p.kind==='art',plant=p.kind==='tree',sofa=p.kind==='sofa',pill=p.kind==='cushion';
 if((sofa||p.kind==='chair')&&!m)continue;
 let [x,y,k]=pt(item.x,item.y,item.z||0);if(item.y>=Z*.97||k>4*u)continue;
 let ww=(item.w||p.w||630)*k,hh=ww*(m?m[3]/m[2]:img.height/img.width);
 if(plant){hh=(p.h||1500)*k;ww=hh*img.width/img.height}
 let rx=x-ww/2,ry=y-hh;
 function paint(){
   if(!m){c.drawImage(img,rx,ry,ww,hh);return}
   c.save();c.translate(rx,ry);c.scale(ww/m[2],ww/m[2]);c.translate(-m[0],-m[1]);c.clip(new Path2D(m[4]));c.drawImage(img,0,0);c.restore()
 }
 c.save();
 if(wall){c.shadowColor='#301e1068';c.shadowBlur=11*k;c.shadowOffsetY=15*k;c.shadowOffsetX=-10*k;paint()}
 else if(pill){c.translate(x,y);c.rotate(item.angle||0);c.translate(-x,-y);c.shadowColor='#190f09b0';c.shadowBlur=k*22;c.shadowOffsetY=14*k;c.shadowOffsetX=-11*k;paint()}
 else{
  let rw=ww*(plant?.23:.61);
  c.save();c.translate(0,y);c.scale(1,-.65);c.translate(0,-y);c.globalAlpha=.115;paint();c.restore();
  halo(x-ww*.05,y-hh*.026,rw*1.2,hh*.135,'#2b1b0db0');halo(x,y-hh*.04,rw,hh*.092,'#312117c0');
  if(sofa)for(let n of [-1,1])halo(x+n*ww*.48,y,ww*.08,hh*.025,'#1b140fb9');
  paint()
 }
 c.restore();hits.push({...item,left:rx,top:ry,bw:ww,bh:hh,k});
}
if(lit<1){f('rgba(40,26,13,'+(.39*(1-lit))+')',0,0,W,H);halo(CX*.84,H*.5,W*.55,H*.68,'rgba(255,190,90,'+(.33*(1-lit))+')')}
const v=c.createRadialGradient(CX,H*.52,H*.21,CX,H*.52,Math.max(W,H)*.82);v.addColorStop(0,'transparent');v.addColorStop(1,'#23180845');f(v,0,0,W,H);
c.restore();return {hits,unit:u,base,pt}
}
g.BaytLens={draw,source,masks};
})(typeof window==='object'?window:globalThis);
