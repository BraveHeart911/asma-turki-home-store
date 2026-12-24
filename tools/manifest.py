import json,hashlib,glob,csv
C=json.load(open('site/catalog.json')); P=json.load(open('raw/products.json')); R=[]
for p in C:
    f=sorted(glob.glob(f"images/{p['id']}_1.*"))[0]
    R.append(dict(product_id=p['id'],title=p['name'],kind=p['kind'],product_url=p['url'],image_url=p['src'],original_sha256=hashlib.sha256(open(f,'rb').read()).hexdigest(),display_file=p['img'],front_crop=p.get('front',''),masked_view=p.get('cut',''),masked_source=p.get('cutSrc',''),width_mm=p.get('w',''),depth_mm=p.get('d','') if p['kind']!='art' else '',height_mm=p.get('h',''),dimension_source={'text':'product page text','photo':'drawing printed on merchant photo'}.get(p.get('dimSrc'),'not published'),conflict=p.get('conflict',''),price_halalas=p['price'],currency='SAR',availability=p['stock'],fulfilment_text=p.get('ship',''),lead_days_max=(p.get('lead') or ['',''])[1],all_gallery_images=' '.join(i['url'] for i in P[p['id']]['images'] if i),checked_at=p['seen']))
w=csv.DictWriter(open('manifest.csv','w',encoding='utf-8-sig',newline=''),R[0].keys()); w.writeheader(); w.writerows(R); print(len(R))
import collections
print([p['name'] for p in C if p['kind'] in('sofa','chair','table') and not(p.get('w') and p.get('d'))]); print(sum(p['kind']=='art' and 'w' in p for p in C),sum(p['kind']=='cushion' and 'w' in p for p in C),sum(p['stock']=='in' for p in C))
