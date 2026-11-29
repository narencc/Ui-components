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
