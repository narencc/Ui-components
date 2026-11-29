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
