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
