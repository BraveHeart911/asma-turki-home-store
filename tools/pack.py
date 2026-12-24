import json,base64,os,glob
C=json.load(open('site/catalog.json')); os.makedirs('site/packs',exist_ok=True); [os.remove(f) for f in glob.glob('site/packs/*')]
first=[p['front'] for p in C if 'front' in p]+[p['img'] for p in C if 'front' in p]
rest=[p['cut'] for p in C if 'cut' in p]; th=[p['img'] for p in C if 'front' not in p]
L=[first]+[th[i:i+48] for i in range(0,len(th),48)]+[rest[i:i+30] for i in range(0,len(rest),30)]
names=[]
for n,g in enumerate(L):
    f=f'packs/{n}.json'; names.append(f); json.dump([[p,base64.b64encode(open('site/'+p,'rb').read()).decode()] for p in g],open('site/'+f,'w'),separators=(',',':\n')[:1]+(':',))
json.dump(names,open('site/packs/index.json','w')); print(len(names),[os.path.getsize('site/'+f)//1024 for f in names])
