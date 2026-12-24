import json,re,glob,os,datetime,hashlib
from PIL import Image,ImageOps
import numpy as np, cv2
P=json.load(open('raw/products.json'))
# dims in mm: w,d,h  src: 'text' (page) | 'photo' (drawing printed on the merchant's own product photo)
T={}
def t(names,w,d,h,shape='rect'):
    for n in names: T[n]=(w,d,h,shape)
t(['CONSOLE J2','CONSOLE J4'],2000,450,850)
t(['Coffee Table A1','Coffee Table A10','Coffee Table A12','Coffee Table A13','Coffee Table A5','Coffee Table A9','coffee table A11'],1200,1200,450)
t(['Coffee Table A2','Coffee Table A7','Coffee Table B16'],1200,1200,450,'round')
t(['Side Table B10','Side Table B11','Side Table B12','Side Table B13','Side Table B15','Side Table B18','Side Table B19','Side Table B20','Side Table B22','Side Table B5','Side Table B9','Side Table W4'],550,550,550,'round')
t(['Side Table B14','Side Table B24','Side Table B8'],550,550,550)
t(['Side Table B23'],300,300,550,'round'); t(['Nia Side Table'],260,260,520,'round'); t(['Ren Side Table'],230,230,520,'round')
t(['Alivra-Side Table'],410,270,500,'round')
A={ # art: id:(w,h,pieces,src,front-crop fractions of the 416px thumb or None, total w,total h)
'927209594':(1150,1400,1,(80,32,338,346)),'1640909923':(350,350,1,(110,93,306,289)),'1737456825':(1000,1500,1,(110,51,295,327)),
'1068731348':(450,350,1,(81,93,335,289)),'1332068901':(450,450,1,(106,90,310,293)),
'486911130':(650,1650,3,(62,22,356,256)),'659978133':(750,1450,3,(56,54,350,230)),'62483199':(600,1400,2,(84,51,327,331)),
'427655566':(800,1400,3,(24,94,391,288)),'1667922761':(750,620,9,(64,72,351,310))}
A2={'1743862115':(550,550),'1395731249':(600,800),'502476996':(1000,1400),'1911226661':(1000,1400),'1889839599':(1000,1300),'684903751':(355,355),
'1762674225':(500,600),'1202033286':(1050,1550),'103405779':(600,500),'1850770106':(500,600),'355083584':(600,800),'722925626':(1000,1300),'345876879':(1000,1300),
'1423248527':(600,800),'1338250088':(400,400),'607031829':(1180,1700),'1124837136':(600,600),'870194917':(500,500),'79584630':(550,1250),'1046205514':(600,600),
'1857285139':(500,500),'1421315110':(950,1500),'1065222575':(500,650),'1901429040':(650,650),'1600206151':(1000,1400),'341115512':(600,800),'561262285':(1050,1450),
'618755881':(470,470),'597108814':(1300,1300),'853765':(650,650),'1556667129':(650,650),'1603172018':(600,800),'236682822':(600,550),'181834288':(650,700),
'638265284':(1000,1500),'1275712259':(600,700),'779283527':(310,410),'1614030665':(500,500),'72111075':(1000,1500),'1874290740':(1000,1300),'27374601':(1000,1500),
'915960927':(1000,1500),'524402711':(520,630),'1244410672':(570,785)}
TEXT_ART={'1743862115','1395731249','1889839599','1762674225','1202033286','1850770106','355083584','607031829','1124837136','79584630','1857285139','1421315110','1901429040','561262285','618755881','853765','1556667129','915960927','524402711','1640909923','1737456825','1068731348'}
CONFLICT={'1374646876':'نص الصفحة يذكر 64*1.05 والرسم على الصورة 104×166 سم','1030746335':'الرسم يذكر 150×100 سم ونسبة الصورة 1.36 لا 1.5','1574559725':'الرسم يذكر 105×165 سم ونسبة الصورة لا تطابقه','693327151':'المقاس 130×130 سم والصورة ليست مربعة','1045812779':'الرسم يذكر 89×200 سم للقطعة ونسبة الصورة لا تطابقه','245987653':'العنوان يذكر 250 سم ورابط الصفحة فيه 270'}
ACC={'1668723342':(170,170,180),'1140951552':(335,270,330),'908638792':(130,80,300),'805109291':(380,90,260),'1438623995':(130,80,320),'266730331':(220,220,240),
'1955317372':(360,90,350),'1925071561':(145,145,200),'421354904':(290,290,320),'14161995':(370,370,85),'707605797':(170,170,180),'1187681407':(215,215,350),'1356557623':(130,80,320),'1553853584':(290,80,380)}
TREE={'2065508795':(300,250,1900),'1333790520':(810,810,1850),'1733460712':(350,350,2950),'1690511406':(250,250,2150),'1234852353':(350,250,2150),'1207245054':(620,620,1280),'932900406':(440,450,1260),'1153576729':(450,450,1800),'1819393531':(550,650,1500),'436924386':(250,250,2000)}
SOFA={'790857771':2000,'695786585':2000,'245987653':2500,'1349566385':2700,'534968790':2000}
AR={'Sofa':'sofa','Arm Chair':'chair','Tables':'table','Trees':'tree','Paint Art':'art','Cushion':'cushion','Accessories':'accessory','LOGEVY MARSC':'scent','LOCHERBER':'scent'}
NOCUT={'518960554','259490852','1900763842','2074410439','830091875','2076186422','798360236','864543412','1003','252040704'}
CUT_IDX={'460352846':3,'507115369':3,'1640586897':1,'669118515':5,'930720851':4}
def firstimg(i,n=1):
    f=glob.glob(f'images/{i}_{n}.*'); return f[0] if f else None
def cutout(f,out,s=900):
    a=ImageOps.exif_transpose(Image.open(f)).convert('RGB'); a.thumbnail((s,s),Image.LANCZOS); b=np.array(a); h,w=b.shape[:2]
    m=np.zeros((h+2,w+2),np.uint8); g=b.copy()
    mn=b.min(2); bg=((mn>236)&((b.max(2).astype(int)-mn)<10)).astype(np.uint8)
    n,l=cv2.connectedComponents(bg,connectivity=4); edge=set(np.r_[l[0],l[-1],l[:,0],l[:,-1]])-{0}
    fg=(~np.isin(l,list(edge))).astype(np.uint8); fg=cv2.morphologyEx(fg,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))|0
    n,l,st,_=cv2.connectedComponentsWithStats(fg,connectivity=8)
    if n<2: return None
    big=1+np.argmax(st[1:,4]); keep=(l==big)
    x,y,ww,hh,ar=st[big]
    if ar<.03*h*w: return None
    pw=(b.min(2)>250).astype(np.uint8); hn,hl,hs,_=cv2.connectedComponentsWithStats(pw&keep.astype(np.uint8),connectivity=4)
    for q in range(1,hn):
        if hs[q,4]>.003*h*w: keep[cv2.dilate((hl==q).astype(np.uint8),np.ones((3,3)))>0]=False
    al=cv2.GaussianBlur(keep.astype(np.uint8)*255,(3,3),0); im=Image.fromarray(np.dstack([b,al]),'RGBA').crop((x,y,x+ww,y+hh)); im.save(out,quality=88); return im.size
now=json.load(open('raw/products.json')) and datetime.datetime.utcfromtimestamp(os.path.getmtime('raw/products.json')).isoformat(timespec='minutes')+'Z'
[os.remove(f) for f in glob.glob('site/cut/*')]
O=[]
for i,p in P.items():
    k=AR.get((p.get('category') or {}).get('name'),'accessory'); n=p['name'].strip(); f=firstimg(i)
    im=ImageOps.exif_transpose(Image.open(f)).convert('RGB'); im.thumbnail((440,440),Image.LANCZOS); im.save(f"site/img/{i}.webp",quality=76)
    o=dict(id=i,name=n,kind=k,url=p['url'],img=f'img/{i}.webp',src=p['images'][0]['url'],photos=len(p['images']),price=round(round(p['price']*100)*115/100),old=round(round(p['regular_price']*100)*115/100) if p['regular_price'] and p['regular_price']>p['price'] else None,
      stock='out' if p['status']!='sale' else 'in',ship=p['subtitle'],seen=now,variants=[v.get('name') for q in p['options'] or [] for v in (q.get('details') or [])] )
    s=p['subtitle'] or ''; nums=[int(x) for x in re.findall(r'\d+',s)] if 'يوم' in s or 'ايام' in s or 'أيام' in s else []
    if re.search(r'يوم|ايام|أيام',re.sub(r'[^ء-ي ]','',p.get('description') or '')) and not nums and k in('art','tree'):
        m=re.search(r'خلال\s*(\d+)\s*يوم عمل',re.sub(r'<[^>]+>',' ',p['description'])); nums=[int(m[1])] if m else []
    if nums: o['lead']=[nums[0] if len(nums)>1 else None,nums[-1]]
    if re.search('صنيع',s): o['made']=True
    if k=='table' and n in T:
        w,d,h,sh=T[n]; o.update(w=w,d=d,h=h,shape=sh,dimSrc='text' if 'CONSOLE' in n else 'photo')
    if k=='art':
        if i in A:
            w,h,pc,(x0,y0,x1,y1)=A[i]; b=ImageOps.exif_transpose(Image.open(f)).convert('RGB'); q=max(b.size)/416
            c=b.crop([int(v*q) for v in(x0,y0,x1,y1)]); W=(x1-x0)/(y1-y0)
            H=h if pc<9 else h*3+40; tot=w if pc==1 else round(W*H/10)*10
            c.thumbnail((900,900),Image.LANCZOS); c.save(f'site/cut/{i}.webp',quality=86); o.update(w=tot,h=H,front=f'cut/{i}.webp',pieces=pc,piece=[w,h],dimSrc='text' if i in TEXT_ART else 'photo',err=round((W/(tot/H)-1)*100,1) )
        elif i in A2: o.update(w=A2[i][0],h=A2[i][1],pieces=1,dimSrc='text' if i in TEXT_ART else 'photo')
        elif n.startswith('Saddle 60'): o.update(w=600,h=800,pieces=1,dimSrc='text')
        o['d']=40 if 'w' in o else None
    if k=='tree' and i in TREE: w,d,h=TREE[i]; o.update(w=w,d=d,h=h,dimSrc='text')
    if k=='sofa': o.update(w=SOFA[i],dimSrc='text')
    if k=='accessory' and i in ACC: w,d,h=ACC[i]; o.update(w=w,d=d,h=h,dimSrc='text')
    if k=='cushion':
        m=re.search(r'(\d{2})\s*(?:cm)?\s*[*x×-]\s*(\d{2})',n)
        if m: o.update(w=int(m[1])*10,h=int(m[2])*10,dimSrc='text')
    if k in('table','tree','accessory') and i not in NOCUT:
        idx=CUT_IDX.get(i) or (2 if k=='table' and firstimg(i,2) else 1); g=firstimg(i,idx)
        r=cutout(g,f'site/cut/{i}.webp')
        if r:
            o.update(cut=f'cut/{i}.webp',cutSrc=p['images'][idx-1]['url'],cw=r[0],ch=r[1])
            if k=='tree' and 'h' in o:
                vis=r[0]/r[1]*o['h']
                if vis>max(o['w'],o['d'])*1.35: o['conflict']=f"العرض المعلن {o['w']//10} سم، والأغصان في الصورة تبدو قرابة {round(vis/100)*10} سم. أكّد من المعرض"
    if i in CONFLICT: o['conflict']=CONFLICT[i]
    O.append({a:b for a,b in o.items() if b not in(None,[],'')})
rank={k:x for x,k in enumerate(['art','table','sofa','chair','tree','cushion','accessory','scent'])}
O.sort(key=lambda o:(rank[o['kind']],o['stock']=='out','w' not in o,o['name']))
open('site/catalog.json','w').write('[\n'+',\n'.join(json.dumps(o,ensure_ascii=False) for o in O)+'\n]')
from collections import Counter
print(Counter((o['kind'],o['stock'],'dims' if 'w' in o and ('d' in o or o['kind'] in('art','cushion')) else 'nodims') for o in O))
print([(o['name'],o['w'],o['h'],o.get('err')) for o in O if 'front' in o]); print([(o['name'],o['conflict']) for o in O if 'conflict' in o])
print(Counter(str(o.get('lead')) for o in O))
