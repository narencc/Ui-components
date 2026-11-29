// Component parts keep their captured theme styles. Controllers own all mutable state.
function componentParts(api, prefix) {
  const selector = name => '[data-part~="'+prefix+'__'+name+'"]';
  const one = (name, parent = api.stage) => parent.querySelector(selector(name));
  const all = (name, parent = api.stage) => [...parent.querySelectorAll(selector(name))];
  function radio(buttons, current) {
    for (const button of buttons) {
      api.setAttributes(button, {'aria-checked':String(button === current), tabindex:button === current ? '0' : '-1'});
    }
  }
  function enter(node) {
    if (!node || api.quiet.matches) return;
    // A component's own entrance curve takes precedence over the fallback.
    if (node.getAnimations().some(a => a instanceof CSSAnimation)) return;
    node.animate([{opacity:0, translate:'0 4px'}, {opacity:1, translate:'0 0'}], {duration:180, easing:'ease-out'});
  }
  return {one, all, selector, radio, enter};
}

// A simulated support call. Each turn alternates between speech, endpoint detection and a reply.
function installNative(api) {
  const {one,all,selector} = componentParts(api,'ui-vsnc');
  const turns=api.model.native.data, t=api.model.native.templates;
  const phases=['Listening','Listening','Thinking','Speaking'];
  let index, phase, elapsed, callTime, paused, budget, frame, stamp, history, levels, newestBin;
  let showWords, noise, recording, completed, cut, signature, markers, latest;
  const sampleMs=90, sampleWidth=4.5;
  const sum = a => a.reduce((total,n)=>total+n,0);
  const firstWords = (text,count) => text.split(' ').slice(0,count).join(' ');
  function textAfterIcon(el,text) {
    if(!el||el.textContent===text)return;
    for(const node of [...el.childNodes])if(node.nodeType===3)node.remove();
    el.append(text);
  }
  function menu(open,focus=false) {
    const el=one('menu');
    api.setAttributes(el,{hidden:open?null:''});el.style.display=open?'flex':'none';
    api.setAttributes(one('icon'),{'aria-expanded':String(open)});
    if(open&&focus)all('menu-item')[0].focus();
  }
  function metrics(values,measuring) {
    const latency=sum(values), names=all('legend-label').map(n=>n.textContent);
    one('big').querySelector('b').textContent=latency;
    const badge=all('badge').at(-1),gap=budget-latency;
    badge.textContent=measuring?'Measuring':Math.abs(gap)+' ms '+(gap>=0?'under':'over');
    api.setAttributes(badge,{'data-tone':measuring?'muted':gap<0?'red':'green'});
    const range=Math.max(1000,budget*1.25,latency);
    one('budget').style.left=100*budget/range+'%';
    one('bar').ariaLabel=latency+' ms of a '+budget+' ms budget: '+values.map((n,j)=>names[j]+' '+n+' ms').join(', ');
    all('seg').forEach((el,j)=>el.style.width='calc('+100*values[j]/range+'% - 1.6px)');
    all('legend-item').forEach((el,j)=>{el.querySelector('dd').textContent=values[j]+' ms';el.ariaLabel=names[j]+': '+values[j]+' ms, '+Math.round(100*values[j]/Math.max(1,latency))+'% of the wait';});
  }
  function transcript(lines) {
    const words=one('words');words.style.visibility=showWords?'visible':'hidden';
    const key=JSON.stringify(lines);
    if(signature===key)return;
    signature=key;
    const existing=all('line',words);
    lines.forEach(([speaker,text,interrupted,spoken=Infinity],i)=>{
      let line=existing[i];
      const template=speaker==='Maya'?t.lineMaya:t.lineAtlas;
      if(!line||one('speaker',line)?.textContent.trim()!==speaker)line=line?api.replace(line,template):api.insert(template,words);
      const body=one('text',line);
      let phrase=body.querySelector('[data-phrase]');
      if(!phrase){phrase=document.createElement('span');phrase.dataset.phrase='';body.replaceChildren(phrase);}
      const tokens=text.split(' ');
      while(phrase.children.length>tokens.length)phrase.lastElementChild.remove();
      tokens.forEach((token,j)=>{
        const word=phrase.children[j]||api.insert(t.word,phrase);
        word.textContent=token+(j+1<tokens.length?' ':'');
        word.toggleAttribute('data-said',j<spoken);
      });
      const interruption=one('cut',body);
      if(interrupted&&!interruption)api.insert(t.cut,body);
      if(!interrupted)interruption?.remove();
    });
    const lastCompleted=history.at(-1);
    if(lastCompleted){
      const announcement=lastCompleted[0]+': '+lastCompleted[1];
      if(one('sr').textContent!==announcement)one('sr').textContent=announcement;
    }
  }
  // Loudness history already on screen when the call opens, in thousandths of full scale.
  const openingAudio=[
    {lane:0, first:-80, levels:[516,80,779,719,317,80,797,517,523,80,701,327,657,80,508,553,698,80,337,707,686,80,574,759]},
    {lane:1, first:-48, levels:[840,100,353,760,798,100,562,847,652,100,737,813,445,100,828,668,367,100,805,450,536,100,667,384,646,100,448,577,731,100,399,688,727,100,611,702,619,100]}
  ];
  function resetWave(){
    levels=new Array(256);
    newestBin=0;
    for(const clip of openingAudio){
      clip.levels.forEach((amplitude,i)=>{
        const bin=clip.first+i;
        const amplitudes=[0,0];
        amplitudes[clip.lane]=amplitude/1000;
        levels[(bin+levels.length)%levels.length]={bin,amplitudes};
      });
    }
  }
  const inputLevels=[0,0];
  const pulseMs=45;
  let sequence, timer, remainingWait, scheduledAt, sliceMs, overlap, spoken, needsDraw, shownSecond;
  let pausedAt, pausedDuration;
  function utteranceWords() {
    const turn=turns[index];
    if(phase===1)return turn.question.split(' ').length;
    // Maya takes over during the second answer, after Atlas's nineteenth word.
    return Math.min(turn.answer.split(' ').length,index===2?19:Infinity);
  }
  function* phaseAudio() {
    inputLevels.fill(0);
    overlap=false;
    spoken=0;
    needsDraw=true;
    if(phase===0){yield 700;return;}
    if(phase===2){
      const latency=turns[index].latencies;
      yield sum(latency)-latency[0];
      return;
    }
    const lane=phase===1?0:1;
    const voicedMs=lane===0?300:260;
    for(let word=0;word<utteranceWords();word++){
      const onset=speechTime();
      spoken=word+1;
      needsDraw=true;
      // A delayed mobile timer can leave fewer pulses inside a spoken word.
      while(speechTime()-onset<voicedMs){
        // The clock can tick between admitting a pulse and computing its amplitude.
        const angle=(speechTime()-onset)/95 + (word+3*lane)*1.7;
        const strength=.62*(.6+.4*Math.random());
        const loudness=.3+strength*Math.abs(Math.sin(angle));
        inputLevels[lane]=Math.min(1,loudness*(lane===0?1:1.15));
        yield pulseMs;
      }
      inputLevels[lane]=.08;
      yield lane===0?40:30;
    }
    inputLevels[lane]=0;
    if(phase===1)yield turns[index].latencies[0];
    else if(index===2){
      overlap=true;
      needsDraw=true;
      for(let pulse=0;pulse<6;pulse++){
        inputLevels[0]=.28+.08*pulse;
        inputLevels[1]=Math.max(0,.41-.09*pulse);
        yield pulseMs;
      }
    }else if(index===turns.length-1)yield 900;
  }
  function scheduleInput(){
    // Short waits keep the speech envelope on its own clock between canvas paints.
    sliceMs=Math.min(40,remainingWait);
    scheduledAt=performance.now();
    timer=setTimeout(()=>{
      if(!api.stage.isConnected||paused||completed)return;
      remainingWait-=sliceMs;
      if(remainingWait>0)scheduleInput();
      else nextInput();
    },sliceMs);
  }
  function nextInput(){
    const step=sequence.next();
    if(step.done){
      syncTime();
      advance();
      if(completed){inputLevels.fill(0);draw();return;}
      beginPhase();
    }else{
      remainingWait=step.value;
      scheduleInput();
      // Publish the word on its audio event; arm the next pulse before updating the DOM.
      if(needsDraw)draw();
    }
  }
  function beginPhase(){
    clearTimeout(timer);
    sequence=phaseAudio();
    nextInput();
  }
  function sampleThrough(lastBin){
    while(newestBin<lastBin){
      const previous=levels[newestBin%levels.length];
      const bin=++newestBin;
      const amplitudes=inputLevels.map((input,channel)=>
        .3*(previous?.amplitudes[channel]||0)+.7*input);
      levels[bin%levels.length]={bin,amplitudes,bornAt:callTime};
    }
  }
  function drawWave(){
    const canvas=one('canvas'),width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const scale=devicePixelRatio||1;
    if(canvas.width!==Math.round(width*scale)||canvas.height!==Math.round(height*scale)){
      canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,width,height);
    const dark=document.documentElement.classList.contains('dark');
    const silence=dark?'rgba(255,255,255,.1)':'rgba(0,0,0,.09)';
    const inks=dark?['rgba(255,255,255,.86)','rgba(77,141,255,.85)']:['rgba(0,0,0,.8)','rgba(0,96,226,.78)'];
    const drift=(callTime/sampleMs-newestBin)*sampleWidth;
    let x=width-sampleWidth-2-drift;
    for(let bin=newestBin;x>=-2;bin--,x-=sampleWidth){
      const sample=levels[(bin%levels.length+levels.length)%levels.length];
      const age=callTime-(sample?.bornAt??bin*sampleMs);
      const growth=1-Math.pow(1-Math.min(1,age/260),3);
      for(let lane=0;lane<2;lane++){
        const center=lane===0?16.5:height-15.5;
        const amplitude=sample?.bin===bin ? sample.amplitudes[lane] : 0;
        const bar=30*amplitude*growth;
        if(bar<2.4){
          ctx.globalAlpha=1;ctx.fillStyle=silence;ctx.fillRect(x,center-1,2,2);
        }else{
          ctx.globalAlpha=(.45+.55*amplitude)*(.4+.6*growth);
          ctx.fillStyle=inks[lane];ctx.beginPath();ctx.roundRect(x,center-bar/2,2,bar,1);ctx.fill();
        }
      }
    }
    ctx.globalAlpha=1;
  }
  function advance() {
    elapsed=0;
    if(phase===0){index++;phase=1;}
    else if(phase<3)phase++;
    else if(index===turns.length-1){completed=true;history.push(['Atlas',turns[index].answer]);}
    else {history.push(['Atlas',firstWords(turns[index].answer,spoken),overlap]);index++;phase=1;}
    if(phase===2){
      history.push(['Maya',turns[index].question]);
      const element=api.insert(t.marker,one('track'));markers.push({element,index,start:callTime});
    }
    if(phase===3&&!completed)markers.at(-1).end=callTime;
  }
  function draw() {
    needsDraw=false;
    shownSecond=Math.floor(callTime/1000);
    const turn=turns[index];
    const state=completed?'Ended':paused?'Paused':overlap?'Listening':phases[phase];
    const status=all('badge')[0];
    status.textContent=state;
    api.setAttributes(status,{'data-tone':state==='Listening'?'green':state==='Speaking'?'blue':state==='Thinking'?'amber':'muted'});
    const root=api.stage.querySelector('[data-part="ui-vsnc"]');root.dataset.status=state.toLowerCase();
    one('turn').textContent='Turn '+(5+index);
    let lines;
    if(phase===0)lines=[['Maya',turn.question],['Atlas',turn.answer]];
    else if(phase===3||completed)lines=[['Maya',turn.question],['Atlas',firstWords(turn.answer,spoken+(overlap||cut?0:6)),overlap||cut,spoken]];
    else lines=[history.filter(line=>line[0]==='Atlas').at(-1)||['Atlas',turns[0].answer],['Maya',phase===1?firstWords(turn.question,spoken):turn.question]];
    transcript(lines);
    const values=turns[(phase===1||phase===2)?Math.max(0,index-1):index].latencies;
    
    metrics(values,phase===2&&!completed);
    if(phase===2&&!completed)one('big').querySelector('b').textContent=Math.round(elapsed);
    const [pause,barge]=all('btn');
    if(pause){if(pause.textContent.trim()!==(paused?'Resume':'Pause'))textAfterIcon(pause,paused?'Resume':'Pause');pause.setAttribute('aria-pressed',String(paused));}
    if(barge)barge.disabled=paused||completed;
    if(one('actions'))one('actions').style.display=completed?'none':'';
    if(completed&&!one('stats').querySelector('[data-ended]')){const el=api.insert(t.ended,one('stats'));el.dataset.ended='';one('stats').prepend(el);}
    const stats=all('stat').filter(n=>!n.hasAttribute('data-ended')), seconds=96+Math.floor(callTime/1000);
    textAfterIcon(stats[0],String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'));
    textAfterIcon(stats[1],(5+index)+' turns');textAfterIcon(stats[2],'P50 '+([630,625,630,625,625][phase===1||phase===2?Math.max(0,index-1):index])+' ms');

  }
  function drawMarkers(){
    const width=one('canvas').clientWidth;
    for(const marker of [...markers]){
      const {element,index:turnIndex,start,end}=marker,values=turns[turnIndex].latencies;
      const ms=end===undefined?Math.round(callTime-start):sum(values);
      // Center the bracket between the silent samples, including the waveform's trailing padding.
      const midpoint=(start+(end??callTime))/2;
      const center=width-(2+(callTime-midpoint)/sampleMs)*sampleWidth;
      const gapWidth=Math.max(0,(midpoint-start)*2*sampleWidth/sampleMs);
      const leftEdge=center-gapWidth/2;
      if(leftEdge < -width*.6){element.remove();markers=markers.filter(m=>m!==marker);continue;}
      const tag=one('tag',element);
      const label=element.firstElementChild;
      label.textContent=ms+' ms';
      // Keep the emerging label inside the track and fade it with the older samples.
      const x=Math.min(width-element.offsetWidth/2-2,center-Math.min(0,leftEdge)/2);
      const opacity=Math.max(0,Math.min(1,(leftEdge+2)/(width*.2)));
      Object.assign(element.style,{top:'50%',right:'auto',left:x+'px',translate:'-50% -50%',
        opacity:String(opacity),visibility:opacity?'visible':'hidden'});
      element.toggleAttribute('data-over',ms>budget);
      if(end===undefined){element.tabIndex=-1;element.removeAttribute('aria-label');tag.hidden=true;continue;}
      if(!element.dataset.measured){tag.hidden=false;element.tabIndex=0;
        const parts=all('legend-label').map((el,i)=>[el.textContent,Math.round(values[i]/ms*100),i]).sort((a,b)=>b[1]-a[1]);
        element.ariaLabel='Answered in '+ms+' ms – '+parts.map(([name,share])=>name+' '+share+'%').join(', ');
        one('tag-head',tag).querySelector('b').textContent=ms+' ms';
        all('part',tag).forEach((row,i)=>{
          const [name,share,j]=parts[i];one('part-label',row).textContent=name;one('part-pct',row).textContent=share+'%';
          row.firstElementChild.style.backgroundColor=getComputedStyle(all('seg')[j]).backgroundColor;
        });
        element.dataset.measured='true';
      }
    }
  }
  // Keep the word cutoff on its own monotonic clock, independent of canvas paints.
  function speechTime(){
    return performance.now()-pausedDuration;
  }
  function syncTime(){
    const now=performance.now();
    if(!paused&&!completed){
      const delta=Math.max(0,now-stamp);
      callTime+=delta;
      elapsed+=delta;
    }
    stamp=now;
  }
  function tick() {
    if(!api.stage.isConnected)return;
    syncTime();
    sampleThrough(Math.floor(callTime/sampleMs));
    const now=stamp;
    drawWave();drawMarkers();
    if(shownSecond!==Math.floor(callTime/1000)||(!paused&&phase===2&&now-latest>32)){
      draw();latest=now;
    }
    if(!completed)frame=requestAnimationFrame(tick);
  }
  function highlightLatency(event) {
    const items=all('legend-item');
    const selected=event.target.closest(selector('legend-item'));
    const index=items.indexOf(selected);
    [items,all('seg')].forEach(group=>group.forEach((item,i)=>item.toggleAttribute('data-dim',index>=0&&i!==index)));
    items.forEach((item,i)=>item.toggleAttribute('data-hot',i===index));
  }
  function toggleOption(el) {
    const items=all('menu-item'), i=items.indexOf(el);
    if(i<3){
      const value=el.getAttribute('aria-checked')!=='true';api.setAttributes(el,{'aria-checked':String(value)});
      if(i===0)showWords=value;else if(i===1)noise=value;else recording=value;
    }else if(i<6){
      budget=[600,800,1000][i-3];
      items.slice(3,6).forEach(item=>api.setAttributes(item,{'aria-checked':String(item===el)}));
    }else{
      const lines=[...history,...all('line').slice(-1).map(line=>[one('speaker',line).textContent.trim(),one('text',line).textContent])];
      if(i===6)navigator.clipboard?.writeText(lines.map(([who,msg])=>who+': '+msg).join('\n')).catch(()=>{});
      else el.dispatchEvent(new CustomEvent('recordingdownload',{bubbles:true,detail:{recording,elapsed:callTime,transcript:lines}}));
      menu(false);
    }
    draw();
  }
  api.stage.addEventListener('focusout',e=>highlightLatency({target:e.relatedTarget||api.stage}));
  return {
    pointerover(event){
      const item=event.target.closest(selector('legend-item'))||document.activeElement?.closest(selector('legend-item'));
      highlightLatency({target:item||event.target});
    },
    mounted(){
      api.stage.onpointerleave=()=>highlightLatency({target:document.activeElement||api.stage});
      cancelAnimationFrame(frame);clearTimeout(timer);
      index=phase=elapsed=callTime=latest=pausedDuration=0;
      paused=completed=recording=cut=false;
      budget=800;showWords=noise=true;
      history=[['Maya',turns[0].question],['Atlas',turns[0].answer]];
      signature=null;markers=[];
      resetWave();menu(false);draw();drawWave();
      stamp=performance.now();
      beginPhase();frame=requestAnimationFrame(tick);
    },
    click(e){
      const b=e.target.closest('button');
      if(b===one('icon')){menu(one('menu').hidden,true);return true;}
      if(b&&all('menu-item').includes(b)){toggleOption(b);return true;}
      if(!e.target.closest(selector('settings')))menu(false);
      const [pause,barge]=all('btn');
      if(b&&b===pause){
        syncTime();
        paused=!paused;
        if(paused){
          pausedAt=stamp;
          clearTimeout(timer);
          remainingWait-=Math.min(sliceMs,Math.max(0,performance.now()-scheduledAt));
        }else{
          pausedDuration+=stamp-pausedAt;
          scheduleInput();
        }
        draw();
      }
      else if(b&&b===barge&&!paused&&!completed){
        clearTimeout(timer);syncTime();
        if(phase===3){history.push(['Atlas',firstWords(turns[index].answer,spoken),true]);if(index<turns.length-1){index++;phase=1;elapsed=0;}else{cut=completed=true;}}
        else advance();
        if(!completed)beginPhase();
        draw();
      }else if(b&&b.matches(selector('pause-label'))){b.focus();}
      else return;return true;
    },
    keydown(e){
      if(one('menu').hidden)return;
      if(e.key==='Escape'){menu(false);one('icon').focus();}
      else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){const a=all('menu-item'),i=a.indexOf(document.activeElement);a[e.key==='Home'?0:e.key==='End'?a.length-1:(i+(e.key==='ArrowDown'?1:-1)+a.length)%a.length].focus();}
      else return;e.preventDefault();return true;
    }
  };
}

// Local preview runtime. The DOM stays mounted while individual controls, rows and paths change.
(() => {
  'use strict';
  const model = JSON.parse(document.getElementById('pro-model').textContent);
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const quiet = matchMedia('(prefers-reduced-motion:reduce)');
  const theme = (new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme) === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const svg = 'http://www.w3.org/2000/svg';
  const nsTags = new Set('svg path g rect line polyline polygon ellipse circle defs mask pattern stop linearGradient radialGradient clipPath text tspan use marker animate animateTransform'.split(' '));
  const select = 'button:not(:disabled),a[href^="#"],input:not([type=hidden]):not([type=file]),textarea,select,summary,[role=button],[role=radio],[role=treeitem],[role=tab],[role=option],[role=menuitem],[role=checkbox],[role=switch],[role=slider],[tabindex]:not([tabindex="-1"]),[draggable=true]';
  const part = e => e?.getAttribute?.('data-part') || '';
  const label = e => (e?.getAttribute?.('aria-label') || e?.title || e?.placeholder || e?.innerText || e?.textContent || '').trim().replace(/\s+/g,' ').slice(0,95);
  const normalized = s => s.toLowerCase().replace(/\d+(?:[.,:]\d+)*/g,'#');
  const root = () => stage.firstElementChild;
  const at = (path, base=root()) => path.reduce((n,i)=>n?.childNodes[i],base);
  const attrMap = model.dictionary || [];
  function unpack(encoded) {
    if (typeof encoded === 'number') return attrMap[encoded];
    return encoded;
  }
  const palettes = new Map();
  function palette() {
    const layout = compact.matches ? 'mobile' : 'base';
    if (palettes.has(layout)) return palettes.get(layout);
    const groups = new Map();
    for (const [key, rows] of Object.entries(model.palette[theme])) {
      groups.set(key,rows);
    }
    // Prefer the exact compact/desktop geometry for nodes already in the opening view.
    const template = document.getElementById(layout+'-'+theme);
    for (const e of template.content.querySelectorAll('*')) {
      const key = e.localName+'|'+part(e)+'|'+part(e.parentElement).split(' ')[0];
      const rows=groups.get(key)||[];
      const flags=visualFlags(e);
      groups.set(key,[[flags,e.className?.baseVal??e.className],...rows.filter(r=>r[0]!==flags)]);
    }
    palettes.set(layout,groups);
    return groups;
  }
  function visualFlags(e) {
    const pairs=[];
    for(const a of e.attributes)if(/^(data-(?!part)|aria-(checked|selected|expanded|pressed|current|disabled|invalid)|disabled$|hidden$|inert$|type$|role$|fill$|stroke$)/.test(a.name))pairs.push(a.name+'='+a.value);
    let ancestor=e.parentElement;
    for(let i=0;i<6&&ancestor&&ancestor!==stage;i++,ancestor=ancestor.parentElement){
      const group=part(ancestor).split(' ')[0];if(!group)continue;
      for(const key of ['data-open','data-state','data-mode','data-view','data-side','data-status','aria-expanded','aria-selected','aria-checked','inert','hidden']){
        if(ancestor.hasAttribute(key))pairs.push('^'+group+':'+key+'='+ancestor.getAttribute(key));
      }
    }
    return pairs.sort().join('|');
  }
  function restyle(e) {
    if(e.nodeType!==1)return;
    const key=e.localName+'|'+part(e)+'|'+part(e.parentElement).split(' ')[0];
    const rows=palette().get(key)||(!model.extraClasses[key]&&palette().get(e.localName+'|'+part(e)+'|*'));
    if(rows?.length) {
      const flags=visualFlags(e),target=flags.split('|');
      let best=rows[0],score=-Infinity;
      for(const row of rows) {
        if(row[0]===flags){best=row;break}
        const a=row[0].split('|'),n=a.filter(k=>target.includes(k)).length*3-Math.abs(a.length-target.length);
        if(n>score){best=row;score=n}
      }
      if(best[1])e.setAttribute('class',best[1]);
    } else if(model.extraClasses[key]) e.setAttribute('class',model.extraClasses[key]);
  }
  function setAttributes(e,attrs,initial=false) {
    if(e.nodeType!==1)return;
    const oldFlags=visualFlags(e),oldPart=part(e);
    for(const [k,v] of Object.entries(attrs)) {
      if(k==='p'){if(v)e.setAttribute('data-part',v);else e.removeAttribute('data-part');continue}
      if(/^on/i.test(k)||['srcdoc','action','formaction'].includes(k))continue;
      if((k==='href'||k==='xlink:href')&&v&&!v.startsWith('#'))continue;
      if(k==='src'&&v&&model.media[v]){e.setAttribute('src',model.media[v]);continue}
      if(v===null){e.removeAttribute(k);continue}
      if(k==='popover')continue;
      if(k==='value'&&e===document.activeElement&&!initial)continue;
      if(k==='value'&&('value' in e)&&e.type!=='file')e.value=v;
      if(e.getAttribute(k)!==String(v))e.setAttribute(k,v);
    }
    if(!e.getAttribute('class')||oldFlags!==visualFlags(e)||oldPart!==part(e)){
      restyle(e);
      if(!initial&&Object.keys(attrs).some(k=>['data-open','data-mode','data-state','data-view','inert','hidden','aria-expanded','aria-selected'].includes(k))){
        for(const child of e.querySelectorAll('*'))restyle(child);
      }
    }
  }
  function build(data,parent) {
    data=unpack(data);
    if(typeof data==='string')return document.createTextNode(data);
    const [tag,attributes,...children]=data;
    const node=nsTags.has(tag)||parent?.namespaceURI===svg?document.createElementNS(svg,tag):document.createElement(tag);
    parent?.append(node);
    setAttributes(node,attributes,true);
    for(const child of children){const n=build(child,node);if(n.parentNode!==node)node.append(n)}
    return node;
  }
  function encode(n) {
    if(n.nodeType===3)return n.data;
    const attrs={};
    for(const a of n.attributes){if(a.name==='class')continue;attrs[a.name==='data-part'?'p':a.name]=a.value}
    if(n.matches('input:not([type=file]),textarea'))attrs.value=n.value;
    return [n.localName,attrs,...[...n.childNodes].filter(x=>x.nodeType===1||x.nodeType===3).map(encode)];
  }
  const locks = new WeakSet();
  let manual=false,pathHistory=[],lastAction=null,modelTime=0,cue=0,paused=false,startTime=0,frame=0;
  function morph(current,data,parent) {
    data=unpack(data);
    if(current?.nodeType===3&&typeof data==='string'){if(current.data!==data)current.data=data;return current}
    if(current?.nodeType===1&&Array.isArray(data)&&current.localName===data[0]&&part(current)===(data[1].p||'')) {
      const attrs={...data[1]};
      for(const a of current.attributes){const k=a.name==='data-part'?'p':a.name;if(a.name!=='class'&&!(k in attrs))attrs[k]=null}
      setAttributes(current,attrs);
      for(let i=2;i<data.length;i++)morph(current.childNodes[i-2],data[i],current);
      while(current.childNodes.length>data.length-2)current.lastChild.remove();
      return current;
    }
    const n=build(data,parent);
    if(current)current.replaceWith(n);else if(n.parentNode!==parent)parent.append(n);
    return n;
  }
  const motions=new Map();
  const numbers=/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
  function interpolate(node,key,from,to,duration) {
    if(quiet.matches||duration<32||!from||!to||from===to)return;
    if(from.replace(numbers,'#')!==to.replace(numbers,'#'))return;
    const a=(from.match(numbers)||[]).map(Number),b=to.match(numbers)||[];
    if(!a.length||a.length!==b.length||a.length>300)return;
    let byKey=motions.get(node);if(!byKey){byKey=new Map();motions.set(node,byKey)}
    byKey.set(key,{a,b,pattern:to,start:modelTime,duration});
  }
  function animateValues(){
    for(const [node,byKey] of motions){
      if(!node.isConnected||locks.has(node)){motions.delete(node);continue}
      for(const [key,m] of byKey){
        const ratio=Math.min(1,(modelTime-m.start)/m.duration);let i=0;
        const value=ratio>=1?m.pattern:m.pattern.replace(numbers,x=>{
          const start=m.a[i],goal=Number(m.b[i++]);return (start+(goal-start)*ratio).toFixed(x.includes('.')?Math.min(4,x.split('.')[1].length):0);
        });
        if(key==='#text')node.data=value;else node.setAttribute(key,value);
        if(ratio>=1)byKey.delete(key);
      }
      if(!byKey.size)motions.delete(node);
    }
  }
  function apply(operations,user=false,reverse=false,duration=0,transient=false) {
    function protect(node){if(reverse)locks.delete(node);else if(user&&!transient)locks.add(node)}
    const undo=[];
    for(const [path,kind,payload] of operations) {
      const node=at(path);
      if(!node||(!user&&locks.has(node)))continue;
      if(kind==='set') {
        if(user)undo.unshift([path,'set',encode(node)]);
        const prior=node.nodeType===3?node.data:null;
        const next=morph(node,payload,node.parentNode);if(user)protect(next);
        else if(next.nodeType===3)interpolate(next,'#text',prior,next.data,duration);
      } else if(kind==='attrs'&&node.nodeType===1) {
        const previous={};
        for(const k of Object.keys(payload)) previous[k]=node.getAttribute(k==='p'?'data-part':k);
        if(user)undo.unshift([path,'attrs',previous]);
        setAttributes(node,payload);if(user)protect(node);
        else for(const [key,value] of Object.entries(payload))if(/^(d|points|x|y|cx|cy|r|width|height|transform|opacity|stroke-dashoffset)$/.test(key))interpolate(node,key,previous[key],value,duration);
      } else if(kind==='splice'&&node.nodeType===1) {
        const [index,count,added]=payload;
        if(index>node.childNodes.length)continue;
        const removed=Array.from(node.childNodes).slice(index,index+count);
        if(user)undo.unshift([path,'splice',[index,added.length,removed.map(encode)]]);
        const next=node.childNodes[index+count]||null;
        // Reconcile matching children to preserve focus, typed values, and running animations.
        const shared=Math.min(removed.length,added.length);
        for(let i=0;i<shared;i++)morph(removed[i],added[i],node);
        removed.slice(shared).forEach(n=>n.remove());
        for(const val of added.slice(shared)){const n=build(val,node);node.insertBefore(n,next)}
        if(user)protect(node);
      }
    }
    return undo;
  }
  function choose(e,eventType='click') {
    if (!model.rules.length) return null;
    const p=part(e)||e.localName,n=label(e),siblings=[...stage.querySelectorAll(select)].filter(x=>(part(x)||x.localName)===p&&x.getClientRects().length);
    const index=siblings.indexOf(e),check=e.getAttribute('aria-expanded')??e.getAttribute('aria-pressed')??e.getAttribute('aria-checked')??'';
    let result=null,score=-Infinity;
    for(const rule of model.rules){
      if((rule.trigger.event||'click')!==eventType)continue;
      const t=rule.trigger;
      if(t.p!==p)continue;
      const exact=t.n===n,similar=normalized(t.n)===normalized(n);
      if(!exact&&!similar&&(t.i!==index||siblings.length>1&&t.n&&n))continue;
      let v=(exact?100:similar?70:10)+(t.i===index?8:0)+(t.check===check?12:-14);
      for(const [group,key,val] of t.ctx||[]){
        let parent=e;while(parent&&part(parent)!==group)parent=parent.parentElement;
        if(parent)v+=parent.getAttribute(key)===val?7:-18;
      }
      if(rule.guard){
        let matches=0,misses=0;
        for(const [path,key,expected] of rule.guard){
          const node=at(path);
          const actual=key==='text'?node?.textContent:key==='children'?node?.childNodes.length:node?.getAttribute?.(key==='p'?'data-part':key);
          if(actual===expected)matches++;else misses++;
        }
        v+=30*(matches-misses)/rule.guard.length;
      }
      const prior=rule.via||[];
      if(prior.length){v+=prior.every(x=>pathHistory.includes(x))?15:-12}
      if(v>score){result=rule;score=v}
    }
    return result;
  }
  function tick(now) {
    if(!paused&&startTime)modelTime+=Math.min(now-startTime,100);
    startTime=now;
    while(cue<model.events.length&&model.events[cue][0]<=modelTime){
      const [time,changes]=model.events[cue++];
      apply(changes,false,false,Math.min(200,(model.events[cue]?.[0]??time)-time));
    }
    if(model.loop&&!manual&&cue===model.events.length&&modelTime>=model.loop.end){
      apply(model.loop.rewind);motions.clear();modelTime=model.loop.start;cue=model.loop.first;
    }
    animateValues();
    if(cue<model.events.length||motions.size||model.loop&&!manual)frame=requestAnimationFrame(tick);
  }
  function pause(value=true,freezeMotion=false){paused=value;stage.toggleAttribute('data-paused',value&&freezeMotion)}
  const moveSelector='button,[role=row],[role=treeitem],[role=option],[data-item],[data-step]';
  function positions(){
    const map=new Map();
    for(const el of [...stage.querySelectorAll(moveSelector)].slice(0,140)){
      const rect=el.getBoundingClientRect();
      if(rect.width&&rect.height)map.set(part(el)+'|'+label(el),rect);
    }
    return map;
  }
  function moveFrom(old){
    for(const el of [...stage.querySelectorAll(moveSelector)].slice(0,140)){
      const from=old.get(part(el)+'|'+label(el)),current=el.getBoundingClientRect();
      if(!from||!current.width||!current.height)continue;
      const x=from.left-current.left,y=from.top-current.top;
      if(Math.abs(x)+Math.abs(y)>1&&Math.abs(y)<innerHeight)
        el.animate([{translate:x+'px '+y+'px'},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)',composite:'add'});
    }
  }
  function activate(e) {
    if(!stage.contains(e))return false;
    const rule=choose(e);
    if(!rule)return false;
    const name=label(e);
    if(!model.background)pause(true);
    const group=e.closest('[role=radiogroup]');
    if(group&&e.getAttribute('role')==='radio')for(const option of group.querySelectorAll('[role=radio]')){
      setAttributes(option,{'aria-checked':String(option===e)});locks.add(option);
    }
    if(/^(pause|stop)\b/i.test(name))pause(true,true);
    if(/^(resume|play|continue the run)\b/i.test(name))pause(false);
    if(/^(reset|replay|restart)( the (run|demo))?$/i.test(name)){mount();return true}
    const hadFocus=document.activeElement===e;
    if(!/^(pause|resume|play|continue the run)/i.test(name))manual=true;
    const key=rule.trigger.key;
    if(lastAction?.key===key&&e.getAttribute('aria-expanded')==='true'&&rule.trigger.check==='false'){
      apply(lastAction.undo,true,true);lastAction=null;return true;
    }
    const before=quiet.matches?null:positions();
    const undo=apply(rule.ops,true);
    if(before)moveFrom(before);
    pathHistory.push(key);if(pathHistory.length>18)pathHistory.shift();lastAction={key,undo,disclosure:e.hasAttribute('aria-haspopup')||e.hasAttribute('aria-expanded')||!!stage.querySelector('[role=dialog],[role=menu]')};
    if(hadFocus&&!e.isConnected)[...stage.querySelectorAll(select)].find(n=>part(n)===rule.trigger.p&&label(n)===name)?.focus({preventScroll:true});
    return true;
  }
  function mount() {
    cancelAnimationFrame(frame);motions.clear();manual=false;modelTime=0;startTime=0;cue=0;pause(false);pathHistory=[];lastAction=null;
    const tpl=document.getElementById((compact.matches?'mobile':'base')+'-'+theme);
    stage.replaceChildren(tpl.content.cloneNode(true));
    if(!compact.matches)morph(root(),model.initial,stage);
    if(model.events.length)frame=requestAnimationFrame(tick);
    controller.mounted?.();
  }
  const api={stage,model,part,label,root,time:()=>modelTime,activate,pause,reset:mount,quiet,render:data=>morph(root(),data,stage),setAttributes,replace:(node,data)=>morph(node,data,node.parentNode),insert:(data,parent)=>build(data,parent)};
  // Native components can consume an event before the declarative control bindings.
  const controller=model.native ? installNative(api) : installProControls(api);
  stage.addEventListener('click',event=>{
    if(event.defaultPrevented||controller.click?.(event))return;
    const e=event.target.closest(select);if(e)activate(e);
  });
  stage.addEventListener('input',e=>controller.input?.(e));
  stage.addEventListener('keydown',event=>{
    if(controller.keydown?.(event))return;
    const radio=event.target.closest('[role=radio]'),group=radio?.closest('[role=radiogroup]');
    if(group&&['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      const options=[...group.querySelectorAll('[role=radio]:not(:disabled)')],i=options.indexOf(radio);
      const next=event.key==='Home'?0:event.key==='End'?options.length-1:(i+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+options.length)%options.length;
      event.preventDefault();options[next]?.focus();options[next]?.click();return;
    }
    if(['approval-card','permission-request'].includes(model.slug)&&!event.target.matches('input,textarea')){
      const controls=[...stage.querySelectorAll('button')];
      const deny=event.key==='Escape',allow=event.key==='Enter'&&(model.slug==='permission-request'||event.metaKey||event.ctrlKey);
      const decision=(allow||deny)&&controls.find(b=>(deny?/^Deny/:/^(Approve|Allow once|Allow for|Always allow)/).test(label(b)));
      if(decision){event.preventDefault();decision.click();return}
    }
    if(event.key==='Escape'){
      const close=[...stage.querySelectorAll('button')].find(e=>/^(close|dismiss|cancel)$/i.test(label(e))&&e.getClientRects().length);
      if(close){event.preventDefault();close.click()}
      else if(lastAction?.disclosure){apply(lastAction.undo,true,true);lastAction=null}
    }
  });
  stage.addEventListener('pointerdown',e=>controller.pointerdown?.(e));
  let hovered=null,hoverUndo=[];
  const hoverParts = new Set(model.rules.filter(r=>r.trigger.event==='pointerover').map(r=>r.trigger.p));
  function hover(event){
    controller.pointerover?.(event);
    if(!hoverParts.size)return;
    let node=event.target;
    while(node&&node!==stage&&!hoverParts.has(part(node)||node.localName))node=node.parentElement;
    if(node===hovered)return;
    if(hoverUndo.length)apply(hoverUndo,true,true,0,true);
    hoverUndo=[];hovered=node;
    if(node&&node!==stage){const rule=choose(node,'pointerover');if(rule)hoverUndo=apply(rule.ops,true,false,0,true)}
  }
  stage.addEventListener('pointerover',hover);
  stage.addEventListener('focusin',hover);
  stage.addEventListener('pointerleave',()=>{if(hoverUndo.length)apply(hoverUndo,true,true,0,true);hoverUndo=[];hovered=null});
  stage.addEventListener('dblclick',event=>{
    const node=event.target.closest(select);if(!node)return;
    const rule=choose(node,'dblclick');if(rule){pause(true);apply(rule.ops,true);pathHistory.push(rule.trigger.key)}
  });
  let plotActive=null,indexActive=0,plotUndo=[];
  function plotData(e){
    const plot=e.target.closest('[tabindex][aria-label]');if(!plot)return null;
    const series=model.charts?.find(c=>c.part===part(plot)&&c.label===label(plot));
    return series?{plot,series}:null;
  }
  function inspectPlot(data,i) {
    const {plot,series}=data;
    if(plotUndo.length)apply(plotUndo,true,true,0,true);
    plotActive=plot;indexActive=Math.max(0,Math.min(series.frames.length-1,i));
    plotUndo=apply(series.frames[indexActive],true,false,0,true);
  }
  stage.addEventListener('keydown',event=>{
    const data=plotData(event);if(!data||!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();inspectPlot(data,event.key==='Home'?0:event.key==='End'?data.series.frames.length-1:(plotActive===data.plot?indexActive:0)+(event.key==='ArrowRight'?1:-1));
  });
  stage.addEventListener('pointermove',event=>{
    const data=plotData(event);if(!data)return;
    const box=data.plot.getBoundingClientRect(),i=Math.round((event.clientX-box.left)/box.width*(data.series.frames.length-1));
    if(plotActive!==data.plot||indexActive!==i)inspectPlot(data,i);
  });
  compact.addEventListener('change',()=>{
    // Keep edits, selections and elapsed run time when the device rotates.
    if(root()){restyle(root());for(const node of root().querySelectorAll('*'))restyle(node)}
    controller.resize?.();
  });
  document.addEventListener('visibilitychange',()=>{startTime=0});
  mount();
})();
