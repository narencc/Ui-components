function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-rshc'),{templates:t,data:sources}=api.model.native;
  const sections=[
    [0,1,580,'Seats give way to included credits plus usage',[0,1,2,3]],
    [2,10.5,520,'Agents bundled into business plans, credits on top',[1,4,5,6,7]],
    [11.5,16,350,'Per resolved task, still rare but growing',[9,10]],
    [16.5,24,360,'Caching and batching keep model costs in check',[0,11,12,13]],
    [24,29,240,'A base fee, credits included, outcomes on top',[4,10,14]]
  ];
  const arrival=[0,0,0,0,0,0,1.4,1.4,1.4,1.4,1.4,1.4,1.4,1.4,1.4];
  const read=[0,0,0,0,3.6,5.5,8,10,11.5,13.5,15.5,18,20,23,26];
  let start,timer,halted,finished,elapsed,extra,open,rows,pinned;
  function dismiss(){one('pop')?.remove();if(open!==null&&rows[open]){rows[open].removeAttribute('data-open');rows[open].ariaSelected='false';}open=null;pinned=false;}
  function inspect(index){
    if(open===index)return;
    dismiss();const node=rows[index],source=sources[index];if(!node)return;
    open=index;node.dataset.open='';node.ariaSelected='true';
    const pop=api.insert(t['pop'+source.name]??t.pop,one('srcs').parentNode);
    pop.id='research-source-details';node.setAttribute('aria-controls',pop.id);
    if(!t['pop'+source.name]){const who=one('pop-who',pop);who.children[0].textContent=source.name;who.children[1].textContent=source.domain;one('quote',pop).textContent='Fin is priced per resolution.';}
    const parent=pop.parentNode.getBoundingClientRect(),r=node.getBoundingClientRect();pop.style.top=Math.min(parent.height-pop.offsetHeight,Math.max(3,r.bottom-parent.top))+'px';enter(pop);
  }
  function sourceState(i,time){return time>=read[i]?(i===8?'skipped':'read'):time>=Math.max(1.5,read[i]-1.65)?'reading':'queued';}
  function wire(){
    const svg=one('wires');if(!svg)return;
    const rect=svg.getBoundingClientRect();if(!rect.width||!rect.height)return;svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
    const index=open??rows.findIndex(n=>n?.dataset.status==='reading');if(index<0||!rows[index])return;
    const a=rows[index].getBoundingClientRect();all('sec').forEach((section,i)=>{
      if(!sections[i][4].includes(index))return;
      const b=section.getBoundingClientRect(),x1=a.right-rect.left,y1=a.top+a.height/2-rect.top,x2=b.left-rect.left,y2=b.top+b.height/2-rect.top,m=(x1+x2)/2;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M'+x1+' '+y1+' C'+m+' '+y1+' '+m+' '+y2+' '+x2+' '+y2);path.setAttribute('stroke','currentColor');path.setAttribute('opacity','.35');path.setAttribute('fill','none');svg.append(path);
    });
  }
  function draw(){
    if(!halted&&!finished)elapsed=(performance.now()-start)/1000;
    let readCount=0,sourceCount=0,words=0,done=0,citations=0,reading='';
    sources.forEach((s,i)=>{
      if(elapsed<arrival[i])return;
      let el=rows[i];if(!el){el=rows[i]=api.insert(t[s.name]??t.source,one('srcs'));el.tabIndex=0;el.ariaSelected='false';el.removeAttribute('data-open');enter(el);}
      const status=sourceState(i,elapsed);if(el.dataset.status!==status){el.dataset.status=status;const state=one('src-state',el);if(state&&t['icon'+status]!==undefined)api.replace(state,t['icon'+status]);}
      el.ariaLabel=s.name+', '+s.domain+', '+(status==='reading'?'reading now':status);
      sourceCount++;if(status==='read')readCount++;if(status==='reading')reading=s.name;
    });
    all('sec').forEach((el,i)=>{
      const [from,to,max,summary,refs]=sections[i],bonus=extra[i]||0;
      const amount=i===0?580:Math.max(0,Math.min(max,Math.round((elapsed-from)/(to-from)*max/10)*10));
      const total=amount+(amount?bonus:0),isDone=elapsed>=to;words+=total;done+=Number(isDone);
      const status=isDone?'done':elapsed>=from?'writing':'queued',head=one('sec-title',el);
      el.dataset.status=status;el.toggleAttribute('data-now',status==='writing');
      let label=one('words',head);if(total){if(!label)label=api.insert(t.words,head);label.textContent=total+' words';}else label?.remove();
      let dig=one('deeper',head);if(!dig&&!halted&&!isDone&&!extra[i]){dig=api.insert(t.deeper,head);dig.ariaLabel='Dig deeper into '+head.querySelector('b')?.textContent;}
      if(dig){const name=head.querySelector('[dir="auto"]')?.textContent||['Pricing models in use','What the big platforms charge','Paying per outcome','Model costs and margins','What to recommend'][i];dig.ariaLabel='Dig deeper into '+name;dig.style.display=halted||isDone||bonus?'none':'';}
      one('sec-sum',el).textContent=isDone?summary:status==='writing'?(halted?'':'Writing…'):'Waiting for sources';
      const cites=refs.filter(k=>rows[k]?.dataset.status==='read'&&elapsed>=from);citations+=cites.length;
      let box=one('cites',el);if(cites.length){
        if(!box)box=api.insert(t.cites,one('sec-line',el));
        if(box.dataset.refs!==cites.join(',')){box.dataset.refs=cites.join(',');box.ariaLabel=cites.length+' citations';box.replaceChildren();cites.slice(0,3).forEach(k=>{const icon=one('tile',rows[k]).cloneNode(true);icon.dataset.sourceIndex=k;icon.title=sources[k].name;box.append(icon);});if(cites.length>3)api.insert(t.more,box).textContent='+'+(cites.length-3);}
      }else box?.remove();
    });
    if(done===sections.length&&!halted&&!finished){finished=true;one('btn')?.remove();api.insert(t.report,one('head'));enter(one('btn'));}
    const state=one('state');state.dataset.status=halted?'stopped':finished?'done':'running';const sec=74+Math.floor(elapsed);state.textContent=halted?'Stopped':finished?'Done':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    const stats=all('stat');[readCount+' / '+sourceCount,String(Math.max(6,citations)),words.toLocaleString('en-US'),done+'/5'].forEach((v,i)=>{const b=stats[i]?.querySelector('b');if(b)b.textContent=v;});
    one('sr').textContent=halted?'Research stopped':finished?'Report ready':reading?'Reading '+reading:'Searching';wire();
  }
  return {mounted(){clearInterval(timer);halted=finished=false;open=null;extra={};rows=[];elapsed=0;start=performance.now();one('srcs').replaceChildren();draw();timer=setInterval(draw,240);},
    click(e){const src=e.target.closest(selector('src')),dig=e.target.closest(selector('deeper')),ref=e.target.closest('[data-source-index]');
      if(src){const i=rows.indexOf(src);if(open===i&&pinned)dismiss();else{inspect(i);pinned=true;}}else if(ref)inspect(+ref.dataset.sourceIndex);else if(dig){const i=all('sec').indexOf(dig.closest(selector('sec')));extra[i]=120;const tag=document.createElement('span');tag.textContent='Deeper';tag.style.cssText='font-size:11px;color:inherit;opacity:.7;margin-left:5px';dig.before(tag);draw();enter(dig.closest(selector('sec')));}
      else if(e.target.closest(selector('btn'))){if(!finished){halted=true;one('btn').remove();draw();}else{one('secs').scrollIntoView({block:'nearest'});enter(one('secs'));}}
      else if(e.target.closest(selector('chip'))){const text=e.target.textContent;const el=all('sec').find(s=>one('sec-title',s).textContent.includes(text));el?.scrollIntoView({block:'nearest'});enter(el);}
      else if(open!==null&&!e.target.closest(selector('pop')))dismiss();else return;return true;},
    pointerover(e){const src=e.target.closest(selector('src'));if(src&&!pinned)inspect(rows.indexOf(src));else if(!src&&!pinned&&!e.target.closest(selector('pop')))dismiss();},
    keydown(e){if(e.key==='Escape'){pinned=false;if(!rows[open]?.matches(':hover'))dismiss();return true;}const src=e.target.closest(selector('src'));if(!src)return;const i=rows.indexOf(src);
      if(['Enter',' '].includes(e.key))inspect(i);else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){const next=e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)));rows[next].focus();if(open!==null)inspect(next);}
      else return;e.preventDefault();return true;}
  };
}
