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

function installChatComposer(api){
  const {one,all,enter}=componentParts(api,'ui-ccc');
  const dictated="Draft a short update for the team about this week's progress and the next steps.";
  let current=-1,active=0,voice,spoken,started,timer,triggers,menus;
  const field=()=>one('message'),announce=text=>one('sr-only').textContent=text;
  const options=()=>current<0?[]:all('option',menus[current]);
  function change(){
    const input=field();one('send').disabled=!input.value.trim();
    input.style.height='auto';input.style.height=Math.min(140,Math.max(26,input.scrollHeight))+'px';
  }
  function close(focus=false){
    if(current<0)return;
    const trigger=triggers[current],menu=menus[current];
    api.setAttributes(trigger,{'aria-expanded':'false'});api.setAttributes(menu,{'data-open':'false'});
    menu.inert=true;menu.style.display='none';current=-1;
    if(focus)trigger.focus();
  }
  function highlight(i){
    const opts=options();if(!opts.length)return;
    active=(i+opts.length)%opts.length;
    opts.forEach((opt,k)=>{api.setAttributes(opt,{'data-active':k===active?'true':null});opt.style.background=k===active?'color-mix(in srgb,currentColor 7%,transparent)':'';});
    const opt=opts[active];one('menu-panel',menus[current]).setAttribute('aria-activedescendant',opt.id);
    opt.scrollIntoView({block:'nearest'});
  }
  function open(i){
    const was=current;close();if(was===i||!menus[i])return;
    current=i;const trigger=triggers[i],menu=menus[i],body=one('body');
    api.setAttributes(trigger,{'aria-expanded':'true'});api.setAttributes(menu,{'data-open':'true'});
    menu.inert=false;
    const container=body.getBoundingClientRect(),button=trigger.getBoundingClientRect(),scale=container.width/body.offsetWidth||1;
    const width=Math.min(i===0?body.clientWidth:i===1?468:260,body.clientWidth);
    Object.assign(menu.style,{display:'block',visibility:'visible',opacity:'1',pointerEvents:'auto',transform:'none',width:width+'px',maxHeight:'min(50vh,350px)',overflowY:'auto',zIndex:20});
    const left=i===0?0:Math.max(0,Math.min(body.clientWidth-width,(button.left-container.left)/scale));
    const above=(button.top-6)/scale, below=(innerHeight-button.bottom-6)/scale;
    const opensAbove=menu.offsetHeight+6<=above || above>=below;
    const available=Math.max(48,(opensAbove?above:below)-6);
    menu.style.maxHeight=Math.min(350,available)+'px';
    const top=opensAbove?(button.top-container.top)/scale-menu.offsetHeight-6:(button.bottom-container.top)/scale+6;
    Object.assign(menu.style,{left:left+'px',top:top+'px'});
    const panel=one('menu-panel',menu);panel.focus({preventScroll:true});highlight(Math.max(0,options().findIndex(opt=>opt.getAttribute('aria-selected')==='true')));enter(menu);
  }
  function pick(opt){
    const group=current,label=one('option-name',opt)?.textContent||opt.textContent.trim();
    const check=opt.getAttribute('role')==='menuitemcheckbox';
    if(check){const checked=opt.getAttribute('aria-checked')!=='true';api.setAttributes(opt,{'aria-checked':String(checked),'data-checked':checked?'true':null});}
    if([1,2,3].includes(group)){
      options().forEach(o=>api.setAttributes(o,{'aria-selected':String(o===opt),'data-checked':o===opt?'true':null}));
      const text=one(['','approval-text','model-name','row-label'][group]);text.textContent=text.title=label;
      const logo=one('option-logo',opt)?.firstElementChild,holder=group===1?one('approval-icon'):group===2?one('model-face'):null;
      if(logo&&holder){const old=holder.querySelector('svg');old?.remove();const clone=logo.cloneNode(true);clone.removeAttribute('id');holder.prepend(clone);}
      announce(group===3?'Working in '+label+'.':label+' selected.');
    }
    if(group===4){
      all('logo',one('logos')).forEach((logo,i)=>{logo.style.opacity=options()[i]?.getAttribute('aria-checked')==='true'?'1':'.45';});
      announce(label+(opt.getAttribute('aria-checked')==='true'?' connected.':' disconnected.'));
    }
    close(true);
    if(group===0&&label==='Work in a folder'&&triggers[3])open(3);
    else if(group===0&&!check){field().focus();announce(label+' selected.');}
  }
  function recording(on,accept=false){
    clearInterval(timer);voice=on;api.setAttributes(one('body'),{'data-recording':String(on)});
    const normal=all('group').find(g=>g.contains(one('model'))),controls=one('group--voice');
    for(const [g,hidden] of [[normal,on],[controls,!on]]){g.inert=hidden;Object.assign(g.style,{opacity:hidden?'0':'1',visibility:hidden?'hidden':'visible',pointerEvents:hidden?'none':'auto',transform:'none'});}
    controls.querySelectorAll('button').forEach(button=>button.style.pointerEvents=on?'auto':'none');
    field().readOnly=on;
    if(on){
      spoken='';started=performance.now();announce('Recording. Press Escape to discard.');
      timer=setInterval(()=>{
        const n=Math.floor((performance.now()-started)/300);
        spoken=dictated.split(' ').slice(0,n).join(' ');one('heard').textContent=spoken;
        all('trace')[0]?.querySelectorAll('i').forEach((bar,i)=>{bar.style.transform='scaleY('+(.35+.65*Math.abs(Math.sin(n+i)))+')';});
      },100);
    }else{
      if(accept&&spoken)field().value=[field().value,spoken].filter(Boolean).join(' ');
      one('heard').textContent='';announce(accept?'Recording added to your message.':'Recording discarded.');change();field().focus();
    }
    one('draft').style.opacity=on?'1':'0';
  }
  function send(){
    const text=field().value.trim();if(!text)return;
    field().value='';change();announce('Message sent.');field().focus();
  }
  return {
    mounted(){
      clearInterval(timer);voice=false;current=-1;
      triggers=[one('icon-btn'),one('approval'),one('model'),one('row--folder'),one('row--apps')];menus=all('menu');
      field().oninput=change;
      document.addEventListener('pointerdown',outside);
    },
    click(e){
      const opt=e.target.closest('[role=option],[role^=menuitem]');if(opt&&current>=0){pick(opt);return true;}
      const b=e.target.closest('button');if(!b)return;
      if(triggers.includes(b)){open(triggers.indexOf(b));return true;}
      if(b.ariaLabel==='Voice input')recording(true);
      else if(b.ariaLabel==='Discard recording'||b.ariaLabel==='Use recording')recording(false,b.ariaLabel==='Use recording');
      else if(b.ariaLabel==='Send message')send();else return;
      return true;
    },
    keydown(e){
      if(e.key==='Escape'){if(current>=0)close(true);else if(voice)recording(false);else return;}
      else if(current>=0){
        if(e.key==='ArrowDown'||e.key==='ArrowUp')highlight(active+(e.key==='ArrowDown'?1:-1));
        else if(e.key==='Home'||e.key==='End')highlight(e.key==='Home'?0:options().length-1);
        else if(e.key==='Enter'||e.key===' ')pick(options()[active]);else if(e.key==='Tab'){close();return;}else return;
      } else if(e.target===field()&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing)send();
      else if(triggers.includes(e.target)&&e.key==='ArrowDown')open(triggers.indexOf(e.target));else return;
      e.preventDefault();return true;
    },
    pointerover(e){if(current>=0){const index=options().findIndex(o=>o.contains(e.target));if(index>=0&&active!==index)highlight(index);}}
  };
  function outside(e){
    if(current>=0&&!menus[current].contains(e.target)&&!triggers.some(t=>t?.contains(e.target)))close();
  }
}

function installNative(api) {
  const composer=installChatComposer(api),{one,all,selector,enter}=componentParts(api,'ui-dcc'),t=api.model.native.templates;
  const tasks=['Ingest pipeline','Client dashboard','Weekly update'];
  const questions=['Which queue should the ingest service use?','Which empty state for the dashboard?','Send the weekly update to Northwind?'];
  let index,waiting,small,choice,drafts;
  const message=text=>api.stage.querySelector('[data-part="dc-demo__text"]').textContent=text;
  const items=()=>[...one('box').querySelectorAll('[role=option]')];
  function updateSend(field) {
    const send=one('send'),disabled=!field.value.trim();
    api.setAttributes(send,{'aria-disabled':String(disabled),tabindex:disabled?'-1':'0'});
    send.disabled=disabled;
  }
  function refresh(){
    const inner=one('inner');inner.replaceChildren();if(!waiting.length)return;
    const box=api.insert(small?t.mini:t.full,inner),id=waiting[index];
    if(small){one('task',box).textContent=waiting.length+' decision'+(waiting.length===1?'':'s')+' waiting';enter(box);return;}
    const body=one('body',box);one('task',box).textContent=tasks[id];one('count',box).textContent=(index+1)+' of '+waiting.length;
    one('pager',box).style.display=waiting.length>1?'':'none';
    const q=one('q',body);q.textContent=questions[id];q.id='decision-question';
    box.setAttribute('aria-labelledby',q.id);body.replaceChildren(q);
    if(id===2)api.insert(t.facts,body);
    const opts=api.insert([t.rows,t.tiles,t.approve][id],body);opts.setAttribute('aria-labelledby',q.id);
    const own=api.insert(t['own'+id],body),field=one('input',own);
    field.ariaLabel='Something else: '+questions[id];field.value=drafts[id]||'';updateSend(field);
    items().forEach((node,i)=>{node.tabIndex=i===choice?0:-1;api.setAttributes(node,{'aria-selected':String(i===choice)});});
    enter(body);
  }
  function page(by){if(!waiting.length)return;index=(index+by+waiting.length)%waiting.length;choice=0;refresh();}
  function later(){small=true;one('sr').textContent='Later – '+waiting.length+' decisions waiting';refresh();}
  function resolve(value){
    if(!value?.trim())return;
    const reply=value==='Approve'?'Approved':value==='Decline'?'Declined':value.trim();message(reply+' – on it.');
    waiting.splice(index,1);index=Math.max(0,Math.min(index,waiting.length-1));choice=0;
    one('sr').textContent='Answered: '+value+'. '+(waiting.length?waiting.length+' decision'+(waiting.length>1?'s':'')+' waiting':'All decisions answered');refresh();
  }
  function pick(node){const label=one('title',node)?.textContent||node.innerText.split('\n').filter(x=>x!=='Recommended'&&!/^\d+$/.test(x)).at(-1);resolve(label);}
  return {
    mounted(){waiting=[0,1,2];index=0;choice=0;small=false;drafts={};composer.mounted();refresh();},
    click(e){if(composer.click(e))return true;
      const box=one('box'),b=e.target.closest('button');if(!b||!box?.contains(b))return;
      if(b.dataset.step)page(b.dataset.step==='next'?1:-1);
      else if(b===one('show')){small=false;refresh();}
      else if(b===one('link'))later();
      else if(b===one('send'))resolve(one('input').value);
      else if(b.matches('[role=option]'))pick(b);
      else return;return true;
    },
    pointerover(e){composer.pointerover(e);},
    input(e){if(e.target===one('input')){drafts[waiting[index]]=e.target.value;updateSend(e.target);}},
    keydown(e){
      if(composer.keydown(e))return true;
      if(!waiting.length||small||e.metaKey||e.ctrlKey||e.altKey)return;
      const field=one('input');
      if(e.target===field){if(e.key==='Enter')resolve(field.value);else return;}
      else if(e.target.matches('input,textarea')||e.target.closest('[data-part="dc-demo__composer"]'))return;
      else if(e.key==='Escape')later();
      else if(/^\d$/.test(e.key)){const n=Number(e.key)-1;if(n===items().length)field.focus();else if(items()[n])pick(items()[n]);else return;}
      else if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key)){const opts=items();choice=(choice+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+opts.length)%opts.length;opts.forEach((b,i)=>api.setAttributes(b,{'aria-selected':String(i===choice)}));opts[choice].focus();}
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
