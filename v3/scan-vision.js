/* Estimate horizontal wall boundaries in upright camera pixels.
   A detection is only a guide for the user's control point. No metric depth
   is inferred from object classes or from an assumed camera field of view. */
(function (global) {
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const finite=Number.isFinite;
 const none=()=>({floor:null,ceiling:null});
 function analyze(frame,options={}){
   options=options||{};
   const {width:w,height:h,data}=frame||{};
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<72||h<64||!data||data.length<4*w*h)return none();
   const cx=w/2,cy=h/2,roll=finite(options.roll)?options.roll:0;
   if(Math.cos(roll)<.68)return none();
   const base=Math.tan(roll),f=finite(options.focal)&&options.focal>0?options.focal:null;
   const horizon=finite(options.horizon)?options.horizon:cy-(f||w)*Math.tan(options.pitch||0)/Math.cos(roll);
   if(!finite(horizon))return none();
   // The measured horizon already incorporates camera pitch. Do not add it a
   // second time. Its intercept may legitimately fall outside the viewfinder.
   const pitch=f?Math.atan((cy-horizon)*Math.cos(roll)/f):0;
   const zone=y=>{
     if(f){
       let a=pitch+Math.atan((y-cy)*Math.cos(roll)/f);
       if(Math.abs(a)<.043||Math.abs(a)>1.525)return 0;
       return a>0?1:-1
     }
     return Math.abs(y-horizon)<h*.05?0:y>horizon?1:-1
   };
   const N=Math.min(112,Math.floor(w/3)),columns=[],radius=clamp(Math.round(w/208),1,5);
   const buf=new Float32Array((h+1)*3),grad=new Float32Array(h);
   const mag=(a,b,c)=>Math.sqrt(a*a+.22*(b*b+c*c));
   const columnWidth=(w-2*radius-4)/N,step=clamp(Math.round(Math.min(w,h)/180),2,5);
   const margin=step+Math.ceil(radius*Math.abs(base))+1;
   const scale=Math.max(.8,Math.min(w,h)/480);
   for(let i=0;i<N;i++){
     const x=Math.floor(radius+2+(i+.5)*columnWidth),dx=x+.5-cx,edges=[];
     columns.push({dx,edges});
     // Downsample narrow strips parallel to the measured horizon. Prefix
     // sums support both local and wider colour differences at each row.
     const strips=[];
     for(let s=-radius;s<=radius;s++)strips.push(4*(x+s+w*Math.round(base*s)));
     let L=0,U=0,V=0;
     for(let y=0,t=3;y<h;y++,t+=3){
       let r=0,g=0,b=0,n=0;
       for(let u=0;u<strips.length;u++){
         let k=y*w*4+strips[u]; if(k<0||k>=data.length||data[k+3]<128)continue;
         r+=data[k];g+=data[k+1];b+=data[k+2];n++
       }
       if(n>0){L+=(.25*r+.625*g+.125*b)/n;U+=(r-g)/n;V+=(b-g)/n}
       buf[t]=L;buf[t+1]=U;buf[t+2]=V
     }
     const diff=(y,k,c)=> (buf[(y-k)*3+c]+buf[(y+k)*3+c]-2*buf[y*3+c])/k;
     for(let y=margin-1;y<=h-margin+1;y++){
       grad[y]=mag(diff(y,step,0),diff(y,step,1),diff(y,step,2))
     }
     for(let y=margin;y<=h-margin;y++){
       const peak=grad[y];
       if(peak<4.3||peak<grad[y-1]||peak<=grad[y+1])continue;
       const k=Math.min(step*4,y-margin+step,h-y-margin+step);
       const a=diff(y,step,0),b=diff(y,step,1),c=diff(y,step,2);
       const broad=mag(diff(y,k,0),diff(y,k,1),diff(y,k,2));
       // A shadow, a floor tile seam or a JPEG block may yield a narrow
       // impulse. Prefer edges with a sustained difference on both sides.
       const local=Math.max(grad[y-step]||0,grad[y+step]||0);
       const clarity=clamp((peak-.50*local)/Math.max(peak,1));
       const strength=clamp((peak-3)/17);
       const weight=(.25+.75*strength)*(.6+.4*clarity)*(.60+.4*clamp(broad/Math.max(9,peak*.85)));
       const sub=clamp(.5*(grad[y+1]-grad[y-1])/Math.max(.01,2*peak-grad[y-1]-grad[y+1]),-.5,.5);
       const reach=Math.min(Math.round(step*7),y-margin,h-y-margin);
       const far=reach>step?mag(diff(y,reach,0),diff(y,reach,1),diff(y,reach,2)):broad;
       const band=clamp(reach-step,1,4*step);
       let annulus=0;
       for(let ch=0;ch<3;ch++){
         const outer=(buf[3*(y+reach)+ch]-buf[3*(y+reach-band)+ch])/band;
         const inner=(buf[3*(y-reach+band)+ch]-buf[3*(y-reach)+ch])/band;
         annulus+=(outer-inner)*(ch===0?a:ch===1?.22*b:.22*c)
       }
       const edge={y:y+sub,peak,broad,far,weight,abrupt:clamp(peak/Math.max(far,1)),survives:clamp(annulus/(peak*peak)),a:a/peak,b:b/peak,c:c/peak};
       const prev=edges.at(-1);
       if(prev&&edge.y-prev.y<Math.max(2.5,step)){if(weight>prev.weight)edges[edges.length-1]=edge}
       else edges.push(edge)
     }
     if(edges.length>56){edges.sort((a,b)=>b.weight-a.weight);edges.length=56}
   }
   if(columns.filter(c=>c.edges.length).length<N*.34)return none();
   // A bounded Hough pass proposes line hypotheses in centre-intercept
   // coordinates. The search tolerates residual roll and off-axis framing.
   const bin=clamp(2.35*scale,1.85,4.2),length=Math.ceil(h/bin)+3;
   const votes=new Float32Array(length),candidates=[[],[]];
   const spread=.239*(1+.6*Math.abs(base)),steps=Math.ceil(spread*w/(bin*1.4));
   for(let q=-steps;q<=steps;q++){
     const slope=base+q*spread/steps;
     votes.fill(0);
     for(const {dx,edges} of columns){
       const delta=dx*slope;
       for(let k=0;k<edges.length;k++){
         const e=edges[k],v=(e.y-delta)/bin;
         if(v<1||v>=length-2)continue;
         const j=Math.floor(v),rem=v-j;
         votes[j]+=e.weight*(1-rem);votes[j+1]+=e.weight*rem
       }
     }
     for(let j=1;j<length-1;j++){
       const val=votes[j],left=votes[j-1],right=votes[j+1];
       if(val<N*.053||val<left||val<=right)continue;
       const y=(j+(right-left)/(val+left+right))*bin,sign=zone(y);
       if(!sign||y<margin||y>h-margin)continue;
       candidates[sign>0?0:1].push({slope,y,power:val+.62*(left+right)})
     }
   }
   // Refit from a maximum of one observation per column. Trimming the
   // tolerance on each iteration suppresses occluders and parallel edges.
   function refine({slope,y}){
     let support=[],visible=0;
     const tolerance=clamp(2.35*scale,1.9,4.3);
     for(let pass=0;pass<3;pass++){
       let sw=0,sx=0,sy=0,sxx=0,sxy=0;
       support=[];visible=0;
       const distance=tolerance*[2,1.3,1][pass];
       for(const {dx,edges} of columns){
         const y0=y+slope*dx;
         if(y0<margin||y0>h-margin)continue;
         visible++;
         let best=null,quality=0;
         for(let j=0;j<edges.length;j++){
           const e=edges[j],r=Math.abs(e.y-y0)/distance;
           if(r>1)continue;
           const score=(.33+.67*e.weight)*(1-.83*r*r);
           if(score>quality){quality=score;best=e}
         }
         if(!best)continue;
         support.push({dx,e:best});sw+=quality;sx+=quality*dx;sy+=quality*best.y;
         sxx+=quality*dx*dx;sxy+=quality*dx*best.y
       }
       const det=sw*sxx-sx*sx;
       if(sw<.09*N||det<1e-3)return null;
       slope=(sw*sxy-sx*sy)/det;y=(sy-slope*sx)/sw
     }
     const n=support.length,covered=n/visible;
     if(n<N*.33||visible<N*.51||covered<.375||Math.abs(slope-base)>spread+.01||!zone(y))return null;
     const span=(support[n-1].dx-support[0].dx)/w;
     if(span<.53)return null;
     let survives=0,abrupt=0,far=0,outer=0,left=0,right=0,strength=0,wide=0,sq=0,A=0,B=0,C=0,inner=0;
     const sections=new Uint8Array(10);
     for(const {dx,e} of support){
       if(dx<-.22*w)left++;else if(dx>.22*w)right++;else inner++;
       sections[Math.floor((.5+dx/w)*10)]++;
       if(Math.abs(dx)>.398*w)outer++;
       survives+=e.survives;abrupt+=e.abrupt;far+=Math.min(e.far,34);strength+=Math.min(e.peak,34);wide+=Math.min(e.broad,34);
       A+=e.a;B+=e.b;C+=e.c;sq+=(e.y-y-dx*slope)**2
     }
     const contrast=strength/n,persistence=wide/n,polarity=mag(A,B,C)/n;
     const balance=Math.min(left,right)/N,spreadCount=sections.reduce((acc,a)=>acc+(a>=Math.max(1,.02*N)),0);
     const wideAngle=f&&f/w<.57;
     const residual=Math.sqrt(sq/n)/tolerance;
     const excellent=span>.89&&covered>.75&&residual<.72;
     if(balance<.033||spreadCount<4||contrast<5.35||persistence<4.9||(!excellent&&polarity<.46))return null;
     if(!wideAngle && (outer<.054*N||span<.725) && visible>.92*N)return null;
     if(!wideAngle && (y>h*.935||y<h*.035))return null;
     if(far/n<4.95||far/n<.26*contrast)return null;
     // At the top of a close-up the frame of a window can stand in for
     // a missing ceiling. Require continuous outer support in this band.
     if(!wideAngle&&y<h*.105&&visible>.94*N&&covered<.865)return null;
     if(inner<.04*N&&balance<.09)return null;
     // Separate the structural fit from certainty: this is a quality score,
     // not an assertion of physical distance or a calibrated probability.
     const continuity=clamp(.50*covered+.26*span+.24*clamp(balance/.19));
     const signal=clamp((contrast-4)/19)*.55+clamp((persistence-4)/20)*.45;
     const alignment=clamp(1-Math.abs(slope-base)/spread);
     const score=.49*continuity+.19*signal+.14*Math.max(polarity,excellent?.70:0)+.09*alignment+.09*clamp(1-residual*1.3);
     return {y,slope,covered,score,signal,survives:survives/n,abrupt:abrupt/n}
   }
   function detect(pool,sign){
     pool.sort((a,b)=>b.power-a.power);
     const lines=[],seeds=[];
     for(const seed of pool){
       if(seeds.some(s=>Math.abs(s.y-seed.y)<bin*1.25&&Math.abs(s.slope-seed.slope)*w<bin*3.3))continue;
       seeds.push(seed);
       if(seeds.length>35)break;
       const line=refine(seed);
       if(!line||zone(line.y)!==sign||line.score<.659)continue;
       if(lines.some(s=>Math.abs(s.y-line.y)<bin&&Math.abs(s.slope-line.slope)*w<bin*2))continue;
       lines.push(line)
     }
     if(!lines.length)return null;
     lines.sort((a,b)=>b.score-a.score);
     let best=lines[0];
     // A skirting board or crown moulding often produces two highly
     // supported edges. Choose the outer boundary of a narrow pair.
     const trim=Math.min(.075*h,.23*Math.abs(best.y-horizon));
     const outer=lines.filter(l=>sign*(l.y-best.y)>bin&&sign*(l.y-best.y)<trim&&
       l.score>=best.score-.12&&l.covered>=best.covered*.79&&Math.abs(l.slope-best.slope)<.04).sort((a,b)=>sign*(b.y-a.y))[0];
     if(outer)best=outer;
     const rivals=lines.filter(l=>Math.abs(l.y-best.y)>Math.max(trim,bin*2)&&l.score>best.score-.085&&l.covered>=best.covered*.90);
     if(rivals.length>=3)return null;
     let confidence=best.score-.10*rivals.length-.13*(1-best.signal);
     if(best.covered<.5)confidence-=.07;
     if(rivals.some(l=>l.score>=best.score-.036))confidence-=.1;
     // Confirm that the dominant response separates surfaces rather than
     // marking a thin cabinet lip or a broad illumination change. Do this
     // after ranking: when the best-supported guide is ambiguous, asking
     // the user is safer than silently falling back to a weaker object.
     if(best.abrupt<.49)return null;
     const angleWide=f&&f/w<.57;
     const moulding=sign<0&&lines.some(l=>l!==best&&Math.abs(l.y-best.y)>step*3.4&&Math.abs(l.y-best.y)<trim&&
       Math.abs(l.slope-best.slope)<.018&&l.score>.82&&l.covered>.83);
     if(!angleWide&&best.survives<.46&&!moulding)return null;
     if(best.survives<.52)confidence*=.84;
     if(confidence<.43)return null;
     return {y:best.y,slope:best.slope,confidence:clamp(confidence)}
   }
   return {floor:detect(candidates[0],1),ceiling:detect(candidates[1],-1)}
 }
 global.RoomVision={analyze};
})(window);
