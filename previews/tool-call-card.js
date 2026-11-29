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
  function expandCall(button, open) {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;
    button.setAttribute('aria-expanded', String(open));
    panel.inert = !open;
    button.parentElement.dataset.open = String(open);
  }
  stage.addEventListener('click', event => {
    const button = event.target.closest('button[aria-expanded]');
    if (!button) return;
    event.stopImmediatePropagation();
    running = false;
    const open = button.getAttribute('aria-expanded') !== 'true';
    if (button.hasAttribute('aria-controls')) expandCall(button, open);
    else {
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? 'Show less' : 'Show all';
      const code = button.parentElement.querySelector('pre');
      code.toggleAttribute('data-capped', !open);
      if (!open) code.scrollTop = 0;
    }
  }, true);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    function demonstrate(open) {
      const button = stage.querySelectorAll('[data-part="ui-tclc__head"]')[1];
      if (running && button) expandCall(button, open);
    }
    setTimeout(() => demonstrate(true), 2700);
    setTimeout(() => demonstrate(false), 4300);
  }
  const confirmations = new WeakMap();
  stage.addEventListener('click', async event => {
    const button=event.target.closest('[data-part~="ui-tclc__copy"]');
    if (!button) return;
    const section=button.closest('[data-part~="ui-tclc__section"]');
    const text=section.querySelector('code').textContent;
    try { await navigator.clipboard.writeText(text); }
    catch {
      const field=document.createElement('textarea');
      field.value=text; field.style.cssText='position:fixed;opacity:0';
      stage.append(field); field.select();
      const copied=document.execCommand('copy'); field.remove(); button.focus();
      if(!copied)return;
    }
    const label=button.dataset.copyLabel || button.getAttribute('aria-label');
    button.dataset.copyLabel=label;
    clearTimeout(confirmations.get(button));
    button.dataset.copied='true'; button.title='Copied'; button.setAttribute('aria-label','Copied');
    confirmations.set(button,setTimeout(()=>{delete button.dataset.copied; button.title=label; button.setAttribute('aria-label',label);},1400));
  });

})();
