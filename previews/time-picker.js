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
  stage.addEventListener('click',activate);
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
})();

// The active template contains both the field and its open menu.
(() => {
  const stage = document.querySelector('main');
  let observer;
  let place;
  function bind() {
    observer?.disconnect();
    place = null;
    const panel = stage.querySelector('[data-part="ui-dpkc__panel"], [data-part="ui-selc__list"], [data-part="ui-tpkc__list"]');
    if (!panel) return;
    const field = panel.parentElement;
    const anchor = field.querySelector('[data-part$="__trigger"], [data-part="ui-tpkc__box"]');
    if (!anchor) return;
    const calendar = panel.dataset.part === 'ui-dpkc__panel';
    // The top layer keeps the popup visible outside the form's clipping ancestors.
    if (panel.showPopover) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
    }
    Object.assign(panel.style, {position: 'fixed', inset: 'auto', margin: '0', zIndex: '3'});
    place = () => {
      const rect = anchor.getBoundingClientRect();
      const gap = calendar ? 6 : 4;
      panel.style.width = Math.min(innerWidth - 8, calendar ? 240 : rect.width) + 'px';
      panel.style.maxHeight = '';
      const below = innerHeight - rect.bottom - gap - 4;
      const above = rect.top - gap - 4;
      const flip = below < panel.offsetHeight && above > below;
      panel.style.maxHeight = Math.max(1, flip ? above : below) + 'px';
      panel.style.overflowY = 'auto';
      panel.style.left = Math.max(4, Math.min(rect.left, innerWidth - panel.offsetWidth - 4)) + 'px';
      panel.style.top = (flip ? rect.top - gap - panel.offsetHeight : rect.bottom + gap) + 'px';
    };
    observer = new ResizeObserver(place);
    observer.observe(anchor);
    place();
  }
  new MutationObserver(bind).observe(stage, {childList: true});
  window.addEventListener('resize', () => place?.());
  window.addEventListener('scroll', () => place?.(), true);
  bind();
})();
