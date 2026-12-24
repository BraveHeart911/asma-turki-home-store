import asyncio,json,sys
from playwright.async_api import async_playwright
R=[]
def ok(n,c,x=''): R.append((n,bool(c))); print('PASS' if c else 'FAIL',n,x)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        for W,H in [tuple(map(int,a.split('x'))) for a in (sys.argv[1:] or ['360x740','390x844','768x1024','1440x900'])]:
            c=await b.new_context(viewport={'width':W,'height':H},has_touch=W<900,is_mobile=W<900,accept_downloads=True); pg=await c.new_page(); err=[]; ext=[]
            pg.on('pageerror',lambda e:err.append(str(e))); pg.on('request',lambda r:ext.append((r.method,r.url)) if not r.url.startswith(('http://localhost','data:','blob:')) else None)
            await pg.goto('http://localhost:8123/planner.html'); await pg.wait_for_function('window.__planner&&__planner.ready'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'shots/{W}-1home.png')
            tapf=(lambda x,y: pg.touchscreen.tap(x,y)) if W<900 else (lambda x,y: pg.mouse.click(x,y))
            await pg.click('#b-dims'); await pg.wait_for_timeout(200)
            S=lambda x,y: pg.evaluate('([x,y])=>{const T=__planner.T,b=document.querySelector("#cv").getBoundingClientRect();return [x*T.k+T.x+b.left,y*T.k+T.y+b.top]}',[x,y])
            x,y=await S(3000,40); await tapf(x,y); await pg.wait_for_timeout(200)
            ok(f'{W} wall tap opens matches',await pg.evaluate('__planner.ui.ctx?.type==="wall"')); await pg.screenshot(path=f'shots/{W}-2wall.png')
            first=await pg.inner_text('.card >> nth=0'); ok(f'{W} first card fits',ok and 'يناسب المساحة' in first,first.replace('\n',' | ')[:120])
            await pg.click('.card >> nth=0 >> button'); await pg.wait_for_timeout(200); ok(f'{W} art placed in wall view',await pg.evaluate('__planner.P.rooms[0].art.length===1&&__planner.ui.view==="wall"')); await pg.screenshot(path=f'shots/{W}-3elev.png')
            await pg.click('#h-undo'); ok(f'{W} undo removes it',await pg.evaluate('__planner.P.rooms[0].art.length===0')); await pg.click('#h-redo')
            ok(f'{W} redo restores',await pg.evaluate('__planner.P.rooms[0].art.length===1'))
            sw=await pg.evaluate('document.documentElement.scrollWidth-innerWidth'); ok(f'{W} no sideways scroll',sw<=0,sw)
            # hosting demo
            await pg.evaluate('()=>{__planner.demo();delete __planner.P.example}'); await pg.evaluate('()=>{const t=performance.now();const H=__planner.solveHost();H.ms=performance.now()-t;window.H=H;__planner.applyHost(H,false);__planner.ui.panel="host";__planner.draw()}'); await pg.wait_for_timeout(300)
            h=await pg.evaluate('({ms:Math.round(H.ms),pos:H.I.map(o=>[o.name,o.x,o.y,o.r]),have:H.have,S0:H.S0,short:H.short,moved:H.moved,limit:H.limit,bad:H.R.filter(q=>!q.ok).map(q=>[q.who,q.name,q.r&&q.r.width]),day:H.R0.filter(q=>!q.ok).map(q=>[q.who,q.name,q.r&&q.r.width])})'); print(W,json.dumps(h,ensure_ascii=False)); await pg.screenshot(path=f'shots/{W}-4host.png')
            if W in(390,1440):
                # drag an item by touch/mouse
                await pg.evaluate('()=>{document.querySelector("#h-mode [data-m=daily]").click()}'); await pg.wait_for_timeout(1900)
                q=await pg.evaluate('(()=>{const o=__planner.items().find(o=>o.name==="كرسي 1");return [o.id,o.x,o.y]})()'); x,y=await S(q[1],q[2]); x2,y2=await S(1000,1200)
                if W<900:
                    cd=await c.new_cdp_session(pg); await cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
                    for i in range(1,9): await cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(x2-x)*i/8,'y':y+(y2-y)*i/8}]})
                    await cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                else:
                    await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x2,y2,steps=8); await pg.mouse.up()
                await pg.wait_for_timeout(200); n=await pg.evaluate('(id)=>{const o=__planner.items().find(o=>o.id===id);return [o.x,o.y]}',q[0]); ok(f'{W} drag moves item',abs(n[0]-1000)<150 and abs(n[1]-1200)<150,n)
                host=await pg.evaluate('(id)=>__planner.P.rooms[0].items.find(o=>o.id===id).pos',q[0]); ok(f'{W} hosting position kept separately',host['host']!=host['daily'])
                # keyboard
                await pg.focus(f'[data-id="{q[0]}"]'); await pg.keyboard.press('Enter'); await pg.keyboard.press('ArrowRight'); n2=await pg.evaluate('(id)=>__planner.items().find(o=>o.id===id).x',q[0]); ok(f'{W} arrow key moves 10mm',n2-n[0]==10,(n[0],n2))
                # money with PTI/WALL HOUSE
                m=await pg.evaluate('''()=>{const P=__planner.P,r=P.rooms[0];const f=pid=>{r.kids=[{id:'k',pid,parent:r.items[0].id,qty:2}];return __planner.money(__planner.lines()).nowT.total};return [f('862322921'),f('235822457')]}'''); ok(f'{W} live prices 614.40 / 792.00 incl. VAT',m==[61440,79200],m)
                await pg.evaluate('()=>{const P=__planner.P;P.rooms[0].kids[0].pid="862322921";P.days=14;__planner.ui.panel="time";__planner.draw()}'); await pg.wait_for_timeout(200); t=await pg.inner_text('#panel'); ok(f'{W} faster same-size option offered','177.60' in t); await pg.screenshot(path=f'shots/{W}-5time.png')
                before=await pg.evaluate('__planner.lines().length'); await pg.evaluate('()=>document.querySelector("#h-mode [data-m=host]").click()'); await pg.wait_for_timeout(1900); ok(f'{W} mode change does not add purchases',before==await pg.evaluate('__planner.lines().length'))
                await pg.click('#tabs [data-p=list]'); await pg.wait_for_timeout(100); await pg.screenshot(path=f'shots/{W}-6list.png')
                async with pg.expect_download() as d: await pg.click('[data-a=export]')
                dl=await d.value; await dl.save_as('/tmp/sheet.html'); s=open('/tmp/sheet.html').read(); ok(f'{W} export has thumbs+links, no private images',s.count('<img')==s.count('data:image/webp') and 'asmaturkihome.com' in s and '<svg' not in s,len(s))
                await pg.click('[data-a=save]'); await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_selector('#saved [data-a=open]'); await pg.click('#saved [data-a=open]'); await pg.wait_for_timeout(400); ok(f'{W} reopen after reload',await pg.evaluate('__planner.P.rooms[0].items.length>=6'))
                await pg.click('#h-home'); await pg.wait_for_timeout(200); k=await pg.locator('#saved [data-a=rm]').count(); 
                for _ in range(k): await pg.locator('#saved [data-a=rm]').first.click(); await pg.wait_for_timeout(200)
                ok(f'{W} delete saved',await pg.locator('#saved [data-a=rm]').count()==0)
                # plan: image
                for f in ['/tmp/plan.png','/tmp/plan.pdf']:
                    if W==390 or f.endswith('pdf'):
                        await pg.set_input_files('#f-plan',f)
                        if f.endswith('pdf'): await pg.wait_for_selector('#dlg .pages button >> nth=1',timeout=15000); await pg.screenshot(path=f'shots/{W}-7pages.png'); await pg.locator('#dlg .pages button').first.click()
                        await pg.wait_for_function('__planner.P?.plan'); await pg.wait_for_timeout(300); pw=await pg.evaluate('__planner.P.plan.w'); k=pw/1200*10
                        a=await S(100*k,850*k); z=await S(600*k,850*k); await tapf(*a); await pg.wait_for_timeout(80); await tapf(*z); await pg.wait_for_selector('#cal'); await pg.fill('#cal','500'); await pg.click('[data-a=cal-ok]'); mm=await pg.evaluate('__planner.P.plan.mmPerPx*__planner.P.plan.w/1200'); ok(f'{W} {f[-3:]} calibrates to 10 mm/px',abs(mm-10)<.12,mm)
                        for X,Y in [(100,100),(600,100),(600,800),(100,800)]: await tapf(*await S(X*10,Y*10)); await pg.wait_for_timeout(60)
                        await pg.click('[data-a=trace-end]'); await pg.wait_for_timeout(200); ar=await pg.evaluate('__planner.G.area(__planner.P.rooms[0].poly)/1e6'); ok(f'{W} traced room about 35 m2',abs(ar-35)<1.2,round(ar,2)); await pg.screenshot(path=f'shots/{W}-7plan.png'); await pg.click('#h-home')
                # photo
                await pg.set_input_files('#f-photo','/tmp/room.jpg'); await pg.wait_for_function('__planner.P?.rooms[0]?.photo'); await pg.wait_for_timeout(200); await pg.click('[data-a=ph-cal]'); await pg.evaluate('()=>{const f=__planner.P.rooms[0].photo;f.ref=[[500*f.h/1600,500*f.h/1600],[500*f.h/1600,797*f.h/1600]];__planner.draw(true)}'); await pg.click('[data-a=ph-len]'); await pg.click('[data-a=ph-set][data-v="297"]'); await pg.wait_for_timeout(200); await pg.click('.card >> nth=0 >> button'); await pg.wait_for_timeout(300); bx=await pg.evaluate('(()=>{const f=__planner.P.rooms[0].photo,o=f.put[0],p=__planner.BY()[o.pid],i=document.querySelector("[data-put] image");return [+i.getAttribute("height")*f.mm,p.h]})()'); ok(f'{W} photo art drawn at true height',abs(bx[0]-bx[1])<2,bx); await pg.screenshot(path=f'shots/{W}-8photo.png'); await pg.click('#h-home')
            await pg.evaluate('()=>{document.querySelector("#home").hidden||0;if(!document.querySelector("#app").hidden)document.querySelector("#h-home").click()}'); await pg.wait_for_timeout(150); await pg.click('#b-review'); await pg.wait_for_timeout(300); 
            if W in(390,1440): await pg.screenshot(path=f'shots/{W}-9review.png')
            ok(f'{W} no page errors',not err,err[:3]); bad=[u for u in ext if 'fonts.g' not in u[1]]; ok(f'{W} nothing sent off device',not bad,bad[:3]); await c.close()
        await b.close()
    print(sum(x for _,x in R),'/',len(R)); json.dump(R,open('e2e.json','w'),ensure_ascii=False)
asyncio.run(main())
