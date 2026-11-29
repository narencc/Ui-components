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

// Both waterfalls use a tree of spans. Expanding a span and inspecting it are independent.
function installNative(api) {
  const cost = api.model.slug === 'cost-waterfall';
  const prefix = cost ? 'ui-cwfc' : 'ui-trwc';
  const {one, all, selector, enter} = componentParts(api, prefix);
  const spans = api.model.native.data, templates = api.model.native.templates;
  const total = Math.max(...spans.map(span => span.until));
  const nodes = new Map(), folded = new Set();
  // Each trace axis leaves room for the live duration and advances to the next labeled range.
  const traceAxes = [[10000,2000],[15000,3000],[20000,5000],[30000,10000],
    [45000,10000],[60000,15000],[90000,20000],[120000,30000]];
  const compact = n => n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
  const dollars = n => n ? '$' + n.toFixed(2) : '$0';
  const millis = n => n >= 60000 ? Math.floor(n / 60000) + 'm ' + Math.round(n % 60000 / 1000) + 's' : n >= 10000 ? Math.round(n / 1000) + 's' : n >= 1000 ? (n / 1000).toFixed(1) + 's' : Math.floor(n) + 'ms';
  const number = s => (parseFloat(s) || 0) * (s?.endsWith('k') ? 1000 : 1);
  let timer, began, mode, selected, chartScale, highlighted;
  const disclosure = i => spans.some(s => s.parent === i);
  function visible(i, now) {
    if (spans[i].at > now) return false;
    for (let parent = spans[i].parent; parent != null; parent = spans[parent].parent) if (folded.has(parent)) return false;
    return true;
  }
  function sectionText(text) {
    return [...text.matchAll(/(?:^|\n)(PROMPT|RESPONSE|TASK|RESULT|INPUT|OUTPUT)\n+([\s\S]*?)(?=\n+(?:PROMPT|RESPONSE|TASK|RESULT|INPUT|OUTPUT)\n|$)/g)];
  }
  function detail(i) {
    const row = nodes.get(i)?.row;
    if (!row) return;
    const span = spans[i];
    const box = api.insert(templates.detail, cost ? row.parentElement : one('body'));
    box.ariaLabel = span.name + ' details';
    const sections = sectionText(span.detail);
    if (cost) {
      const io = one('io', box);
      sections.forEach(([,label,body],j) => {
        const el = io.children[j] || io.appendChild(io.firstElementChild.cloneNode(true));
        el.firstElementChild.textContent = label;
        el.lastElementChild.textContent = body.trim();
      });
    } else {
      const lines = span.detail.split('\n');
      one('pop-name', box).textContent = span.name;
      one('pop-kind', box).textContent = span.kind + ' · ' + span.model;
      one('pill', box).textContent = row.dataset.status;
      api.setAttributes(box, {'data-kind':row.dataset.kind,'data-status':row.dataset.status});
      const metrics = one('pop-stats', box), template = metrics.firstElementChild.cloneNode(true);
      metrics.replaceChildren();
      for (let j = 3; j < lines.length && /^(DURATION|STARTED|COST|TOKENS IN|TOKENS OUT|SPANS)$/.test(lines[j]); j += 2) {
        const pair = template.cloneNode(true);
        pair.firstElementChild.textContent = lines[j]; pair.lastElementChild.textContent = lines[j+1]; metrics.append(pair);
      }
      one('pop-io', box)?.remove();
      sections.forEach(([,label,body]) => {
        const io = api.insert(templates.io, box);
        io.firstElementChild.textContent = label; io.lastElementChild.textContent = body.trim();
      });
      if (span.status === 'failed') api.insert(templates.error,box);
      const bounds = row.getBoundingClientRect();
      const parent=one('body').getBoundingClientRect(),width=Math.min(320,parent.width-16);
      Object.assign(box.style,{position:'absolute',zIndex:'5',width:width+'px',height:'max-content',maxHeight:'none',inset:'auto',display:'grid'});
      const center=bounds.left-parent.left+bounds.width*.55;
      box.style.left=Math.max(8,Math.min(parent.width-width-8,center-width/2))+'px';
      box.style.top=(bounds.bottom-parent.top+6)+'px';
    }
    enter(box);
  }
  function inspect(i) {
    one(cost ? 'detail' : 'pop')?.remove();
    selected = selected === i ? null : i;
    for (const [id,{row}] of nodes) api.setAttributes(row,{'aria-selected':String(id === selected)});
    if (selected != null) detail(selected);
  }
  function scale(range, values, ticks, format) {
    if (chartScale === mode + range) return;
    chartScale = mode + range;
    const layer = one('layer');
    all('tick',layer).forEach(e => e.remove());
    ticks.forEach(n => {
      const el = api.insert(templates.tick,layer);
      el.firstElementChild.textContent = format(n);
      el.style.setProperty('--v',n);
      el.style.left = (n / range * 100) + '%';
    });
    values.style.setProperty('--'+prefix+'-range',range);
  }
  function draw() {
    const clock = (performance.now()-began) * (cost ? 1 : 6);
    const now = Math.min(clock,total);
    const root = api.stage.querySelector('[data-part="'+prefix+'"]'), list = one('rows');
    const stats = all('stat'), fracs = spans.map(s => Math.max(0, Math.min(1,(now-s.at)/Math.max(1,s.until-s.at))));
    let spent=0, input=0, output=0, best=-1, maxCost=0, tokensOffset=0;
    const tokensBase = [];
    spans.forEach((s,i) => {
      if (!cost) return;
      const progress = fracs[i], parent = s.parent;
      if (parent == null) {
        tokensBase[i] = tokensOffset; tokensOffset += number(s.columns.tok);
        spent += progress*s.cost; input += progress*number(s.columns.in); output += progress*number(s.columns.out);
      } else {
        const previous = spans.slice(parent+1,i).reduce((n,el) => n+(el.parent===parent ? number(el.columns.tok):0),0);
        tokensBase[i] = tokensBase[parent]+previous;
      }
      if (progress*s.cost>maxCost) {best=i; maxCost=progress*s.cost;}
    });
    let range, step;
    if (cost) {
      range = mode==='cost' ? Math.max(.1,Math.ceil(spent*10)/10) : Math.max(10000,Math.ceil((input+output)/25000)*25000);
      step = mode==='cost' ? (range>.3 ? .2 : .05) : (range>50000 ? 50000 : 10000);
    } else {
      const needed=now*1.2;
      [range,step] = traceAxes.find(([limit]) => needed<=limit) || [Math.ceil(needed/30000)*30000,30000];
    }
    const ticks=[];
    for(let n=0;cost ? n<=range+1e-8 : n<range;n+=step)ticks.push(n);
    scale(range,root,ticks,cost ? mode==='cost' ? dollars : compact : n => n===0?'0s':millis(n).replace(/ 0s$/,''));
    root.style.setProperty('--'+prefix+'-at',now);
    const empty=one('empty');if(empty)empty.hidden=now>=spans[0].at;
    list.hidden=now<spans[0].at;
    if(!list.hidden)list.style.display='block';
    spans.forEach((s,i) => {
      let entry=nodes.get(i);
      if(!visible(i,now)){
        if(entry){entry.wrap.remove();nodes.delete(i);}
        return;
      }
      if(!entry){
        const wrap=api.insert(templates[i],list),row=cost?one('row',wrap):wrap;
        const next=[...nodes.entries()].filter(([id])=>id>i).sort((a,b)=>a[0]-b[0])[0];
        if(next)list.insertBefore(wrap,next[1].wrap);
        api.setAttributes(row,{'aria-hidden':null,'data-leaving':null,'data-open':null});
        row.dataset.spanIndex=i;entry={wrap,row};nodes.set(i,entry);enter(wrap);
        row.style.cursor='pointer';
      }
      const {row}=entry, progress=fracs[i], status=progress<1?'running':s.status;
      const attrs={'aria-selected':String(i===selected),'data-status':status,'aria-label':progress===1?s.label:s.name+', '+s.kind+', Running','tabindex':i===(highlighted??0)?'0':'-1'};
      if(disclosure(i))attrs['aria-expanded']=String(!folded.has(i));
      api.setAttributes(row,attrs);
      const bar=one('bar',row);
      const offset=cost ? mode==='cost'?s.base:tokensBase[i] : s.at;
      const length=(cost ? mode==='cost'?s.cost:number(s.columns.tok) : s.until-s.at)*progress;
      if(bar){
        bar.style.left=(100*offset/range)+'%';bar.style.width=Math.max(.5,100*length/range)+'%';
        bar.style.setProperty('--s',offset);bar.style.setProperty('--d',length);bar.dataset.status=status;
      }
      if(cost){
        Object.entries(s.columns).forEach(([key,value])=>{
          const n=row.querySelector('[data-col="'+key+'"]');if(!n)return;
          const field=one('amount',n)||n;
          field.textContent=progress===1||value==='–'?value:key==='cost'?dollars(s.cost*progress):key==='time'?millis((s.until-s.at)*progress*2.6):compact(number(value)*progress);
          if(key==='cost'||key==='tok')n.style.display=(mode==='cost'&&key==='cost'||mode==='tokens'&&key==='tok')?'':'none';
        });
      }else{
        const label=progress===1?s.text||s.label.split(', ').at(-1):millis(now-s.at);
        all('amount',row).forEach(n=>n.textContent=label);
        const tag=one('tag',row);
        if(tag && tag.offsetWidth){
          const trackWidth=tag.parentElement.clientWidth;
          const end=trackWidth*(offset+length)/range;
          const inside=end+2+tag.offsetWidth>trackWidth;
          tag.dataset.side=inside?'inside':'after';
          tag.style.left=Math.max(0,inside ? end-tag.offsetWidth-2 : end+2)+'px';
        }
      }
    });
    if(cost){
      one('amount',stats[0]).textContent=dollars(spent);one('amount',stats[1]).textContent=compact(input+output);one('sub',stats[1]).textContent=compact(input)+' in · '+compact(output)+' out';
      if(best>=0){let top=one('top');if(!top){stats[2].lastElementChild.replaceChildren();top=api.insert(templates.top,stats[2].lastElementChild);}one('top-name',top).textContent=spans[best].name;one('sub',top).textContent=dollars(maxCost);top.dataset.best=best;}
    }else{
      const llm=spans.filter((s,i)=>s.kind==='LLM call'&&now>=s.at);
      const tools=spans.filter(s=>s.kind==='Tool call'&&now>=s.at);
      let fees=0,tokens=0;
      spans.forEach((s,i)=>{if(disclosure(i))return; fees+=number(s.detail.match(/\nCOST\n\$([\d.]+)/)?.[1])*fracs[i];for(const m of s.detail.matchAll(/\nTOKENS (?:IN|OUT)\n([\d.k]+)/g))tokens+=number(m[1])*fracs[i];});
      [millis(now),dollars(fees),compact(tokens),llm.length,tools.length,spans.filter(s=>s.status==='failed'&&now>=s.until).length].forEach((value,j)=>{const n=one('amount',stats[j])||stats[j].querySelector('dd');n.textContent=value;});
    }
    if(now>=total){const pill=one('pill');if(pill?.dataset.status==='running'){api.setAttributes(pill,{'data-status':'done'});pill.textContent='Done';}}
    if(clock>total+(cost?6000:36000)&&selected==null&&!folded.size)api.reset();
  }
  function toggle(i) { if(folded.has(i))folded.delete(i);else folded.add(i);draw(); }
  return {
    mounted(){clearInterval(timer);nodes.clear();folded.clear();selected=null;highlighted=null;chartScale=null;mode='cost';began=performance.now();one('rows').replaceChildren();draw();timer=setInterval(draw,120);},
    click(e){
      const row=e.target.closest('[data-span-index]'),b=e.target.closest('button');
      if(row){const i=Number(row.dataset.spanIndex);highlighted=i;if(e.target.closest(selector('chev'))&&disclosure(i))toggle(i);else inspect(i);}
      else if(cost&&b?.closest(selector('switch'))){mode=b.textContent.trim().toLowerCase();api.setAttributes(api.stage.querySelector('[data-part="'+prefix+'"]'),{'data-mode':mode});for(const el of b.parentNode.children)api.setAttributes(el,{'aria-pressed':String(el===b)});draw();}
      else if(cost&&b===one('top')&&b){inspect(Number(b.dataset.best));}
      else if(!cost&&selected!=null&&(b===one('close')||!e.target.closest(selector('pop'))))inspect(selected);
      else return;
      return true;
    },
    keydown(e){
      if(e.key==='Escape'&&selected!=null){inspect(selected);return true;}
      const row=e.target.closest('[data-span-index]');if(!row)return;
      const i=Number(row.dataset.spanIndex),ids=[...nodes.keys()].sort((a,b)=>a-b);
      if(['Enter',' '].includes(e.key))inspect(i);
      else if(e.key==='ArrowLeft'&&disclosure(i)&&!folded.has(i)||e.key==='ArrowRight'&&folded.has(i))toggle(i);
      else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){highlighted=e.key==='Home'?ids[0]:e.key==='End'?ids.at(-1):ids[Math.max(0,Math.min(ids.length-1,ids.indexOf(i)+(e.key==='ArrowDown'?1:-1)))];draw();nodes.get(highlighted).row.focus();}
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
