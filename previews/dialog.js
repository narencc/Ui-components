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
  const part = name => '[data-part~="' + name + '"]';
  const rows = () => [...stage.querySelectorAll(part('dlg-demo__row'))];
  const nameOf = row => row.querySelector(part('dlg-demo__name'));
  let owner;
  function finish(dialog) {
    dialog.close();
    dialog.remove();
    if (owner?.isConnected) owner.focus({preventScroll:true});
  }
  function showDialog(button) {
    const row = button.closest(part('dlg-demo__row'));
    const index = Number(row.dataset.example);
    const source = document.getElementById((compact.matches ? 'mobile' : 'base') + '-' + theme);
    const dialog = source.content.querySelector('dialog').cloneNode(true);
    const name = nameOf(row).textContent;
    const [cancel, confirm] = dialog.querySelector(part('ui-dlgc__foot')).querySelectorAll('button');
    if (button.hasAttribute('aria-label')) {
      dialog.setAttribute('role','alertdialog');
      dialog.querySelector(part('ui-dlgc__title')).textContent = 'Delete ' + name + '?';
      dialog.querySelector(part('ui-dlgc__desc')).textContent = 'It stops running, and its ' + (index ? 212 : 14) + " past runs are deleted with it. This can't be undone.";
      dialog.querySelector(part('ui-dlgc__body')).remove();
      dialog.querySelector(part('ui-dlgc__panel')).dataset.alert = 'true';
      cancel.querySelector(part('ui-buttonc__label')).textContent = 'Keep it';
      confirm.querySelector(part('ui-buttonc__label')).textContent = 'Delete agent';
    } else {
      dialog.querySelector('input').value = name;
      const sample = document.getElementById((index ? 'active0' : 'base') + '-' + theme);
      dialog.querySelector('textarea').value = row.dataset.instructions ?? sample.content.querySelector('textarea').value;
    }
    owner = button;
    dialog.removeAttribute('open');
    dialog.removeAttribute('data-contained');
    row.closest('section').append(dialog);
    dialog.showModal();
  }
  function save(dialog) {
    const row = owner?.closest(part('dlg-demo__row')) || rows()[0];
    if (dialog.getAttribute('role') === 'alertdialog') {
      row.remove();
      stage.querySelector(part('dlg-demo__count')).textContent = rows().length;
    } else {
      const name = dialog.querySelector('input').value.trim();
      if (!name) { dialog.querySelector('input').focus(); return; }
      nameOf(row).textContent = name;
      row.querySelector('[aria-label^=Delete]').setAttribute('aria-label','Delete ' + name);
      row.dataset.instructions = dialog.querySelector('textarea').value;
    }
    finish(dialog);
  }
  function install() {
    rows().forEach((row,index) => row.dataset.example = index);
    owner = rows()[0]?.querySelector('button');
  }
  new MutationObserver(install).observe(stage,{childList:true});
  install();
  stage.addEventListener('click', event => {
    const dialog = event.target.closest('dialog'), button = event.target.closest('button');
    if (dialog) {
      if (event.target === dialog || button?.matches(part('ui-dlgc__close'))) finish(dialog);
      else if (button?.closest(part('ui-dlgc__foot'))) {
        if (button === button.parentElement.lastElementChild) save(dialog); else finish(dialog);
      }
    } else if (button?.closest(part('dlg-demo__row'))) showDialog(button);
  });
  stage.addEventListener('submit', event => {
    const dialog = event.target.closest('dialog'); if (dialog) { event.preventDefault(); save(dialog); }
  });
  stage.addEventListener('cancel',event => { event.preventDefault(); finish(event.target); },true);
  stage.addEventListener('keydown',event=>{
    const dialog=stage.querySelector('dialog[data-contained]');
    if(event.key==='Escape' && dialog){event.preventDefault();finish(dialog);}
  });

})();
