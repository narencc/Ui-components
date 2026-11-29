function installNative(api){
  const parts=componentParts(api,'ui-hsc'),{one,all}=parts;
  const popup=diagramDialog(api,parts),t=api.model.native.templates;
  const dependencies=[[],[0],[1],[1],[2],[3,4],[5],[6]], owner=[0,1,2,3,4,0,5,0];
  const duration=[0,2100,4430,2030,2550,4250,2600,0];
  const words={queued:'Queued',active:'Running',waiting:'Waiting',done:'Done',rejected:'Rejected',skipped:'Skipped'};
  let state,timers,labels;
  function details(){
    const panel=popup.element;if(!panel)return;
    const node=all('node').indexOf(popup.anchor),lane=all('lane-btn').indexOf(popup.anchor);
    if(node>=0){
      const status=all('chip',panel).find(c=>c.hasAttribute('data-status'));
      if(status){api.setAttributes(status,{'data-status':state[node]});status.textContent=words[state[node]];}
      panel.querySelector('[data-decisions]')?.remove();
      if(node===5 && state[5]==='waiting'){
        const actions=api.insert(['div',{p:'ui-hsc__card-actions','data-decisions':''}],panel);
        for(const label of ['Reject','Approve'])api.insert(['button',{type:'button',p:'ui-hsc__btn','data-decision':label},label],actions);
      }
    } else if(lane>=0){
      const indices=[1,2,3,4,5,6].filter(i=>owner[i]===lane),stats=one('card-stats',panel)?.querySelectorAll('dd');
      if(stats?.length>1)stats[1].textContent=indices.filter(i=>state[i]==='done').length;
      const last=all('chip',panel).at(-1);
      if(lane&&last){const working=indices.some(i=>state[i]==='active');api.setAttributes(last,{'data-status':working?'active':null});last.textContent=working?'Working':'Idle';}
    }
    popup.position();
  }
  function paint(){
    all('node').forEach((b,i)=>api.setAttributes(b,{'data-status':state[i],'aria-label':labels[i]+', '+words[state[i]]}));
    const edges=dependencies.flatMap((deps,to)=>deps.map(from=>[from,to]));
    all('edge').forEach((edge,i)=>{
      if(!edges[i])return;
      const [from,to]=edges[i],s=state[to]==='done'?'done':state[from]==='done'&&state[to]!=='queued'?'live':'queued';
      api.setAttributes(edge,{'data-state':s});
    });
    const n=state.slice(1,7).filter(s=>s==='done').length;
    one('count').textContent=n+' of 6';const status=one('state'),label=state.includes('rejected')?'Rejected':n===6?'Done':state.includes('waiting')?'Waiting for you':'Running';
    status.lastChild.textContent=label;api.setAttributes(status,{'data-state':state.includes('rejected')?'rejected':n===6?'done':state.includes('waiting')?'waiting':'active'});
    details();
  }
  function complete(i){
    if(!['active','waiting'].includes(state[i]))return;
    state[i]='done';advance();
  }
  function advance(){
    state.forEach((status,i)=>{
      if(status!=='queued'||!dependencies[i].every(k=>state[k]==='done'))return;
      if(i===7){state[i]='done';timers.push(setTimeout(start,4000));}
      else {state[i]=i===5?'waiting':'active';timers.push(setTimeout(()=>complete(i),duration[i]));}
    });
    paint();
  }
  function start(){timers.forEach(clearTimeout);timers=[];state=['done',...Array(7).fill('queued')];advance();}
  return {
    mounted(){popup.close();(timers||[]).forEach(clearTimeout);timers=[];labels=all('node').map(b=>b.ariaLabel.split(', ').slice(0,-1).join(', '));start();},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.decision && state[5]==='waiting'){
        if(b.dataset.decision==='Approve')complete(5);
        else start();
        popup.close();return true;
      }
      const node=all('node').indexOf(b),lane=all('lane-btn').indexOf(b);
      if(node>=0||lane>=0){popup.open(b,t[node>=0?'node'+node:'lane'+lane]);details();return true;}
    }
  };
}
