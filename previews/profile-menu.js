function installDemo(root) {
  const items=[...root.querySelectorAll('[role=menuitem]')];
  root.addEventListener('keydown',e=>{
    const index=items.indexOf(e.target);if(index<0)return;
    const to={ArrowDown:(index+1)%items.length,ArrowUp:(index+items.length-1)%items.length,Home:0,End:items.length-1};
    if(e.key in to){e.preventDefault();items[to[e.key]].focus()}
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
