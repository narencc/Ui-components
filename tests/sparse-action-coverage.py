"""Exercise the workflows with one or two prior actions in expanded-layout-comparison.csv."""
import argparse
import asyncio
import importlib.util
import json
import re
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("native", ROOT / "tests/compare-native.py")
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)


class Demo(native.Demo):
    async def activate(self, el):
        await self.bounds(el)
        if self.mobile:
            await el.tap()
        else:
            await el.click()

    async def copy(self, button, expected):
        # Browser contexts share the system clipboard. Serialize the click and readback.
        async with self.clipboard_lock:
            await button.focus()
            await button.press('Enter')
            for _ in range(15):
                text=await self.root.evaluate('()=>navigator.clipboard.readText()')
                if expected(text):
                    return
                await asyncio.sleep(.1)
            raise AssertionError('Clipboard text differs from the displayed content')

    async def click(self, name):
        await self.activate(self.root.get_by_role('button',name=name,exact=False).first)

    def button(self, name):
        return self.root.get_by_role("button", name=name, exact=True)

    async def bounds(self, el):
        await expect(el).to_be_visible()
        measure = """e=>{
          const box=e.getBoundingClientRect(); let left=0,right=innerWidth,top=-Infinity,bottom=Infinity,scrollY=false;
          // Ancestors above an open top-layer popup cannot clip the popup or its children.
          const layer=e.closest(':popover-open,dialog:modal');
          for(let n=e.parentElement;n && n!==layer?.parentElement;n=n.parentElement) {
            const oy=getComputedStyle(n).overflowY;
            if (/auto|scroll/.test(oy) && n.scrollHeight>n.clientHeight+1) scrollY=true;
            if (!scrollY && /clip|hidden/.test(oy)) {
              const b=n.getBoundingClientRect();top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);
            }
            if(/clip|hidden/.test(getComputedStyle(n).overflowX)) {
              const b=n.getBoundingClientRect(); left=Math.max(left,b.left);right=Math.min(right,b.right);
            }
          }
          return [Math.round(box.left-left),Math.round(right-box.right),Math.round(Math.min(0,box.top-top,bottom-box.bottom))];
        }"""
        edges=await el.evaluate(measure)
        if min(edges)<-2:
            # Disclosure and upload rows animate their clipping boxes. Check the settled edge.
            await asyncio.sleep(.65)
            edges=await el.evaluate(measure)
        if min(edges) < -2:
            self.clips.append([await el.evaluate("e=>(e.ariaLabel||e.innerText||e.className).slice(0,60)"),edges])


async def overlap(d):
    for part, idx in [('agent',0),('badge',0),('agent',1),('agent',-1)]:
        target=d.part('ui-aomc__'+part).nth(idx)
        await d.activate(target)
        await expect(target).to_have_attribute('aria-expanded','true')
        await d.bounds(d.part('ui-aomc__pop'))
        await target.press('Escape')
        await expect(d.part('ui-aomc__pop')).to_have_count(0)


async def plan(d):
    field=d.root.get_by_label('Add a step at the end')
    rows=d.part('ui-plc__step')
    await field.fill('Review the rollout with the operations and customer success teams')
    await field.press('Enter')
    await expect(rows).to_have_count(6)
    await rows.last.press('Alt+ArrowUp')
    await rows.nth(4).press('Enter')
    edit=rows.nth(4).locator('input')
    await edit.fill('Confirm rollout sign-off')
    await edit.press('Enter')
    await expect(rows.nth(4)).to_contain_text('Confirm rollout sign-off')
    await rows.nth(4).press('Delete')
    await expect(rows).to_have_count(5)
    await d.activate(d.button('Run plan'))
    retry=d.button('Retry from here')
    await retry.wait_for(timeout=13000)
    await d.bounds(retry)
    await d.activate(retry)
    again=d.button('Run again')
    await again.wait_for(timeout=12000)
    await d.bounds(again)
    await d.activate(again)
    await expect(d.part('ui-plc__foot')).to_contain_text('Running')


async def comment(d):
    toggle=d.button('Edit completed')
    for _ in range(2):
        await d.activate(toggle)
    field=d.root.locator('input')
    text='@Atlas please review '+('release-notes-'*24)
    await field.fill(text)
    await field.press('Enter')
    await expect(d.part('ui-ctc__scroll')).to_contain_text('updated the meta description',timeout=8500)
    await field.fill('Ready to ship')
    await d.activate(d.part('ui-ctc__send'))
    await expect(d.part('ui-ctc__msg').last).to_contain_text('Ready to ship')
    await d.bounds(field)
    await d.bounds(d.part('ui-ctc__msg').last)
    await expect(d.part('ui-ctc__count')).to_contain_text('messages')
    await d.part('ui-ctc__msg').last.evaluate("e=>e.scrollIntoView({block:'nearest',behavior:'instant'})")
    await d.activate(toggle)
    await d.bounds(toggle)


async def context(d):
    await d.activate(d.part('ui-cmpc__agent'))
    await d.activate(d.part('ui-cmpc__option').filter(has_text='Support triage'))
    await expect(d.part('ui-cmpc__limit')).to_have_text('128k')
    for name in ['Before','After']:
        b=d.button(name)
        await b.wait_for(timeout=30000)
        await d.activate(b)
        await expect(b).to_have_attribute('aria-pressed','true')
        await d.bounds(b)
    tile=d.part('ui-cmpc__tile').first
    # Animated tiles move continuously. Use the tile's actual current centre.
    await tile.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    box=await tile.bounding_box()
    if d.mobile:
        await d.page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
    else:
        await d.page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    await d.bounds(d.part('ui-cmpc__tip-name'))


async def decisions(d):
    await d.activate(d.button('Roll out'))
    await expect(d.part('ui-dic__head')).to_contain_text('1 needs your input')
    await d.bounds(d.button('Change seats'))
    await d.activate(d.button('Change seats'))
    await expect(d.part('ui-dic__head')).to_contain_text('All caught up')
    await expect(d.part('ui-dic__empty')).to_be_visible()
    await d.bounds(d.part('ui-dic__empty'))
    await d.page.reload(wait_until='domcontentloaded')
    await d.activate(d.button('Renew'))
    await d.activate(d.button('Keep testing'))
    await expect(d.part('ui-dic__head')).to_contain_text('All caught up')


async def dropzone(d):
    retry=d.root.get_by_role('button',name=re.compile('Retry', re.I)).first
    await retry.wait_for(timeout=16000)
    await d.activate(retry)
    clear=d.button('Clear')
    await clear.wait_for(timeout=20000)
    await d.activate(clear)
    file=d.root.locator('input[type=file]')
    pdf=dict(name='review-report.pdf',mimeType='application/pdf',buffer=b'%PDF-test')
    await file.set_input_files([pdf,dict(name='wrong.exe',mimeType='application/octet-stream',buffer=b'test')])
    await expect(d.root).to_contain_text("files aren't supported")
    await d.activate(d.root.get_by_role('button',name=re.compile('Remove.*wrong.exe')))
    await d.bounds(d.part('ui-dzc__name').first)
    await d.activate(d.root.get_by_role('button',name=re.compile('Remove.*review-report')))
    await file.set_input_files(pdf)
    await clear.wait_for(timeout=13000)
    await d.activate(clear)
    await expect(d.root).to_contain_text('No files yet')


async def empty(d):
    b=d.button('New schedule')
    before=await d.root.inner_text()
    await d.activate(b)
    await b.press('Enter')
    await d.bounds(b)
    assert before==await d.root.inner_text()


async def fan(d):
    grid=d.part('ui-fogc__grid')
    await grid.press('Home')
    await expect(d.part('ui-fogc__tip')).to_contain_text('northwind.io')
    await grid.press('Enter')
    await grid.press('ArrowRight')
    await expect(d.part('ui-fogc__tip')).to_contain_text('bluewind.com')
    await d.bounds(d.part('ui-fogc__tip'))
    await grid.press('Escape')
    retry=d.button('Retry failed')
    await retry.wait_for(timeout=32000)
    key=d.part('ui-fogc__key').last
    await d.activate(key)
    await expect(key).to_have_attribute('aria-pressed','true')
    await d.bounds(retry)
    await d.activate(retry)
    await expect(retry).to_have_count(0)


async def kbd(d):
    for platform, shortcut in [('Windows','Ctrl'),('macOS','⌘'),('Windows','Ctrl')]:
        await d.activate(d.button(platform))
        await d.activate(d.button(platform))
        await expect(d.button(platform)).to_have_attribute('aria-pressed','true')
        await expect(d.root).to_contain_text(shortcut)
        await d.bounds(d.button(platform))


async def number(d):
    for i in range(4):
        field=d.root.locator('input').nth(i)
        before=await field.input_value()
        await d.activate(d.button('Increase').nth(i))
        assert await field.input_value()!=before
        await d.activate(d.button('Decrease').nth(i))
        await expect(field).to_have_value(before)
        await field.press('ArrowUp')
        await field.press('ArrowDown')
        await field.press('Tab')
        await d.bounds(field)
    field=d.root.locator('input').nth(2)
    await field.fill('999')
    await field.press('Tab')
    await expect(field).to_have_value('8')
    await field.press('Home')
    minimum=await field.input_value()
    await field.press('End')
    await expect(field).to_have_value('8')
    assert minimum!='8'
    tokens=d.root.locator('input').first
    original=await tokens.input_value()
    await tokens.press('PageUp')
    assert await tokens.input_value()!=original
    await tokens.press('PageDown')
    await expect(tokens).to_have_value(original)


async def pagination(d):
    range_=d.part('ui-pgnc__range')
    for label, span in [('Page 3','51–75'),('Previous page','26–50'),('Next page','51–75'),('Page 52','1,276–1,284')]:
        b=d.button(label)
        await d.bounds(b)
        await d.activate(b)
        await expect(range_).to_contain_text(span)
    size=d.root.locator('select')
    await size.select_option('100')
    await expect(range_).to_contain_text('1,201–1,284')
    await d.activate(d.button('Page 1'))
    await size.select_option('50')
    await expect(range_).to_contain_text('1–50')
    await d.bounds(d.button('Next page'))


async def stream(d):
    stop=d.root.get_by_role('button',name=re.compile('^Stop'))
    await stop.press('Escape')
    await d.bounds(d.button('Continue'))
    await d.activate(d.button('Continue'))
    chip=d.root.get_by_role('button',name=re.compile('Remove.*finance team'))
    await chip.wait_for(timeout=18000)
    await d.bounds(chip)
    await d.activate(chip)
    retry=d.button('Retry')
    await retry.wait_for(timeout=12000)
    await d.bounds(retry)
    await d.activate(retry)
    copy=d.button('Copy answer')
    await copy.wait_for(timeout=15000)
    await d.copy(copy,lambda text: 'Roll the new billing page out' in text and 'checklist' in text)
    await d.activate(d.button('Regenerate answer'))
    await d.activate(stop)
    await d.activate(d.button('Dismiss'))
    await expect(d.root).to_contain_text('Answer dismissed')
    await expect(d.part('ui-rstrc__foot')).to_have_count(0)


async def skeleton(d):
    for _ in range(2):
        await d.activate(d.button('Data'))
        await d.activate(d.button('Data'))
        await expect(d.root).to_contain_text('Summarize competitor pricing pages')
        await d.bounds(d.root.get_by_text('Summarize competitor pricing pages',exact=True).first)
        await d.activate(d.button('Loading'))
        await expect(d.root.get_by_text('Summarize competitor pricing pages',exact=True)).to_be_hidden()


async def textarea(d):
    field=d.root.locator('textarea').first
    await field.fill('Release notes\n'*80)
    await d.activate(d.button('More room'))
    await d.bounds(field)
    await expect(d.root).to_contain_text('1,120')
    await d.activate(d.button('Less room'))
    await d.bounds(field)
    await field.fill('a'*1999)
    await field.press('End')
    await field.press('b')
    await field.press('c')
    assert len(await field.input_value())==2000
    await expect(d.root).to_contain_text('2,000/2,000')
    second=d.root.locator('textarea').last
    await second.fill('First reviewer\nSecond reviewer')
    await expect(second).to_have_value('First reviewer\nSecond reviewer')
    await second.press('Meta+Enter')
    await d.bounds(second)


async def tool(d):
    head=d.part('ui-tclc__head').first
    if await head.get_attribute('aria-expanded')!='true':
        await d.activate(head)
    more=d.part('ui-tclc__more').first
    await d.activate(more)
    await expect(more).to_have_attribute('aria-expanded','true')
    code=more.locator('..').locator('pre').first
    await code.evaluate('e=>e.scrollTop=e.scrollHeight')
    assert await code.evaluate('e=>e.scrollHeight-e.clientHeight-e.scrollTop<3')
    await d.bounds(more)
    for copy in (await d.part('ui-tclc__copy').all())[:2]:
        value=await copy.locator('../..').locator('code').text_content()
        await d.copy(copy,lambda text: text==value)
        await expect(copy).to_have_attribute('data-copied',re.compile('.*'))
    await d.activate(more)
    await expect(more).to_have_attribute('aria-expanded','false')
    await d.activate(head)
    group=d.part('ui-tclc-group__head')
    await d.activate(group)
    await expect(group).to_have_attribute('aria-expanded','false')
    await d.activate(group)
    await expect(group).to_have_attribute('aria-expanded','true')
    await d.bounds(group)


async def steering(d):
    await native.steering(d)
    await d.bounds(d.part('ui-stc__note').last)
    field=d.root.get_by_role('textbox')
    await d.bounds(field)
    await field.fill('Verify the '+('migration and rollback instructions '*5)+'with the release lead')
    await field.press('Meta+Enter')
    note=d.part('ui-stc__note').filter(has_text='with the release lead')
    await expect(note).to_contain_text('Interrupted')
    await d.bounds(note)


async def prompts(d):
    await native.prompts(d)
    copy=d.button('Copy prompt')
    preview=d.part('ui-plic__preview').last
    await d.copy(copy,lambda text: 'Gallery 4.2 for Designers' in text)
    await d.bounds(preview)


SCENARIOS={'agent-overlap-map':overlap,'agent-plan':plan,'agent-steering':steering,
           'comment-thread':comment,'context-map':context,'decision-inbox':decisions,
           'dropzone':dropzone,'empty-state':empty,'fan-out-grid':fan,'kbd':kbd,
           'number-input':number,'pagination':pagination,'prompt-library':prompts,
           'response-stream':stream,'skeleton':skeleton,'text-area':textarea,'tool-call-card':tool}


async def run(args, scenarios=SCENARIOS):
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome')
        limit=asyncio.Semaphore(args.jobs)
        clipboard_lock=asyncio.Lock()
        async def case(slug,width,live):
            async with limit:
                source='live' if live else 'gallery'
                page=await browser.new_page(viewport={'width':width,'height':960},has_touch=width==390,permissions=['clipboard-read','clipboard-write'])
                page.set_default_timeout(5000)
                error=None
                page_errors=[]
                if not live:
                    page.on('pageerror',lambda exc: page_errors.append(str(exc)))
                clips=[]
                try:
                    await page.goto('https://www.affectui.com/components/'+slug if live else (ROOT/'index.html').as_uri()+'#'+slug,wait_until='domcontentloaded',timeout=32000)
                    root=page.locator('#preview .stage__look').first if live else page.frame_locator('#preview').locator('main')
                    await root.locator(':scope > *').first.wait_for(state='attached',timeout=18000)
                    await root.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                    d=Demo(root,live)
                    d.mobile=width==390
                    d.page=page
                    d.clipboard_lock=clipboard_lock
                    d.clips=clips
                    await scenarios[slug](d)
                    if page_errors:
                        raise AssertionError('; '.join(page_errors))
                except Exception as exc:
                    error=str(exc)[:850] or type(exc).__name__
                finally:
                    await page.close()
                result=dict(slug=slug,width=width,source=source,error=error,clips=clips)
                print(json.dumps(result),flush=True)
                return result
        results=await asyncio.gather(*(case(s,w,live) for s in args.slugs or scenarios for w in args.widths for live in ([True,False] if args.source=='both' else [args.source=='live'])))
        await browser.close()
        return any(r['error'] or (r['source']=='gallery' and r['clips']) for r in results)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs',nargs='*')
    parser.add_argument('--widths',nargs='+',type=int,default=[390,1440])
    parser.add_argument('--source',choices=['live','gallery','both'],default='both')
    parser.add_argument('--jobs',type=int,default=4)
    raise SystemExit(asyncio.run(run(parser.parse_args())))
