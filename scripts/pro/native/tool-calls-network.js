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
