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
