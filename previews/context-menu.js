// Position an open panel inside its own preview viewport, including after its contents change.
function anchorPreviewPanel(panel, anchor, {align = 'start', side = 'bottom', gap = 4, point, measure = anchor, maxHeight = Infinity} = {}) {
  const pad = 4;
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const style = panel.style;
  Object.assign(style, {position:'fixed', inset:'auto', margin:'0', transform:'none', boxSizing:'border-box',
    maxWidth:'calc(100vw - 8px)', minWidth:'min(' + getComputedStyle(panel).minWidth.replace(/^auto$/, '0px') + ', calc(100vw - 8px))'});
  if (panel.showPopover) {
    panel.setAttribute('popover','manual');
    panel.showPopover();
  }
  let frame;
  function place() {
    if (!panel.isConnected || !anchor.isConnected) return;
    const r = measure.getBoundingClientRect(), width = panel.offsetWidth;
    const left = point?.x ?? r.left, top = point?.y ?? r.top;
    const right = point?.x ?? r.right, bottom = point?.y ?? r.bottom;
    const above = top - gap - pad, below = innerHeight - bottom - gap - pad;
    let x = align === 'end' ? right - width : align === 'center' ? (left + right - width) / 2 : left;
    let y, available, placed;
    if (side === 'right' && (innerWidth - right >= width + gap + pad || left >= width + gap + pad)) {
      placed = innerWidth - right >= width + gap + pad ? 'right' : 'left';
      x = placed === 'right' ? right + gap : left - gap - width;
      available = innerHeight - pad * 2;
      y = top;
    } else {
      const wanted = Math.min(maxHeight, Math.max(panel.offsetHeight, panel.scrollHeight));
      const up = side === 'top' ? above >= wanted || above > below : below < wanted && above > below;
      placed = up ? 'top' : 'bottom';
      available = Math.max(1, up ? above : below);
      style.maxHeight = Math.min(maxHeight, available) + 'px';
      y = up ? top - gap - panel.offsetHeight : bottom + gap;
    }
    style.maxHeight = Math.min(maxHeight, available) + 'px';
    style.overflowY = 'auto';
    style.left = clamp(x, pad, innerWidth - width - pad) + 'px';
    style.top = clamp(y, pad, innerHeight - panel.offsetHeight - pad) + 'px';
    panel.dataset.side = placed;
  }
  function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); }
  const observer = new ResizeObserver(schedule);
  observer.observe(measure); observer.observe(panel);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);
  place();
  return () => {
    cancelAnimationFrame(frame); observer.disconnect();
    window.removeEventListener('resize', schedule);
    window.removeEventListener('scroll', schedule, true);
  };
}

function previewPopups(stage, theme) {
  const stack = [];
  const part = name => '[data-part~="' + name + '"]';
  function sample(view, selector) {
    return document.getElementById(view + '-' + theme)?.content.querySelector(selector)?.cloneNode(true);
  }
  function close(panel = stack[0]?.panel, focus = false) {
    const index = stack.findIndex(entry => entry.panel === panel);
    if (index < 0) return;
    const removed = stack.splice(index);
    for (const entry of removed.reverse()) {
      entry.dispose(); entry.panel.remove();
      if (entry.anchor.hasAttribute('aria-expanded')) entry.anchor.setAttribute('aria-expanded','false');
    }
    if (focus) removed.at(-1).anchor.focus({preventScroll:true});
  }
  function open(panel, anchor, options) {
    if (!panel || !anchor) return;
    const parent = stack.findIndex(entry => entry.panel.contains(anchor));
    if (stack[parent + 1]) close(stack[parent + 1].panel);
    if (!panel.isConnected) anchor.parentElement.append(panel);
    if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded','true');
    stack.push({panel, anchor, dispose:anchorPreviewPanel(panel,anchor,options)});
  }
  document.addEventListener('pointerdown', event => {
    if (stack.length && !stack.some(({panel,anchor}) => panel.contains(event.target) || anchor.contains(event.target))) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && stack.length) {
      event.preventDefault(); close(stack.at(-1).panel,true);
    }
  });
  function onMount(install) {
    new MutationObserver(() => { close(); install(); }).observe(stage,{childList:true});
    install();
  }
  return {part,sample,open,close,onMount,get panel(){return stack.at(-1)?.panel;},get anchor(){return stack.at(-1)?.anchor;}};
}

// The exported document contains only the local markup, styles, and preview states.
(() => {
  const settings = JSON.parse(document.getElementById('preview-settings').textContent);
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const theme = new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  let state = 'base';
  let running = true;
  const controls = 'button:not(:disabled),[role=button],[role=treeitem],[role=tab],[role=radio],[role=option],summary,[role=switch],[role=checkbox],input[type=checkbox],input[type=radio]';
  function show(next) {
    const prefix = next === 'base' && compact.matches ? 'mobile' : next;
    const template = document.getElementById(prefix+'-'+theme) || document.getElementById(next+'-'+theme);
    if (!template) return;
    stage.replaceChildren(template.content.cloneNode(true));
    state = next;
  }
  function label(control) {
    return (control.getAttribute('aria-label') || control.title || control.innerText || '').trim().slice(0,160);
  }
  function activate(event) {
    const target=event.target.closest(controls);
    if (!target) return;
    running=false;
    const key=label(target),index=[...stage.querySelectorAll(controls)].indexOf(target);
    const match=settings.actions.find(a=>a.label===key&&a.index===index)||settings.actions.find(a=>a.label===key);
    if(match && match.view!==state)show(match.view);
    else if(state!=='base')show('base');
    else return;
    const replacement=[...stage.querySelectorAll(controls)].find(n=>label(n)===key);
    replacement?.focus({preventScroll:true});
  }
  if (settings.actions.some(action => action.hover)) {
    const selector = '[data-part~="hvc-demo__link"]';
    const cardSelector = '[data-part="ui-hvcc"]';
    let closeTimer;
    function closeCard() {
      const card = stage.querySelector(cardSelector);
      if (card) card.style.display = 'none';
    }
    function hover(event) {
      const link = event.target.closest(selector);
      clearTimeout(closeTimer);
      if (!link) {
        if (!event.target.closest(cardSelector)) closeTimer = setTimeout(closeCard, 120);
        return;
      }
      const index = [...stage.querySelectorAll(selector)].indexOf(link);
      const target = settings.actions.find(action => action.hover && action.index === index);
      if (!target) return;
      running = false;
      if (state !== target.view) show(target.view);
      const anchor = stage.querySelectorAll(selector)[index];
      const card = stage.querySelector(cardSelector);
      if (!card || !anchor) return;
      card.style.display = 'block';
      const rect = anchor.getBoundingClientRect();
      Object.assign(card.style, {
        position:'fixed', zIndex:'3', margin:'0', right:'auto', bottom:'auto',
        top: (rect.bottom + 8 + card.offsetHeight <= innerHeight ? rect.bottom + 8 : Math.max(4, rect.top - card.offsetHeight - 8)) + 'px',
        left: Math.max(4, Math.min(rect.left, innerWidth - card.offsetWidth - 4)) + 'px'
      });
      if (event.type === 'focusin' && document.activeElement !== anchor) anchor.focus();
    }
    stage.addEventListener('pointerover', hover);
    stage.addEventListener('focusin', hover);
    stage.addEventListener('pointerleave', closeCard);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') requestAnimationFrame(closeCard);
    });
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state!=='base')show('base')});
  stage.addEventListener('input',()=>running=false);
  compact.addEventListener('change',()=>show('base'));
  show('base');
  if(settings.phases && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    let phase=0;setInterval(()=>{if(running&&!document.hidden){phase=(phase+1)%(settings.phases+1);show(phase?'phase'+phase:'base')}},3200);
  }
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

})();
