// A simulated support call. Each turn alternates between speech, endpoint detection and a reply.
function installNative(api) {
  const {one,all,selector} = componentParts(api,'ui-vsnc');
  const turns=api.model.native.data, t=api.model.native.templates;
  const phases=['Listening','Listening','Thinking','Speaking'];
  let index, phase, elapsed, callTime, paused, budget, frame, stamp, history, levels;
  let showWords, noise, recording, completed, cut, signature, markers, latest;
  const sum = a => a.reduce((total,n)=>total+n,0);
  const truncate = (value,frac) => value.split(' ').slice(0,Math.max(1,Math.ceil(value.split(' ').length*Math.min(1,frac)))).join(' ');
  function textAfterIcon(el,text) {
    if(!el)return;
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
    if(lastCompleted)one('sr').textContent=lastCompleted[0]+': '+lastCompleted[1];
  }
  function drawWave() {
    const canvas=one('canvas'), width=canvas.clientWidth||368, height=canvas.clientHeight||84;
    const scale=devicePixelRatio||1;
    if(canvas.width!==Math.round(width*scale)||canvas.height!==Math.round(height*scale)){canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);}
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,width,height);
    const dark=document.documentElement.classList.contains('dark');
    // The window covers the preceding conversation as well as the current turn.
    const spacing=4.5, cadence=90, newest=Math.floor(callTime/cadence);
    const drift=(callTime/cadence-newest)*spacing;
    for(let lane=0;lane<2;lane++){
      for(let n=0;n<Math.ceil(width/spacing)+1;n++){
        const bin=newest-n, sample=levels[(bin%levels.length+levels.length)%levels.length];
        const earlier=bin*cadence, talking=sample?.bin===bin?sample.lane===lane:
          lane===0?earlier < -5200:earlier>=-4700&&earlier < -1100;
        const strength=talking?Math.abs(Math.sin(bin*1.67)*Math.cos(bin*.39))**.55:0;
        const barHeight=talking?3+strength*24:2.3;
        const x=width-1-n*spacing-drift,y=height*(lane?.81:.195);
        ctx.fillStyle=talking&&lane===1?(dark?'#60adff':'#0060e2'):(dark?'#fff':'#000');
        ctx.globalAlpha=talking?.35+strength*.36:noise?.09:.15;
        ctx.beginPath();ctx.roundRect(x-1,y-barHeight/2,2,barHeight,1);ctx.fill();
      }
    }
    ctx.globalAlpha=1;
  }
  function duration(){
    // The four exchanges have different delivery rates and endpoint delays.
    const lengths=[[3240,450,5850],[2880,900,6480],[4320,450,4590],[1260,450,2880]];
    return phase===0?700:lengths[index-1][phase-1];
  }
  function spokenWords(turn,ms){
    const cadence=Math.min(310,(duration()-400)/turn.answer.split(' ').length);
    return Math.max(1,1+Math.floor(ms/cadence));
  }
  function reply(turn){
    const words=turn.answer.split(' ');
    return words.slice(0,7+spokenWords(turn,elapsed)-1).join(' ');
  }
  function advance() {
    elapsed=0;
    if(phase===0){index++;phase=1;}
    else if(phase<3)phase++;
    else if(index===turns.length-1){completed=true;history.push(['Atlas',turns[index].answer]);}
    else {history.push(['Atlas',turns[index].answer]);index++;phase=1;}
    if(phase===2){
      history.push(['Maya',turns[index].question]);
      const element=api.insert(t.marker,one('track'));markers.push({element,index,start:callTime});
    }
    if(phase===3&&!completed)markers.at(-1).end=callTime;
  }
  function draw() {
    const turn=turns[index], limit=duration();
    const state=completed?'Ended':paused?'Paused':phases[phase];
    const status=all('badge')[0];
    status.textContent=state;
    api.setAttributes(status,{'data-tone':state==='Listening'?'green':state==='Speaking'?'blue':state==='Thinking'?'amber':'muted'});
    const root=api.stage.querySelector('[data-part="ui-vsnc"]');root.dataset.status=state.toLowerCase();
    one('turn').textContent='Turn '+(5+index);
    let lines;
    if(phase===0)lines=[['Maya',turn.question],['Atlas',turn.answer]];
    else if(phase===3||completed)lines=[['Maya',turn.question],['Atlas',completed?turn.answer:reply(turn),cut,completed?Infinity:spokenWords(turn,elapsed)]];
    else lines=[history.filter(line=>line[0]==='Atlas').at(-1)||['Atlas',turns[0].answer],['Maya',phase===1?truncate(turn.question,elapsed/limit):turn.question]];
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
    const bin=Math.floor(callTime/90);
    if(!paused&&!completed)levels[bin%levels.length]={bin,lane:phase===1?0:phase===3?1:-1};
    drawWave();
    drawMarkers();
  }
  function drawMarkers(){
    const width=one('canvas').clientWidth;
    for(const marker of [...markers]){
      const {element,index:turnIndex,start,end}=marker,values=turns[turnIndex].latencies;
      const ms=end===undefined?Math.round(callTime-start):sum(values);
      const center=width-(callTime-(start+(end??callTime))/2)*.05;
      if(center < -width*.45){element.remove();markers=markers.filter(m=>m!==marker);continue;}
      const x=Math.max(0,center);
      Object.assign(element.style,{top:'50%',right:'auto',left:x+'px',translate:'-50% -50%'});
      const tag=one('tag',element);
      const label=element.firstElementChild;
      label.textContent=ms+' ms';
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
  function tick(now) {
    const delta=Math.min(250,now-stamp);stamp=now;
    if(!paused&&!completed){elapsed+=delta;callTime+=delta;if(elapsed>=duration())advance();}
    if(completed||now-latest>32){draw();latest=now;}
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
    pointerover:highlightLatency,
    mounted(){
      api.stage.onpointerleave=()=>highlightLatency({target:document.activeElement||api.stage});
      cancelAnimationFrame(frame);index=phase=elapsed=callTime=latest=0;stamp=performance.now();paused=completed=recording=cut=false;budget=800;showWords=noise=true;history=[['Maya',turns[0].question],['Atlas',turns[0].answer]];signature=null;markers=[];levels=new Array(180);menu(false);draw();frame=requestAnimationFrame(tick);
    },
    click(e){
      const b=e.target.closest('button');
      if(b===one('icon')){menu(one('menu').hidden,true);return true;}
      if(b&&all('menu-item').includes(b)){toggleOption(b);return true;}
      if(!e.target.closest(selector('settings')))menu(false);
      const [pause,barge]=all('btn');
      if(b&&b===pause){paused=!paused;draw();}
      else if(b&&b===barge&&!paused&&!completed){
        if(phase===3){history.push(['Atlas',reply(turns[index]),true]);if(index<turns.length-1){index++;phase=1;elapsed=0;}else{cut=completed=true;}}
        else advance();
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
