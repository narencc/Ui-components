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
  const {one,all,enter}=componentParts(api,'ui-rpmc'),{jobs,stats}=api.model.native.data,t=api.model.native.templates;
  let files,agents,timer,round,filter,active,pinned;
  // Folder and file rectangles in the two preview layouts, as percentages of the map.
  const rectangles = {
    base: {
      "folder0": [0.4167, 0.8824, 46.2324, 49.6426],
      "folder1": [0.4167, 51.1132, 46.2324, 48.0044],
      "folder2": [46.9268, 0.8824, 28.245, 98.2353],
      "folder3": [75.4497, 0.8824, 24.1336, 56.6253],
      "folder4": [75.4497, 58.0959, 13.1485, 41.0218],
      "folder5": [88.876, 58.0959, 10.7074, 41.0218],
      "src/app/layout.tsx": [0.9028, 7.5, 17.4569, 15.7924],
      "src/app/page.tsx": [0.9028, 24.1747, 17.4569, 25.3207],
      "src/app/login/page.tsx": [18.7764, 7.5, 8.5201, 41.9956],
      "src/app/settings/page.tsx": [27.7131, 7.5, 18.4499, 28.4551],
      "src/app/api/auth/route.ts": [27.7131, 36.8374, 18.4499, 12.658],
      "src/components/LoginForm.tsx": [0.9028, 57.7309, 18.0593, 23.1742],
      "src/components/Header.tsx": [0.9028, 81.7874, 18.0593, 16.3009],
      "src/components/Sidebar.tsx": [19.3787, 57.7309, 9.3346, 40.3574],
      "src/components/Button.tsx": [29.13, 57.7309, 5.6236, 30.6541],
      "src/components/Dialog.tsx": [35.1703, 57.7309, 10.9927, 30.6541],
      "src/components/Toast.tsx": [29.13, 89.2671, 17.0329, 8.8211],
      "src/lib/auth.ts": [47.4129, 7.5, 15.4058, 45.265],
      "src/lib/session.ts": [63.2356, 7.5, 11.4503, 45.265],
      "src/lib/api.ts": [47.4129, 53.6474, 13.6798, 44.4409],
      "src/lib/db.ts": [61.5094, 53.6474, 13.1764, 25.9759],
      "src/lib/utils.ts": [61.5094, 80.5056, 13.1764, 17.5827],
      "tests/auth.test.ts": [75.9358, 7.5, 15.8736, 29.2965],
      "tests/session.test.ts": [75.9358, 37.6788, 15.8736, 18.7995],
      "tests/login.spec.ts": [92.2261, 7.5, 6.8711, 48.9782],
      "docs/auth.md": [75.9358, 64.7135, 12.1763, 19.3604],
      "docs/setup.md": [75.9358, 84.9565, 12.1763, 13.1319],
      "package.json": [89.3621, 64.7135, 9.7351, 12.4398],
      "README.md": [89.3621, 78.0359, 9.7351, 20.0525],
    },
    mobile: {
      "folder0": [0.8982, 0.7895, 60.6452, 37.4213],
      "folder1": [0.8982, 38.7371, 60.6452, 36.1839],
      "folder2": [62.1422, 0.7895, 36.9596, 74.1316],
      "folder3": [0.8982, 75.4474, 56.6027, 23.7631],
      "folder4": [58.0997, 75.4474, 22.2818, 23.7631],
      "folder5": [80.9802, 75.4474, 18.1216, 23.7631],
      "src/app/layout.tsx": [1.9461, 6.7105, 12.6713, 20.123],
      "src/app/page.tsx": [15.5157, 6.7105, 20.4254, 20.123],
      "src/app/login/page.tsx": [1.9461, 27.6229, 33.9949, 9.6668],
      "src/app/settings/page.tsx": [36.8392, 6.7105, 23.6562, 20.6733],
      "src/app/api/auth/route.ts": [36.8392, 28.1734, 23.6562, 9.1164],
      "src/components/LoginForm.tsx": [1.9461, 44.6582, 23.148, 16.7871],
      "src/components/Header.tsx": [1.9461, 62.2347, 23.148, 11.7652],
      "src/components/Sidebar.tsx": [25.9923, 44.6582, 11.7928, 29.3418],
      "src/components/Button.tsx": [38.6832, 44.6582, 21.8121, 7.1865],
      "src/components/Dialog.tsx": [38.6832, 52.6342, 21.8121, 14.2762],
      "src/components/Toast.tsx": [38.6832, 67.6997, 21.8121, 6.3002],
      "src/lib/auth.ts": [63.1901, 6.7105, 34.8638, 18.8369],
      "src/lib/session.ts": [63.1901, 26.3368, 34.8638, 13.9303],
      "src/lib/api.ts": [63.1901, 41.0566, 34.8638, 16.3836],
      "src/lib/db.ts": [63.1901, 58.2297, 20.2941, 15.7703],
      "src/lib/utils.ts": [84.3823, 58.2297, 13.6715, 15.7703],
      "tests/auth.test.ts": [1.9461, 81.3684, 22.2711, 16.921],
      "tests/session.test.ts": [25.1154, 81.3684, 14.2122, 16.921],
      "tests/login.spec.ts": [40.226, 81.3684, 16.227, 16.921],
      "docs/auth.md": [59.1476, 81.3684, 11.5606, 16.921],
      "docs/setup.md": [71.6063, 81.3684, 7.7271, 16.921],
      "package.json": [82.0281, 76.3684, 16.0258, 8.0424],
      "README.md": [82.0281, 85.2003, 16.0258, 13.0891],
    },
  };
  function layout() {
    const positions = rectangles[matchMedia('(max-width:560px)').matches ? 'mobile' : 'base'];
    function place(node, key) {
      const [left, top, width, height] = positions[key];
      Object.assign(node.style, {transform: 'none', left: left+'%', top: top+'%', width: width+'%', height: height+'%'});
    }
    all('folder').forEach((node, i) => place(node, 'folder'+i));
    for (const file of files.values()) place(file.el, file.path);
  }
  function fileStatus(file){
    const edits=file.work.filter(w=>w.action==='editing');
    return edits.length>1?'conflict':edits.length?'editing':file.authors.size?'changed':file.work.length?'reading':'idle';
  }
  function workers(file){return [...new Set([...file.authors,...file.work.map(w=>w.agent)])];}
  function tip(file){
    one('tip')?.remove();if(!file)return;
    const area=one('area'),node=api.insert(t.tip,area),path=one('tip-path',node),end=file.path.lastIndexOf('/')+1;
    const dir=one('tip-dir',path);dir.textContent=file.path.slice(0,end);path.replaceChildren(dir,file.path.slice(end));
    one('tip-meta',node).textContent=file.lines+' lines';
    for(const i of workers(file)){
      const row=api.insert(t.tipRow,node);row.style.setProperty('--ui-rpmc-c',agents[i].color);
      one('tip-who',row).textContent=agents[i].name;
      const job=file.work.find(w=>w.agent===i);
      const quantities=file.authors.size>1 && file.path==='src/lib/session.ts'?(i===0?[41,9]:[8,3]):stats[file.path];
      one('tip-what',row).textContent=job?job.action==='reading'?'Reading':'Editing':quantities?'+'+quantities[0]+' −'+quantities[1]:'Changed';
    }
    const target=file.el;
    node.style.left=Math.max(4,Math.min(area.clientWidth-node.offsetWidth-4,target.offsetLeft+(target.offsetWidth-node.offsetWidth)/2))+'px';
    node.style.top=Math.max(0,target.offsetTop>node.offsetHeight?target.offsetTop-node.offsetHeight-4:target.offsetTop+target.offsetHeight+4)+'px';
  }
  function paint(){
    let changed=0,conflicts=0;const counts=agents.map(()=>0);
    for(const file of files.values()){
      const {el,path,lines}=file,status=fileStatus(file), owners=workers(file);
      const changes=stats[path], names=owners.map(i=>agents[i].name);
      const editing=file.work.filter(w=>w.action==='editing').map(w=>agents[w.agent].name);
      const suffix=status==='conflict'?'conflict, '+editing.join(' and ')+' editing':status==='editing'?editing.join(' and ')+' editing':status==='reading'?names.join(' and ')+' reading':status==='changed'?'changed by '+[...file.authors].map(i=>agents[i].name).join(', ')+(changes?', +'+changes[0]+' −'+changes[1]:''):'';
      const contributing=[...new Set([...file.authors,...file.work.filter(w=>w.action==='editing').map(w=>w.agent)])];
      if(contributing.length)changed++;if(status==='conflict')conflicts++;
      contributing.forEach(i=>counts[i]++);
      const dim=filter>=0 && !owners.includes(filter);
      api.setAttributes(el,{'data-state':status,'aria-label':path+', '+lines+' lines'+(suffix?', '+suffix:''),'data-dim':dim?'':null});
      el.style.opacity=dim?'.35':'1';el.style.setProperty('--ui-rpmc-c',agents[contributing[0]??owners[0]]?.color||'transparent');
      if(contributing.length&&!one('fill',el)){const fill=api.insert(t.fill,el);el.prepend(fill);}
      if(!contributing.length)one('fill',el)?.remove();
      if(editing.length&&!one('sheen',el))el.prepend(api.insert(t.sheen,el));
      if(!editing.length)one('sheen',el)?.remove();
      const label=one('lines',el);
      if(label)label.textContent=file.authors.size&&changes?'+'+changes[0]+' −'+changes[1]:lines+' lines';
    }
    const summary=one('sum');summary.textContent=changed+' of '+files.size+' files changed';
    if(conflicts)summary.prepend(api.insert(t.warn,summary));
    agents.forEach((agent,i)=>{
      const b=all('agent')[i];api.setAttributes(b,{'aria-pressed':String(filter===i)});one('agent-n',b).textContent=counts[i];
      const [path,action]=jobs[round][i],file=files.get(path),n=all('pin')[i];if(!file||!n)return;
      api.setAttributes(n,{'data-action':action==='editing'?'edit':'read'});n.title=agent.name+' – '+action+' '+path;
      n.style.transform='translate('+(file.el.offsetLeft+8+i*3)+'px,'+(file.el.offsetTop+5)+'px)';
      n.style.transition=api.quiet.matches?'none':'transform 420ms ease';
    });
    if(active)tip(active);
  }
  function assign(){
    for(const file of files.values())file.work=[];
    jobs[round].forEach(([path,action],agent)=>{files.get(path)?.work.push({agent,action});});
  }
  function complete(){
    for(const f of files.values())for(const w of f.work)if(w.action==='editing')f.authors.add(w.agent);
  }
  function advance(){
    complete();round=(round+1)%jobs.length;
    if(!round)for(const f of files.values())f.authors.clear();
    assign();paint();timer=setTimeout(advance,round===7?3600:1500);
  }
  return {
    mounted(){
      clearTimeout(timer);files=new Map();filter=-1;active=pinned=null;
      agents=all('agent').map(b=>({name:one('agent-name',b).textContent,color:b.style.getPropertyValue('--ui-rpmc-c')}));
      for(const el of all('tile')){
        const [path,amount]=el.ariaLabel.split(', '),file={el,path,lines:parseInt(amount),work:[],authors:new Set()};files.set(path,file);
        el.addEventListener('pointerenter',()=>{active=file;tip(file);});
        el.addEventListener('focus',()=>{active=file;tip(file);});
        el.addEventListener('blur',()=>{active=pinned;tip(active);});
      }
      one('area').addEventListener('pointerleave',()=>{active=pinned;tip(active);});
      layout();round=0;assign();complete();round=1;assign();paint();timer=setTimeout(advance,1500);
    },
    resize(){layout();paint();},
    click(e){
      const b=e.target.closest('button'),i=all('agent').indexOf(b);
      if(i>=0){filter=filter===i?-1:i;paint();return true;}
      const tile=e.target.closest('[role=img]');if(tile){
        const file=[...files.values()].find(f=>f.el===tile);pinned=pinned===file?null:file;active=file;tip(file);return true;
      }
    },
    keydown(e){
      if(e.key==='Escape'){active=pinned=null;tip(null);return true;}
      const tile=e.target.closest('[role=img]');if(!tile)return;
      const tiles=all('tile'),i=tiles.indexOf(tile),step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
      if(step){e.preventDefault();const next=tiles[(i+step+tiles.length)%tiles.length];tile.tabIndex=-1;next.tabIndex=0;next.focus();return true;}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();tile.click();return true;}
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
