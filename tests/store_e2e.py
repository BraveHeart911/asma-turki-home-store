import asyncio,sys
from playwright.async_api import async_playwright
R=[]
def ok(n,c,x=''): R.append(bool(c)); print('PASS' if c else 'FAIL',n,str(x)[:160])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        for W,H in [(390,844),(1440,900),(768,1024),(360,740)]:
            c=await b.new_context(viewport={'width':W,'height':H},has_touch=W<900,is_mobile=W<900,accept_downloads=True); pg=await c.new_page(); err=[]; ext=[]
            pg.on('pageerror',lambda e:err.append(str(e))); pg.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://localhost','data:','blob:')) else None)
            u='http://localhost:8123/'; await pg.goto(u); await pg.wait_for_selector('.piece img[src^="h/w"]'); await pg.wait_for_timeout(900)
            S=lambda n: pg.screenshot(path=f'shots/s{W}-{n}.png')
            async def noside(n): 
                d=await pg.evaluate('document.documentElement.scrollWidth-innerWidth'); ok(f'{W} {n} no sideways scroll',d<=0,d)
            await S('1home'); await noside('home')
            if W in(390,1440):
                for y in range(0,9000,600): await pg.evaluate(f'scrollTo(0,{y})'); await pg.wait_for_timeout(120)
                await pg.wait_for_timeout(1500); await pg.screenshot(path=f'shots/s{W}-1full.png',full_page=True); await pg.evaluate('scrollTo(0,0)')
            bad=await pg.evaluate('''()=>{const B=[];for(let w=150;w<=700;w+=10)for(let n=0;n<12;n++){const L=__store.compose(w*10,n);for(const i of L){if(i.x<-1||i.x+i.w>w*10+1)B.push([w,n,i.p.t,'out']);for(const j of L)if(i!==j&&i.x<j.x+j.w-1&&j.x<i.x+i.w-1&&i.y<j.y+j.h-1&&j.y<i.y+i.h-1)B.push([w,n,i.p.t,j.p.t])}}return B}'''); ok(f'{W} wall compositions never overlap or overflow',not bad,bad[:4])
            await pg.evaluate("()=>{const r=document.querySelector('#ww');r.value=520;r.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(800); await S('2wall')
            await pg.goto(u+'#c-art'); await pg.wait_for_selector('.card img[src^=blob]'); n0=await pg.evaluate("document.querySelectorAll('.card').length"); await pg.evaluate("()=>{const r=document.querySelector('#f-max');r.value=60;r.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(500); await S('3cat'); await noside('category')
            await pg.check('#f-real'); await pg.wait_for_timeout(900); await S('4scale'); await noside('true-size view')
            await pg.goto(u+'#c-cushion'); await pg.wait_for_selector('.card'); await pg.click('[data-a=col][data-v=green]'); await pg.wait_for_timeout(1300); await S('5cushion')
            await pg.goto(u+'#p-816024447'); await pg.wait_for_selector('.gal img[src^=blob]'); await pg.wait_for_timeout(600); await S('6prod'); await noside('product'); pr=await pg.inner_text('.price'); ch=await pg.evaluate("document.querySelectorAll('.buy .chips a').length"); ok(f'{W} three sizes in one page',ch==3,ch)
            await pg.fill('#fit-w','70'); await pg.click('[data-a=fit]'); t=await pg.inner_text('#fit-o'); ok(f'{W} fit check says too big',"ما تكفي" in t,t)
            await pg.click('.buy [data-a=add]'); await pg.goto(u+'#p-235822457'); await pg.wait_for_selector('.buy [data-a=add]'); await pg.click('.buy [data-a=q][data-v="1"]'); await pg.click('.buy [data-a=add]')
            await pg.goto(u+'#p-870194917'); await pg.wait_for_selector('#vrs'); k0=await pg.evaluate('__store.cart.length'); await pg.click('.buy [data-a=add]'); ok(f'{W} design must be chosen first',k0==await pg.evaluate('__store.cart.length')); await pg.click('#vrs button >> nth=1'); await pg.click('.buy [data-a=add]')
            await pg.goto(u+'#cart'); await pg.wait_for_selector('.sum'); t=await pg.inner_text('#main'); s=await pg.evaluate("__store.cart.reduce((a,l)=>a+l.q*__store.DB.find(p=>p.id===l.id).price,0)"); await pg.wait_for_timeout(900); await S('7cart'); ok(f'{W} cart total 2x396+280+368 = 1,440',s==144000 and '1,440' in t,s)
            await pg.goto(u+'#p-486911130'); await pg.wait_for_selector('[data-a=try]'); await pg.wait_for_timeout(800); await S('8wallart')
            await pg.click('[data-a=try]'); f=None
            for _ in range(80):
                f=next((x for x in pg.frames if 'planner' in x.url),None)
                if f and await f.evaluate('!!(window.__planner&&__planner.P&&__planner.P.rooms[0]&&__planner.P.rooms[0].art.length)'): break
                await pg.wait_for_timeout(150)
            await pg.wait_for_timeout(900); ok(f'{W} product opens inside planner',await f.evaluate('__planner.P.rooms[0].art[0].pid==="486911130"')); await S('9planner')
            await f.click('#tabs [data-p=list]'); q0=await pg.evaluate('__store.cart.length'); await f.click('[data-a=to-cart]'); await pg.wait_for_timeout(500); ok(f'{W} planner list goes to cart',await pg.evaluate('__store.cart.length')==q0+1 and pg.url.endswith('#cart'))
            await pg.goto(u+'#home'); await pg.wait_for_selector('.piece'); await pg.click('[data-a=wall-plan]'); await pg.wait_for_timeout(1500); ok(f'{W} wall composition carries over',await f.evaluate('__planner.P.rooms[0].art.length>0&&__planner.ui.view==="wall"')); await S('10wallplan')
            await pg.goto(u+'#home'); await pg.wait_for_selector('.piece'); 
            await pg.click('#d-search' if W<700 else '#b-search')
            for q,m in [('حصان',5),('زيتون',3),('كونسول',2),('مخدة خضراء',20),('طاولة',30)]: await pg.fill('#s-q',q); r=await pg.evaluate('(q)=>__store.find(q).length',q); ok(f'{W} search {q}',r>=m,r)
            await pg.fill('#s-q','حصان'); await pg.wait_for_timeout(900); await S('11search'); await pg.keyboard.press('Escape')
            for h in ['sale','menu','saved','set-amsterdam','c-table','c-seating','c-tree','c-accessory','c-scent','p-0']:
                await pg.goto(u+'#'+h); await pg.wait_for_timeout(350); await noside(h)
                if h in('c-table','set-amsterdam','c-seating'): await pg.wait_for_timeout(900); await S('12'+h)
            ok(f'{W} no page errors',not err,err[:3]); ok(f'{W} no outside requests',not ext,ext[:3]); await c.close()
        await b.close(); print(sum(R),'/',len(R))
asyncio.run(main())
