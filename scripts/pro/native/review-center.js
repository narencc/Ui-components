function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rvcc'),t=api.model.native.templates;
  let items,queue,selected,filter,mode,history,edits,arrive;
  const timers=new Set();
  function stopDemo(){for(const timer of timers)clearTimeout(timer);timers.clear();}
  function later(time,action){timers.add(setTimeout(action,time));}
  const by=name=>api.model.native.data[name];
  function matches(id,f){
    const row=one('row',items[id]);
    return f===0 || (f===1?row.dataset.risk==='high':Number(row.ariaLabel.match(/(\d+)%/)?.[1])<70);
  }
  const shown=()=>queue.filter(id=>matches(id,filter));
  function render(){
    const visible=shown(),list=one('list'),stage=one('stage'),actions=one('actions');
    if(!visible.includes(selected))selected=visible[0];
    const count=items.length+24,reviewed=count-queue.length;
    one('count').textContent=reviewed+' of '+count+' reviewed';one('fill').style.width=(reviewed/count*100)+'%';
    const oldest=queue.reduce((m,id)=>Math.max(m,parseInt(one('wait',items[id]).textContent)||0),0);
    one('oldest').textContent=oldest?'oldest '+oldest+'m':'';
    all('filter').forEach((b,i)=>{api.setAttributes(b,{'aria-pressed':String(i===filter)});b.lastElementChild.textContent=queue.filter(id=>matches(id,i)).length;});
    list.replaceChildren(...visible.map(i=>items[i]));
    for(const i of visible){
      const row=one('row',items[i]);api.setAttributes(row,{'aria-current':i===selected?'true':null,tabindex:i===selected?'0':'-1'});items[i].style.opacity='1';
    }
    stage.replaceChildren();actions.replaceChildren();api.setAttributes(actions,{'data-mode':mode});
    if(selected===undefined){
      api.insert(t.none,list);api.insert(t.empty,stage);actions.hidden=true;
    }else{
      actions.hidden=false;
      const card=api.insert(t['card'+selected],stage);
      if(mode==='reject'){
        api.insert(t.reasonTitle,actions);for(let i=0;i<4;i++)api.insert(t['why'+i],actions);api.insert(t.cancel,actions);
      }else if(mode==='edit'){
        const edit=api.insert(t.editor,card),field=edit.querySelector('textarea');
        field.value=edits.get(selected)??by(selected)??'';
        const mirror=one('mirror',edit);if(mirror)mirror.textContent=field.value;
        const proposal=one('proposal',card);if(proposal)proposal.style.display='none';
        api.insert(t.save,actions);
        api.insert(['button',{p:'ui-rvcc__btn',type:'button','data-cancel':'', 'aria-keyshortcuts':'Escape'},'Cancel ',['kbd',{p:'ui-rvcc__kbd'},'Esc']],actions);
        field.focus();
      }else{
        api.insert(t.standard,actions);const edit=all('btn',actions).find(b=>b.getAttribute('aria-keyshortcuts')==='E');
        if(edit)edit.disabled=!by(selected);
      }
      enter(card);
    }
    one('undo')?.remove();
    const previous=history.at(-1);
    if(previous){
      const undo=api.insert(t.undo,one('head'));api.setAttributes(undo,{'data-decision':previous.type});
      one('undo-text',undo).lastChild.textContent=previous.label;
    }
  }
  function decide(type,label){
    if(selected===undefined)return;
    const id=selected,index=queue.indexOf(id);
    if(type==='edited')edits.set(id,one('editor').querySelector('textarea').value);
    const row=items[id],skipped=!!one('skipped',row);
    queue.splice(index,1);
    if(type==='skip'){
      queue.push(id);if(!skipped)api.insert(t.skipLabel,one('row-meta',row));
    }
    history.push({id,index,type,label,skipped});
    selected=shown()[Math.min(index,shown().length-1)];mode='view';render();
    one('sr').textContent=label+': '+one('row-title',row).textContent;
  }
  function undo(){
    const change=history.pop();if(!change)return;
    queue=queue.filter(id=>id!==change.id);queue.splice(change.index,0,change.id);
    if(!change.skipped)one('skipped',items[change.id])?.remove();
    filter=matches(change.id,filter)?filter:0;selected=change.id;mode='view';render();
  }
  function interaction(e){
    const b=e.target.closest('button');if(!b)return;
    if(b===all('filter')[filter])return true;
    stopDemo();
    if(b===one('undo-btn'))undo();
    else if(all('filter').includes(b)){filter=all('filter').indexOf(b);mode='view';render();}
    else if(all('row').includes(b)){selected=items.findIndex(n=>n.contains(b));mode='view';render();}
    else if(all('reason').includes(b))decide('rejected','Rejected · '+b.lastChild.textContent.trim());
    else if(b===one('cancel')||b.hasAttribute('data-cancel')){mode='view';render();}
    else if(mode==='edit'&&b.textContent.includes('Approve'))decide('edited','Approved with edits');
    else{
      const key=b.getAttribute('aria-keyshortcuts');
      if(key==='A')decide('approved','Approved');
      else if(key==='S')decide('skip','Skipped');
      else if(key==='R'){mode='reject';render();}
      else if(key==='E'&&!b.disabled){mode='edit';render();}
      else return;
    }
    return true;
  }
  return {
    mounted(){
      stopDemo();clearTimeout(arrive);items=all('item');queue=items.map((_,i)=>i);selected=filter=0;mode='view';edits=new Map();history=[];render();
      arrive=setTimeout(()=>{
        const index=items.length,el=api.insert(t.arrival,one('list'));items.push(el);queue.splice(Math.min(1,queue.length),0,index);
        if(mode==='edit'){
          const next=items[queue[2]];if(next?.isConnected)one('list').insertBefore(el,next);
          one('count').textContent=(24+items.length-queue.length)+' of '+(24+items.length)+' reviewed';
          all('filter').forEach((button,i)=>button.lastElementChild.textContent=queue.filter(id=>matches(id,i)).length);
        }else render();
        enter(el);
      },7800);
      if(api.quiet.matches)return;
      later(4550,()=>{mode='reject';render();});
      later(5250,()=>decide('rejected','Rejected · Too risky'));
      later(7500,()=>{mode='edit';render();});
      later(9500,()=>decide('edited','Approved with edits'));
      later(11900,()=>{mode='reject';render();});
      later(12650,()=>decide('rejected','Rejected · Not allowed'));
      later(15200,()=>decide('skip','Skipped'));
      for(const at of [17650,18850,19650,20550,21400,22200])later(at,()=>decide('approved','Approved'));
      later(25900,api.reset);
    },
    click:interaction,
    input(e){stopDemo();if(mode==='edit'&&e.target.tagName==='TEXTAREA'){const mirror=one('mirror');if(mirror)mirror.textContent=e.target.value;}},
    keydown(e){
      stopDemo();
      if(mode==='edit'){
        if(e.key==='Escape'){e.preventDefault();mode='view';render();return true;}
        if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();decide('edited','Approved with edits');return true;}
        return;
      }
      if(e.key==='Escape'&&mode==='reject'){mode='view';render();return true;}
      if(e.key.toLowerCase()==='z'){e.preventDefault();undo();return true;}
      const button=api.stage.querySelector('[aria-keyshortcuts="'+CSS.escape(e.key.toUpperCase())+'"]');
      if(button&&!button.disabled){e.preventDefault();button.click();return true;}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();const ids=shown(),i=ids.indexOf(selected);selected=ids[Math.max(0,Math.min(ids.length-1,i+(e.key==='ArrowDown'?1:-1)))];mode='view';render();one('row',items[selected])?.focus();return true;
      }
    }
  };
}
