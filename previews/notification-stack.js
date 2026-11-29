function installDemo(root) {
  const stack=root.querySelector('[data-part~="ui-nsc"]');
  const original=[...stack.children].map(card=>card.cloneNode(true));
  let timer;
  function measure() {
    const cards=[...stack.children].filter(card=>!card.hasAttribute('data-leaving'));
    if(!cards.length){stack.style.height='0px';return}
    const height=cards[0].offsetHeight;
    cards.forEach((card,i)=>{
      card.dataset.depth=i;card.inert=i>0;card.setAttribute('aria-hidden',String(i>0));
      card.style.height='auto';card.style.maxHeight=i?height+'px':'none';
      card.style.zIndex=cards.length-i;
      const dy=i?height-card.offsetHeight+Math.min(i,2)*7:0;
      card.style.transform='translateY('+dy+'px) scale('+(1-Math.min(i,2)*.05)+')';
      card.style.pointerEvents=i?'none':'auto';
    });
    stack.style.height=(height+Math.min(2,cards.length-1)*7)+'px';
  }
  const observer=new ResizeObserver(measure);
  function reset(){stack.replaceChildren(...original.map(card=>card.cloneNode(true)));measure();observer.observe(stack.firstElementChild)}
  stack.addEventListener('click',event=>{
    const close=event.target.closest('[data-part~="ui-nsc__close"]');
    if(!close)return;
    const card=close.closest('article');
    if(card.inert || card.hasAttribute('data-leaving'))return;
    observer.unobserve(card);card.dataset.leaving='';card.inert=true;card.style.opacity='0';
    measure();const next=stack.querySelector('article:not([data-leaving])');
    if(next){observer.observe(next);next.querySelector('button')?.focus({preventScroll:true})}
    setTimeout(()=>card.remove(),320);
    if(!next)timer=setTimeout(reset,1500);
  });
  reset();return ()=>{clearTimeout(timer);observer.disconnect()};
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
