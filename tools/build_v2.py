"""Adds design-option photos, cushion cutouts and evidence fields to the 24 Dec 2026 snapshot. Reads the original downloads in $ATH."""
import json,glob,os,base64,io,re
import numpy as np, cv2
from PIL import Image,ImageOps
A=os.environ.get('ATH','/home/claude/ath')+'/'; P=json.load(open(A+'raw/products.json'))
S=json.load(open('site/store.json')); C=json.load(open('site/catalog.json')); B={p['id']:p for p in S['items']}; K={p['id']:p for p in C}
op=lambda f: ImageOps.exif_transpose(Image.open(f)).convert('RGB')
def enc(a,q=76): b=io.BytesIO(); a.save(b,'WEBP',quality=q); return b.getvalue()
files={}
# 1. every design option keeps its own merchant photo
nv=0
for i,p in P.items():
    if not p['options'] or i not in B: continue
    o=p['options'][0]; V=[]
    for k,d in enumerate(o['details']):
        v={'n':d['name'],'id':str(d['id']),'out':bool(d.get('is_out'))}
        f=f'{A}variants/{i}_{k}.img'
        if os.path.exists(f): a=op(f); a.thumbnail((440,440),Image.LANCZOS); files[f'v/{i}-{k}.webp']=enc(a); v['img']=f'v/{i}-{k}.webp'; v['src']=d['image']
        V.append(v); nv+=1
    for D in(B[i],K[i]): D['variants']=V
# Royal Dome option photos are themselves flat front views
for k in range(4):
    a=op(f'{A}variants/1332068901_{k}.img'); w,h=a.size; c=a.crop((int(w*.012),int(h*.012),int(w*.988),int(h*.988))); files[f'v/1332068901-{k}f.webp']=enc(c,82); B['1332068901']['variants'][k]['front']=f'v/1332068901-{k}f.webp'
# 2. corrections with evidence
for D in(B,K):
    D['252465497'].update(w=600,h=400); D['818264136'].update(w=800,h=400)
B['252465497']['ev']='الصورة أفقية: 60 عرض × 40 ارتفاع'; B['818264136']['ev']='المقاس مكتوب على صورة المنتج 2'
a=op(glob.glob(A+'images/1889839599_2.*')[0]); W,H=a.size; g=np.array(a).astype(int); dark=(g.sum(2)<230); ys=np.where(dark.mean(1)>.35)[0]; xs=np.where(dark.mean(0)>.45)[0]; x0,x1,y0,y1=xs[0],xs[-1],ys[0],ys[-1]
c=a.crop((x0,y0,x1+1,y1+1)); print('amsterdam front',c.size,round(c.width/c.height,3),'expected',round(100/130,3)); c.thumbnail((760,760),Image.LANCZOS); files['cut/1889839599.webp']=enc(c,84)
for D in(B,K): D['1889839599'].update(front='cut/1889839599.webp',dimSrc='text')
# 3. cushion cutouts: background removal only, product pixels untouched
def cut(i,k=1):
    a=op(glob.glob(f'{A}images/{i}_{k}.*')[0]); a.thumbnail((620,620),Image.LANCZOS); im=cv2.cvtColor(np.array(a),cv2.COLOR_RGB2BGR); h,w=im.shape[:2]
    m=np.full((h,w),cv2.GC_PR_BGD,np.uint8); ff=np.zeros((h+2,w+2),np.uint8); t=im.copy()
    for s in[(1,1),(w-2,1),(1,h-2),(w-2,h-2),(w//2,1),(1,h//2),(w-2,h//2),(w//2,h-2)]: cv2.floodFill(t,ff,s,0,(3,)*3,(3,)*3,8|(255<<8)|cv2.FLOODFILL_MASK_ONLY)
    bg=ff[1:-1,1:-1]>0; fg0=~bg; n,l,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(fg0.astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,7),np.uint8)))
    big=1+np.argmax(st[1:,4]); x,y,ww,hh,_a=st[big]; m[:]=cv2.GC_BGD; pad=4; m[max(0,y-pad):y+hh+pad,max(0,x-pad):x+ww+pad]=cv2.GC_PR_FGD; m[bg]=cv2.GC_BGD
    core=cv2.erode((l==big).astype(np.uint8),np.ones((3,3),np.uint8),iterations=int(min(ww,hh)*.12)); m[core>0]=cv2.GC_FGD
    cv2.grabCut(im,m,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK); f=((m==1)|(m==3)).astype(np.uint8); f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(f); big=1+np.argmax(st[1:,4]); f=(l==big).astype(np.uint8); cn,_=cv2.findContours(f,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); f=cv2.drawContours(np.zeros_like(f),cn,-1,1,-1)
    al=cv2.GaussianBlur(cv2.erode(f,np.ones((3,3),np.uint8))*255,(3,3),0); x,y,ww,hh=cv2.boundingRect(f); return Image.fromarray(np.dstack([np.array(a),al]),'RGBA').crop((x,y,x+ww,y+hh))
IDX={'818264136':2,'1658537587':2}; cs=[p['id'] for p in S['items'] if p['kind']=='cushion' and p['stock']=='in' and p.get('w') and p.get('h')]
sheet=Image.new('RGB',(11*180,5*180),'#8aa')
BAD={'816024447':'قناع الصورة يقص أعلى المخدة','1271355319':'الخلفية والقماش بنفس الدرجة'}
for n,i in enumerate(cs):
    if i in BAD: B[i].pop('cu',None); B[i]['noCut']=BAD[i]; continue
    c=cut(i,IDX.get(i,1)); c.thumbnail((460,460),Image.LANCZOS); os.makedirs('site/h/c',exist_ok=True); open(f'site/h/c/{i}.webp','wb').write(enc(c,80)); B[i]['cu']=f'h/c/{i}.webp'; B[i]['cuw'],B[i]['cuh']=c.size; B[i]['cuk']=IDX.get(i,1); B[i]['cua']=round(float((np.array(c)[...,3]>128).mean()),3); t=c.copy(); t.thumbnail((170,170)); sheet.paste(t,(n%11*180+5,n//11*180+5),t)
sheet.save('/tmp/cu.jpg',quality=88); print(len(cs),'cutouts',nv,'options')
# 4. measured on the merchant photos: panel edges (fractions of the front crop) and sofa end points (fractions of the cropped photo)
PAN={'486911130':[[0,.3122],[.3433,.6567],[.6822,.998]],'659978133':[[0,.3067],[.3511,.6578],[.6844,.9911]],'427655566':[[.0044,.3078],[.35,.6533],[.6967,.9989]],'62483199':[[0,.4889],[.5111,.9978]]}
SOF={'695786585':[77,825,250],'790857771':[83,818,270],'245987653':[48,850,265]}
for D in(B,K):
    for i,v in PAN.items(): D[i]['panels']=v
    for i,(a0,a1,y) in SOF.items(): D[i]['sofa']=[round(a0/900,4),round(a1/900,4),round(y/649,4)]
# packs
mp=json.load(open('site/packs/map.json')); G={'v':[k for k in files if k.startswith('v/')]}
for t,L in G.items():
    for b in range(0,len(L),40):
        n=f'packs/{t}{b//40}.json'; json.dump([[k,base64.b64encode(files[k]).decode()] for k in L[b:b+40]],open('site/'+n,'w'))
        for k in L[b:b+40]: mp[k]=n
os.makedirs('site/h/w',exist_ok=True); open('site/h/w/1889839599.webp','wb').write(files['cut/1889839599.webp'])
json.dump(mp,open('site/packs/map.json','w'))
# colour families for artwork and accessories, same rule as the cushions; used only to explain a palette match
def fam(a,bg=True):
    a=np.array(a.convert('RGB').resize((180,180))); L=cv2.cvtColor(a.astype(np.float32)/255,cv2.COLOR_RGB2LAB); l,ch,hu=L[...,0],np.hypot(L[...,1],L[...,2]),np.degrees(np.arctan2(L[...,2],L[...,1]))%360
    o=np.ones(l.shape,bool)
    if bg:
        m=np.zeros((182,182),np.uint8); b=cv2.cvtColor(a,cv2.COLOR_RGB2BGR).copy()
        for s in[(1,1),(178,1),(1,178),(178,178),(90,1),(1,90),(178,90)]: cv2.floodFill(b,m,s,0,(6,)*3,(6,)*3,4|(255<<8)|cv2.FLOODFILL_MASK_ONLY)
        o=m[1:-1,1:-1]==0
        if o.sum()<2500: o[:]=False; o[45:140,45:135]=True
    l,ch,hu=l[o],ch[o],hu[o]; n=len(l); w=np.where(ch>8,np.minimum(ch,45),0)
    q=lambda x,y: w[(hu>=x)&(hu<y) if x<y else (hu>=x)|(hu<y)].sum()/n
    F={'green':q(98,205)*1.25,'blue':q(205,305)*1.15,'red':q(305,45),'gold':q(45,98)*.72}; top=max(F.values()); f=[k for k,v in sorted(F.items(),key=lambda x:-x[1]) if v>max(2.2,.45*top)][:2] if top>2.2 else []
    if (l<32).mean()>.45: f=['dark']+f[:1]
    elif np.median(l)>66 and (ch<=8).mean()>.5: f=(f[:1])+['light']
    return f or ['light']
for p in S['items']:
    if p['kind']in('art','accessory'):
        fr=p.get('front') and p['kind']=='art'; g=glob.glob(f"{A}images/{p['id']}_1.*")
        if fr: a=Image.open(io.BytesIO(files[p['front']] if p['front'] in files else base64.b64decode(dict(json.load(open('site/'+json.load(open('site/packs/map.json'))[p['front']])))[p['front']])))
        elif g: a=op(g[0])
        else: continue
        p['col']=fam(a,not fr)
# 5. merchant scenes used by the sofa studio and the artwork look: top strip with the shop sign cropped off, nothing else
os.makedirs('site/h/s',exist_ok=True)
for i,k in(('695786585',1),('790857771',1),('245987653',1),('534968790',2)):
    a=op(glob.glob(f'{A}images/{i}_{k}.*')[0]); a=a.crop((0,round(a.height*.279),a.width,a.height)); a.thumbnail((1100,1100),Image.LANCZOS); open(f'site/h/s/{i}.webp','wb').write(enc(a,80)); print(i,a.size)
ix=json.load(open('site/packs/index.json')); ix=[x for x in ix if not x.startswith('packs/v')]+sorted({v for k,v in mp.items() if k.startswith('v/')}); json.dump(ix,open('site/packs/index.json','w'))
for p in C: p['t']=B[p['id']]['t']
json.dump(S,open('site/store.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(C,open('site/catalog.json','w'),ensure_ascii=False)
print('done')
