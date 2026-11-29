function installPetri({stage,model,render,setAttributes,pause,quiet}) {
  const transitions=[
    [[0],3],[[1],4],[[2],5],[[3,4],6],[[5],7],[[6,7],8]
  ];
  const names=['API to build','UI to build','Docs to write','API ready','UI ready','Docs drafted','Tests pass','Docs approved','Shipped'];
  const q=(part,scope=stage)=>scope.querySelector('[data-part~="ui-pnc__'+part+'"]');
  const all=part=>[...stage.querySelectorAll('[data-part~="ui-pnc__'+part+'"]')];
  let tokens,done,playing,active,elapsed,delay,last,frame,dialog,dot;
  const ready=i=>!done.has(i)&&active!==i&&transitions[i][0].every(p=>tokens[p]>0);
  function update(){
    const count=tokens.reduce((sum,n)=>sum+n,0);
    all('p').forEach((place,i)=>{
      const n=tokens[i],shape=q('shape',place);let dots=q('dots',place);
      place.toggleAttribute('data-full',n>0);place.title=names[i]+' – '+n+(n===1?' token':' tokens');
      if(n&&!dots&&dot){dots=dot.cloneNode(true);shape.append(dots)}if(!n)dots?.remove();
    });
    all('t').forEach((button,i)=>{
      const inputs=transitions[i][0],filled=inputs.filter(p=>tokens[p]>0).length;
      const state=done.has(i)?'done':i===active?'firing':ready(i)?'ready':'blocked';
      setAttributes(button,{'data-state':state});const badge=q('state',button);
      if(badge){setAttributes(badge,{'data-state':state});badge.textContent={done:'Done',firing:'Starting',ready:'Ready',blocked:'Waiting'}[state]}
      const ins=q('ins',button);if(ins)ins.textContent=filled+'/'+inputs.length+(inputs.length===1?' input':' inputs');
      button.ariaLabel=q('title',button).textContent+', '+q('by',button).textContent+' – '+({done:'fired',firing:'firing',ready:'can fire',blocked:'needs inputs'}[state]);
    });
    all('stat').forEach((stat,i)=>{const value=stat.querySelector('b,strong')||q('num',stat);if(value)value.textContent=i===0?count:done.size+'/6';stat.title=i===0?count+' tokens in play':done.size+' of 6 steps fired'});
    const play=stage.querySelector('button[aria-label="Pause"],button[aria-label="Play"]');if(play){play.ariaLabel=playing?'Pause':'Play';play.title=play.ariaLabel;}
  }
  function fire(i){if(!ready(i)||active!==null)return;active=i;elapsed=0;update()}
  function tick(now){
    const dt=last&&!document.hidden?Math.min(80,now-last):0;last=now;
    if(active!==null&&(playing||!delay)){
      elapsed+=dt;const arc=q('progress-arc',all('t')[active]);
      if(arc)arc.style.strokeDashoffset=String(28.3*(1-Math.min(1,elapsed/850)));
      if(elapsed>=850){
        const [ins,out]=transitions[active];ins.forEach(p=>tokens[p]--);tokens[out]++;done.add(active);
        const sr=q('sr');if(sr)sr.textContent=q('title',all('t')[active]).textContent+' fired';active=null;delay=760;update();
        if(done.size===transitions.length){playing=false;update()}
      }
    } else if(playing){delay-=dt;if(delay<=0){const i=transitions.findIndex((_,i)=>ready(i));if(i>=0)fire(i)}}
    frame=requestAnimationFrame(tick);
  }
  function close(){dialog?.remove();dialog=null}
  function inspect(button,i){
    close();const box=document.createElement('div');box.setAttribute('role','dialog');box.dataset.proInspector='';box.ariaLabel=q('title',button).textContent;
    const heading=document.createElement('strong');heading.textContent=box.ariaLabel;
    const text=document.createElement('p');text.textContent=transitions[i][0].map(n=>names[n]).join(' + ')+' → '+names[transitions[i][1]];
    const control=document.createElement('button');control.textContent='Fire';control.disabled=!ready(i)||active!==null;control.onclick=()=>{delay=0;fire(i);close();button.focus()};
    const dismiss=document.createElement('button');dismiss.textContent='Close';dismiss.onclick=()=>{close();button.focus()};
    box.append(heading,text,control,dismiss);stage.append(box);dialog=box;const rect=button.getBoundingClientRect();
    box.style.left=Math.max(4,Math.min(rect.left,innerWidth-box.offsetWidth-4))+'px';box.style.top=Math.max(4,Math.min(rect.bottom+5,innerHeight-box.offsetHeight-4))+'px';dismiss.focus();
  }
  const scale = new ResizeObserver(() => requestAnimationFrame(() => {
    const frame = q('frame'), graph = q('stage');
    if (graph && frame.clientWidth) graph.style.zoom = Math.max(.62, Math.min(1,(frame.clientWidth - 2) / graph.offsetWidth));
  }));
  function start(){cancelAnimationFrame(frame);close();pause();render(model.initial);scale.disconnect();scale.observe(q('frame'));dot=q('dots')?.cloneNode(true);tokens=[1,1,1,0,0,0,0,0,0];done=new Set();playing=true;active=null;last=0;delay=1000;update();frame=requestAnimationFrame(tick)}
  return {mounted:start,click(e){
    if(dialog?.contains(e.target))return true;
    const b=e.target.closest('button');if(!b){close();return true}
    if(/reset/i.test(b.ariaLabel||b.title)){start();return true}
    if(/^pause$|^play$/i.test(b.ariaLabel||b.title)){playing=!playing;if(!playing&&active!==null)delay=1;update();return true}
    const i=all('t').indexOf(b);if(i>=0){inspect(b,i);return true}
  },keydown(e){if(e.key==='Escape'&&dialog){close();return true}}};
}

function installProControls(api) {
  const {stage,model,part,label,pause,activate,quiet}=api;
  const slug=model.slug;
  if(slug==='inline-diff')return installInlineDiff(api);
  if(slug==='scheduled-runs')return installSchedule(api);
  if(slug==='dropzone')return installDropzone(api);
  if(slug==='flow-builder'&&model.flow)return installFlow(api);
  if(slug==='agent-queue')return installQueue(api);
  if(slug==='response-stream')return installStream(api);
  if(slug==='petri-net')return installPetri(api);
  if(slug==='critical-path')return installCriticalPath(api);
  if(slug==='agent-finder'&&model.finder)return installFinder(api);
  if(slug==='stepper-form')return installStepper(api);
  if(slug==='data-table')return installTable(api);
  if(slug==='agent-plan')return installPlan(api);
  const elements=(s,node=stage)=>[...node.querySelectorAll(s)];
  const named=(suffix,node=stage)=>node.querySelector('[data-part$="__'+suffix+'"]');
  const matching=(suffix,node=stage)=>elements('[data-part$="__'+suffix+'"]',node);
  let picked=null, activeOption=0,replyTimer;
  function search(field){
    const queries={
      'agent-finder':'[data-part$="__icon"],[role=row]',
      'agent-flame-graph':'[data-part$="__block"]',
      'tool-calls-network':'[data-part$="__row"]',
      'prompt-library':'[data-part$="__option"]',
      'integration-picker':'[data-part$="__item"]',
      'command-menu':'[data-part$="__item"]',
      'combobox':'[role=option]',
      'model-picker':'[role=option]',
      'memory-panel':'[data-part$="__item"]'
    };
    const selector=queries[slug];if(!selector)return;
    const q=field.value.trim().toLocaleLowerCase();
    for(const row of elements(selector)){
      const hit=(row.textContent+' '+(row.ariaLabel||'')).toLocaleLowerCase().includes(q);
      if(slug==='agent-flame-graph'){row.style.opacity=hit?'':'0.2';continue}
      row.toggleAttribute('data-filtered-out',!hit);
    }
    activeOption=0;
  }
  function fillPrompt(field){
    const inputs=elements('input[data-var]'),index=inputs.indexOf(field);if(index<0)return;
    const preview=named('preview');
    const variable=matching('glue',preview)[index]?.firstElementChild;
    if(variable)variable.textContent=field.value||'{'+field.dataset.var+'}';
    field.parentElement.toggleAttribute('data-filled',!!field.value.trim());
    field.style.width=Math.max(2,(field.value||field.placeholder).length)+'ch';
    const count=named('count');if(count)count.textContent=inputs.filter(i=>i.value.trim()).length+' of '+inputs.length+' filled';
  }
  function sendText(field){
    const text=field?.value.trim();if(!text)return false;
    pause();let list,row,body;
    if(slug==='chat-composer'){
      field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));
      const status=named('sr-only');if(status)status.textContent='Message sent.';field.focus();return true;
    }
    if(slug==='writing-assistant'&&model.messages?.user!=null){
      const content=named('content');if(!content)return false;
      const fresh=named('new');if(fresh){fresh.tabIndex=0;Object.assign(fresh.style,{opacity:'1',visibility:'visible',pointerEvents:'auto',zIndex:'1'})}
      list=named('messages',content);
      if(!list){content.replaceChildren();list=api.insert(model.messages.list,content);list.setAttribute('role','log')}
      row=api.insert(model.messages.user,list);row.textContent=text;
      if(model.messages.reply!=null){
        const reply=api.insert(model.messages.reply,list),answer=reply.textContent;reply.textContent='';
        const start=performance.now();function stream(now){
          if(!reply.isConnected)return;const i=quiet.matches?answer.length:Math.floor((now-start)/15);
          reply.textContent=answer.slice(0,i);if(i<answer.length)replyTimer=requestAnimationFrame(stream);
        }
        replyTimer=requestAnimationFrame(stream);
      }
    } else if(slug==='agent-steering'){
      list=named('plan');row=named('step',list)?.cloneNode(true);body=row&&named('step-title',row);
      if(row&&body){body.textContent=text;const time=named('step-time',row);if(time)time.textContent='Queued';list.append(row)}
    } else if(slug==='comments-panel'){
      list=named('list');row=model.messages?.user!=null?api.insert(model.messages.user,list):named('item',list)?.cloneNode(true);if(!row)return false;
      named('time',row).textContent='Just now';named('text',row).textContent=text;list.prepend(row);
      const n=named('count');if(n)n.textContent=matching('item',list).length;
    } else if(slug==='collaboration-stream'){
      list=named('stream');row=model.messages?.user!=null?api.insert(model.messages.user,list):named('msg',list)?.cloneNode(true);
      if(row){const from=named('from',row),msg=named('text',row)||named('msg-text',row);if(from&&model.messages?.user==null)from.textContent='You';if(msg)msg.textContent=text;else row.textContent=text;list.append(row);if(model.messages?.reply!=null)setTimeout(()=>{if(list.isConnected)api.insert(model.messages.reply,list)},650)}
    } else if(['writing-assistant','run-controls','chat-composer'].includes(slug)){
      const container=field.closest('form')||field.parentElement;
      const host=container.closest('[data-part$="__card"]')||container.parentElement;
      list=host.querySelector('[data-local-messages]');if(!list){list=document.createElement('div');list.dataset.localMessages='';list.setAttribute('role','log');host.insertBefore(list,host.firstChild)}
      row=document.createElement('p');row.textContent=text;list.append(row);
      if(slug==='writing-assistant'){const welcome=named('welcome');if(welcome)welcome.hidden=true}
    } else return false;
    if(!row)return false;
    field.value='';field.focus();if(!quiet.matches)row.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180});return true;
  }
  function range(e,delta){
    const sliders=elements('[role=slider]'),side=e.dataset.side||'move';
    if(slug==='run-window'&&sliders.length>=3){
      const [block,left,right]=sliders;
      let a=Number(left.getAttribute('aria-valuenow')),b=Number(right.getAttribute('aria-valuenow'));
      const lo=Number(left.getAttribute('aria-valuemin')),hi=Number(right.getAttribute('aria-valuemax'));
      if(side==='start')a=Math.max(lo,Math.min(b-10,a+delta));
      else if(side==='end')b=Math.max(a+10,Math.min(hi,b+delta));
      else {delta=Math.max(lo-a,Math.min(hi-b,delta));a+=delta;b+=delta}
      const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
      block.style.left=(a-lo)/(hi-lo)*100+'%';block.style.width=(b-a)/(hi-lo)*100+'%';
      [block,left,right].forEach((el,i)=>{const v=i===2?b:a;el.setAttribute('aria-valuenow',v);el.setAttribute('aria-valuetext',fmt(v))});
      block.setAttribute('aria-label','Move the window, '+fmt(a)+' to '+fmt(b));left.setAttribute('aria-valuemax',b-10);right.setAttribute('aria-valuemin',a+10);
      const times=matching('time');if(times.length>=4){times[1].textContent=fmt(a);times[2].textContent=fmt(b)}
      const len=named('len');if(len)len.textContent=Math.floor((b-a)/60)+'h '+String((b-a)%60).padStart(2,'0')+'m';
      return true;
    }
    const lo=Number(e.getAttribute('aria-valuemin')),hi=Number(e.getAttribute('aria-valuemax'));
    if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo)return false;
    const value=Math.max(lo,Math.min(hi,Number(e.getAttribute('aria-valuenow'))+delta));
    e.setAttribute('aria-valuenow',value);e.style.left=100*(value-lo)/(hi-lo)+'%';return true;
  }
  function assign(task,agent){
    if(!task||!agent)return;pause();
    const title=named('task-title',task)?.textContent||task.textContent;
    const list=named('queue',agent);if(!list)return;
    let chip=named('chip-slot')?.cloneNode(true);if(chip){const t=named('chip-title',chip)||chip;t.textContent=title}else{chip=document.createElement('li');chip.textContent=title}
    list.append(chip);const slot=task.closest('[data-part$="__task-slot"]')||task;slot.remove();picked=null;
    const count=named('count');if(count)count.textContent=matching('task').length;
    if(!quiet.matches)chip.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],{duration:240});
  }
  if(slug==='delegate-board'){
    stage.addEventListener('dragstart',e=>{const task=e.target.closest('[data-task-id]');if(task){picked=task;e.dataTransfer.setData('text/plain',task.dataset.taskId)}});
    stage.addEventListener('dragover',e=>{if(picked)e.preventDefault()});
    stage.addEventListener('drop',e=>{if(picked){e.preventDefault();assign(picked,e.target.closest('[data-agent]'))}});
  }
  return {
    input(e){const f=e.target;if(!f.matches('input,textarea'))return;pause();
      if(f.dataset.var){fillPrompt(f);return}
      if(/search|filter|reviewer/i.test((f.placeholder||'')+' '+(f.ariaLabel||''))||f.getAttribute('role')==='combobox')search(f);
      if(f.matches('textarea')||slug==='comments-panel'){const send=named('send');if(send)send.disabled=!f.value.trim()}
    },
    click(e){const b=e.target.closest('button,[role=button]');
      if(slug==='handoff-relay'&&b){
        const action=label(b).trim();
        if(action==='Restart'){api.reset();return true}
        if(['Pause','Resume','Start'].includes(action)){
          const stop=action==='Pause';pause(stop,true);b.textContent=stop?'Resume':'Pause';
          const status=named('status');if(status&&stop)status.textContent='Paused at '+Math.floor(api.time()/1000)+'s';
          return true;
        }
      }
      if(slug==='writing-assistant'&&b&&/new chat/i.test(label(b))){cancelAnimationFrame(replyTimer);api.reset();return true}
      if(slug==='delegate-board'){const task=e.target.closest('[data-task-id]'),agent=e.target.closest('[data-agent]');if(task){picked=task;return true}if(agent&&picked){assign(picked,agent);return true}}
      if(b&&(/send|queue for the next step/i.test(b.ariaLabel||'')||part(b).endsWith('__send'))&&sendText(stage.querySelector('textarea')||stage.querySelector('input[placeholder*="comment"]')))return true;
      if(slug==='prompt-library'&&b&&/copy/i.test(label(b))){navigator.clipboard?.writeText(named('preview')?.textContent||'').catch(()=>{});}
    },
    keydown(e){const field=e.target,slider=field.closest('[role=slider]');
      if(slider&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();pause();return range(slider,(e.key==='Home'?-1e6:e.key==='End'?1e6:e.key==='ArrowLeft'?-1:1)*(slug==='run-window'?5:e.shiftKey?10:1))}
      if(field.matches('input,textarea')){
        if(field.getAttribute('role')==='combobox'&&['ArrowDown','ArrowUp','Enter'].includes(e.key)){
          const opts=elements('[role=option],[data-part$="__item"]').filter(o=>!o.hasAttribute('data-filtered-out')&&o.getClientRects().length);
          if(opts.length){e.preventDefault();if(e.key==='Enter'){opts[activeOption%opts.length].click();return true}activeOption=(activeOption+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;opts.forEach((o,i)=>o.toggleAttribute('data-active',i===activeOption));opts[activeOption].scrollIntoView({block:'nearest'});return true}
        }
        if(e.key==='Enter'&&!e.shiftKey&&sendText(field)){e.preventDefault();return true}
        return false;
      }
      if(slug==='delegate-board'&&picked&&/^\d$/.test(e.key)){const agent=elements('[data-agent]')[Number(e.key)-1];if(agent){assign(picked,agent);return true}}
      if((e.key==='Enter'||e.key===' ')&&field.matches('[role=button],[role=treeitem],[role=option]')&&!field.matches('button')){e.preventDefault();field.click();return true}
    },
    pointerdown(e){const slider=e.target.closest('[role=slider]');
      if(slug==='delegate-board'){const task=e.target.closest('[data-task-id]');if(task){task.draggable=true;picked=task}}
      if(slider){pause();slider.focus();const track=named('track')||slider.parentElement;
        const total=slug==='run-window'?180:Number(slider.getAttribute('aria-valuemax'))-Number(slider.getAttribute('aria-valuemin'));if(!total)return;
        let x=e.clientX;const width=track.getBoundingClientRect().width||1;const step=slug==='run-window'?5:1;
        const move=evt=>{const n=Math.round((evt.clientX-x)*total/width/step)*step;if(n){range(slider,n);x+=n*width/total}};
        window.addEventListener('pointermove',move);window.addEventListener('pointerup',()=>window.removeEventListener('pointermove',move),{once:true});
      }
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
