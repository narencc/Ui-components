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
  // Each field owns its selection and opens its list against its own box.
  const menus = previewPopups(stage, theme);
  const time = Boolean(stage.querySelector(menus.part('ui-tpkc__input')));
  const prefix = time ? 'ui-tpkc__' : 'ui-selc__';
  const part = name => menus.part(prefix + name);
  const fields = () => [...stage.querySelectorAll(part(time ? 'input' : 'trigger'))];
  let current;
  const searches = new WeakMap();
  function minutes(value) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  }
  function optionLabel(option) {
    return option.querySelector(part(time ? 'time' : 'option-label')).textContent;
  }
  function highlight(option) {
    if (!option) return;
    const list = menus.panel;
    list.querySelector('[data-active]')?.removeAttribute('data-active');
    option.dataset.active = 'true';
    current.setAttribute('aria-activedescendant', option.id);
    const glow = list.querySelector(part('glow'));
    if (glow) {
      glow.style.transform = 'translateY(' + option.offsetTop + 'px)';
      glow.style.height = option.offsetHeight + 'px';
    }
    const row = option.getBoundingClientRect(), box = list.getBoundingClientRect();
    if (row.top < box.top) list.scrollTop += row.top - box.top;
    else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom;
  }
  function openField(field) {
    current = field;
    const index = fields().indexOf(field);
    const anchor = time ? field.closest(part('box')) : field;
    const list = menus.sample('active' + (time ? 0 : index), part('list'));
    if (!list) return;
    if (time) {
      const sample = list.querySelector('[role=option]');
      list.replaceChildren();
      const step = index ? 30 : 15, start = index ? minutes(fields()[0].value) : 0;
      for (let m = start; m < 1440; m += step) {
        const row = sample.cloneNode(true);
        row.querySelector(part('time')).textContent = [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2,'0')).join(':');
        list.append(row);
      }
    }
    const value = time ? field.value : field.querySelector(part('value')).textContent;
    list.id = field.getAttribute('aria-controls');
    list.setAttribute('aria-labelledby', field.getAttribute('aria-labelledby') || field.id);
    for (const [i,row] of [...list.children].entries()) {
      if (!row.matches('[role=option]')) continue;
      row.id = list.id + '-option-' + i;
      row.dataset.index = i;
      row.removeAttribute('data-active');
      row.setAttribute('aria-selected', String(optionLabel(row) === value));
      const check = row.querySelector(part('check'));
      if (check) check.style.visibility = optionLabel(row) === value ? 'visible' : 'hidden';
    }
    list.style.width = anchor.getBoundingClientRect().width + 'px';
    menus.open(list, field, {measure:anchor, maxHeight:time ? 264 : 288});
    highlight(list.querySelector('[aria-selected=true]') || list.querySelector('[role=option]'));
  }
  function choose(row) {
    if (row.getAttribute('aria-disabled') === 'true') return;
    const label = optionLabel(row);
    if (time) current.value = label;
    else {
      const value = current.querySelector(part('value'));
      value.textContent = value.title = label;
      const icon = current.querySelector(part('icon')), next = row.querySelector(part('icon'));
      if (icon && next) icon.replaceChildren(...next.cloneNode(true).childNodes);
    }
    current.dispatchEvent(new Event('change', {bubbles:true}));
    menus.close(undefined, true);
    current.removeAttribute('aria-activedescendant');
  }
  stage.addEventListener('click', event => {
    const row = event.target.closest('[role=option]');
    if (row && menus.panel?.contains(row)) { choose(row); return; }
    const anchor = event.target.closest(part(time ? 'box' : 'trigger'));
    if (!anchor) return;
    const field = time ? anchor.querySelector('input') : anchor;
    if (menus.anchor === field) menus.close(); else openField(field);
  });
  function typeahead(field, key) {
    const now = performance.now(), previous = searches.get(field);
    const text = previous && now - previous.at < 700 ? previous.text + key : key;
    searches.set(field, {text, at:now});
    const list = menus.panel || menus.sample('active' + fields().indexOf(field), part('list'));
    const rows = [...list.querySelectorAll('[role=option]')];
    const from = menus.panel ? rows.findIndex(row => row.hasAttribute('data-active')) :
      rows.findIndex(row => optionLabel(row) === field.querySelector(part('value')).textContent);
    const start = Math.max(0, from + (text.length === 1 ? 1 : 0));
    const match = rows.slice(start).concat(rows.slice(0,start)).find(row =>
      row.getAttribute('aria-disabled') !== 'true' && optionLabel(row).toLowerCase().startsWith(text.toLowerCase()));
    if (!match) return;
    if (menus.panel) highlight(match);
    else {current = field; choose(match);}
  }
  stage.addEventListener('pointermove', event => {
    if (time || event.pointerType !== 'mouse') return;
    const row = event.target.closest('[role=option]');
    if (row && menus.panel?.contains(row) && row.getAttribute('aria-disabled') !== 'true') highlight(row);
  });
  stage.addEventListener('keydown', event => {
    if (!fields().includes(event.target)) return;
    if (event.key === 'Tab') { menus.close(); return; }
    if (!time && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.length === 1) {
      const recent = searches.get(event.target);
      if (event.key !== ' ' || (menus.panel && recent && performance.now() - recent.at < 700)) {
        event.preventDefault(); typeahead(event.target,event.key); return;
      }
    }
    const key = time ? event.key : ({' ':'Enter', PageUp:'Home', PageDown:'End'}[event.key] || event.key);
    if (!['ArrowDown','ArrowUp','Enter','Home','End'].includes(key)) return;
    if (!time && !menus.panel && (key === 'Home' || key === 'End')) return;
    event.preventDefault();
    if (!menus.panel) { openField(event.target); return; }
    const rows = [...menus.panel.querySelectorAll('[role=option]:not([aria-disabled=true])')];
    const index = rows.findIndex(row => row.hasAttribute('data-active'));
    if (key === 'Enter') { if (rows[index]) choose(rows[index]); return; }
    highlight(rows[key === 'Home' ? 0 : key === 'End' ? rows.length - 1 :
      Math.max(0, Math.min(rows.length - 1, index + (key === 'ArrowDown' ? 1 : -1)))]);
  });

})();
