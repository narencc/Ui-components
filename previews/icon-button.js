function installDemo(root) {
  let timer;
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('aria-pressed')){
      const on=b.getAttribute('aria-pressed')==='false';b.setAttribute('aria-pressed',String(on));b.toggleAttribute('data-active',on);
    }else if(b.ariaLabel==='Copy'){
      const answer=root.querySelector('p');if(!answer)return;
      try{await navigator.clipboard.writeText(answer.innerText)}catch{return}
      b.ariaLabel='Copied';b.title='Copied';clearTimeout(timer);timer=setTimeout(()=>{b.ariaLabel='Copy';b.title='Copy'},1600);
    }
  });
  return ()=>clearTimeout(timer);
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
