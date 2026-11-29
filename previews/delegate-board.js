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

function installNative(api) {
  const {one,all,selector}=componentParts(api,'ui-dbc');
  let picked,target,auto,autoTimer,origin,spinner,chipTemplate,manualAuto,drag,ghost,consumeClick;
  const demoTimers=new Set(),minutes=new Map(),icons=new Map();
  const agents=()=>all('agent');
  const slots=()=>[...all('task-slot'),...all('chip-slot')];
  const idOf=button=>button.dataset.taskId||button.dataset.chipId;
  const rate=agent=>parseFloat(one('rate',agent).textContent.slice(1));
  // The opening jobs have already run for four and six minutes respectively.
  const remaining=id=>minutes.get(id)-({scan:4,auth:6}[id]||0);
  const load=agent=>all('chip',agent).reduce((n,chip)=>n+remaining(idOf(chip)),0);
  function cancelDemo(){for(const timer of demoTimers)clearTimeout(timer);demoTimers.clear();}
  function resetPick(){
    picked?.removeAttribute('aria-grabbed');picked?.removeAttribute('data-picked');picked=null;target=0;
    for(const agent of agents()){
      agent.removeAttribute('data-target');one('price',agent)?.remove();updateTag(agent);
    }
  }
  function updateTag(agent,extra=0){
    const total=load(agent)+extra,tag=one('tag',agent);
    const end=new Date(origin+total*60000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
    api.setAttributes(tag,{'data-kind':extra?'preview':total?'busy':'free'});
    tag.textContent=extra?'+'+extra+'m until '+end:total?'Busy until '+end:'Free';
  }
  function aim(index){
    target=(index+agents().length)%agents().length;
    agents().forEach((agent,i)=>{
      agent.toggleAttribute('data-target',i===target);
      one('price',agent)?.remove();updateTag(agent);
      if(i===target&&picked){
        const estimate=minutes.get(idOf(picked)),label=api.insert(['span',{p:'ui-dbc__price'}],one('load',agent));
        one('tag',agent).before(label);
        label.textContent='+$'+(estimate*rate(agent)).toFixed(2);updateTag(agent,estimate);
      }
    });
  }
  function pick(button,index=0){resetPick();picked=button;button.dataset.picked='';button.setAttribute('aria-grabbed','true');aim(index);}
  function refresh(){
    let cost=0;
    for(const agent of agents()){
      const chips=all('chip',agent),total=load(agent);
      one('queue',agent).style.display=chips.length?'flex':'none';
      updateTag(agent);
      for(const [i,chip] of chips.entries()){
        const id=idOf(chip),title=one('chip-title',chip);
        api.setAttributes(chip,{'data-running':i===0?'':null});
        chip.replaceChildren();
        if(i===0)chip.append(spinner.cloneNode(true));
        else if(icons.get(id))chip.append(icons.get(id).cloneNode(true));
        chip.append(title);
      }
      cost+=rate(agent)*total;
    }
    one('spend').textContent='$'+cost.toFixed(2)+' in queues';
    const left=all('task').length;one('count').textContent=left;
    if(!left&&!one('empty'))api.insert(['li',{p:'ui-dbc__empty'},'Everything is handed out'],one('tasks'));
  }
  function assign(task,agent,prepend=false){
    if(!task?.isConnected||!agent)return;
    const previous=task.closest(selector('agent'));
    if(previous===agent){resetPick();return;}
    const id=idOf(task),name=(one('task-title',task)||one('chip-title',task)).textContent;
    const before=new Map(slots().map(slot=>[idOf(slot.querySelector('button')),slot.getBoundingClientRect()]));
    let slot=task.parentElement;
    if(!previous){
      slot=chipTemplate.cloneNode(true);const chip=one('chip',slot);
      chip.dataset.chipId=id;chip.title=name+' · ~'+minutes.get(id)+' min';
      one('chip-title',chip).textContent=name;task.parentElement.remove();
    }
    const queue=one('queue',agent);if(prepend)queue.prepend(slot);else queue.append(slot);
    resetPick();refresh();
    if(!api.quiet.matches)for(const item of slots()){
      const old=before.get(idOf(item.querySelector('button')));if(!old)continue;
      const next=item.getBoundingClientRect();
      const scale=next.width/item.offsetWidth||1,dx=(old.x-next.x)/scale,dy=(old.y-next.y)/scale;
      if(Math.abs(dx)+Math.abs(dy)>1)item.animate([{transform:'translate('+dx+'px,'+dy+'px)',zIndex:3},{transform:'none',zIndex:3}],{duration:480,easing:'cubic-bezier(.32,.72,.24,1)'});
    }
    all('sr').at(-1).textContent=name+' → '+one('name',agent).textContent;
  }
  function toggleAuto(value){
    clearInterval(autoTimer);auto=value;
    api.setAttributes(one('auto'),{'aria-checked':String(auto)});
    one('hint').textContent=auto?'New tasks go to whoever is free first':'Drag a task onto an agent';
    if(!auto)return;
    // Reserve a place for each pending task as soon as Auto is enabled.
    const roster=agents(),available=roster.map(load);
    const assignments=all('task').map(task=>{
      const destination=available.indexOf(Math.min(...available));
      available[destination]+=minutes.get(idOf(task));
      return [task,roster[destination]];
    });
    autoTimer=setInterval(()=>{
      while(assignments.length&&!assignments[0][0].isConnected)assignments.shift();
      if(assignments.length)assign(...assignments.shift());
      if(!assignments.length)clearInterval(autoTimer);
    },920);
  }
  function openingDemo(){
    if(api.quiet.matches)return;
    const later=(time,fn)=>demoTimers.add(setTimeout(fn,time));
    for(const [time,id,destination] of [[1200,'notes',1],[3120,'flaky',2],[5150,'sdk',3]]){
      const find=()=>api.stage.querySelector('[data-task-id="'+id+'"],[data-chip-id="'+id+'"]');
      later(time,()=>{const task=find();if(task&&task.closest(selector('agent'))!==agents()[destination])pick(task,destination);});
      later(time+1100,()=>{const task=find();if(task)assign(task,agents()[destination],id==='sdk');});
    }
    later(7200,()=>{if(!manualAuto)toggleAuto(true);});
    later(13500,api.reset);
  }
  return {
    mounted(){
      cancelDemo();clearInterval(autoTimer);picked=null;manualAuto=false;origin=Date.now();
      minutes.clear();icons.clear();chipTemplate=one('chip-slot').cloneNode(true);spinner=one('spin').cloneNode(true);
      for(const button of [...all('task'),...all('chip')]){
        button.removeAttribute('data-picked');button.removeAttribute('aria-grabbed');
        const id=idOf(button);minutes.set(id,Number((button.title+' '+button.textContent).match(/~(\d+)/)?.[1]||0));
        const icon=one('tools',button);if(icon)icons.set(id,icon.cloneNode(true));button.draggable=false;
      }
      resetPick();toggleAuto(false);refresh();openingDemo();
      drag=null;ghost=null;consumeClick=false;
      api.stage.onpointermove=e=>{
        if(!drag||e.pointerId!==drag.pointer)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!ghost&&Math.hypot(dx,dy)<5)return;
        if(!ghost){
          cancelDemo();pick(drag.button);ghost=drag.button.cloneNode(true);
          for(const attr of ['id','aria-label','aria-grabbed','data-task-id','data-chip-id','data-picked'])ghost.removeAttribute(attr);
          ghost.dataset.part='ui-dbc__ghost';ghost.tabIndex=-1;ghost.ariaHidden='true';ghost.inert=true;
          ghost.style.width=drag.button.offsetWidth+'px';api.stage.append(ghost);
        }
        ghost.style.left=drag.left+dx+'px';ghost.style.top=drag.top+dy+'px';
        const agent=document.elementFromPoint(e.clientX,e.clientY)?.closest(selector('agent'));
        if(!agent){if(picked)resetPick();return;}
        const destination=agents().indexOf(agent);
        if(!picked)pick(drag.button,destination);
        else if(target!==destination)aim(destination);
      };
      api.stage.onpointerup=e=>{
        if(!drag||e.pointerId!==drag.pointer)return;
        if(ghost){
          const agent=document.elementFromPoint(e.clientX,e.clientY)?.closest(selector('agent'));
          ghost.remove();ghost=null;consumeClick=true;
          if(agent)assign(drag.button,agent);else resetPick();
          setTimeout(()=>{consumeClick=false;},0);
        }
        drag=null;
      };
      api.stage.onpointercancel=()=>{ghost?.remove();ghost=null;drag=null;resetPick();};
    },
    pointerdown(e){
      const button=e.target.closest('[data-task-id],[data-chip-id]');
      if(!button||e.button!==0||!e.isPrimary)return;
      const rect=button.getBoundingClientRect();
      drag={button,pointer:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};
      button.setPointerCapture(e.pointerId);
    },
    click(e){
      if(consumeClick){consumeClick=false;return true;}
      if(e.target.closest(selector('auto'))){if(auto)cancelDemo();manualAuto=true;toggleAuto(!auto);return true;}
      const button=e.target.closest('[data-task-id],[data-chip-id]'),agent=e.target.closest(selector('agent'));
      if(!button&&!(picked&&agent))return;cancelDemo();
      if(picked&&agent)assign(picked,agent);else if(button===picked)resetPick();else pick(button);return true;
    },
    keydown(e){
      const task=e.target.closest('[data-task-id],[data-chip-id]');if(!task&&!picked)return;
      if(!/^[1-4]$/.test(e.key)&&!['Enter',' ','Escape','ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key))return;
      cancelDemo();e.preventDefault();
      if(/^[1-4]$/.test(e.key))assign(picked||task,agents()[Number(e.key)-1]);
      else if(e.key==='Enter'||e.key===' '){if(picked)assign(picked,agents()[target]);else pick(task);}
      else if(e.key==='Escape')resetPick();
      else if(picked)aim(target+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1));return true;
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
