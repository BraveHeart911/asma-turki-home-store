// Pinhole camera. Work in centimetres in the scanner; the planner uses millimetres.
// Camera axes are right, down, forward. The ground intersects a ray at h / ray.down.
export const rad=Math.PI/180, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=x=>((x+540)%360+360)%360-180;
export function fromSensor(a,b,g,screenAngle){
 if(!Number.isFinite(b)||!Number.isFinite(g))return null;
 const {sin,cos,asin,atan2}=Math,A=a*rad,B=b*rad,G=g*rad,Q=screenAngle*rad;
 const right=-cos(B)*sin(G),top=sin(B),down=cos(B)*cos(G);
 const pitch=asin(clamp(down,-1,1));
 const roll=atan2(right*cos(Q)-top*sin(Q),right*sin(Q)+top*cos(Q));
 const yaw=Number.isFinite(a)?atan2(-cos(A)*sin(G)-sin(A)*sin(B)*cos(G),-sin(A)*sin(G)+cos(A)*sin(B)*cos(G))/rad:null;
 return {pitch,roll,yaw}
}
export function optics(w,h,pitch,roll,fov){
 const focal=Math.max(w,h)*.5/Math.tan(fov*rad*.5),horizon=h*.5-focal*Math.tan(pitch)/Math.cos(roll);
 return {w,h,pitch,roll,focal,horizon}
}
function ray(s,x,y){
 const {w,h,pitch:p,roll:r,focal:f}=s,dx=(x-w/2)/f,dy=(y-h/2)/f;
 const right=dx*Math.cos(r)+dy*Math.sin(r),v=dy*Math.cos(r)-dx*Math.sin(r);
 return [right,Math.cos(p)-v*Math.sin(p),Math.sin(p)+v*Math.cos(p)]
}
export function wall(s,h){
 if(!s?.floor||!h)return {};
 const {floor:f,ceiling:c,w}=s;
 const points=[-.14,.14].map(k=>{
 const [x,z,y]=ray(s,(.5+k)*w,f.y+f.slope*w*k);
 if(y<.04||z<.1)return null;
 return [h*x/y,h*z/y]
 });
 if(points.includes(null))return {};
 const [[x1,z1],[x2,z2]]=points,dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);
 if(len<.01)return {};
 const dist=(dx*z1-dz*x1)/len,skew=Math.atan2(dz,dx)/rad;
 if(dist<20||dist>1950||Math.abs(skew)>48)return {skew};
 let height;
 if(c){
 const [x,z,y]=ray(s,w*.5,c.y),at=(dx*z-dz*x)/len;
 if(y<-.012&&at>.1){const val=h-dist*y/at;if(val>=190&&val<=630)height=val}
 }
 if(Number.isFinite(s.topPitch))height=h-dist*Math.tan(s.topPitch);
 return {dist,height,skew}
}
function median(a){
 if(!a.length)return null;
 const d=[...a].sort((x,y)=>x-y);
 return (d[Math.floor(a.length/2)]+d[Math.floor((a.length-1)/2)])/2
}
export function measure(shots,h,reference){
 const a=Array.from({length:4},(_,i)=>wall(shots[i],h));
 const good=q=>Number.isFinite(q.dist);
 let k=1;
 const width=good(a[1])&&good(a[3])?a[1].dist+a[3].dist:null;
 const length=good(a[0])&&good(a[2])?a[0].dist+a[2].dist:null;
 if(reference&&width)k=reference/width;
 const heights=a.map(o=>o.height).filter(Number.isFinite),height=median(heights);
 // The ratio of ceiling and floor rays already uses the measured lens height.
 // A width reference corrects the horizontal scale. It must not rescale the lens height.
 return {width:reference||(width?width*k:null),length:length?length*k:null,height,k,a,
 origin:{x:width?a[3].dist/width-.5:0,y:length?a[0].dist/length:.5},
 inconsistent:heights.length>1&&Math.max(...heights)-Math.min(...heights)>30,
 tilt:a.some(q=>Math.abs(q.skew)>16),weak:a.some((q,i)=>!good(q)||(shots[i]?.floor?.confidence||0)<.48)}
}
// JPEG camera metadata is optional. A 35 mm equivalent gives the diagonal field of view.
export function jpegFov(buffer){
 try{
 const d=new DataView(buffer);if(d.getUint16(0)!==0xffd8)return;
 let p=2;
 while(p+10<d.byteLength&&d.getUint8(p)===255){
 const marker=d.getUint8(p+1),size=d.getUint16(p+2);
 if(size<2||marker===218)return;
 if(marker===225&&d.getUint32(p+4)===0x45786966){
 const t=p+10,le=d.getUint16(t)===0x4949,u=i=>d.getUint16(i,le),v=i=>d.getUint32(i,le);
 const find=(start,key)=>{let n=Math.min(u(start),600);for(let j=0;j<n;j++){const i=start+2+j*12;if(u(i)===key)return u(i+2)===3?u(i+8):v(i+8)}};
 const sub=find(t+v(t+4),0x8769),f=sub&&find(t+sub,0xa405);
 if(f>=16&&f<=80)return f;
 return
 }
 p+=2+size
 }
 }catch{}
}
