"""Records the 45-second walkthrough from the running demo (simulated phone). Output: docs/v2/walkthrough.mp4"""
import asyncio,base64,os,subprocess,time,shutil
from playwright.async_api import async_playwright
U='http://localhost:8123/'; D='/tmp/vid/'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
SEED="""()=>{const p=__planner,r=p.P.rooms[0];r.name='مجلسي';r.poly=[[0,0],[6400,0],[6400,4800],[0,4800]];r.edited=1;r.windows=[{edge:1,off:1500,w:1600,sill:900,h:1300}];r.doors=[{edge:3,off:3300,w:1000,h:2100,hinge:'b',swing:'in',guest:true}];r.coffee={x:5700,y:4350};const o=(id,name,kind,w,d,h,seats,x,y,q)=>r.items.push({id,name,kind,w,d,h,seats,owned:true,movable:true,by:'you',pos:{daily:{x,y,r:q}}});o('s3','كنبة 3 مقاعد','sofa',2300,950,850,3,3200,505,0);o('s2','كنبة مقعدين','sofa',1700,900,850,2,5900,2300,90);o('c1','كرسي 1','chair',750,800,800,1,2100,2650,-90);o('c2','كرسي 2','chair',750,800,800,1,3300,3900,180);o('t','طاولة وسط','table',1100,1100,450,0,3300,2250,0);o('b','بوفيه','own',1500,450,850,0,4500,4560,180);p.P.guests=7;p.ui.panel='room';p.draw()}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); c=await b.new_context(viewport={'width':390,'height':760},device_scale_factor=2,has_touch=True,is_mobile=True); pg=await c.new_page()
        async def fr():
            for _ in range(200):
                f=next((x for x in pg.frames if 'planner' in x.url),None)
                try:
                    if f and await f.evaluate('!!(window.__planner&&__planner.booted)'): return f
                except Exception: pass
                await pg.wait_for_timeout(50)
        await pg.goto(U+'#plan-host'); f=await fr(); await pg.wait_for_timeout(300); await f.evaluate(SEED); await f.evaluate("document.querySelector('#tabs [data-p=list]').click()"); await f.evaluate("document.querySelector('[data-a=save]').click()"); await pg.wait_for_timeout(900)
        await pg.goto(U+'?v#p-862322921'); await pg.wait_for_selector('.gal img[src^=blob]'); await pg.wait_for_timeout(700)
        cd=await c.new_cdp_session(pg); F=[]; t0=[None]
        async def frame(e):
            n=f'{D}{len(F):05d}.jpg'; open(n,'wb').write(base64.b64decode(e['data'])); F.append((e['metadata']['timestamp'],n)); await cd.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
        cd.on('Page.screencastFrame',lambda e:asyncio.ensure_future(frame(e))); await cd.send('Page.startScreencast',{'format':'jpeg','quality':88,'maxWidth':780,'maxHeight':1520,'everyNthFrame':1}); T0=time.time(); cap=[]
        say=lambda s:cap.append((time.time()-T0,s))
        async def until(t): await pg.wait_for_timeout(max(0,(t-(time.time()-T0))*1000))
        async def tap(loc,js=True):
            await loc.scroll_into_view_if_needed(); B=await loc.bounding_box(); x,y=B['x']+B['width']/2,B['y']+B['height']/2
            await pg.evaluate("([x,y])=>{const d=document.createElement('div');d.style.cssText=`position:fixed;left:${x-24}px;top:${y-24}px;width:48px;height:48px;border-radius:50%;background:#e9c98fbb;border:3px solid #85602a;z-index:9999;pointer-events:none;transition:opacity .5s`;document.body.append(d);setTimeout(()=>d.style.opacity=0,450);setTimeout(()=>d.remove(),1000)}",[x,y]); await pg.wait_for_timeout(380); await loc.evaluate('e=>e.click()'); await pg.wait_for_timeout(250)
        async def roll(y,ms=700): await pg.evaluate("([y])=>scrollTo({top:y,behavior:'smooth'})",[y]); await pg.wait_for_timeout(ms)
        say('تبدأ من صفحة المنتج'); await until(1.2); await pg.evaluate("document.querySelector('.tools2').scrollIntoView({block:'center',behavior:'smooth'})"); await until(2.4); await tap(pg.locator('.tools2 a').first)
        say('نفس المخدة على كنبة بعرضها المنشور'); await until(5.2); await tap(pg.locator('[data-a=so-look][data-v=quiet]')); say('ثلاث مخدات: 787.20 ر.س'); await until(8.2); await pg.evaluate("document.querySelector('#so-r').scrollIntoView({block:'center',behavior:'smooth'})"); await pg.wait_for_timeout(700)
        say('تثبّت المخدتين اللي تعجبك'); await tap(pg.locator('.pinb').nth(0)); await pg.wait_for_timeout(300); await tap(pg.locator('.pinb').nth(1)); await until(12.4); await pg.evaluate("document.querySelector('#so-c').scrollIntoView({block:'center',behavior:'smooth'})"); await pg.wait_for_timeout(600); say('ميزانيتك 750')
        for s in('7','75','750'): await pg.fill('#so-c',s); await pg.wait_for_timeout(180)
        await until(15.2); say('تبديل واحد يكفي، والمثبّت ما يتحرك'); await pg.evaluate("document.querySelector('#so-f').scrollIntoView({block:'end',behavior:'smooth'})"); await until(18.6); await tap(pg.locator('[data-a=so-fix]')); await roll(0,600); say('720 ر.س، ويبقى 30'); await until(22); await tap(pg.locator('#so-add')); await until(23.6)
        await pg.evaluate("location.hash='#plan'"); f=await fr(); say('مجلسك المحفوظ'); await f.wait_for_selector('#saved [data-a=open]'); await until(25.6); await tap(f.locator('#saved [data-a=open]').first); await until(27); await tap(f.locator('#h-mode [data-m=host]')); say('الأحمر: ممر أضيق من 80 سم'); await until(29.2); await f.evaluate("document.querySelector('#h-res').scrollIntoView({block:'start',behavior:'smooth'})"); await until(32.4); await tap(f.locator('[data-a=unblock]')); say('ننقل طاولة الوسط فقط، وينفتح الممر'); await pg.wait_for_timeout(900); await f.evaluate("document.querySelector('#h-res').scrollIntoView({block:'start',behavior:'smooth'})"); await until(38)
        await pg.evaluate("location.hash='#cart'"); say('السلة نفسها: 720 ر.س'); await until(40.6); await tap(pg.locator('[data-a=list]')); say('وقائمة المعرض، بدون أي بيانات عن بيتك'); await until(45); await cd.send('Page.stopScreencast'); end=time.time(); await pg.wait_for_timeout(200)
        # captions
        c2=await b.new_context(viewport={'width':540,'height':90},device_scale_factor=2); q=await c2.new_page(); await q.goto(U+'store.css'); I=[]
        for k,(t,s) in enumerate(cap): await q.evaluate('h=>{document.documentElement.innerHTML=h;return document.fonts.load("500 25px R","مق7")}',f'<head></head><body><style>@font-face{{font-family:R;src:url({U}fonts/readex-pro-arabic-wght-normal.woff2)}}@font-face{{font-family:R;src:url({U}fonts/readex-pro-latin-wght-normal.woff2);unicode-range:U+0-FF}}body{{margin:0;background:#22383d;color:#fff;font:500 25px/90px R,Tahoma;text-align:center;direction:rtl}}</style>{s}</body>'); await q.wait_for_timeout(120); n=f'{D}c{k}.png'; await q.screenshot(path=n); I.append((t,n))
        await b.close(); F.sort(); base=F[0][0]; L=open(D+'l.txt','w'); 
        for (t,n),(t2,_) in zip(F,F[1:]+[(base+45,'')]): L.write(f"file '{n}'\nduration {max(.001,t2-t):.4f}\n")
        L.write(f"file '{F[-1][1]}'\n"); L.close(); inp=[]; fc='[0:v]fps=30,scale=780:1520,pad=1080:1920:150:210:color=0xefdfd5[v0]'
        for k,(t,n) in enumerate(I): e=I[k+1][0] if k+1<len(I) else 46; inp+=['-i',n]; fc+=f";[v{k}][{k+1}:v]overlay=0:0:enable='between(t,{t:.2f},{e:.2f})'[v{k+1}]"
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',D+'l.txt',*inp,'-filter_complex',fc,'-map',f'[v{len(I)}]','-t','45','-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart','docs/v2/walkthrough.mp4'],check=True); print(len(F),'frames',cap)
asyncio.run(main())
