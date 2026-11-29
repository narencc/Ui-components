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
  const {one,all,selector,radio,enter}=componentParts(api,'ui-afgc');
  const blocks=api.model.native.data,t=api.model.native.templates,byKey=new Map(blocks.map(b=>[b.key,b]));
  let mode,zoom,query,hovered,timer,began,axisKey,marker,resize;
  const keys=new Map(),duration=seconds=>seconds>=60?Math.floor(seconds/60)+'m '+Math.floor(seconds%60)+'s':seconds>=1?seconds.toFixed(1)+'s':Math.round(seconds*1000)+'ms';
  // Final block intervals are stable. Reveal only the elapsed part of each call.
  const runSeconds=134, totals={Time:134,Tokens:182400,Cost:3.12};
  const calls=blocks.filter(block=>block.kind==='llm');
  // Very small calls have a minimum drawn width. Normalize their combined share to the run total.
  const unitsPerShare={};
  for(const unit of ['Tokens','Cost']){
    const shares=calls.reduce((sum,call)=>sum+call.metrics[unit][1],0);
    unitsPerShare[unit]=totals[unit]/shares;
  }
  const visibleMetrics=new Map();
  let clock,extent;
  function advance(){
    clock=Math.min(runSeconds,92+(performance.now()-began)*.00125);
    const fraction=clock/runSeconds;
    // A call accrues tokens and cost only while its time interval is active.
    const contributions=calls.map(call=>{
      const [start,span]=call.metrics.Time;
      return {call,progress:Math.min(1,Math.max(0,(fraction-start)/span))};
    });
    function spentAt(unit,position){
      return contributions.reduce((sum,{call,progress})=>{
        const [left,width]=call.metrics[unit];
        return sum+Math.max(0,Math.min(position-left,width*progress));
      },0);
    }
    extent={Time:clock,Tokens:spentAt('Tokens',1)*unitsPerShare.Tokens,Cost:spentAt('Cost',1)*unitsPerShare.Cost};
    for(const block of blocks){
      const [start,length]=block.metrics.Time;
      const timeSoFar=Math.max(0,Math.min(length,fraction-start));
      const current={Time:[start/fraction,timeSoFar/fraction]};
      for(const unit of ['Tokens','Cost']){
        const [left,width]=block.metrics[unit],from=spentAt(unit,left),to=spentAt(unit,left+width);
        const ratio=unitsPerShare[unit]/extent[unit];
        current[unit]=[from*ratio,(to-from)*ratio];
      }
      visibleMetrics.set(block.key,current);
    }
  }
  function ancestry(b){const parents=[];while(b){parents.unshift(b);b=byKey.get(b.parent);}return parents;}
  function tip(node,block) {
    if(hovered===block.key&&one('tip'))return;
    clearTip();hovered=block.key;
    const el=api.insert(t.tip,one('chart').parentElement),parts=block.tip;
    Object.assign(el.style,{display:'block',position:'fixed',zIndex:10,pointerEvents:'none',width:'max-content',maxWidth:'min(290px,95vw)'});
    el.removeAttribute('id');one('tip-name',el).textContent=block.name;one('tip-kind',el).textContent=parts[0];
    const stats=one('tip-stats',el);
    [...stats.children].forEach((pair,i)=>{const [label,val]=(parts[i+1]||'').split('\n');pair.firstElementChild.textContent=label;pair.lastElementChild.textContent=val||'–';});
    if(parts[5])api.insert(t.detail,el).textContent=parts[5];
    const r=node.getBoundingClientRect();el.style.left=Math.max(6,Math.min(innerWidth-el.offsetWidth-6,r.x+r.width/2-el.offsetWidth/2))+'px';el.style.top=Math.max(6,Math.min(innerHeight-el.offsetHeight-6,r.bottom+4))+'px';
  }
  function clearTip(){one('tip')?.remove();hovered=null;}
  function clearButton(field) {
    const compact=!!one('find');
    let button=one('clear');
    if (!field.value && !compact) { button?.remove(); return; }
    if (!button) button=api.insert(['button',{type:'button',p:'ui-afgc__clear'},'×'],field.parentElement);
    button.ariaLabel=field.value?'Clear search':'Close search';
  }
  function openSearch() {
    const find=one('find'), search=document.getElementById('base-'+(document.documentElement.classList.contains('dark')?'dark':'light')).content.querySelector(selector('search')).cloneNode(true);
    find.style.display='none';find.after(search);
    const field=search.querySelector('input');clearButton(field);field.focus();
  }
  function resetSearch(field) {
    if (!field.value && one('find')) {
      one('search').remove();one('find').style.display='';one('find').focus();
    } else {
      field.value='';query='';search();clearButton(field);field.focus();
    }
  }
  function search() {
    const matched=[];
    for(const block of blocks){
      const node=keys.get(block.key),matches=block.metrics.Time[0]*runSeconds<=clock && (block.name+' '+(block.tip[5]||'')).toLowerCase().includes(query);
      if(query&&matches)matched.push(block);
      node.toggleAttribute('data-match',!!query&&matches);node.style.opacity=query&&!matches?'.25':'';
    }
    const units={Time:'time',Tokens:'tokens',Cost:'cost'};
    const shares=matched.filter(b=>!ancestry(b).slice(0,-1).some(p=>matched.includes(p))).reduce((sum,b)=>sum+visibleMetrics.get(b.key)[mode][1],0);
    const compact=!!one('find');
    const count=one('count');
    if(!query)count.textContent='';
    else if(!matched.length)count.textContent=compact?'None':'No matches';
    else {
      const percent=Math.round(shares*100)+'%';
      count.textContent=compact?matched.length+' · '+percent:matched.length+' match'+(matched.length===1?'':'es')+' · '+percent+' of '+units[mode];
    }
  }
  function layout(updateCrumbs=true) {
    advance();
    const selected=byKey.get(zoom),path=selected?ancestry(selected):[],[start,width]=selected?visibleMetrics.get(selected.key)[mode]:[0,1];
    const layer=one('layer');let maxLevel=1;
    for(const block of blocks){
      const node=keys.get(block.key),parent=path.includes(block),child=!selected||ancestry(block).includes(selected);
      node.hidden=block.metrics.Time[0]*runSeconds>clock || (!parent&&!child);node.style.display=node.hidden?'none':'';
      if(node.hidden)continue;
      const metrics=visibleMetrics.get(block.key),[x,w]=metrics[mode];
      const left=parent?0:(x-start)/Math.max(width,.00001), size=parent?1:w/Math.max(width,.00001);
      Object.assign(node.style,{position:'absolute',transform:'none',left:'calc('+100*left+'% * var(--flame-share))',top:((block.level-1)*22)+'px',width:'calc('+Math.max(.15,100*size)+'% * var(--flame-share) - 1px)',height:'20px',transition:api.quiet.matches?'none':'left .2s ease, width .2s ease'});
      node.tabIndex=block===selected||(!selected&&block.level===1)?0:-1;
      node.setAttribute('aria-selected',String(block===selected));node.toggleAttribute('data-ctx',parent);
      const inside=one('in',node);if(inside){inside.style.overflow='hidden';inside.style.whiteSpace='nowrap';}
      const value=one('val',node);
      const amount=w*extent[mode],shown=mode==='Time'?duration(amount):mode==='Tokens'?(amount/1000).toFixed(1)+'K':'$'+amount.toFixed(2);
      if(value)value.textContent=shown;
      const running=clock<(block.metrics.Time[0]+block.metrics.Time[1])*runSeconds-.02;
      node.dataset.status=running?'running':block.status==='failed'?'failed':'done';
      const tokens=metrics.Tokens[1]*extent.Tokens,cost=metrics.Cost[1]*extent.Cost;
      node.ariaLabel=[block.name,block.tip[0].split(' · ')[0],running?'running':block.status==='failed'?'failed':'',
        duration(metrics.Time[1]*clock),tokens>1?(tokens/1000).toFixed(1)+'K tokens':'',cost>.0001?'$'+cost.toFixed(2):''].filter(Boolean).join(', ');
      maxLevel=Math.max(maxLevel,block.level);
    }
    layer.style.height=(22*maxLevel)+'px';
    layer.ariaLabel='Ship v2.4 – '+(selected?.name||'Run');
    if(updateCrumbs){
      const crumbs=one('crumbs');[...crumbs.children].slice(1).forEach(el=>el.remove());
      for(const b of path.filter(b=>b.level>1||b===selected)){
        const wrapper=api.insert(t.crumb,crumbs),button=one('crumb',wrapper);
        one('crumb-text',button).textContent=b.name;button.dataset.zoom=b.key;
      }
      if(!selected)api.insert(t.hint,crumbs);
    }
    updateAxis();
    search();
  }
  function choose(key){clearTip();zoom=zoom===key?byKey.get(key)?.parent||null:key;layout();}
  function updateAxis() {
    const grid=one('grid'), layer=one('layer'), selected=byKey.get(zoom);
    const total=extent[mode];
    const size=total*(selected?visibleMetrics.get(selected.key)[mode][1]:1);
    const unit=mode==='Time'?20:mode==='Tokens'?25000:.5;
    const quantum=selected?Math.min(unit,10**Math.floor(Math.log10(Math.max(size,.0001)))):unit;
    const domain=Math.max(1,Math.ceil(size*1.05/quantum))*quantum;
    const share=size/domain;
    layer.style.setProperty('--flame-share',share);
    const target=domain*100/Math.max(1,grid.clientWidth);
    const power=10**Math.floor(Math.log10(target));
    const steps=mode==='Time'?[.1,.25,.5,1,2,5,10,15,30,60,120]:[1,2,5,10].map(n=>n*power);
    const step=steps.find(n=>n>=target) || steps.at(-1);
    const key=[mode,domain,step].join('|');
    if(key!==axisKey){
      axisKey=key;grid.replaceChildren();
      for(let i=0;i*step<domain-1e-8;i++){
        const amount=i*step,tick=api.insert(t.tick,grid);
        Object.assign(tick.style,{transform:'none',left:100*amount/domain+'%',right:'auto'});
        tick.toggleAttribute('data-zero',i===0);
        const label=tick.firstElementChild || tick;
        label.textContent=i===0?'0':mode==='Cost'?'$'+amount.toFixed(2):mode==='Tokens'?
          (amount>=1000?amount/1000+'K':String(amount)):duration(amount).replace('.0s','s').replace(/m 0s$/,'m');
      }
      if(marker&&mode==='Time')grid.append(marker);
    }
    if(marker)Object.assign(marker.style,{transform:'none',left:100*share+'%',right:'auto'});
    if(!selected){
      const value=one('val',keys.get(blocks[0].key));
      if(value)value.textContent=mode==='Time'?duration(total):mode==='Tokens'?(total/1000).toFixed(1)+'K':'$'+total.toFixed(2);
    }
  }
  function tick(){
    layout(false);
    one('total').textContent=duration(clock)+' · '+(extent.Tokens/1000).toFixed(1)+'K tokens · $'+extent.Cost.toFixed(2);
    if(clock===runSeconds){one('badge')?.remove();marker?.remove();marker=null;clearInterval(timer);}
  }
  api.stage.addEventListener('pointerleave',clearTip);
  return {
    mounted(){clearInterval(timer);mode='Time';zoom=null;query='';hovered=null;began=performance.now();axisKey=null;marker=one('now');const layer=one('layer');layer.replaceChildren();keys.clear();
      for(const b of blocks){const node=api.insert(t[b.template||b.key],layer);
        keys.set(b.key,node);node.dataset.afgcKey=b.key;node.setAttribute('aria-level',b.level);
        node.removeAttribute('aria-hidden');node.removeAttribute('data-off');one('name',node).textContent=b.name;}
      layout();tick();timer=setInterval(tick,350);resize?.disconnect();resize=new ResizeObserver(updateAxis);resize.observe(layer);
    },
    input(e){if(e.target.type==='search'){query=e.target.value.trim().toLowerCase();search();clearButton(e.target);}},
    pointerover(e){const node=e.target.closest(selector('block'));if(node)tip(node,byKey.get(node.dataset.afgcKey));else clearTip();},
    click(e){
      const node=e.target.closest(selector('block')),opt=e.target.closest(selector('opt')),crumb=e.target.closest(selector('crumb'));
      if(e.target.closest(selector('find')))openSearch();
      else if(e.target.closest(selector('clear')))resetSearch(one('search').querySelector('input'));
      else if(node)choose(node.dataset.afgcKey);
      else if(crumb){zoom=crumb.dataset.zoom||null;clearTip();layout();}
      else if(opt){mode=opt.textContent.trim();radio(all('opt'),opt);const thumb=one('thumb');if(thumb)thumb.style.transform='translateX('+100*all('opt').indexOf(opt)+'%)';layout();}
      else return;return true;
    },
    keydown(e){
      const node=e.target.closest(selector('block'));
      if(e.key==='Escape'){if(e.target.type==='search'){resetSearch(e.target);}else{clearTip();if(zoom){zoom=byKey.get(zoom).parent;layout();}}}
      else if(node&&['Enter',' '].includes(e.key))choose(node.dataset.afgcKey);
      else if(node&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
        const b=byKey.get(node.dataset.afgcKey),visible=blocks.filter(b=>!keys.get(b.key).hidden),idx=visible.indexOf(b);
        const dest=e.key==='Home'?visible[0]:e.key==='End'?visible.at(-1):e.key==='ArrowUp'?byKey.get(b.parent):e.key==='ArrowDown'?visible.find(c=>c.parent===b.key):visible[idx+(e.key==='ArrowLeft'?-1:1)];
        if(dest)keys.get(dest.key).focus();
      }else return;e.preventDefault();return true;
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
