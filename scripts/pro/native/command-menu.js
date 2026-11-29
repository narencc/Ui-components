function installNative(api) {
  const {one,all}=componentParts(api,'ui-cmc');
  let generated,done,timer,defaultTip;
  const list=optionList(api,'ui-cmc','item',active=>{
    for(const item of all('item')) api.setAttributes(item,{'aria-selected':String(item===active)});
  });
  function refresh() {
    generated?.remove(); generated=null;
    const field=list.field(), q=field.value.trim();
    list.filter(q);
    if(q){
      generated=all('item')[1].cloneNode(true);
      generated.removeAttribute('style');generated.id='local-ask';generated.dataset.key='ask';
      one('name',generated).textContent='Ask assistant about “'+q+'”';
      one('hint',generated)?.remove();one('keys',generated)?.remove();
      for(const id of generated.querySelectorAll('[id]'))id.removeAttribute('id');
      one('inner').prepend(generated);list.filter(q);
    }
  }
  function run(item) {
    if(!item)return;
    clearTimeout(timer); done?.remove(); defaultTip.style.display='none';
    done=api.insert(api.model.native.templates.done,one('foot'));one('foot').prepend(done);
    one('done-text',done).textContent=item===generated?'Asked the assistant about “'+list.field().value.trim()+'”':one('name',item).textContent;
    timer=setTimeout(()=>{done?.remove();defaultTip.style.display='';},2200);
    list.field().focus({preventScroll:true});
  }
  return {
    mounted(){defaultTip=one('tip');refresh();
      api.stage.addEventListener('pointerover',e=>{const item=e.target.closest('[role=option]');if(item)list.set(item);});},
    input:refresh,
    click(e){const item=e.target.closest('[role=option]');if(item){run(item);return true;}},
    keydown(e){
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();list.field().focus();return true;}
      if(e.target!==list.field())return;
      if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();list.move(e.key);return true;}
      if(e.key==='Enter'){e.preventDefault();run(list.current());return true;}
      if(e.key==='Tab'){
        const groups=all('group').filter(g=>g.style.display!=='none');
        if(groups.length){e.preventDefault();const i=groups.indexOf(list.current()?.closest('[role=group]'));
          const group=groups[(i+(e.shiftKey?-1:1)+groups.length)%groups.length];
          list.set(list.items().find(item=>group.contains(item)));return true;}
      }
      if((e.metaKey||e.ctrlKey)&&/^[1-9]$/.test(e.key)){e.preventDefault();run(list.items()[Number(e.key)-1]);return true;}
      if(e.key==='Escape'){list.field().value='';refresh();return true;}
    }
  };
}
