function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rctc');
  const nodes=api.model.native.data,t=api.model.native.templates;
  const checking=['stripe','fixtures','percent','recompute'],p=name=>({p:'ui-rctc__'+name});
  let timer,state,selected,following,phase;
  const cards=()=>all('card');
  function statusLabel(id){
    const s=state[id];
    if(s==='failed')return 'Failed';
    if(s==='open')return 'Not checked';
    if(s==='checking')return 'Checking';
    return nodes[id].meta;
  }
  function panel(){
    const id=selected,entry=nodes[id],s=state[id],finished=['confirmed','ruled-out'].includes(s);
    const box=one('panel-in'),head=one('panel-head'),fileList=one('panel-files');
    box.replaceChildren(head);head.replaceChildren();
    const tile=one('tile',cards().find(c=>c.dataset.id===id));if(tile)head.append(tile.cloneNode(true));
    api.insert(['span',p('panel-name'),entry.name],head);
    if(id!=='failure')api.insert(['span',p('panel-meta'),statusLabel(id)],head);
    const verdict=id==='failure'?(state.coupon==='confirmed'?'':'5 hypotheses to check.'):finished?entry.verdict:s==='checking'?'Checking this now…':'Not checked yet.';
    api.insert(['p',{...p('verdict'),dir:'auto'},verdict],box);
    box.append(fileList);fileList.replaceChildren();
    for(const path of entry.files){
      const item=api.insert(t.file,fileList);item.title=one('file-name',item).textContent=path;
    }
    if(finished&&entry.code){
      const evidence=api.insert(['div',p('evidence')],box);
      api.insert(['span',p('label'),entry.label,['span',p('source'),entry.source]],evidence);
      api.insert(['pre',{...p('code'),tabindex:'0','aria-label':entry.label},entry.code],evidence);
    }
    if(s==='confirmed'&&id!=='coupon')api.insert(t.actions,box);
    api.setAttributes(one('panel'),{'data-status':s});one('panel').style.height='auto';
  }
  function paint(){
    const found=state.coupon==='confirmed';
    for(const card of cards()){
      const id=card.dataset.id,selectedHere=id===selected,active=state[id];
      api.setAttributes(card,{'data-status':active,'aria-selected':String(selectedHere),tabindex:selectedHere?'0':'-1',
        'data-path':found&&['failure','coupon','percent','recompute'].includes(id)?'':null,
        'aria-label':nodes[id].name+', '+(id==='failure'?'failed':statusLabel(id).split(' · ')[0].toLowerCase())+(id==='coupon'?', all of 2 below':'')});
      const m=one('meta',card);
      if(id==='failure'){
        let badge=one('state',m);
        if(phase>0){badge=badge||api.insert(['span',p('state')],m);badge.textContent=found?'Cause found':'Investigating';}
        else badge?.remove();
      }else{
        let status=one('state',m);if(!status)status=api.insert(['span',p('state')],m);
        status.textContent=statusLabel(id).replace(/^Root cause · .+$/,'Root cause');
        api.setAttributes(status,{'data-status':active});
      }
    }
    all('line').slice(0,5).forEach((line,i)=>api.setAttributes(line,{'data-status':state[['coupon','percent','recompute','stripe','fixtures'][i]]}));
    one('sum').textContent='5 hypotheses · '+Object.values(state).filter(s=>s==='ruled-out').length+' ruled out';
    panel();
  }
  function reset(){
    state=Object.fromEntries(Object.keys(nodes).map(id=>[id,id==='failure'?'failed':'open']));
    selected='failure';phase=0;following=true;
  }
  function progress(){
    if(phase===8){reset();paint();timer=setTimeout(progress,1750);return;}
    const index=Math.floor(phase/2),id=checking[index],start=phase%2===0;
    state[id]=start?'checking':nodes[id].status;
    if(index>=2)state.coupon='checking';
    if(!start&&index===3)state.coupon='confirmed';
    if(following)selected=!start&&index===3?'percent':id;
    phase++;paint();enter(one('panel-in'));
    timer=setTimeout(progress,phase===8?9700:start?1800:870);
  }
  function choose(card){
    following=false;selected=card.dataset.id;paint();enter(one('panel-in'));
  }
  return {
    mounted(){clearTimeout(timer);reset();timer=setTimeout(progress,1750);},
    click(e){
      const card=e.target.closest('[role=treeitem]');
      if(card){choose(card);return true;}
      if(e.target.closest('button')?.textContent==='Retry from here'){
        clearTimeout(timer);reset();paint();timer=setTimeout(progress,1750);return true;
      }
    },
    keydown(e){
      const card=e.target.closest('[role=treeitem]');if(!card)return;
      const list=cards(),i=list.indexOf(card);
      const next={ArrowDown:i+1,ArrowUp:i-1,ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:list.length-1,Enter:i,' ':i}[e.key];
      if(next===undefined)return;
      e.preventDefault();const target=list[Math.max(0,Math.min(list.length-1,next))];choose(target);target.focus();return true;
    }
  };
}
