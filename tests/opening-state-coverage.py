"""Check the 13 entries left without a workflow in expanded-layout-comparison.csv."""
import argparse
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
STATIC = {
    "avatar": ["ui-avtc__group", "avt-demo__name", "avt-demo__meta"],
    "badge": ["ui-bdgc", "bdg-demo__name"],
    "change-summary": ["ui-csc__label", "ui-csc__text"],
    "separator": ["ui-sepc__label", "sep-demo__name", "sep-demo__meta"],
}


async def in_bounds(elements):
    rects = await elements.evaluate_all("""els=>els.filter(e=>e.getClientRects().length).map(e=>{
        const r=e.getBoundingClientRect();return [e.textContent.trim().slice(0,40),r.left,r.right,innerWidth,r.height];
    })""")
    assert rects and all(l >= -1 and r <= width+1 and h > 0 for _,l,r,width,h in rects),rects


class Demo:
    def __init__(self, page, root, live, width):
        self.page, self.root, self.live, self.width = page, root, live, width

    def part(self, name):
        return self.root.locator("."+name if self.live else '[data-part~="'+name+'"]')

    async def activate(self, control):
        if self.width == 390:
            await control.tap()
        else:
            await control.click()


async def checkbox(d):
    fields = d.root.locator('input')
    async def toggle(index):
        await d.activate(fields.nth(index).locator('xpath=ancestor::label[1]'))
    await toggle(0)
    assert await fields.evaluate_all("es=>es.slice(0,4).every(e=>e.checked)")
    await toggle(2)
    assert await fields.first.evaluate("e=>e.indeterminate")
    await fields.first.press("Space")
    assert await fields.evaluate_all("es=>es.slice(0,4).every(e=>e.checked)")
    await toggle(4)
    await expect(fields.nth(4)).not_to_be_checked()
    await toggle(5)
    await expect(d.part("ui-chkc__error")).to_be_hidden()
    await toggle(5)
    await in_bounds(d.part("ui-chkc__error"))


async def switches(d):
    fields = d.root.get_by_role("switch")
    for index in range(await fields.count()):
        field = fields.nth(index)
        before = await field.is_checked()
        if await field.is_disabled():
            label = field.locator("xpath=ancestor::label[1]")
            await label.scroll_into_view_if_needed()
            box = await label.bounding_box()
            x, y = box["x"]+box["width"]/2, box["y"]+box["height"]/2
            if d.width==390: await d.page.touchscreen.tap(x,y)
            else: await d.page.mouse.click(x,y)
            assert await field.is_checked() == before
            continue
        await d.activate(field.locator("xpath=ancestor::label[1]"))
        assert await field.is_checked() != before
        await field.press("Space")
        assert await field.is_checked() == before
    await in_bounds(d.part("ui-swc__track"))


async def form(d):
    name, budget = await d.root.locator("input").all()
    brief = d.root.locator("textarea")
    for field, limit in [(name,40),(brief,280)]:
        await field.fill("")
        await expect(d.part("ui-fldc__count").filter(has_text=f"0/{limit}")).to_be_visible()
        await field.fill("X"*(limit+10))
        assert len(await field.input_value()) == limit
        await in_bounds(d.part("ui-fldc__count").filter(has_text=f"{limit}/{limit}"))
    select = d.root.get_by_role("combobox")
    for index in [1,2,0]:
        await select.select_option(index=index)
        assert await select.evaluate('e=>e.selectedIndex') == index
    for value, hint in [("","Enter an amount."),("abc","Use a number"),("42","In US dollars"),("101","Your plan allows")]:
        await budget.fill(value)
        await budget.blur()
        await in_bounds(d.part("ui-fldc__message").filter(has_text=hint))
        assert (await budget.get_attribute("aria-invalid")=="true") == (value!="42")


async def text_field(d):
    name, slug, email, password, key = await d.root.locator("input").all()
    await name.fill("X"*40)
    await expect(d.part("ui-tfc__count")).to_have_text("32/32")
    clear = d.root.get_by_role("button",name="Clear",exact=True)
    await d.activate(clear)
    await expect(name).to_have_value("")
    await expect(clear).to_have_count(0)
    await name.fill("Test")
    await name.press("Escape")
    await expect(name).to_have_value("")
    for control, wrong, right, hint in [(slug,"INVALID !","new-name","Only lowercase"),(email,"bad","maya@example.com","Enter a full email")]:
        await control.fill(wrong)
        await control.blur()
        await in_bounds(d.part("ui-tfc__message").filter(has_text=hint))
        await control.fill(right)
        await control.blur()
        assert await control.get_attribute("aria-invalid") != "true"
    for title, kind in [("Show password","text"),("Hide password","password")]:
        button = d.root.get_by_role("button",name=title)
        await in_bounds(button)
        await d.activate(button)
        await expect(password).to_have_attribute("type",kind)
    await d.activate(d.root.get_by_role("button",name="Copy",exact=True))
    await expect(d.root.get_by_role("button",name="Copied",exact=True)).to_be_visible()
    if d.page.context.browser.browser_type.name=="chromium":
        assert await key.evaluate('()=>navigator.clipboard.readText()') == await key.input_value()


async def code(d):
    blocks = d.part("ui-codec")
    for index in range(2):
        block = blocks.nth(index)
        view = d.part("ui-codec__scroll").nth(index)
        if await view.evaluate("e=>e.scrollWidth > e.clientWidth+1"):
            await view.focus()
            await view.press("ArrowRight")
            await asyncio.sleep(0.25)
            assert await view.evaluate("e=>e.scrollLeft>0"), "code keyboard scroll"
            await view.evaluate("e=>e.scrollLeft=e.scrollWidth")
            assert await view.evaluate("e=>Math.abs(e.scrollLeft+e.clientWidth-e.scrollWidth)<2")
        button = block.get_by_role("button")
        await d.activate(button)
        await expect(button).to_have_attribute("aria-label","Copied")
        if d.page.context.browser.browser_type.name=="chromium":
            lines=await d.part("ui-codec__text").all_text_contents()
            text=await button.evaluate('()=>navigator.clipboard.readText()')
            expected="\n".join(lines[:-2])+"\n" if index==0 else "\n".join(lines[-2:])
            assert text == expected
        await expect(button).to_have_attribute("aria-label","Copy code",timeout=3500)


async def otp(d):
    replay = d.page.get_by_role("button",name="Reset preview") if d.live else d.page.locator("#replay")
    await replay.click()
    group=d.part("ui-otpc")
    await expect(group).to_have_attribute("data-status","error",timeout=6500)
    await in_bounds(d.part("ui-otpc__msg-text"))
    await expect(group).to_have_attribute("data-status","success",timeout=7000)
    await in_bounds(d.part("ui-otpc__pill"))
    await expect(group).to_have_attribute("data-status","idle",timeout=6000)
    field = d.root.get_by_role("textbox")
    await d.activate(field)
    await field.fill("")
    await field.press_sequentially("12")
    await field.press("Backspace")
    await expect(field).to_have_value("1")
    group=d.part("ui-otpc")
    for count,code in enumerate(["111111","222222","333333"]):
        await field.fill(code)
        await expect(group).to_have_attribute("data-status","verifying")
        await expect(group).to_have_attribute("data-status","error")
        message=d.part("ui-otpc__msg-text")
        await expect(message).to_contain_text(["2 tries left","1 try left","Request a new code"][count])
        await in_bounds(message)
        await expect(field).to_have_value("",timeout=4500)
    resend=d.root.get_by_role("button",name="Resend code")
    await resend.wait_for(timeout=35000)
    await in_bounds(resend)
    await d.activate(resend)
    await expect(resend).to_have_count(0)
    await field.fill("482913")
    await expect(group).to_have_attribute("data-status","success",timeout=4000)
    await in_bounds(d.part("ui-otpc__pill"))


async def scroll(d):
    for index,axis in enumerate(["y","x"]):
        viewport=d.part("ui-sac__viewport").nth(index)
        bar=d.part("ui-sac__bar").nth(index)
        thumb=d.part("ui-sac__thumb").nth(index)
        distance=await viewport.evaluate("e=>[e.scrollHeight-e.clientHeight,e.scrollWidth-e.clientWidth]")
        if distance[index]<2:
            await expect(bar).to_be_hidden()
            continue
        await viewport.focus()
        await viewport.press("ArrowDown" if index==0 else "ArrowRight")
        await asyncio.sleep(.3)
        offset="scrollTop" if index==0 else "scrollLeft"
        assert await viewport.evaluate("(e,p)=>e[p]",offset)>0, (axis,"keyboard scroll")
        await viewport.evaluate("(e,p)=>e[p]=0",offset)
        await viewport.hover()
        await asyncio.sleep(.16)
        a,b=await bar.bounding_box(),await thumb.bounding_box()
        x,y=b['x']+b['width']/2,b['y']+b['height']/2
        end=(x,a['y']+a['height']) if index==0 else (a['x']+a['width'],y)
        if d.width==390 and d.page.context.browser.browser_type.name=="chromium":
            cdp=await d.page.context.new_cdp_session(d.page)
            for kind,point in [('touchStart',(x,y)),('touchMove',end),('touchEnd',None)]:
                await cdp.send("Input.dispatchTouchEvent",{'type':kind,'touchPoints':[dict(zip(('x','y'),point))] if point else []})
            await cdp.detach()
        else:
            await d.page.mouse.move(x,y)
            await d.page.mouse.down()
            await d.page.mouse.move(*end,steps=10)
            await d.page.mouse.up()
        await asyncio.sleep(.2)
        assert abs(await viewport.evaluate("(e,p)=>e[p]",offset)-distance[index])<=2, (axis,"drag to end")
        # The last row or chip must fit inside the visible end of its scrollport.
        last=d.part("sa-demo__row" if index==0 else "sa-demo__chip").last
        assert await last.evaluate("""(e,args)=>{const [v,vertical]=args,r=e.getBoundingClientRect(),p=v.getBoundingClientRect();
            return vertical?r.bottom<=p.bottom+1:r.right<=p.right+1;}""",[await viewport.element_handle(),index==0])


async def spinner(d):
    button=d.root.get_by_role("button")
    assert await d.part("ui-spnc").last.evaluate("e=>getComputedStyle(e).animationName !== 'none'")
    await expect(button).to_have_text("Re-run",timeout=10000)
    for text in ["12s","8s","41s","1m 04s"]:
        await in_bounds(d.part("spd-row__took").filter(has_text=text))
    await d.activate(button)
    await expect(d.part("spd-democ__title")).to_contain_text("0/4")
    sequence = await d.part("spd-democ__title").evaluate("""e=>new Promise(resolve=>{
        const states=[];
        const record=()=>{const count=e.lastElementChild.textContent;if(count!==states.at(-1))states.push(count);};
        const observer=new MutationObserver(record);
        observer.observe(e,{subtree:true,childList:true,characterData:true});
        record();
        const end=performance.now()+11000;
        const timer=setInterval(()=>{
            if ((states.includes('4/4') && states.at(-1)==='0/4') || performance.now()>end) {
                clearInterval(timer);observer.disconnect();resolve(states);
            }
        },50);
    })""")
    assert sequence==["0/4","1/4","2/4","3/4","4/4","0/4"],sequence


async def thinking(d):
    # Sample the current label within the page so transitions cannot detach a locator between reads.
    labels = await d.root.evaluate("""root=>new Promise(resolve=>{
        const measured={},end=performance.now()+26000;
        let previous='',since=0;
        const timer=setInterval(()=>{
            const labels=root.querySelectorAll('.ui-tlc__label:not([aria-hidden=true]),[data-part~="ui-tlc__label"]:not([aria-hidden=true])');
            const e=labels[labels.length-1];
            if(!e)return;
            const now=performance.now(),name=e.textContent;
            if(name!==previous){previous=name;since=now;}
            if(now-since>500){
                const range=document.createRange();range.selectNodeContents(e);
                const r=range.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();
                measured[name]=r.width>0 && r.left>=p.left-1 && r.right<=p.right+1;
            }
            if(Object.keys(measured).length===6 || now>end){clearInterval(timer);resolve(measured);}
        },60);
    })""")
    assert set(labels)=={"Thinking","Searching the web","Reading 12 sources","Comparing pricing","Writing response","Thought for 10s"} and all(labels.values()),labels


CASES={"checkbox":checkbox,"switch":switches,"form-field":form,"text-field":text_field,"code-block":code,
       "otp-input":otp,"scroll-area":scroll,"spinner":spinner,"thinking-loader":thinking}


async def main(args):
    results={}
    async with async_playwright() as pw:
        browser=await (pw.chromium.launch(channel="chrome") if args.browser=="chrome" else pw.webkit.launch())
        async def run(slug,width):
            async with jobs:
                options={"viewport":{"width":width,"height":960},"has_touch":width==390}
                if args.browser=="chrome": options["permissions"]=["clipboard-read","clipboard-write"]
                ctx=await browser.new_context(**options)
                page=await ctx.new_page()
                page.set_default_timeout(7000)
                try:
                    if args.live:
                        await page.goto("https://www.affectui.com/components/"+slug,wait_until="domcontentloaded",timeout=30000)
                        r=page.locator('#preview .stage__look').first
                        decline=page.get_by_role("button",name="Decline",exact=True)
                        if await decline.is_visible(): await decline.click()
                    else:
                        await page.goto((ROOT/"index.html").as_uri()+"#"+slug)
                        r=page.frame_locator("#preview").locator("main")
                    await r.locator(':scope>*').first.wait_for(state='attached')
                    await r.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                    d=Demo(page,r,args.live,width)
                    if slug in STATIC:
                        assert not await r.locator("button,input,a[href],select,[role=button]").count()
                        for name in STATIC[slug]: await in_bounds(d.part(name))
                        if slug=="badge":
                            dot=d.part("ui-bdgc__dot").and_(r.locator("[data-live]"))
                            assert await dot.evaluate("e=>getComputedStyle(e,'::after').animationName !== 'none'")
                        if slug=="change-summary":
                            label=d.part("ui-csc__label").last
                            await label.hover()
                            assert await label.get_attribute("title")==await label.text_content()
                    else:
                        await CASES[slug](d)
                    results[f"{slug}-{width}"]="pass"
                except Exception as error:
                    results[f"{slug}-{width}"]=str(error)[:1400] or "assertion failed"
                finally:
                    print(slug,width,results[f"{slug}-{width}"].splitlines()[0],flush=True)
                    await ctx.close()
        jobs=asyncio.Semaphore(4)
        await asyncio.gather(*(run(s,w) for s in args.slugs or [*CASES,*STATIC] for w in [390,1440]))
        if args.report: Path(args.report).write_text(json.dumps(results,indent=2))
        await browser.close()
    if any(r!="pass" for r in results.values()): raise SystemExit(1)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser",choices=["chrome","webkit"],default="chrome")
    parser.add_argument("--live",action="store_true")
    parser.add_argument("--report")
    parser.add_argument("slugs",nargs="*")
    asyncio.run(main(parser.parse_args()))
