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
  const popup=previewPopups(stage,theme), {part}=popup;
  const panelSelector=part('ui-popc'), infoSelector=part('pop-demo__info');
  const triggerSelector='button[aria-haspopup=dialog]';
  function showPanel(button,panel) {
    const info=button.matches(infoSelector);
    popup.open(panel,button,{side:info?'top':'bottom',align:info?'center':'end',gap:6});
  }
  popup.onMount(()=>{
    const panel=stage.querySelector(panelSelector);
    if(panel)showPanel(panel.parentElement.querySelector(triggerSelector),panel);
  });
  stage.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.matches(triggerSelector)){
      if(button===popup.anchor){popup.close();return;}
      const info=button.matches(infoSelector);
      const panel=popup.sample(info?'active1':'base',info?part('pop-demo__tip'):panelSelector);
      if(!info){
        const chosen=button.dataset.schedule || 'weekly';
        panel.querySelectorAll('input').forEach(input=>input.checked=input.value===chosen);
      }
      showPanel(button,panel);
    }else if(popup.panel?.contains(button)){
      if(button.textContent.trim()==='Save'){
        const selected=popup.panel.querySelector('input:checked');
        if(selected){
          popup.anchor.dataset.schedule=selected.value;
          const text=[...popup.anchor.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
          if(text)text.textContent={daily:'Every day',weekdays:'Weekdays',weekly:'Every Monday'}[selected.value];
        }
      }
      popup.close(undefined,true);
    }
  });

})();
