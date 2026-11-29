function installDemo(root) {
  const word=root.querySelector('[data-part~="rtg-demo__word"]');
  const words=['','Poor','Fair','Good','Great','Excellent'];
  for(const group of root.querySelectorAll('[role=radiogroup]')) {
    const choices=[...group.querySelectorAll('button[role=radio]')];
    const stars=choices.length===5;
    if(stars){
      const filled=group.querySelector('[data-part~="ui-rtgc__fill"]');
      for(const button of choices)if(!button.querySelector('[data-part~="ui-rtgc__fill"]'))button.firstElementChild.append(filled.cloneNode(true));
    }
    let value=choices.findIndex(b=>b.getAttribute('aria-checked')==='true');
    function paint(preview=value) {
      choices.forEach((button,i)=>{
        button.setAttribute('aria-checked',String(i===value)); button.tabIndex=i===Math.max(0,value)?0:-1;
        if(stars)button.querySelector('[data-part~="ui-rtgc__fill"]').style.clipPath=i<=preview?'inset(0)':'inset(0 100% 0 0)';
        else button.toggleAttribute('data-on',i===value);
      });
      if(stars)word.textContent=words[value+1];
    }
    choices.forEach((button,i)=>{
      button.onclick=()=>{value=i===value?-1:i;paint()};
      if(stars)button.onpointerenter=e=>{if(e.pointerType==='mouse')paint(i)};
      button.onkeydown=e=>{
        const last=choices.length-1;
        const targets={Home:0,End:last,ArrowLeft:stars?Math.max(0,i-1):1-i,ArrowRight:stars?Math.min(last,i+1):1-i,
          ArrowUp:stars?Math.min(last,i+1):1-i,ArrowDown:stars?Math.max(0,i-1):1-i,Delete:-1,Backspace:-1};
        if(!(e.key in targets))return;
        e.preventDefault();value=targets[e.key];paint();choices[Math.max(0,value)].focus();
      };
    });
    group.onpointerleave=()=>paint();
  }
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
