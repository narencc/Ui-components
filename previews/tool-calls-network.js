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

function installNative(api){
  const {one,all,selector,radio,enter}=componentParts(api,'ui-tcnc'),{data:calls,templates:t}=api.model.native;
  const ms=n=>n<1000?Math.round(n)+'ms':(n/1000).toFixed(1)+'s';
  const time=n=>n<60000?Math.floor(n/1000)+'s':Math.floor(n/60000)+'m '+String(Math.floor(n/1000)%60).padStart(2,'0')+'s';
  const bytes=v=>(parseFloat(v)||0)*(/MB/i.test(v)?1e6:/K/i.test(v)?1000:1);
  const filters=()=>all('seg',one('filters')),search=()=>one('search').querySelector('input');
  let timer,start,now,filter,sort,direction,selected,section,nodes,lines,offset,range,free,drag,searchText,followRows;
  function filterText() {
    followRows=false;searchText=search().value.trim().toLowerCase();one('scroll').scrollTop=0;
    if (search().value && !one('clear')) api.insert(['button',{type:'button',p:'ui-tcnc__clear','aria-label':'Clear filter'},'×'],one('search'));
    if (!search().value) one('clear')?.remove();
    draw();
  }
  function status(c){return now<c.start+c.duration?'running':c.state;}
  function offered(c,mode){
    if(mode==='errors')return status(c)==='failed';
    if(mode==='retries')return status(c)==='retried'||/retried/i.test(c.label);
    return mode==='all'||mode===c.kind;
  }
  function close(focus=false){
    if(!selected)return;const n=nodes.get(selected.key);
    if(n){n.removeAttribute('data-open');n.ariaSelected='false';}
    selected=null;one('panel')?.remove();const grid=one('grid');grid.style.minWidth='';grid.style.flex='';if(focus)n?.focus();
  }
  function tab(name){
    if(!selected)return;section=name;const panel=one('panel'),body=one('panel-body',panel);
    all('seg',panel).forEach(b=>{b.ariaSelected=String((b.dataset.section||b.textContent)===name);b.tabIndex=b.ariaSelected==='true'?0:-1;if(b.ariaSelected==='true')body.setAttribute('aria-labelledby',b.id);});
    const contents=selected.tabs[name]||'';body.replaceChildren();
    if(['Request','Response'].includes(name)){
      const code=api.insert(t.code,body);code.querySelector('code').textContent=contents;code.querySelector('pre').ariaLabel=name;one('copy',code).ariaLabel='Copy '+name.toLowerCase();
    }else if(name==='Timing'){
      const timing=api.insert(t.timing,body),values=contents.split('\n');timing.replaceChildren();
      const head=document.createElement('div');head.textContent=values.shift();timing.append(head);
      for(let i=0;i<values.length;){
        const label=values[i++],total=label==='Total',note=total&&i<values.length-1?values[i++]:'',duration=values[i++]||'';
        const phase=api.insert(total?t.total:t.phase,timing);one('phase-label',phase).textContent=label;one('phase-ms',phase).textContent=duration;
        if(total)one('phase-note',phase).textContent=note;else{
          const n=parseFloat(duration)*(/ms$/.test(duration)?1:1000);one('phase-bar',phase).style.width=Math.min(100,100*n/selected.duration)+'%';
          phase.dataset.phase=/wait/i.test(label)?'waiting':/stream/i.test(label)?'streaming':/exec/i.test(label)?'exec':'queued';
        }
      }
    }else{const p=api.insert(t.noRetries,body);p.style.whiteSpace='pre-line';p.textContent=contents||'No retries – it went through on the first try.';}
    enter(body);
  }
  function inspect(c){
    if(selected===c){close(true);return;}close();selected=c;
    const row=nodes.get(c.key);row.ariaSelected='true';row.dataset.open='';
    const panel=api.insert(t.panel,one('body'));panel.ariaLabel=c.name+' details';
    one('panel-name',panel).textContent=c.name+' '+c.detail;one('panel-meta',panel).textContent=(c.kind==='llm'?'LLM call':'Tool call')+' · '+c.agent+' · '+c.label.split(', ').slice(-2).join(' · ');
    const pill=one('pill',panel);pill.textContent=status(c)==='running'?'Running':c.state==='failed'?'Failed':'Done';pill.dataset.status=status(c);
    const icon=one('icon',panel);icon.replaceChildren(...[...one('icon',row).childNodes].map(n=>n.cloneNode(true)));
    Object.assign(panel.style,{display:'flex',minWidth:'0'});one('grid').style.minWidth='0';one('grid').style.flex='1 1 0%';
    const retryTab=all('seg',panel).find(b=>b.textContent==='Retries');
    if(c.retries&&retryTab){retryTab.dataset.section='Retries';retryTab.append(' '+c.retries);}
    tab('Request');enter(panel);
  }
  function row(c){
    let el=nodes.get(c.key);if(!el){
      el=api.insert(t[c.key],one('rows'));nodes.set(c.key,el);el.dataset.call=c.key;
      one('title',el).textContent=c.name;one('detail',el).textContent=c.detail;
      const agent=one('agent',el);agent.title=c.agent;if(agent.lastChild)agent.lastChild.textContent=c.agent;
      el.removeAttribute('data-open');el.ariaSelected='false';enter(el);
    }
    const state=status(c),duration=Math.min(c.duration,Math.max(0,now-c.start));el.dataset.state=state;el.dataset.kind=c.kind;
    el.ariaLabel=state==='running'?c.name+' '+c.detail+', '+c.agent+', Running, '+ms(duration):c.label;
    const size=el.querySelector('[data-col="size"]');if(size&&c.size)size.textContent=state==='running'?'–':c.size;
    one('amount',el).textContent=ms(duration);
    const track=one('bar',el);if(track){const left=Math.max(0,c.start-offset),right=Math.min(36000,c.start+duration-offset);track.style.left=100*left/36000+'%';track.style.width=Math.max(0,100*(right-left)/36000)+'%';track.dataset.status=state;}
    return el;
  }
  function draw(){
    now=Math.min(134000,58000+(performance.now()-start)*1.5);range=now<90000?90000:150000;if(!free)offset=Math.max(0,Math.min(range-36000,now-33120));
    const root=one('overview').parentNode;
    for(const [key,value] of Object.entries({at:now,from:offset,range,span:36000}))root.style.setProperty('--ui-tcnc-'+key,value);
    const available=calls.filter(c=>c.start<=now),visible=available.filter(c=>offered(c,filter)&&(c.name+' '+c.detail+' '+c.agent).toLowerCase().includes(searchText));
    if(sort)visible.sort((a,b)=>direction*(sort==='Name'?a.name.localeCompare(b.name):sort==='Time'?a.duration-b.duration:bytes(a.size||'')-bytes(b.size||'')));
    filters().forEach(b=>one('count',b).textContent=available.filter(c=>offered(c,b.dataset.id)).length);
    const showing=new Set(visible.map(c=>c.key));if(selected&&!showing.has(selected.key))close();
    nodes.forEach((el,key)=>{if(!showing.has(key))el.style.display='none';});
    visible.forEach((c,i)=>{const el=row(c);el.style.display='';el.style.top=i*28+'px';el.ariaRowIndex=String(i+2);el.tabIndex=i===0||c===selected?0:-1;});
    one('rows').style.height=visible.length*28+'px';one('grid').setAttribute('aria-rowcount',visible.length+1);
    if(followRows&&!selected)one('scroll').scrollTop=one('scroll').scrollHeight;
    if(visible.length)one('empty')?.remove();else if(!one('empty'))api.insert(t.empty,one('scroll'));
    available.forEach((c,i)=>{let line=lines.get(c.key);if(!line){line=api.insert(t.line,one('bins'));lines.set(c.key,line);line.dataset.kind=c.kind;}const progress=Math.max(0,Math.min(now-c.start,c.duration));Object.assign(line.style,{left:100*c.start/range+'%',width:Math.max(.3,100*progress/range)+'%',top:4+(i%4)*4+'px'});});
    one('window').style.left=100*offset/range+'%';one('window').style.width=100*36000/range+'%';one('now').style.left=100*now/range+'%';
    const failed=available.filter(c=>status(c)==='failed').length,tokens=available.reduce((s,c)=>s+(c.kind==='llm'&&status(c)!=='running'?bytes(c.size||''):0),0);
    const stats=all('stat',one('summary'));[available.length+' calls',failed+' failed',Number((tokens/1000).toFixed(1))+'K tokens',time(now)].forEach((val,i)=>{if(stats[i]?.lastElementChild)stats[i].lastElementChild.textContent=val;});
    one('live-label').textContent=now<134000?'Live':'Done';
  }
  function shift(value){free=true;offset=Math.max(0,Math.min(range-36000,value));draw();}
  function move(e){if(!drag)return;const r=one('strip').getBoundingClientRect();shift(drag.offset+(e.clientX-drag.x)*range/r.width);}
  function setFilter(b){filter=b.dataset.id;radio(filters(),b);one('scroll').scrollTop=0;draw();}
  return {mounted(){clearInterval(timer);selected=sort=drag=null;searchText='';direction=1;filter='all';free=false;followRows=true;start=performance.now();nodes=new Map();lines=new Map();
      one('scroll').addEventListener('wheel',()=>followRows=false,{passive:true});one('scroll').addEventListener('touchstart',()=>followRows=false,{passive:true});one('rows').replaceChildren();all('line',one('bins')).forEach(n=>n.remove());draw();timer=setInterval(draw,200);const strip=one('strip');strip.addEventListener('pointermove',move);strip.addEventListener('pointerup',()=>drag=null);strip.addEventListener('pointercancel',()=>drag=null);},
    input(e){if(e.target===search())filterText();},
    click(e){const b=e.target.closest('button'),el=e.target.closest(selector('row'));
      if(el||b&&(!filters().includes(b)||b.dataset.id!==filter))followRows=false;if(el){const c=calls.find(r=>r.key===el.dataset.call);if(c)inspect(c);}
      else if(filters().includes(b))setFilter(b);else if(b&&b.closest(selector('tabs')))tab(b.dataset.section||b.textContent);else if(b&&b===one('close'))close(true);
      else if(b&&b===one('clear')){search().value='';filterText();search().focus();}
      else if(b&&b===one('button')){search().value='';filterText();setFilter(filters()[0]);}
      else if(b&&b===one('copy')){navigator.clipboard?.writeText(selected.tabs[section]).catch(()=>{});b.ariaLabel='Copied';}
      else if(b&&all('sort').includes(b)){const col=b.textContent.trim();direction=sort===col?-direction:1;sort=col;all('sort').forEach(btn=>btn.parentNode.setAttribute('aria-sort',btn===b?(direction===1?'ascending':'descending'):'none'));draw();}
      else return;return true;},
    pointerdown(e){if(!e.target.closest(selector('strip')))return;const strip=one('strip');strip.setPointerCapture(e.pointerId);if(e.target!==one('window')){const r=strip.getBoundingClientRect();shift((e.clientX-r.left)*range/r.width-18000);}drag={x:e.clientX,offset};},
    keydown(e){const el=e.target.closest(selector('row'));if(e.key==='Escape'&&selected)close(true);
      else if(el&&['Enter',' '].includes(e.key))inspect(calls.find(c=>c.key===el.dataset.call));
      else if(el&&['ArrowUp','ArrowDown','Home','End'].includes(e.key)){const shown=[...nodes.values()].filter(n=>n.style.display!=='none').sort((a,b)=>a.ariaRowIndex-b.ariaRowIndex),i=shown.indexOf(el),next=e.key==='Home'?0:e.key==='End'?shown.length-1:i+(e.key==='ArrowDown'?1:-1);shown[Math.max(0,Math.min(shown.length-1,next))]?.focus();}
      else if(e.target===one('strip')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key))shift(e.key==='Home'?0:e.key==='End'?range:offset+(e.key==='ArrowLeft'?-3000:3000));
      else if(['ArrowLeft','ArrowRight'].includes(e.key)&&e.target.matches(selector('seg'))){const group=e.target.parentNode,options=all('seg',group),idx=(options.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)+options.length)%options.length;options[idx].click();options[idx].focus();}
      else return;e.preventDefault();return true;}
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
