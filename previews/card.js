function installDemo(root) {
  const cards=[...root.querySelectorAll('li[data-interactive]')];
  const styles=cards.map(card=>[card.className,card.querySelector('button').className]);
  root.addEventListener('click',event=>{
    const selected=event.target.closest('li[data-interactive]');
    if(!selected)return;
    cards.forEach(card=>{
      const active=card===selected, button=card.querySelector('button');
      [card.className,button.className]=styles[active?0:1];
      card.toggleAttribute('data-selected',active); button.setAttribute('aria-pressed',String(active));
    });
  });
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
