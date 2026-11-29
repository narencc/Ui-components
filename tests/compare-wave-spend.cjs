// Serve the gallery on port 8000. Optional BASELINE_URL serves an earlier copy.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

function installObserver({live, view, theme, duration}) {
  // Identical opening balances make the update times and sub-cent charges comparable.
  if (view !== 'Wave') Math.random = () => 0.5;
  const lastPaint=new WeakMap(), firstPaint=new WeakMap();
  if(view==='Wave'){
    const clear=CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect=function(...args){
      const now = performance.now();
      lastPaint.set(this.canvas,now);
      if (!firstPaint.has(this.canvas)) firstPaint.set(this.canvas,now);
      return clear.apply(this,args);
    };
  }
  window.observeDemo = () => new Promise(done => {
    const root = document.querySelector(live ? '#preview .stage__look' : 'main');
    const part = name => live ? '.' + name : '[data-part~="' + name + '"]';
    if (view === 'Table') root.querySelectorAll('[role=tab]')[1].click();
    const frames = [];
    const cents = n => n ? Math.round(100 * Number(n.textContent.replace('$', ''))) : 0;
    const canvas = view === 'Wave' ? root.querySelector(part('ui-vsnc__canvas')) : null;
    const clock = view === 'Table' ? performance.now() :
      (canvas && !live ? firstPaint.get(canvas) : null) ?? window.previewResetAt;
    function read(now) {
      let ms = Math.max(0, Math.round(now - clock));
      if (view === 'Wave') {
        const c = root.querySelector(part('ui-vsnc__canvas'));
        // Observers and renderers can run in either rAF callback order.
        const paint=lastPaint.get(c);
        if(paint===undefined){requestAnimationFrame(read);return;}
        ms=Math.round(paint-clock);
        if (frames.length && ms === frames.at(-1)[0]) {
          if (now-clock >= duration) done(frames);
          else requestAnimationFrame(read);
          return;
        }
        const w = c.width, h = c.height;
        const pixels = c.getContext('2d').getImageData(0, 0, w, h).data;
        // Integrate the visible ink down each column of each lane. Keep alpha and
        // color, so faint dots, displacement and bar growth all affect the result.
        const ink = new Uint16Array(w * 2);
        const bg = theme === 'dark' ? 31 : 255;
        for (let y = 0; y < h; y++) {
          const lane = y < h/2 ? 0 : w;
          for (let x = 0, i = y*w*4; x < w; x++, i+=4) {
            if (!pixels[i+3]) continue;
            const light = .2126*pixels[i] + .7152*pixels[i+1] + .0722*pixels[i+2];
            ink[lane+x] += Math.round(Math.abs(light-bg)*pixels[i+3]/255);
          }
        }
        frames.push([ms,btoa(String.fromCharCode(...new Uint8Array(ink.buffer)))]);
      } else {
        const names = view === 'Table' ? ['planner','analyst','ops','reviewer'] : ['research','designer','coder','writer'];
        const costs = names.map((id,i) => {
          // The standalone keeps hidden cursor slots mounted before arrival.
          const slot = live ? root.querySelector(part('ui-acuc__cursor')+'[data-agent="'+id+'"]') :
            root.querySelectorAll(part('ui-acuc__cursor'))[i];
          return cents(slot?.querySelector(part('ui-acuc__flag-tag')));
        });
        frames.push([ms,[...costs,cents(root.querySelector(part('ui-acuc__spent')))]]);
      }
      if (ms < duration) requestAnimationFrame(read);
      else done(frames);
    }
    requestAnimationFrame(read);
  });
}

async function collect(page, config, url) {
  await page.addInitScript(installObserver,config);
  await page.goto(url);
  if (config.live) {
    await page.locator('#preview .stage__look').scrollIntoViewIfNeeded();
    if (config.theme === 'dark') await page.evaluate(() => {
      document.querySelector('[aria-label="Dark mode"],[aria-label="Dark preview"]')?.click();
      document.documentElement.classList.add('dark');
      document.documentElement.dataset.theme='dark';
    });
    await page.evaluate(() => document.fonts.ready);
  }
  // Deterministic clocks isolate billing boundaries. For audio, use the browser's
  // real paint cadence and timestamp the actual canvas draws on both sides.
  if (config.controlled) {
    await page.clock.install();
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 80)));
  }
  const advance = ms => config.controlled ? page.clock.runFor(ms) : page.waitForTimeout(ms);
  if (config.view === 'Wave' && !config.baseline) {
    const demo = page.locator(config.live ? '#preview .stage__look' : 'main');
    const image = () => demo.locator('canvas').evaluate(canvas => canvas.toDataURL());
    await demo.getByRole('button', {name: 'Pause', exact: true}).dispatchEvent('click');
    await advance(200);
    const paused = await image();
    await advance(450);
    assert.equal(await image(), paused, 'Paused waveform continued scrolling');
    await demo.getByRole('button', {name: 'Resume', exact: true}).dispatchEvent('click');
    await advance(350);
    assert.notEqual(await image(), paused, 'Waveform failed to resume scrolling');
  }
  if(config.live){
    await page.evaluate(()=>{
      window.previewResetAt=performance.now();
      document.querySelector('[aria-label="Reset preview"]').click();
      window.frameResult=new Promise(resolve=>requestAnimationFrame(()=>resolve(window.observeDemo())));
    });
  }else{
    await page.addInitScript(()=>{
      window.previewResetAt=performance.now();
      document.addEventListener('DOMContentLoaded',()=>{
        window.frameResult=new Promise(resolve=>requestAnimationFrame(()=>resolve(window.observeDemo())));
      },{once:true});
    });
    await page.reload({waitUntil:'domcontentloaded'});
  }
  if (config.controlled) await page.clock.runFor(config.duration+200);
  return page.evaluate(() => window.frameResult);
}

function compare(reference, candidate, view) {
  let index=0;
  const decode = value => {
    const bytes=Buffer.from(value,'base64');
    return new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
  };
  const pairs=[];
  for (const [ms,a] of reference) {
    while (index+1<candidate.length && Math.abs(candidate[index+1][0]-ms)<Math.abs(candidate[index][0]-ms)) index++;
    const [other,b]=candidate[index];
    if (Math.abs(ms-other)>25) continue;
    if (view==='Wave') {
      const x=decode(a), y=decode(b);
      assert.equal(x.length,y.length,'Waveform canvas widths differ');
      let difference=0;
      for(let i=0;i<x.length;i++) difference+=Math.abs(x[i]-y[i]);
      pairs.push([ms,other,difference/(x.length*255)]);
    } else {
      const agents=a.slice(0,4).map((v,i)=>Math.abs(v-b[i]));
      pairs.push([ms,other,agents.reduce((sum,v)=>sum+v,0)/4,Math.abs(a[4]-b[4])]);
    }
  }
  assert.ok(pairs.length>100,'Insufficient paired animation frames');
  return pairs;
}

async function run(browser,width,view) {
  const mobile=width<600, theme=mobile?'dark':'light';
  const slug=view==='Wave'?'voice-session':'agent-cursors';
  const url='https://www.affectui.com/components/'+slug;
  const options={colorScheme:theme,hasTouch:mobile,isMobile:mobile};
  const live=await browser.newPage({...options,viewport:{width,height:1200}});
  const pages=[live];
  try {
    await live.goto(url);
    const area=live.locator('#preview .stage__look').first();
    await area.scrollIntoViewIfNeeded();
    const rect=await area.boundingBox();
    const sources=[['current',process.env.GALLERY_URL||'http://127.0.0.1:8000']];
    if(process.env.BASELINE_URL) sources.push(['before',process.env.BASELINE_URL]);
    if(view==='Wave') sources.push(['live-repeat',null]);
    const config={theme,view,controlled:view!=='Wave',duration:view==='Wave'?34500:12700};
    for(const [,base] of sources) pages.push(await browser.newPage({...options,viewport:base?
      {width:Math.round(rect.width),height:Math.round(rect.height)}:{width,height:1200}}));
    const [reference,...sets]=await Promise.all([
      collect(live,{...config,live:true},url),
      ...sources.map(([side,base],i)=>collect(pages[i+1],{...config,live:!base,baseline:side==='before'},
        base?base+'/previews/'+slug+'.html?theme='+theme:url))
    ]);
    return sources.map(([side],i)=>{
      const pairs=compare(reference,sets[i],view);
      if (side === 'current' && view !== 'Wave') {
        assert.deepEqual(sets[i].at(-1)[1], reference.at(-1)[1], view+' final balances');
        for (const [ms,,agentError,totalError] of pairs) {
          const nearestTick = Math.round(ms / 500) * 500;
          if (Math.abs(ms - nearestTick) > 25) {
            assert.equal(agentError + totalError, 0, view+' balances between ticks at '+ms+' ms');
          }
        }
      }
      const mean=k=>pairs.reduce((s,p)=>s+p[k],0)/pairs.length;
      console.log(width,view,side,pairs.length,'mean',mean(2).toFixed(4),...(view==='Wave'?[]:['total cents',mean(3).toFixed(4)]));
      return {width,view,side,pairs};
    });
  } finally {await Promise.all(pages.map(p=>p.close()));}
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']});
  const rows=['browser_width,scenario,comparison,live_ms,other_ms,mean_ink_difference_px,mean_agent_error_cents,total_error_cents'];
  try {
    for(const width of (process.env.WIDTHS||'1470,390').split(',').map(Number)) {
      for(const view of process.argv.slice(2).length?process.argv.slice(2):['Wave','Doc','Table']) {
        for(const {side,pairs} of await run(browser,width,view)) {
          for(const [at,other,error,total] of pairs) rows.push([width,view,side,at,other,view==='Wave'?error.toFixed(5):'',view==='Wave'?'':error,total??''].join(','));
        }
      }
    }
    if(process.env.FRAME_OUTPUT) fs.writeFileSync(path.resolve(process.env.FRAME_OUTPUT),zlib.gzipSync(rows.join('\n')+'\n'));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
