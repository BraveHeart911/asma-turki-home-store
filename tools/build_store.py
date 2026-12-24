import json,re,glob,base64,os,html
from PIL import Image,ImageOps
C=json.load(open('site/catalog.json')); P=json.load(open('raw/products.json')); K=json.load(open('colors.json'))
SZ=r'[\(\[]?\s*\(?\s*(\d{2,3})\s*(?:cm)?\s*[*x×-]\s*(\d{2,3})\s*(?:cm|سم)?\s*[\)\]]?'
def clean(n):
    s=re.sub(SZ,' ',n,flags=re.I); s=re.sub(r'\s+',' ',s); s=re.sub(r"\(\s*\)","",s).strip(" -,"); s=s[1:].strip() if s.startswith("(") and ")" not in s else s; s=s.strip("([ ") if not s.startswith("[") else s; s=s if not s.startswith('[') else re.sub(r'\s+',' ',s).strip(' (-,')
    s=re.sub(r'\bPices\b','Pieces',s); return (s if len(s)>1 else n).strip()
def nice(s): return s.title() if s.isupper() and len(s)>4 else (s[0].upper()+s[1:])
SETS={'amsterdam':r'amsterdam','munich':r'munich','milano':r'milano','cambridge':r'cambridge','horse':r'horse|saddle|stallion','ananbo':r'ananbo'}
out=[]; gal=[]
for p in C:
    q=P[p['id']]; n=clean(p['name']); o={k:v for k,v in p.items() if k not in('src','seen','err','cutSrc','dimSrc')}; o['t']=nice(n)
    if p['kind']=='cushion':
        o['g']='c-'+re.sub(r'[^a-z0-9؀-ۿ&]+','-',re.sub(r'\bcushion\b','',n.lower())).strip('-') if n.lower()!='porcelain bloom' else p['id']
        if p['id'] in K: o['col']=K[p['id']]
    sets=[k for k,r in SETS.items() if re.search(r,p['name'],re.I)]
    if sets: o['sets']=sets
    d=re.sub(r'<br ?/?>|</p>|</li>','\n',q.get('description') or ''); d=html.unescape(re.sub(r'<[^>]+>','',d)); m=re.search(r'(?:الخامات|Materials?)\s*:?\s*\n*\s*([^\n]{3,60})',d)
    if m and m[1][0] not in '،,.' and not re.search('المقاس|العرض|التفاصيل',m[1]): o['mat']=m[1].strip()
    ims=[(k+1,i) for k,i in enumerate(q['images'] or []) if i and i.get('type')=='image'][:6]; o['n']=len(ims); gal.append((p['id'],[k for k,_ in ims])); out.append(o)
seen=json.loads(open('site/catalog.json').read())[0]['seen'][:10]
[os.remove(f) for f in glob.glob('site/g/*')]
tot=0
for b in range(0,len(gal),8):
    pk=[]
    for i,ks in gal[b:b+8]:
        for k in ks:
            f=glob.glob(f'images/{i}_{k}.*')
            if not f: continue
            a=ImageOps.exif_transpose(Image.open(f[0])).convert('RGB'); a.thumbnail((760,760),Image.LANCZOS); a.save('/tmp/o.webp',quality=66); pk.append([f'{i}/{k}',base64.b64encode(open('/tmp/o.webp','rb').read()).decode()])
    json.dump(pk,open(f'site/g/{b//8}.json','w')); tot+=os.path.getsize(f'site/g/{b//8}.json')
for k,o in enumerate(out): o['gp']=k//8
json.dump(dict(seen=seen,items=out),open('site/store.json','w'),ensure_ascii=False,separators=(',',':'))
mp={}
for f in json.load(open('site/packs/index.json')):
    for a,_ in json.load(open('site/'+f)): mp[a]=f
json.dump(mp,open('site/packs/map.json','w'))
def h(i,k,name,s=1400,crop=None):
    a=ImageOps.exif_transpose(Image.open(glob.glob(f'images/{i}_{k}.*')[0])).convert('RGB'); a.thumbnail((s,s),Image.LANCZOS); a.save(f'site/h/{name}.webp',quality=80); print(name,a.size)
h('245987653',1,'sofa'); h('386560498',1,'art'); h('235822457',1,'cushion',900); h('669118515',3,'table',900); h('851096365',4,'ams-chair',900); h('1889839599',1,'ams-art',900); h('717469953',1,'ams-cushion',900); h('1501457844',1,'ams-set',900); h('1153576729',1,'tree',900); h('805109291',4,'acc',900); h('1356951125',2,'munich-chair',900)
print(len(out),'gallery MB',tot/1e6,len(glob.glob('site/g/*')), len({o.get('g',o['id']) for o in out}),'unique cards'); from collections import Counter; print(Counter(o.get('mat') for o in out).most_common(12)); print([o['t'] for o in out if o['name']!=o['t']][:40])
