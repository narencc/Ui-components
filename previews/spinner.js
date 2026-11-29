function installDemo(root) {
  const find = part => root.querySelector('[data-part~="' + part + '"]');
  const rows = [...root.querySelectorAll('[data-part~="spd-row"]')];
  const button = find('spd-btn'), counter = find('spd-democ__title').lastElementChild;
  const running = find('spd-btn__icon').firstElementChild.cloneNode(true);
  const pending = rows.at(-1).querySelector('svg').cloneNode(true);
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const template = document.getElementById('base-' + theme);
  const check = template.content.querySelector('[data-part~="spd-tick"]');
  const durations = ['12s','8s','41s','1m 04s'];
  const waits = [1100,800,1300,1100,3300];
  let timer;
  function paint(done) {
    if (!root.isConnected) return;
    clearTimeout(timer);
    rows.forEach((row,i) => {
      row.toggleAttribute('data-done', i < done);
      row.querySelector('[data-part~="spd-row__icon"]').replaceChildren((i < done ? check : pending).cloneNode(true));
      row.querySelector('[data-part~="spd-row__took"]').textContent = i < done ? durations[i] : '';
    });
    counter.textContent = done + '/4';
    const icon = find('spd-btn__icon');
    if (done === 4) {
      icon.innerHTML = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.55M13 3v2.5h-2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    } else icon.replaceChildren(running.cloneNode(true));
    button.setAttribute('aria-disabled', String(done < 4));
    button.lastChild.textContent = done === 4 ? 'Re-run' : 'Running';
    timer = setTimeout(() => paint((done+1)%5),waits[done]);
  }
  button.addEventListener('click', () => { if (button.getAttribute('aria-disabled') === 'false') paint(0); });
  paint(0);
  return () => clearTimeout(timer);
}

// Mount the matching example when the preview opens or crosses its compact breakpoint.
(() => {
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const theme = new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  let cleanup;
  function mount() {
    cleanup?.();
    const template = document.getElementById((compact.matches ? 'mobile-' : 'base-') + theme);
    stage.replaceChildren(template.content.cloneNode(true));
    cleanup = installDemo(stage.firstElementChild);
  }
  compact.addEventListener('change', mount);
  mount();
})();
