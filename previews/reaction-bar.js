function installDemo(root) {
  const nouns={like:'like',comment:'comment',repost:'repost',share:'share'};
  const digit=root.querySelector('[data-part~="ui-rbc__digit"]').cloneNode(false);
  root.addEventListener('click',event=>{
    const button=event.target.closest('button[data-kind]');
    if(!button)return;
    const [verb,number]=button.ariaLabel.split(', '), active=button.getAttribute('aria-pressed')==='false';
    const count=Math.max(0,(parseInt(number,10)||0)+(active?1:-1));
    button.setAttribute('aria-pressed',String(active));
    button.ariaLabel=verb+(count?', '+count+' '+nouns[button.dataset.kind]+(count===1?'':'s'):'');
    const digits=button.querySelector('[data-part~="ui-rbc__digits"]');
    const characters=count?String(count):'';
    digits.replaceChildren(...Array.from(characters,char=>{
      const node=digit.cloneNode(false); node.textContent=char; return node;
    }));
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      button.firstElementChild.animate([{transform:'scale(.86)'},{transform:'scale(1.14)'},{transform:'none'}],{duration:230});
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
