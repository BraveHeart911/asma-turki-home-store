"""Featured-item audit: re-reads each merchant page, compares price and stock with the snapshot, writes docs/v2/featured-audit.csv. Read only: product pages, nothing else."""
import json,csv,re,sys,os,time,datetime,subprocess,urllib.parse
S=json.load(open('site/store.json')); B={p['id']:p for p in S['items']}
F=['486911130','1207245054','862322921','1658537587','252465497','1812148224','1739828427','98905181','2081967996','1889839599','717469953','818264136','934051168','576595368','534968790','851096365','1395731249','695786585','790857771','245987653']
C={p['id']:p for p in json.load(open('site/catalog.json'))}; P=json.load(open(os.environ.get('ATH','/home/claude/ath')+'/raw/products.json'))
now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'); rows=[]
EV={'486911130':'panel 65x165 printed on the merchant photo; total 207 estimated from the photo ratio','818264136':'size printed on merchant photo 2','252465497':'title says 40-60; photo shows the wide side as 60','1889839599':'size printed on merchant photo 2','534968790':'width in the product title','576595368':'no size published'}
for i in F:
    p=B[i]; u=urllib.parse.quote(p['url'],safe=':/%'); h=subprocess.run(['curl','-sL','--max-time','40','-A','Mozilla/5.0',u],capture_output=True,text=True).stdout; time.sleep(.6)
    a=re.search(r'"price"\s*:\s*"?([\d.]+)',h) or re.search(r'product:price:amount"\s+content="([\d.]+)',h) or re.search(r'sale_price:([\d.]+)',h); m=re.search(r'schema\.org\\?/(InStock|OutOfStock|SoldOut)',h) or re.search(r'is_out_of_stock:(!0|!1|true|false)',h)
    raw=float(a[1]) if a else None; live=None if raw is None else round(raw*100); live_vat=None if raw is None else round(raw*115); same='' if raw is None else 'yes' if abs(live_vat-p['price'])<=1 or abs(live-p['price'])<=1 else 'NO'
    st='' if not m else 'in' if m[1] in('InStock','!1','false') else 'out'
    f=p.get('front') or p.get('cu') or (f"h/s/{i}.webp" if os.path.exists(f'site/h/s/{i}.webp') else p['img']); crop='background removed, product pixels untouched' if p.get('cu') else 'straight crop to the frame' if p.get('front') else 'shop-sign strip cropped from the top' if f.startswith('h/s') else 'background removed' if p.get('cut') else 'none, resized'
    rows.append([i,p['t'],p['kind'],p['url'],C[i].get('src',''),f if not p.get('cut') else p['cut'],crop,' x '.join(str(p[k]/10) for k in('w','d','h') if p.get(k)) or 'not published',EV.get(i,'merchant title or description'),'; '.join(v['n'] for v in p.get('variants') or []),p['price']/100,p['stock'],S['seen'],now,'' if raw is None else raw,same,st,'yes' if st==p['stock'] else ('' if not st else 'NO')])
    print(i,p['t'],p['price']/100,raw,same,p['stock'],st)
w=csv.writer(open('docs/v2/featured-audit.csv','w',encoding='utf-8-sig',newline='')); w.writerow('product_id,name,kind,source_page,source_image,file_shown,crop,size_cm,size_evidence,options,snapshot_price_incl_vat,snapshot_stock,snapshot_date,rechecked_at,live_price_as_served,price_matches,live_stock,stock_matches'.split(',')); w.writerows(rows)
