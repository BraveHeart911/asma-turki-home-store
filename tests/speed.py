"""Simulated phone: 4 Mbit/s, 100 ms latency, CPU slowed 4x, desktop Chrome. Cold = empty cache, warm = second visit."""
import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); out={}
        for name,h,sel,test in(('home','#home','[data-a=mix]',"[...document.querySelectorAll('.piece img')].length>1&&[...document.querySelectorAll('.piece img')].every(i=>i.complete&&i.naturalWidth>1)"),('sofa','#sofa-862322921','.pinb',"performance.getEntriesByType('resource').some(e=>e.name.includes('/h/s/')&&e.responseEnd)&&performance.getEntriesByType('resource').some(e=>e.name.includes('/h/c/')&&e.responseEnd)&&document.querySelector('.pinb')")):
            R={'cold':[],'warm':[],'kb':[]}
            for k in range(3):
                c=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await c.new_page(); cd=await c.new_cdp_session(pg); await cd.send('Network.enable'); await cd.send('Network.emulateNetworkConditions',{'offline':False,'latency':100,'downloadThroughput':5e5,'uploadThroughput':2e5}); await cd.send('Emulation.setCPUThrottlingRate',{'rate':4})
                for v in('cold','warm'):
                    await pg.goto('about:blank'); await pg.goto('http://localhost:8123/'+h,wait_until='commit'); await pg.wait_for_function(test,polling=30); t=await pg.evaluate('performance.now()'); await pg.tap(sel); R[v].append(round(t))
                    if v=='cold': R['kb'].append(await pg.evaluate("Math.round(performance.getEntriesByType('resource').reduce((a,e)=>a+e.transferSize,0)/1024)"))
                await c.close()
            out[name]={k:sorted(v)[1] for k,v in R.items()}
        print(out); json.dump(out,open('docs/v2/speed.json','w')); await b.close()
asyncio.run(main())
