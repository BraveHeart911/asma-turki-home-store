"""First delivery: the order stays intact. python3 -m http.server 8123 -d site, then python3 tests/v2_order.py"""
import asyncio,json,sys
from playwright.async_api import async_playwright
U='http://localhost:8123/'; R=[]; OUT='docs/v2/after/'
def ok(n,c,x=''): R.append((bool(c),n,str(x)[:200])); print('PASS' if c else 'FAIL',n,'' if c else str(x)[:300])
import os; os.makedirs(OUT,exist_ok=True)
async def planner(pg):
    for _ in range(120):
        f=next((x for x in pg.frames if 'planner' in x.url),None)
        if f:
            try:
                if await f.evaluate('!!(window.__planner&&__planner.booted)'): return f
            except Exception: pass
        await pg.wait_for_timeout(100)
SUM='''()=>{const P=__planner.P,r=P.rooms.find(r=>r.id===P.cur);return {n:__planner.lines(r).map(l=>[l.p.id,l.v||'',l.qty]).sort(),t:__planner.money(__planner.lines(r)).nowT.total,rooms:P.rooms.length}}'''
CART='()=>({n:__store.cart.map(l=>[l.id,l.v||"",l.q]).sort(),t:Core.payable(__store.cart,Object.fromEntries(__store.DB.map(p=>[p.id,p])))})'
WANT=[['1207245054','',1],['486911130','',1]]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        async def fresh(W=360,H=740):
            c=await b.new_context(viewport={'width':W,'height':H},has_touch=W<900,is_mobile=W<900,accept_downloads=True); pg=await c.new_page(); pg.err=[]; pg.on('pageerror',lambda e:pg.err.append(str(e))); pg.ext=[]; pg.on('request',lambda r:pg.ext.append(r.url) if not r.url.startswith(('http://localhost','data:','blob:')) else None); await pg.goto(U); await pg.wait_for_selector('#wtot:not(:empty)'); return c,pg
        async def toroom(pg):
            await pg.evaluate("location.hash='#home'"); await pg.wait_for_selector('[data-a=wall-plan]'); await pg.click('[data-a=wall-plan]'); f=await planner(pg); await f.wait_for_function('__planner.P&&__planner.P.rooms.length&&!document.querySelector("#app").hidden'); await pg.wait_for_timeout(350); return f
        async def tocart(pg,f):
            await f.click('#tabs [data-p=list]'); await f.click('[data-a=to-cart]'); await pg.wait_for_function("document.querySelector('#dlg').open||location.hash==='#cart'"); await pg.wait_for_timeout(200)
        async def reopen(pg):
            if await pg.evaluate("location.hash!=='#cart'"): await pg.evaluate("location.hash='#cart'"); await pg.wait_for_selector('#tot')
            await pg.click('[data-a=to-plan]'); f=await planner(pg); await pg.wait_for_timeout(500); return f
        # the five steps
        c,pg=await fresh(); await pg.wait_for_timeout(900); t=await pg.inner_text('#wtot'); ok('1 home look 2,463.07','2,463.07' in t,t); await pg.screenshot(path=OUT+'1-home-360.png')
        f=await toroom(pg); s=await f.evaluate(SUM); ok('2 room keeps set and tree, 2,463.07',s['n']==WANT and s['t']==246307,s); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'2-list.png')
        await tocart(pg,f); k=await pg.evaluate(CART); ok('3 cart one set, one tree, 2,463.07',k['n']==WANT and k['t']==246307,k); await pg.wait_for_timeout(700); await pg.screenshot(path=OUT+'3-cart.png')
        for i in range(3):
            f=await reopen(pg); s=await f.evaluate(SUM); ok(f'4 round trip {i+1}: room unchanged',s['n']==WANT and s['t']==246307 and s['rooms']==1,s)
            if i==0: await pg.screenshot(path=OUT+'4-reopen.png')
            await tocart(pg,f); k=await pg.evaluate(CART); ok(f'5 round trip {i+1}: cart unchanged',k['n']==WANT and k['t']==246307,k); ok(f'5 round trip {i+1}: no dialog',not await pg.evaluate("document.querySelector('#dlg').open"))
        await pg.screenshot(path=OUT+'5-cart.png')
        # opening the same look again
        f=await toroom(pg); s=await f.evaluate(SUM); ok('same look opened again is the same design',s['n']==WANT and s['rooms']==1,s)
        # double tap on sync
        await f.click('#tabs [data-p=list]'); await f.evaluate("()=>{const b=document.querySelector('[data-a=to-cart]');b.click();b.click();b.click()}"); await pg.wait_for_timeout(500); k=await pg.evaluate(CART); ok('triple tap adds nothing',k['n']==WANT,k)
        # reload, then reopen
        await f.click('#tabs [data-p=room]') if await pg.evaluate("location.hash==='#plan'") else None; f=await reopen(pg); await f.click('#tabs [data-p=room]'); await f.fill('#r-name','صالة البيت'); await f.press('#r-name','Tab'); await pg.wait_for_timeout(700); await pg.evaluate("location.hash='#cart'"); await pg.wait_for_selector('#tot')
        await pg.reload(); await pg.wait_for_selector('#tot'); f=await reopen(pg); s=await f.evaluate(SUM); ok('after a reload the room is restored, nothing repeats',s['n']==WANT and s['rooms']==1,s); ok('undo history survives the reload',await f.evaluate('__planner.undo.length>0'))
        # deliberate duplicate with preview, cancel then apply
        await f.evaluate("()=>{const p=__planner,r=p.P.rooms[0];p.ui.sel=r.items[0].id;p.ui.panel='item';p.ui.view='plan';p.draw()}"); await f.click('[data-a=dup]'); await tocart(pg,f); d=await pg.inner_text('#dlg') if await pg.evaluate("document.querySelector('#dlg').open") else ''
        ok('duplicate shows quantity and price first','من 1 إلى 2' in d and '+623.07' in d and '3,086.14' in d,d); await pg.screenshot(path=OUT+'6-preview.png'); await pg.click('[data-a=dlg-x]'); k=await pg.evaluate(CART); ok('cancel leaves the cart alone',k['n']==WANT,k)
        f=await reopen(pg); await tocart(pg,f); await pg.click('#df-ok'); await pg.wait_for_timeout(300); k=await pg.evaluate(CART); ok('apply: two trees, 3,086.14',k['t']==308614 and ['1207245054','',2] in k['n'],k)
        for i in range(2): f=await reopen(pg); await tocart(pg,f)
        k=await pg.evaluate(CART); ok('intentional duplicate stays at two',['1207245054','',2] in k['n'],k)
        # manual line with the same SKU
        await pg.evaluate("location.hash='#p-486911130'"); await pg.click('.buy [data-a=add]'); await pg.wait_for_timeout(100); f=await toroom(pg); await tocart(pg,f); L=await pg.evaluate("__store.cart.filter(l=>l.id==='486911130').map(l=>[l.src?'design':'manual',l.q])"); ok('manual item with the same SKU is untouched',sorted(L)==[['design',1],['manual',1]],L)
        ok('no page errors',not pg.err,pg.err); ok('nothing requested outside the page',not pg.ext,pg.ext[:3]); await c.close()
        # removal and stale cart
        c,pg=await fresh(390,844); f=await toroom(pg); await tocart(pg,f); await pg.click(".ln:has(a[href='#p-1207245054']) [data-n='-1']"); await pg.wait_for_timeout(100); k=await pg.evaluate(CART); ok('removed in the cart',k['t']==184000,k)
        f=await reopen(pg); await tocart(pg,f); d=await pg.inner_text('#dlg'); ok('a stale cart is shown as a difference, not silently refilled','من 0 إلى 1' in d,d); await pg.click('[data-a=dlg-x]'); k=await pg.evaluate(CART); ok('still removed after cancel',k['t']==184000,k)
        await pg.evaluate("""()=>{localStorage.setItem('ath-cart',JSON.stringify([{id:'486911130',q:2,v:''},{id:'000',q:1},{id:'1395731249',q:1,v:'gone'}]))}"""); await pg.goto(U+'?m#cart'); await pg.wait_for_selector('#tot'); k=await pg.evaluate(CART); ok('old cart format migrates, unknown product dropped',['486911130','',2] in k['n'] and len(k['n'])==2,k); ok('missing option is asked for in the cart',await pg.locator('.need').count()==1); await pg.click('[data-a=list]'); ok('list blocked until the option is chosen',not await pg.evaluate("document.querySelector('#dlg').open")); await pg.click('.need button >> nth=1'); ok('option chosen in the cart',await pg.evaluate("__store.cart.some(l=>l.v==='Moroccan Lantern02')")); await c.close()
        # option 02 x 2 through every step
        c,pg=await fresh(390,844); await pg.goto(U+'#p-1395731249'); await pg.wait_for_selector('#vrs'); await pg.click('.buy [data-a=add]'); await pg.click('.buy [data-a=try]'); ok('required option is prompted, nothing added',await pg.evaluate('__store.cart.length')==0 and await pg.evaluate('location.hash')=='#p-1395731249')
        await pg.click('#vrs button >> nth=1'); await pg.click('.buy [data-a=q][data-v="1"]'); await pg.click('.buy [data-a=add]'); await pg.wait_for_timeout(900); g=await pg.evaluate("document.querySelector('#gal .vp').alt"); await pg.screenshot(path=OUT+'7-lantern-product.png'); await pg.goto(U+'#cart'); await pg.wait_for_selector('#tot'); k=await pg.evaluate(CART); ok('Lantern 02 x 2 in the cart',k['n']==[['1395731249','Moroccan Lantern02',2]] and g=='Moroccan Lantern02',(k,g)); await pg.wait_for_timeout(900); same=await pg.evaluate("document.querySelector('.ln img').src.startsWith('blob:')"); ok('cart shows the option photo',same); await pg.screenshot(path=OUT+'8-lantern-cart.png')
        f=await reopen(pg); s=await f.evaluate(SUM); ok('Lantern 02 x 2 in the room',[x[:2] for x in s['n']]==[['1395731249','Moroccan Lantern02']]*2 and s['t']==126960,s); await f.click('#tabs [data-p=list]'); await pg.wait_for_timeout(2500); u=await f.evaluate("()=>{const v=__planner.BY()['1395731249'].variants[1].img;return [...document.querySelectorAll('#panel .li img')].every(i=>i.src===v)&&v.startsWith('blob:')}"); ok('room list shows photo 02',u); await pg.screenshot(path=OUT+'9-lantern-room.png'); await tocart(pg,f); k=await pg.evaluate(CART); ok('back in the cart: same option, same two',k['n']==[['1395731249','Moroccan Lantern02',2]],k)
        await pg.reload(); await pg.wait_for_selector('#tot'); k=await pg.evaluate(CART); ok('after reload',k['n']==[['1395731249','Moroccan Lantern02',2]],k); await pg.click('[data-a=list]'); t=await pg.input_value('#lt'); ok('showroom list has option, quantity, price, link','Moroccan Lantern02' in t and '× 2' in t and '1,269.60' in t and '/p1395731249' in t,t); await pg.click('[data-a=dlg-x]')
        f=await reopen(pg); await f.click('#tabs [data-p=list]')
        async with pg.expect_download() as dl: await f.click('[data-a=export]')
        h=open(await (await dl.value).path()).read(); ok('exported list names option 02 twice',h.count('Moroccan Lantern02')==2); ok('default export holds no room drawing, plan or home photo','<svg' not in h and 'image/jpeg' not in h and 'غرفتي' in h); await c.close()
        # new composition over an active room
        c,pg=await fresh(390,844); f=await toroom(pg); await f.evaluate("()=>{const p=__planner;p.P.rooms[0].name='مجلسي';p.P.rooms[0].coffee={x:900,y:3000};p.draw()}"); before=await f.evaluate('JSON.stringify(__planner.P.rooms)'); u0=await f.evaluate('__planner.undo.length')
        await pg.evaluate("location.hash='#home'"); await pg.wait_for_selector('[data-a=mix]'); await pg.click('[data-a=mix]'); await pg.wait_for_timeout(200); await pg.click('[data-a=wall-plan]'); await f.wait_for_selector('[data-a=in-x]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'10-choice.png'); await f.click('[data-a=in-x]'); await pg.wait_for_timeout(300); ok('cancel: room, measurements and undo unchanged',before==await f.evaluate('JSON.stringify(__planner.P.rooms)') and u0==await f.evaluate('__planner.undo.length')); ok('cancel returns to where I was',await pg.evaluate('location.hash')=='#home')
        await pg.click('[data-a=wall-plan]'); await f.click('[data-a=in-new]'); await pg.wait_for_timeout(300); a=await f.evaluate("({n:__planner.P.rooms.length,first:JSON.stringify(__planner.P.rooms[0]),u:__planner.undo.length})"); ok('new room leaves the first room as it was',a['n']==2 and a['first']==json.dumps(json.loads(before)[0],ensure_ascii=False,separators=(',',':')) and a['u']>u0,(a['n'],a['u'],u0))
        await pg.evaluate("location.hash='#home'"); await pg.wait_for_selector('[data-a=mix]'); await pg.click('[data-a=mix]'); await pg.click('[data-a=wall-plan]'); await f.click('[data-a=in-this]'); await pg.wait_for_timeout(300); w=await f.evaluate("()=>{const r=__planner.P.rooms[1];return [__planner.refs(r).length,r.loose.map(x=>x.why)]}"); ok('add to this room keeps all pieces, waiting ones explained',w[0]>=3 and all(w[1]),w)
        ok('no page errors',not pg.err,pg.err); await c.close()
        # out of stock and later are not payable; unplaceable is explained
        c,pg=await fresh(390,844); await pg.evaluate("()=>{const D=__store.DB,o=D.find(p=>p.kind==='chair'&&p.stock==='out');__store.setCart([{id:'695786585',q:1,v:''},{id:o.id,q:1,v:''},{id:'862322921',q:2,v:''}])}"); await pg.goto(U+'#cart'); await pg.wait_for_selector('#tot'); t=await pg.evaluate(CART); ok('sold-out line outside the total',t['t']==1256352+61440,t); f=await reopen(pg); await f.wait_for_selector('#panel .need'); x=await f.evaluate("__planner.P.rooms[0].loose.map(l=>[l.pid,l.why])"); ok('sofa without depth waits with its price and the reason',any('العمق' in (w or '') for _,w in x),x); await pg.screenshot(path=OUT+'11-waiting.png'); await tocart(pg,f); k=await pg.evaluate(CART); ok('round trip from a manual cart keeps every quantity',[x[2] for x in k['n']]==[1,1,2] or sorted(x[2] for x in k['n'])==[1,1,2],k); await c.close()
        await b.close(); n=sum(x[0] for x in R); print(n,'/',len(R)); json.dump(R,open('docs/v2/order-results.json','w'),ensure_ascii=False,indent=0); sys.exit(n!=len(R))
asyncio.run(main())
