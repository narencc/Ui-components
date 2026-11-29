function installDemo(root) {
  const steps=[...root.querySelectorAll('[role=checkbox]')];
  const bar=root.querySelector('[role=progressbar]');
  const initial=steps.map(b=>b.getAttribute('aria-checked')==='true');
  let done=initial.slice(), timer;
  function draw(){
    const count=done.filter(Boolean).length;
    steps.forEach((b,i)=>{b.setAttribute('aria-checked',String(done[i]));b.toggleAttribute('data-done',done[i])});
    root.querySelector('[data-part~="ui-progressc__digit"]').textContent=count;
    bar.setAttribute('aria-valuenow',count);bar.setAttribute('aria-valuetext',count+' of '+steps.length+' done');
    bar.firstElementChild.style.transform='scaleX('+count/steps.length+')';
  }
  function play(){timer=setTimeout(()=>{
    const next=done.indexOf(false);if(next<0)done=initial.slice();else done[next]=true;draw();play();
  },done.every(Boolean)?3200:1600)}
  const stop=()=>clearTimeout(timer);
  root.addEventListener('pointerdown',stop);root.addEventListener('keydown',stop);
  steps.forEach((button,i)=>button.onclick=()=>{stop();done[i]=!done[i];draw()});
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)play();
  return stop;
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
