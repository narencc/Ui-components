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
