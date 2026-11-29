// Record one foreground call at a time using normal browser clocks and randomness.
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync,gunzipSync} = require('node:zlib');
const assert = require('node:assert/strict');
const {observeCanvas,compare,launchBrowser,mobileProfile} = require('./compare-voice-peaks.cjs');
const liveURL='https://www.affectui.com/components/voice-session';
const expectedWords=[8,18,7,19,11,14,3,6];

function mobileOptions(width) {
  const phone=mobileProfile();
  return {...phone,viewport:{width,height:phone.viewport?.height || 1000},
    isMobile:true,hasTouch:true,deviceScaleFactor:3,colorScheme:'dark'};
}

// Pair each loudness draw with its oscillator phase. This observes the normal
// generator without supplying random values or changing scheduling.
function observeInput(live) {
  const sin=Math.sin, random=Math.random;
  let angle, gain, lastRandom=-Infinity, lastSin=-Infinity;
  window.pulses=[];
  Math.sin=function(value) {
    const now=performance.now();
    if (!live && now-lastRandom<=2) {
      window.pulses.push([now,value,gain]);
      lastRandom=-Infinity;
    }
    angle=value;
    lastSin=now;
    return sin(value);
  };
  Math.random=function() {
    const now=performance.now();
    gain=random();
    if (live && now-lastSin<=2) {
      window.pulses.push([lastSin,angle,gain]);
      lastSin=-Infinity;
    }
    lastRandom=now;
    return gain;
  };
}

function identifyWords(pulses,origin) {
  const words=[];
  let cursor=0;
  for (const [utterance,count] of expectedWords.entries()) {
    for (let word=0;word<count;word++) {
      const angle=(word+(utterance%2)*3)*1.7;
      // A word starts at its base phase, after the gap between two words.
      while (cursor<pulses.length) {
        const [time,value]=pulses[cursor++];
        if (time<origin || Math.abs(value-angle)>.04) continue;
        if (cursor>1 && time-pulses[cursor-2][0]<66) continue;
        words.push([utterance,word,+(time-origin).toFixed(2)]);
        break;
      }
      assert.equal(words.length,expectedWords.slice(0,utterance).reduce((a,b)=>a+b,0)+word+1,
        'Missing speech onset in utterance '+utterance+', word '+word);
    }
  }
  return words;
}

async function capture(browser,side,width,stageWidth) {
  const live=side==='live';
  const page=await browser.newPage(mobileOptions(live?width:stageWidth));
  try {
    await page.addInitScript(observeCanvas,{live,strength:null,timing:true});
    await page.addInitScript(observeInput,live);
    const url=live?liveURL:(side==='before'?process.env.BASELINE_URL:process.env.GALLERY_URL || 'http://127.0.0.1:8000')+'/previews/voice-session.html?theme=dark';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const stage=page.locator(live?'#preview .stage__look':'main').first();
    await stage.scrollIntoViewIfNeeded();
    if (live) {
      await stage.locator('canvas').waitFor();
      await page.evaluate(()=>{
        window.peakFrames=[];window.pulses=[];
        document.querySelector('[aria-label="Reset preview"]').click();
      });
    }
    await stage.getByRole('status').filter({hasText:'Ended'}).waitFor({timeout:55000});
    await page.waitForTimeout(80);
    const result=await page.evaluate(()=>{
      const first=window.peakFrames.find(f=>Number.isFinite(f.rightInset));
      // 6.5 px right inset, followed by 50 px/s of scroll. Measure from the
      // waveform's mount, so navigation and reset-button latency are excluded.
      const origin=first.time-(first.rightInset-6.5)*20;
      return {origin,pulses:window.pulses,frames:window.peakFrames.filter(f=>f.bars[0].length)
        .map(f=>[+(f.time-origin).toFixed(2),f.bars,+f.rightInset.toFixed(3)])};
    });
    result.words=identifyWords(result.pulses,result.origin);
    result.pulseCounts=result.words.map(([u,,at],i)=>{
      const end=result.words[i+1]?.[2]??Infinity;
      const budget=u%2===0?300:260;
      const ages=result.pulses.map(([t])=>t-result.origin-at)
        .filter(age=>age>=-.1 && at+age<end-.1);
      return {count:ages.length,late:ages.filter(age=>age>=budget+.1).length};
    });
    result.pulses=result.pulses.map(([t,phase,gain])=>[+(t-result.origin).toFixed(2),phase,gain]);
    result.size=await stage.locator('canvas').evaluate(c=>[c.clientWidth,c.clientHeight,c.width,c.height]);
    result.stageWidth=Math.round((await stage.boundingBox()).width);
    return result;
  } finally {await page.close();}
}

function median(values) {
  const a=values.slice().sort((x,y)=>x-y), middle=Math.floor(a.length/2);
  return a.length%2?a[middle]:(a[middle-1]+a[middle])/2;
}

function summarize(runs,out) {
  const ref=runs.filter(r=>r.side==='live');
  const frames=['width,reference,candidate,live_ms,other_ms,maya_active,maya_total_error_px,maya_peak_error_px,atlas_active,atlas_total_error_px,atlas_peak_error_px,sample_bin_offset'];
  const words=['width,reference,candidate,utterance,word,live_ms,other_ms,offset_ms,live_pulses,other_pulses'];
  const summary=[];
  for (const a of ref) for (const b of runs) {
    if (a.width!==b.width || (b.side==='live' && b.id<=a.id)) continue;
    const pairs=compare(a,b,Infinity);
    const bins=run=>new Map(run.frames.map(([ms,,inset])=>[ms,Math.round((ms-(inset-6.5)*20)/90)]));
    const refBins=bins(a), otherBins=bins(b);
    const sum=k=>pairs.reduce((n,row)=>n+row[k],0);
    const offsets=b.words.map((word,i)=>word[2]-a.words[i][2]);
    summary.push({width:a.width,reference:a.id,candidate:b.id,group:b.side,frames:pairs.length,
      maya:sum(3)/sum(2),atlas:sum(6)/sum(5),medianAbsWordMs:median(offsets.map(Math.abs)),lastWordMs:offsets.at(-1)});
    for (const row of pairs) frames.push([a.width,a.id,b.id,...row.map(x=>+x.toFixed(2)),otherBins.get(row[1])-refBins.get(row[0])].join(','));
    a.words.forEach(([utterance,word,ms],i)=>words.push([a.width,a.id,b.id,utterance,word,ms,b.words[i][2],+offsets[i].toFixed(2),a.pulseCounts?.[i].count,b.pulseCounts?.[i].count].join(',')));
  }
  for (const rows of [frames,words]) {
    const filename=rows===frames?'frames.csv.gz':'words.csv.gz';
    fs.writeFileSync(path.join(out,filename),gzipSync(rows.join('\n')+'\n'));
  }
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
  for (const width of new Set(summary.map(r=>r.width))) for(const group of ['live','before','current']) {
    const s=summary.filter(r=>r.width===width&&r.group===group);
    if (s.length) console.log(width,group,s.length,'comparisons; median pair',...['medianAbsWordMs','lastWordMs','maya','atlas'].map(k=>median(s.map(r=>r[k])).toFixed(2)));
  }
}

(async()=>{
  const out=process.env.TIMING_DIR;
  assert.ok(out,'Set TIMING_DIR for the captures and per-frame measurements');
  fs.mkdirSync(out,{recursive:true});
  if (process.argv.includes('--summarize')) {
    const runs=fs.readdirSync(out).filter(n=>n.endsWith('.trace.gz')).map(n=>JSON.parse(gunzipSync(fs.readFileSync(path.join(out,n)))));
    assert.equal(new Set(runs.map(r=>r.engine || 'chromium')).size,1,'Use a separate TIMING_DIR for each browser engine');
    summarize(runs,out);return;
  }
  const browser=await launchBrowser();
  const engine=browser.browserType().name();
  try {
    const width=+(process.env.WIDTH||390);
    let stageWidth;
    for (const id of (process.env.CALLS||'live1,current1,live2,current2,live3').split(',')) {
      const side=id.replace(/\d+$/,'');
      assert.ok(['before','live','current'].includes(side));
      assert.ok(side!=='before'||process.env.BASELINE_URL,'Set BASELINE_URL to compare an earlier standalone');
      if(side!=='live' && !stageWidth){
        const sizing=await browser.newPage(mobileOptions(width));
        await sizing.goto(liveURL);
        stageWidth=Math.round((await sizing.locator('#preview .stage__look').first().boundingBox()).width);
        await sizing.close();
      }
      const result=await capture(browser,side,width,stageWidth);
      if(side==='live')stageWidth=result.stageWidth;
      fs.writeFileSync(path.join(out,width+'-'+id+'.trace.gz'),gzipSync(JSON.stringify({...result,id,side,width,engine,version:browser.version()})));
      console.log('Captured',width,id,result.frames.length,'frames and',result.words.length,'word onsets');
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
