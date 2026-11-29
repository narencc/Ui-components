  const popup = previewPopups(stage,theme), {part} = popup;
  const context = !!stage.querySelector(part('ctx-demo'));
  const prefix = context?'ui-ctxc__':'ui-dmc__';
  const panelSelector = part(prefix+'panel'), itemSelector = part(prefix+'item');
  const rowSelector = part(context?'ctx-demo__row':'dm-demo__row');
  const sortSelector = part('dm-demo__sort'), triggerSelector = part('dm-demo__more')+','+sortSelector;
  let owner, rootMenu, subMenu, longPress;
  function dismiss(focus=false) {
    popup.close(undefined,focus); rootMenu=subMenu=null;
  }
  function openMenu(button,point,focus=false) {
    dismiss();owner=button;
    const sort=button.matches(sortSelector);
    rootMenu=popup.sample(sort?'active0':'base',panelSelector);
    popup.open(rootMenu,button,{align:context?'start':'end',point,gap:point?0:4});
    if(focus)rootMenu.querySelector(itemSelector)?.focus();
  }
  function openSub(row,focus=false) {
    if(popup.anchor===row && popup.panel===subMenu)return;
    const original=row.closest(panelSelector), menu=original.cloneNode(false);
    const list=original.querySelector('[role=menu]').cloneNode(false);
    list.removeAttribute('id');list.setAttribute('aria-label','Move to');
    menu.append(list);menu.removeAttribute('id');menu.removeAttribute('popover');
    const sample=original.querySelector(itemSelector);
    for(const name of ['Evals','Agents','Experiments','Archive']){
      const item=sample.cloneNode(true);item.removeAttribute('id');item.removeAttribute('aria-controls');
      item.querySelector(part(prefix+'text')).textContent=name;item.querySelector('kbd')?.remove();
      list.append(item);
    }
    subMenu=menu;popup.open(menu,row,{side:'right',gap:4});
    if(focus)list.firstElementChild.focus();
  }
  function choose(item) {
    if(item.hasAttribute('aria-haspopup')){openSub(item,true);return;}
    const text=item.querySelector(part(prefix+'text'))?.textContent || item.textContent.trim();
    const row=owner.closest(rowSelector), name=row?.querySelector('[data-part$="__name"]')?.textContent;
    if(owner.matches(sortSelector)){
      const label=[...owner.childNodes].find(n=>n.nodeType===Node.TEXT_NODE && n.textContent.trim());
      const value=owner.querySelector('[data-part$="__muted"]');
      if(value?.nextSibling?.nodeType===Node.TEXT_NODE)value.nextSibling.textContent=' '+text;
      else if(label)label.textContent=text;
    }
    const note=stage.querySelector(part(context?'ctx-demo__note':'dm-demo__note'));
    if(note && name && popup.panel===subMenu)note.textContent=name+' → '+text;
    dismiss(true);
  }
  popup.onMount(()=>{
    rootMenu=stage.querySelector(panelSelector);subMenu=null;
    if(!rootMenu)return;
    owner=context?stage.querySelector(rowSelector):rootMenu.parentElement.querySelector(triggerSelector);
    popup.open(rootMenu,owner,{align:context?'start':'end'});
  });
  stage.addEventListener('click',event=>{
    const item=event.target.closest(itemSelector);
    if(item){choose(item);return;}
    const button=event.target.closest(triggerSelector);
    if(button){if(popup.anchor===button)dismiss();else openMenu(button);}
  });
  stage.addEventListener('pointerover',event=>{
    const item=event.target.closest(itemSelector);
    if(item?.hasAttribute('aria-haspopup'))openSub(item);
    else if(item&&subMenu && !subMenu.contains(item))popup.close(subMenu);
  });
  stage.addEventListener('keydown',event=>{
    const target=event.target, row=target.closest(rowSelector);
    if(context && row && (event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')){
      event.preventDefault();openMenu(row,null,true);return;
    }
    const item=target.closest(itemSelector), menu=item?.closest('[role=menu]');
    if(!context && target.matches(triggerSelector)&&['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();openMenu(target,null,true);return;
    }
    if(!menu)return;
    const items=[...menu.children].filter(el=>el.matches(itemSelector) && el.getAttribute('aria-disabled')!=='true');
    if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      event.preventDefault();const i=items.indexOf(item);
      items[event.key==='Home'?0:event.key==='End'?items.length-1:(i+(event.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
    }else if(event.key==='ArrowLeft' && subMenu?.contains(item)){event.preventDefault();popup.close(subMenu,true);}
    else if(event.key==='ArrowRight'&&item.hasAttribute('aria-haspopup')){event.preventDefault();openSub(item,true);}
    else if([' ','Enter'].includes(event.key)){event.preventDefault();choose(item);}
  });
  if(context){
    let pressStart;
    stage.addEventListener('contextmenu',event=>{
      const row=event.target.closest(rowSelector) || event.target.closest(part('ctx-demo__area'));
      if(row){event.preventDefault();openMenu(row,{x:event.clientX,y:event.clientY});}
    });
    stage.addEventListener('pointerdown',event=>{
      const row=event.target.closest(rowSelector);if(!row||event.pointerType!=='touch')return;
      pressStart={x:event.clientX,y:event.clientY};clearTimeout(longPress);longPress=setTimeout(()=>openMenu(row,{x:event.clientX,y:event.clientY}),500);
    });
    stage.addEventListener('pointermove',event=>{if(pressStart && Math.hypot(event.clientX-pressStart.x,event.clientY-pressStart.y)>8)clearTimeout(longPress);});
    for(const type of ['pointerup','pointercancel'])stage.addEventListener(type,()=>{clearTimeout(longPress);pressStart=null;});
  }
