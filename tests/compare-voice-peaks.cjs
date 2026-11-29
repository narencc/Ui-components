// Compare actual canvas bar heights in CSS pixels, including the mobile 3x backing store.
const {chromium,webkit,devices} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {gzipSync} = require('node:zlib');
const liveURL = 'https://www.affectui.com/components/voice-session';
const realTime=Boolean(process.env.NATURAL);
const timerLag = Number(process.env.TIMER_LAG_MS || 0);
const duration = realTime ? 37000 : timerLag ? 49000 : 32500;

const engine=process.env.BROWSER_ENGINE || 'chromium';
assert.ok(['webkit','chromium'].includes(engine),'Choose the webkit or chromium engine');
function launchBrowser(chromeOptions={}) {
  return engine==='webkit'?webkit.launch():chromium.launch({channel:'chrome',...chromeOptions});
}
function mobileProfile() {
  return engine==='webkit'?devices['iPhone 13']:{};
}

function observeCanvas({live, strength, timing=false}) {
  if (strength !== null) Math.random = () => strength;
  const selector = live ? '#preview .stage__look .ui-vsnc__canvas' : 'main canvas';
  const proto = CanvasRenderingContext2D.prototype;
  let canvas, bars, height, frame;
  window.peakFrames = [];
  for (const operation of ['clearRect', 'fillRect', 'roundRect']) {
    const original = proto[operation];
    proto[operation] = function (x, y, w, h, ...rest) {
      if (operation === 'clearRect' && w && h && this.canvas.matches(selector)) {
        canvas = this.canvas;
        height = h;
        bars = [[], []];
        frame={time: performance.now(), bars};
        window.peakFrames.push(frame);
      } else if (operation !== 'clearRect' && this.canvas === canvas && w === 2) {
        const lane = y + h / 2 < height / 2 ? 0 : 1;
        // Index by drawing order. The first visible bar is always the newest.
        if (timing && lane===0 && !bars[0].length) frame.rightInset=canvas.clientWidth-x;
        bars[lane].push(Math.round(h * 100) / 100);
      }
      return original.call(this, x, y, w, h, ...rest);
    };
  }
}

async function capture(browser, {url, live, viewport, mobile, strength}) {
  const page = await browser.newPage({
    ...(mobile?mobileProfile():{}), viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1,
    colorScheme: mobile ? 'dark' : 'light'
  });
  try {
    await page.addInitScript(observeCanvas, {live, strength});
    if (!live) await page.route(url, async route => {
      const response = await route.fetch();
      const html = await response.text();
      // Hold the standalone's inline entry script until the same animation-frame
      // boundary as the public Reset button. A 1 ms offset can select another word pulse.
      assert.equal(html.split('<script>').length, 2);
      await route.fulfill({response, body: html.replace('<script>','<script type="text/plain" id="test-entry">')});
    });
    await page.goto(url);
    const canvas = page.locator(live ? '#preview .stage__look canvas' : 'main canvas').first();
    await page.locator(live ? '#preview .stage__look' : 'main').first().scrollIntoViewIfNeeded();
    if (live && mobile) await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      document.documentElement.dataset.theme='dark';
    });
    // Give both pages the same paint cadence and random input. A shifted speech
    // peak then shows up even when the surrounding card looks identical.
    if (!realTime) {
      const epoch = Date.UTC(2026, 0, 1);
      await page.clock.install({time: new Date(epoch)});
      await page.clock.pauseAt(new Date(epoch + 1024));
      if (process.env.TICK_DURING_PULSE) await page.evaluate(()=>{
        // Cross a millisecond boundary between the cutoff check and the oscillator.
        // Keep the paint cadence, timer deadlines and random sequence identical.
        const now=performance.now.bind(performance), schedule=window.setTimeout;
        let pulseTime=-Infinity, reads=0;
        const sin=Math.sin;
        Math.sin=value=>{pulseTime=-Infinity;return sin(value);};
        performance.now=()=>{
          const time=now();
          return time===pulseTime && reads++>0 ? time+1 : time;
        };
        window.setTimeout=(callback,delay,...args)=>schedule(function(...values){
          const time=now(), elapsed=time-window.started;
          // Only the six callbacks inside the first spoken word. Leave paints alone.
          if(delay===5 && elapsed>700 && elapsed<1000){pulseTime=time;reads=0;}
          return callback.apply(this,values);
        },delay,...args);
      });
      if (timerLag) await page.evaluate(({lag,at}) => {
        const schedule=window.setTimeout;
        let fired=false;
        window.setTimeout=(fn,ms,...args)=>{
          const late=[5,40].includes(ms) && (at===null || (!fired && performance.now()-window.started>=at));
          if (late) fired=true;
          return schedule(fn,ms+(late?lag:0),...args);
        };
      },{lag:timerLag,at:process.env.TIMER_LAG_AT_MS ? Number(process.env.TIMER_LAG_AT_MS) : null});
    }
    await page.evaluate(live => requestAnimationFrame(() => {
      window.peakFrames = [];
      window.started = performance.now();
      if (live) document.querySelector('[aria-label="Reset preview"]').click();
      else {
        const script = document.createElement('script');
        script.textContent = document.getElementById('test-entry').textContent;
        document.body.append(script);
      }
      requestAnimationFrame(()=>{
        const status=document.querySelector(live?'#preview .stage__look [role=status]':'main [role=status]');
        if (!status) return;
        const observer=new MutationObserver(()=>{
          if (status.textContent.trim()==='Ended') {
            window.firstEnd=performance.now();
            observer.disconnect();
          }
        });
        observer.observe(status,{subtree:true,childList:true,characterData:true});
      });
    }),live);
    if (realTime) await page.waitForTimeout(duration);
    else await page.clock.runFor(duration);
    const frames = await page.evaluate(() => window.peakFrames
      .filter(({time})=>time<=(window.firstEnd??Infinity))
      .map(({time,bars}) => [Math.round(time-window.started),bars]));
    const size = await canvas.evaluate(c => [c.clientWidth,c.clientHeight,c.width,c.height]);
    return {frames,size};
  } finally {
    await page.close();
  }
}

function compare(reference, candidate, maxTime=duration) {
  assert.deepEqual(candidate.size, reference.size, 'Canvas or backing-store dimensions differ');
  const rows = [];
  let nearest = 0;
  for (const [ms, live] of reference.frames) {
    if (ms < 700 || ms > maxTime) continue;
    // Multiple WebKit paints can share a rounded timestamp. Use the latest one.
    while (nearest+1 < candidate.frames.length &&
      Math.abs(candidate.frames[nearest+1][0]-ms) <= Math.abs(candidate.frames[nearest][0]-ms)) nearest++;
    const [other, local] = candidate.frames[nearest];
    if (Math.abs(other-ms) > 16) continue;
    const measurements = [];
    for (let lane=0; lane<2; lane++) {
      // Exclude pre-call history, silence shared by both renders, and edge clipping.
      const count = Math.min(live[lane].length, local[lane].length, Math.floor(ms/90));
      let error=0, active=0, livePeak=0, localPeak=0;
      for (let i=0; i<count; i++) {
        const a=live[lane][i], b=local[lane][i];
        if (a<=2 && b<=2) continue;
        error+=Math.abs(a-b);
        active++;
        livePeak=Math.max(livePeak,a);
        localPeak=Math.max(localPeak,b);
      }
      measurements.push(active, error, Math.abs(livePeak-localPeak));
    }
    rows.push([ms,other,...measurements]);
  }
  assert.ok(rows.length > 1700, 'Incomplete call capture');
  return rows;
}

module.exports={observeCanvas,compare,launchBrowser,mobileProfile};
if (require.main===module) (async () => {
  const browser = await launchBrowser({args:['--disable-renderer-backgrounding','--disable-background-timer-throttling']});
  const output=['width,random_input,comparison,live_ms,other_ms,maya_bars,maya_total_height_error_px,maya_peak_error_px,atlas_bars,atlas_total_height_error_px,atlas_peak_error_px'];
  try {
    for (const width of (process.env.WIDTHS || '390,1470').split(',').map(Number)) {
      const mobile = width < 600;
      const viewport = {width,height:mobile ? mobileProfile().viewport?.height ?? 1000 : 1000};
      const sizing = await browser.newPage({...(mobile?mobileProfile():{}),viewport,isMobile:mobile,hasTouch:mobile});
      await sizing.goto(liveURL);
      const stage = await sizing.locator('#preview .stage__look').first().boundingBox();
      await sizing.close();
      const localViewport = {width:Math.round(stage.width),height:Math.round(stage.height)};
      const strengths=realTime||process.env.RANDOM_GAIN ? [null] : (process.env.LEVELS || '0.5,0.95').split(',').map(Number);
      for (const strength of strengths) {
        const inputs = [['live',liveURL],['current',process.env.GALLERY_URL || 'http://127.0.0.1:8000']];
        if (process.env.BASELINE_URL) inputs.push(['before',process.env.BASELINE_URL]);
        if (strength === null) inputs.push(['live-repeat',liveURL]);
        const [ref,...candidates] = await Promise.all(inputs.map(([side,base]) => {
          const live=side==='live'||side==='live-repeat';
          const url=live?base:base+'/previews/voice-session.html?theme='+(mobile?'dark':'light');
          return capture(browser,{url,live,viewport:live?viewport:localViewport,mobile,strength});
        }));
        candidates.forEach((candidate,i)=>{
          const side=inputs[i+1][0];
          const rows=compare(ref,candidate);
          const sum=k=>rows.reduce((n,r)=>n+r[k],0);
          const mayaError=sum(3)/sum(2), atlasError=sum(6)/sum(5);
          console.log(width,strength,side,rows.length,'Maya',mayaError.toFixed(3),'Atlas',atlasError.toFixed(3));
          if (side==='current' && strength!==null) {
            if(process.env.TICK_DURING_PULSE){
              assert.ok(rows.every(row=>row[3]===0 && row[6]===0),'Bar height differs when the speech clock ticks inside a pulse');
            }
            assert.ok(mayaError<.02 && atlasError<.02,'Speech bar heights diverged from the synchronized preview');
            assert.ok(rows.every(row=>row[4]<.1 && row[7]<.1),'A lane peak diverged by at least 0.1 CSS px');
          }
          for (const row of rows) output.push([width,strength??'random',side,...row.map(n=>Number(n.toFixed(2)))].join(','));
        });
      }
    }
    if (process.env.FRAME_OUTPUT) fs.writeFileSync(process.env.FRAME_OUTPUT,gzipSync(output.join('\n')+'\n'));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
