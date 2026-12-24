import json,time,urllib.request,os,sys
from concurrent.futures import ThreadPoolExecutor
os.makedirs('raw/p',exist_ok=True)
ids=json.load(open("raw/ids.json")); dead=set(json.load(open("raw/dead.json"))) if os.path.exists("raw/dead.json") else set()
def get(kv):
    i,u=kv; f=f'raw/p/{i}.html'
    if i in dead: return
    if os.path.exists(f) and os.path.getsize(f)>50000: return
    for t in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(u if u.isascii() else urllib.parse.quote(u,safe=':/%'),headers={'User-Agent':'Mozilla/5.0 (AsmaTurkiPlannerPrototype/0.1; private concept)'}),timeout=40)
            open(f,'wb').write(r.read()); time.sleep(.5); return
        except urllib.error.HTTPError as e:
            if e.code in(404,410): return (i,e.code,u)
            time.sleep(4*(t+1)); err=e.code
        except Exception as e: err=str(e); time.sleep(3)
    return (i,err,u)
import urllib.parse
with ThreadPoolExecutor(3) as ex:
    bad=[x for x in ex.map(get,ids.items()) if x]
json.dump(sorted(dead|{b[0] for b in bad if b[1] in(404,410)}),open("raw/dead.json","w")); print(len(os.listdir("raw/p")),"ok; failed",len(bad))
