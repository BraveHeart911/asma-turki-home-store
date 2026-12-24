import json,re
import numpy as np, cv2
from PIL import Image
C=json.load(open('site/catalog.json')); out={}
for p in C:
    if p['kind']!='cushion': continue
    a=np.array(Image.open('site/'+p['img']).convert('RGB').resize((180,180)))
    L=cv2.cvtColor(a.astype(np.float32)/255,cv2.COLOR_RGB2LAB); l,ch,hu=L[...,0],np.hypot(L[...,1],L[...,2]),np.degrees(np.arctan2(L[...,2],L[...,1]))%360
    # object mask: grow the background from the corners
    m=np.zeros((182,182),np.uint8); b=cv2.cvtColor(a,cv2.COLOR_RGB2BGR).copy()
    for s in [(1,1),(178,1),(1,178),(178,178),(90,1),(1,90),(178,90)]: cv2.floodFill(b,m,s,0,(6,)*3,(6,)*3,4|(255<<8)|cv2.FLOODFILL_MASK_ONLY)
    o=m[1:-1,1:-1]==0
    if o.sum()<4000: o[:]=False; o[45:140,45:135]=True
    l,ch,hu=l[o],ch[o],hu[o]; n=len(l); w=np.where(ch>8,np.minimum(ch,45),0)
    def s(x,y): k=(hu>=x)&(hu<y) if x<y else (hu>=x)|(hu<y); return w[k].sum()/n
    F={'green':s(98,205)*1.25,'blue':s(205,305)*1.15,'red':s(305,45)*1.0,'gold':s(45,98)*.72}
    neutral=(ch<=8).mean(); f=[]
    top=max(F.values())
    if top>2.2: f=[k for k,v in sorted(F.items(),key=lambda x:-x[1]) if v>max(2.2,.55*top)][:2]
    if (l<32).mean()>.45 or (neutral>.6 and np.median(l)<62): f=['dark']+f[:1]
    if not f or (neutral>.62 and np.median(l)>66) or (top<5 and np.median(l)>72): f=(f[:1] if top>3.2 else [])+['light']
    out[p['id']]=f
json.dump(out,open('colors.json','w'))
from collections import Counter; print(Counter(x for v in out.values() for x in v))
s=70; im=Image.new('RGB',(26*s,30*s),'#777'); y=0
for f in ['green','blue','red','gold','light','dark']:
    Z=[p for p in C if out.get(p['id'],[''])[0]==f]
    for k,p in enumerate(Z): im.paste(Image.open('site/'+p['img']).convert('RGB').resize((s-2,s-2)),(k%26*s,(y+k//26)*s))
    y+=len(Z)//26+1; 
im.crop((0,0,26*s,y*s)).save('sheets/col.jpg',quality=85)
