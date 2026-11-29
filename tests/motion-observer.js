// Browser-side instrument for compare-motion.py. It never runs in a delivered component.
(options => {
  const stage = () => document.querySelector(options.live ? '#preview .stage__look' : 'main');
  const key = el => (el?.getAttribute('data-part') || el?.getAttribute('class') || '').split(/\s+/).find(s => s.includes('__') || s.startsWith('ui-')) || '';
  const controls = 'button,[role=tab],[role=radio],[role=option],[role=switch],[role=treeitem]';
  const label = el => (el?.getAttribute('aria-label') || el?.title || el?.textContent || '').trim().replace(/\s+/g,' ').slice(0,110);
  const candidates = root => Array.from(root.querySelectorAll(controls)).filter(el => {
    const r = el.getBoundingClientRect();
    return !el.disabled && r.width > 3 && r.height > 3 && getComputedStyle(el).visibility !== 'hidden' &&
      !/download|copy|reset|replay|open in new|visit website/i.test(label(el));
  });
  function probe() {
    const pool=candidates(stage());
    return pool.map(el => ({part:key(el), label:label(el), index:pool.filter(n=>key(n)===key(el)).indexOf(el), role:el.getAttribute('role') || el.tagName.toLowerCase()}));
  }
  function observe(action) {
    const marker = document.createElement('canvas');
    marker.width = 64; marker.height = 4;
    marker.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:64px;height:4px;image-rendering:pixelated';
    document.documentElement.append(marker);
    const pen = marker.getContext('2d'), log = {geometry:{}, animations:{}, action:null};
    let start, lastStamp=-1, acted=false, nextSample=0;
    const epochs = [0,160,440,800,1120,1440,2000,3000,4800,6800,7900];
    function mark(el, name) {
      const classes = key(el);
      if (!classes && !options.crew) return '';
      return classes || el.classList?.[0] || name;
    }
    function sample(root, elapsed) {
      const bbox=root.getBoundingClientRect(), positions={};
      for (const el of root.querySelectorAll('[class],[data-part]')) {
        const part=mark(el,'');if(!part||positions[part]||!(el instanceof HTMLElement))continue;
        const r=el.getBoundingClientRect();
        if(r.width>2&&r.height>2)positions[part]=[r.left-bbox.left,r.top-bbox.top,r.width,r.height].map(x=>Math.round(x*10)/10);
      }
      log.geometry[nextSample]=positions;
    }
    function frame(now) {
      const root=stage();if(!root?.firstElementChild){requestAnimationFrame(frame);return;}
      if(start===undefined)start=now;
      const ms=Math.max(0,now-start);
      marker.style.left=options.origin[0]+'px';marker.style.top=options.origin[1]+'px';
      const stamp=Math.round(ms/options.tick);
      if(stamp!==lastStamp){
        lastStamp=stamp;
        // Four sync bits followed by a 12-bit clock, in 4 px cells readable in JPEG.
        if(options.trackStage){
          const r=root.getBoundingClientRect();
          (log.bounds??={})[stamp*options.tick]=[r.x,r.y,r.width,r.height].map(Math.round);
        }
        const word=0xa000|(stamp&0xfff);
        for(let bit=0;bit<16;bit++){pen.fillStyle=(word&(1<<bit))?'white':'black';pen.fillRect(bit*4,0,4,4);}
      }
      if(ms>=1000&&!acted){
        acted=true;let el;
        if(action){
          const pool=candidates(root);
          el=pool.find(e=>label(e)===action.label && (!action.part||key(e)===action.part)) ||
             (action.part&&pool.filter(e=>key(e)===action.part)[action.index||0]) || pool.find(e=>action.label&&label(e)===action.label);
        }
        if(el){log.action={part:key(el),label:label(el),time:ms};el.click();}
      }
      if(nextSample<epochs.length && ms>=epochs[nextSample]){
        sample(root,ms);nextSample++;
      }
      for(const anim of root.getAnimations({subtree:true})){
        const effect=anim.effect, el=effect?.target;if(!el)continue;
        const timing=effect.getTiming(), name=anim.animationName||anim.transitionProperty||'WAAPI',part=mark(el,el.localName);
        const id=[part,name,timing.duration,timing.delay].join('|');
        if(!log.animations[id]){
          const frames=effect.getKeyframes().map(f=>Object.fromEntries(Object.entries(f).filter(([k])=>!['computedOffset','composite'].includes(k))));
          log.animations[id]={part,name,at:Math.round(ms),duration:timing.duration,delay:timing.delay,easing:timing.easing,frames};
        }
      }
      if(ms<options.duration)requestAnimationFrame(frame);
      else {window.motionResult=log;}
    }
    requestAnimationFrame(frame);
  }
  window.motionProbe=probe;
  window.startMotion=observe;
  if(options.auto)document.addEventListener('DOMContentLoaded',()=>observe(options.action),{once:true});
})
