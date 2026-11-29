function installNative(api) {
  const {one,all,enter}=componentParts(api,'ui-cbxc');
  let picked,open,chips,invite,empty;
  const nameOf=item=>one('name',item).textContent;
  const list=optionList(api,'ui-cbxc','option',active=>{
    for(const item of all('option'))api.setAttributes(item,{'data-active':item===active?'true':null});
  });
  function reveal(value) {
    open=value;const field=list.field();
    api.setAttributes(field,{'aria-expanded':String(open)});
    api.setAttributes(one('toggle'),{'aria-label':open?'Close list':'Open list'});
    one('pop').style.display=open?'':'none';field.closest('[data-open]')?.setAttribute('data-open',String(open));
    if(open)list.filter(field.value);
  }
  function refresh() {
    invite?.remove();empty?.remove();invite=null;
    const q=list.field().value.trim();reveal(true);
    if(q&&!list.current()){
      empty=document.createElement('div');empty.textContent='No results for “'+q+'”';empty.style.cssText='padding:10px;font-size:12px;text-align:center;opacity:.65';
      one('list-inner').append(empty);
      invite=all('option')[0].cloneNode(true);invite.id='invite-reviewer';invite.dataset.invite=q;
      one('name',invite).textContent='Invite “'+q+'”';one('hint',invite).remove();one('avatar',invite).textContent='+';
      one('list-inner').append(invite);list.filter(q);
    }
  }
  function toggle(name,item) {
    const adding=!picked.has(name), field=list.field();
    if(adding){
      const chip=api.insert(api.model.native.templates.chip,chips), label=one('chip-label',chip);
      label.textContent=label.title=name;
      one('avatar',chip).textContent=item&&!item.dataset.invite?one('avatar',item).textContent:name[0].toUpperCase();
      const close=one('chip-x',chip);close.ariaLabel='Remove '+name;close.dataset.person=name;
      picked.set(name,chip);enter(chip);
    }else{picked.get(name).remove();picked.delete(name);}
    for(const option of all('option'))api.setAttributes(option,{'aria-selected':String(picked.has(nameOf(option)))});
    one('count').textContent=picked.size+' selected';one('live').textContent=name+(adding?' selected. ':' removed. ')+picked.size+' selected';
    chips.style.display=picked.size?'flex':'none';field.value='';field.focus();refresh();
  }
  function select(item){if(item)toggle(item.dataset.invite||nameOf(item),item);}
  return {
    mounted(){
      picked=new Map();const field=list.field();
      chips=api.insert(api.model.native.templates.chips,field.parentElement);chips.replaceChildren();field.before(chips);
      Object.assign(chips.style,{display:'none',maxWidth:'70%',overflowX:'auto',flexShrink:'1'});
      refresh();
      field.addEventListener('click',()=>reveal(true));
      document.addEventListener('pointerdown',e=>{if(!api.stage.contains(e.target))reveal(false);});
    },
    input:refresh,
    click(e){
      const button=e.target.closest('button'),item=e.target.closest('[role=option]');
      if(item)select(item);
      else if(button===one('toggle')){reveal(!open);list.field().focus();}
      else if(button?.dataset.person)toggle(button.dataset.person);
      else return;
      return true;
    },
    keydown(e){
      if(e.target!==list.field())return;
      if(e.key==='Escape'){e.preventDefault();reveal(false);return true;}
      if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();if(!open)reveal(true);else list.move(e.key);return true;}
      if(e.key==='Enter'){e.preventDefault();if(open)select(list.current());else reveal(true);return true;}
      if(e.key==='Backspace'&&!e.target.value&&picked.size){e.preventDefault();toggle([...picked.keys()].pop());return true;}
    }
  };
}
