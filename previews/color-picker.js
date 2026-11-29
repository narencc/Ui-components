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
  const find = (key,root=stage)=>root.querySelector(part('ui-clpc__'+key));
  let hue = 0, saturation = 0, brightness, current;
  const clamp = (n, max) => Math.max(0, Math.min(n, max));
  function paint(hex) {
    const rgb=hex.match(/../g).map(channel=>parseInt(channel,16)/255);
    const hi=Math.max(...rgb), lo=Math.min(...rgb), diff=hi-lo;
    if(diff) hue=(60*(hi===rgb[0]?(rgb[1]-rgb[2])/diff:hi===rgb[1]?2+(rgb[2]-rgb[0])/diff:4+(rgb[0]-rgb[1])/diff)+360)%360;
    saturation=hi?diff/hi:saturation; brightness=hi;
    render(hex);
  }
  function render(hex) {
    const panel=popup.panel, field=find('input',panel);
    current=hex.toUpperCase();
    field.removeAttribute('aria-invalid');
    const color='#'+hex.toUpperCase(), value=find('value');
    if(value.lastChild.nodeType===Node.TEXT_NODE)value.lastChild.textContent=color;
    field.value=color.slice(1);
    for(const el of [find('swatch'),find('preview',panel)]) {
      el.style.backgroundColor=color;
      el.style.backgroundImage='linear-gradient('+color+', '+color+')';
    }
    const area=find('area',panel), slider=find('slider',panel);
    area.style.backgroundColor='hsl('+hue+' 100% 50%)';
    const thumb=find('thumb',panel), knob=find('knob',panel);
    Object.assign(thumb.style,{left:100*saturation+'%',top:100*(1-brightness)+'%',right:'auto',bottom:'auto'});
    Object.assign(knob.style,{left:100*hue/360+'%',right:'auto'});
    area.setAttribute('aria-valuenow',String(Math.round(100*saturation)));
    area.setAttribute('aria-valuetext','Saturation '+Math.round(100*saturation)+'%, brightness '+Math.round(100*brightness)+'%');
    slider.setAttribute('aria-valuenow',String(Math.round(hue)));
    const names = [[15,'red'],[45,'orange'],[70,'yellow'],[165,'green'],[195,'cyan'],[255,'blue'],[290,'purple'],[335,'pink'],[361,'red']];
    slider.setAttribute('aria-valuetext',Math.round(hue)+'°, '+names.find(([end])=>Math.round(hue)<end)[1]);
    for(const preset of panel.querySelectorAll('[role=radio]')){
      const selected=presetColor(preset)===color.slice(1);
      preset.setAttribute('aria-checked',String(selected));preset.tabIndex=selected?0:-1;
    }
    const presets=panel.querySelectorAll('[role=radio]');
    if (presets.length && !panel.querySelector('[role=radio][tabindex="0"]')) presets[0].tabIndex=0;
  }
  function presetColor(button) {
    const style=getComputedStyle(button);
    const channels=(style.backgroundImage.match(/rgba?\(([^)]+)/)?.[1] || style.backgroundColor).match(/\d+/g);
    return channels.slice(0,3)
      .map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function paintHSV(h,s,v) {
    hue=clamp(h,360);saturation=clamp(s,1);brightness=clamp(v,1);
    const channel=n=>{const k=(n+hue/60)%6;return Math.round(255*brightness*(1-saturation*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0');};
    render([5,3,1].map(channel).join(''));
  }
  function openPicker(panel) {
    const button=find('trigger');
    popup.open(panel,button,{align:'end',gap:6});
    button.setAttribute('aria-controls',panel.id);
    paint(find('value').textContent.match(/[0-9a-f]{6}/i)[0]);
  }
  popup.onMount(()=>{const panel=find('pop');if(panel)openPicker(panel);});
  stage.addEventListener('click',event=>{
    if(event.target.closest(part('ui-clpc__trigger'))) {
      if(popup.panel)popup.close();else openPicker(popup.sample('base',part('ui-clpc__pop')));
    }
    const preset=event.target.closest('[role=radio]');if(preset&&popup.panel)paint(presetColor(preset));
  });
  function commit(field) {
    const value=field.value.trim();
    const digits=/^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value)?.[1];
    if (digits) {
      paint(digits.length<=4 ? [...digits.slice(0,3)].map(d=>d+d).join('') : digits.slice(0,6));
      return true;
    }
    const rgb=/^rgba?\(([^()]*)\)$/i.exec(value);
    if (!rgb) return false;
    const channels=rgb[1].trim().split(/\s*[,/]\s*|\s+/);
    if (![3,4].includes(channels.length) || !channels.every(n=>/^-?(?:\d+\.?\d*|\.\d+)%?$/.test(n))) return false;
    paint(channels.slice(0,3).map(n=>{
      const value=parseFloat(n)*(n.endsWith('%')?2.55:1);
      return Math.round(clamp(value,255)).toString(16).padStart(2,'0');
    }).join(''));
    return true;
  }
  stage.addEventListener('input',event=>{
    const field=event.target;
    if (field!==find('input')) return;
    field.removeAttribute('aria-invalid');
    const draft=field.value;
    if (/^(?:#?(?:[\da-f]{6}|[\da-f]{8})|rgba?\(.*\))$/i.test(draft.trim())) {
      commit(field);
      field.value=draft;
    }
  });
  stage.addEventListener('focusout',event=>{
    if (event.target!==find('input') || !popup.panel) return;
    if (!commit(event.target)) event.target.value=current;
    event.target.removeAttribute('aria-invalid');
  });
  stage.addEventListener('pointerdown',event=>{
    const slider=event.target.closest('[role=slider]');if(!slider)return;
    event.preventDefault();slider.setPointerCapture(event.pointerId);
    function update(e){
      const r=slider.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      if(slider===find('slider'))paintHSV(x*360,saturation,brightness);
      else paintHSV(hue,x,1-(e.clientY-r.top)/r.height);
    }
    update(event);slider.addEventListener('pointermove',update);
    slider.addEventListener('lostpointercapture',()=>slider.removeEventListener('pointermove',update),{once:true});
  });
  stage.addEventListener('keydown',event=>{
    const el=event.target, key=event.key;
    if (el===find('input') && key==='Enter') {
      event.preventDefault();
      if (!commit(el)) el.setAttribute('aria-invalid','true');
      return;
    }
    if (!el.matches('[role=slider],[role=radio]')) return;
    const right=getComputedStyle(el).direction==='rtl' ? -1 : 1;
    if (el.matches('[role=radio]')) {
      const presets=[...popup.panel.querySelectorAll('[role=radio]')];
      const delta={ArrowRight:right,ArrowLeft:-right,ArrowDown:1,ArrowUp:-1};
      let index=presets.indexOf(el);
      if (key==='Home') index=0;
      else if (key==='End') index=presets.length-1;
      else if (key in delta) index=(index+delta[key]+presets.length)%presets.length;
      else return;
      event.preventDefault();
      presets[index].focus();presets[index].click();
      return;
    }
    const step=event.shiftKey ? 10 : 1;
    const dx={ArrowRight:right*step,ArrowLeft:-right*step};
    const dy={ArrowUp:step,ArrowDown:-step,PageUp:10,PageDown:-10};
    if (!(key in dx || key in dy || key==='Home' || key==='End')) return;
    event.preventDefault();
    if (el===find('slider')) {
      const next=key==='Home'?0:key==='End'?360:Math.round(hue)+(dx[key]??dy[key]);
      paintHSV(next,saturation,brightness);
    } else {
      const nextS=key==='Home'?0:key==='End'?100:Math.round(saturation*100)+(dx[key]||0);
      paintHSV(hue,nextS/100,(Math.round(brightness*100)+(dy[key]||0))/100);
    }
  });

})();
