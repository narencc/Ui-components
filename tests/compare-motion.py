"""Chromium compositor frame comparison, measured from each preview's own start.

Serve the gallery on port 8000. Requires Playwright, Pillow and numpy.
python3 tests/compare-motion.py --output /tmp/pro-motion [--jobs 3] [component ...]
Captured frames use a common browser, theme, viewport crop and elapsed-time marker.
"""
import argparse
import asyncio
import base64
import csv
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
OBSERVER = (ROOT / 'tests/motion-observer.js').read_text()
DURATION = 8050


def crop_frames(captures, box, duration, tick):
    x,y,w,h = box
    frames = {}
    for jpeg in captures:
        image = Image.open(io.BytesIO(jpeg))
        if x < 0 or y < 0 or x+w > image.width+1 or y+h > image.height+1:
            continue
        pixels=image.load()
        word=sum((sum(pixels[x+4*i+2,y+2][:3])>384)<<i for i in range(16))
        if word>>12 != 10:
            continue
        stamp=(word & 4095)*tick
        if stamp>duration+250 or stamp in frames:
            continue
        cropped=image.crop((x,y,x+w,y+h))
        cropped.paste(cropped.crop((0,4,64,8)),(0,0))
        frames[stamp]=np.asarray(cropped.resize((240,160),Image.Resampling.BOX),dtype=np.int16)
    return frames


def save_filmstrip(path, pools, boxes, pairs, tick, duration):
    """Show paired frames at readable resolution without retaining a full raw video."""
    targets=[1560,6900,20200] if duration>=20200 else [400,1560,duration-500]
    chosen=[min(pairs,key=lambda pair:abs(pair[0]-t)) for t in targets]
    width=460
    height=round(width*boxes[0][3]/boxes[0][2])
    sheet=Image.new('RGB',(width*3,height*2+86),'#eeeff2')
    pen=ImageDraw.Draw(sheet)
    try:
        font=ImageFont.truetype('Arial.ttf',15)
    except OSError:
        font=ImageFont.load_default()
    for side, (captures, box) in enumerate(zip(pools,boxes)):
        x,y,w,h=box
        remaining={pair[side]:i for i,pair in enumerate(chosen)}
        for jpg in captures:
            frame=Image.open(io.BytesIO(jpg))
            if frame.width<x+w or frame.height<y+h:continue
            pixels=frame.load()
            word=sum((sum(pixels[x+4*i+2,y+2][:3])>384)<<i for i in range(16))
            at=(word & 4095)*tick
            if word>>12!=10 or at not in remaining:continue
            i=remaining.pop(at)
            crop=frame.crop((x,y,x+w,y+h))
            crop.paste(crop.crop((0,4,64,8)),(0,0))
            top=side*(height+43)
            source='Affect UI' if side==0 else 'Standalone HTML'
            pen.text((width*i+12,top+12),f'{source}  ·  {at/1000:.2f} s',font=font,fill='#14151a')
            sheet.paste(crop.resize((width,height),Image.Resampling.LANCZOS),(i*width,top+43))
            if not remaining:break
        if remaining:raise RuntimeError('A requested filmstrip frame could not be decoded')
    sheet.save(path)


async def stage_box(locator):
    return await locator.evaluate("""e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round)}""")


async def begin_cast(page):
    client=await page.context.new_cdp_session(page)
    viewport=page.viewport_size
    window=await client.send('Browser.getWindowForTarget')
    await client.send('Browser.setWindowBounds',{'windowId':window['windowId'],'bounds':{'width':viewport['width']+8,'height':viewport['height']+150}})
    captures=[]
    async def receive(event):
        captures.append(base64.b64decode(event['data']))
        try:
            await client.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
        except Exception:
            pass
    client.on('Page.screencastFrame',receive)
    await client.send('Page.startScreencast',{'format':'jpeg','quality':82,'everyNthFrame':2})
    return client,captures


async def run(browser, slug, opts):
    output=opts.output
    live=await browser.new_page(viewport={'width':opts.width,'height':1400},color_scheme=opts.theme)
    local=await browser.new_page(color_scheme=opts.theme)
    pages=[live,local]
    try:
        await live.goto('https://www.affectui.com/components/'+slug,wait_until='commit',timeout=45000)
        area=live.locator('#preview .stage__look').first
        await area.scroll_into_view_if_needed(timeout=25000)
        await area.locator('[class^="ui-"],[class*=" ui-"]').first.wait_for(state='attached',timeout=25000)
        if opts.theme=='dark':
            await live.evaluate("""()=>{const b=document.querySelector('[aria-label=\"Dark mode\"], [aria-label=\"Dark preview\"]');if(b)b.click();document.documentElement.classList.add('dark');document.documentElement.dataset.theme='dark'}""")
        await live.evaluate('document.fonts.ready')
        await area.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        await live.wait_for_timeout(200)
        live_box=await stage_box(area)
        w,h=live_box[2:]
        if h>1320:
            await live.set_viewport_size({'width':opts.width,'height':h+200})
            await area.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
            live_box=await stage_box(area)
            w,h=live_box[2:]
        await local.set_viewport_size({'width':w,'height':h})
        url=opts.gallery+'/previews/'+slug+'.html?theme='+opts.theme+'&play=1'
        await local.goto(url,wait_until='load')
        tick=max(4,(opts.duration_ms+3999)//4000)
        configs=[{'live':v,'duration':opts.duration_ms,'tick':tick,'crew':slug=='agent-crew','origin':live_box[:2] if v else [0,0]} for v in [True,False]]
        for page,config in zip(pages,configs):
            await page.evaluate(OBSERVER,config)
        pools=await asyncio.gather(*(p.evaluate('motionProbe()') for p in pages))
        action=next((a for a in pools[0] if a['label'] and any(x['label']==a['label'] for x in pools[1])),None)
        if slug=='agent-crew' or opts.autoplay:action=None  # Inspect the uninterrupted checkout timeline.
        if not action and slug!='agent-crew' and not opts.autoplay:
            action=next((a for a in pools[0] if a['part'] and any(x['part']==a['part'] for x in pools[1])),None)
        if opts.action_label:
            action=next((a for a in pools[0] if a['label']==opts.action_label),None)
            if not action or not any(a['label']==opts.action_label for a in pools[1]):
                raise RuntimeError(f'{opts.action_label!r} must be available in both previews')
        local_config=dict(configs[1],auto=True,action=action)
        await local.add_init_script('('+OBSERVER+')('+json.dumps(local_config)+')')
        casts=await asyncio.gather(*(begin_cast(p) for p in pages))
        await asyncio.gather(live.evaluate("""a=>{document.querySelector('[aria-label="Reset preview"]').click();startMotion(a)}""",action),
                             local.reload(wait_until='domcontentloaded'))
        await asyncio.gather(*(p.wait_for_function('!!window.motionResult',timeout=opts.duration_ms+35000) for p in pages))
        await asyncio.gather(*(client.send('Page.stopScreencast') for client,_ in casts))
        details=await asyncio.gather(*(p.evaluate('motionResult') for p in pages))
        if opts.debug:
            for i,(page,cast) in enumerate(zip(pages,casts)):
                if cast[1]:(output/(slug+str(i)+'-cast.jpg')).write_bytes(cast[1][-1])
                await page.screenshot(path=output/(slug+str(i)+'-page.png'))
                print(slug,i,len(cast[1]),await page.locator('canvas').last.bounding_box(),flush=True)
        frames=[crop_frames(cast[1],box,opts.duration_ms,tick) for cast,box in zip(casts,[live_box,[0,0,w,h]])]
        if not details[0]['geometry'].get('3') or not details[1]['geometry'].get('3'):
            raise RuntimeError('The component did not mount on both sides')
        target=sorted(frames[1]);pairs=[]
        for at,ref in sorted(frames[0].items()):
            if not target:break
            nearest=min(target,key=lambda t:abs(t-at))
            if abs(at-nearest)>45:continue
            other=frames[1][nearest]
            pairs.append((at,nearest,round(float(np.abs(ref-other).mean()),3)))
        if len(pairs)<12:
            raise RuntimeError(f'Insufficient matched frames ({len(pairs)}, captured {[len(f) for f in frames]}, crop {live_box})')
        (output/(slug+'.json')).write_text(json.dumps({'size':[w,h],'pairs':pairs,'observations':details}))
        # Provide the initial, action and settled frames for visual diagnosis.
        strip=Image.new('RGB',(240*5,160*2))
        film_times=[80,400,1040,1560,6400] if opts.duration_ms<16000 else [400,1560,5200,10600,20200]
        for i,t in enumerate(film_times):
            at,near,_=min(pairs,key=lambda a:abs(a[0]-t))
            for row,(frm,stamp) in enumerate(zip(frames,[at,near])):
                strip.paste(Image.fromarray(frm[stamp].astype(np.uint8)),(i*240,row*160))
        strip.save(output/(slug+'.jpg'),quality=91)
        if opts.filmstrip:
            save_filmstrip(opts.filmstrip,[c[1] for c in casts],[live_box,[0,0,w,h]],pairs,tick,opts.duration_ms)
        errors=[p[2] for p in pairs]
        return [slug,len(pairs),round(np.mean(errors),2),round(np.percentile(errors,95),2),
                round(np.mean([abs(a-b) for a,b,_ in pairs]),1),details[0]['action']['label'] if details[0]['action'] else '',bool(details[1]['action'])]
    finally:
        await asyncio.gather(*(p.close() for p in pages))


async def main(opts):
    opts.output.mkdir(parents=True,exist_ok=True)
    with (ROOT/'tests/pro-interaction-coverage.csv').open() as f:
        slugs=opts.slugs or [r['Component'] for r in csv.DictReader(f)]
    sem=asyncio.Semaphore(opts.jobs)
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome',args=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
        async def case(slug):
            async with sem:
                for attempt in range(2):
                    try:
                        row=await run(browser,slug,opts)
                        print('Measured',*row[:4],flush=True)
                        return row
                    except Exception as e:
                        if attempt==1:print('FAILED',slug,str(e)[:240],flush=True);return [slug,0,'','','',str(e)[:150],False]
        results=await asyncio.gather(*(case(s) for s in slugs))
        await browser.close()
    with (opts.output/'summary.csv').open('w',newline='') as f:
        writer=csv.writer(f);writer.writerow(['Component','Matched frames','Mean RGB difference','95th percentile RGB difference','Mean time offset (ms)','Live action','Local action activated']);writer.writerows(results)
    return int(any(not r[1] for r in results))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs',nargs='*');parser.add_argument('--output',required=True,type=Path)
    parser.add_argument('--action-label',help='Activate this exact visible control on both previews at one second')
    parser.add_argument('--duration-ms',type=int,default=DURATION);parser.add_argument('--autoplay',action='store_true')
    parser.add_argument('--filmstrip',type=Path,help='Save a labeled image for a single component')
    parser.add_argument('--width',type=int,default=1470);parser.add_argument('--theme',choices=['light','dark'],default='light')
    parser.add_argument('--debug',action='store_true');parser.add_argument('--jobs',type=int,default=2);parser.add_argument('--gallery',default='http://127.0.0.1:8000')
    args=parser.parse_args()
    if args.filmstrip and len(args.slugs)!=1:parser.error('--filmstrip requires exactly one component')
    raise SystemExit(asyncio.run(main(args)))
