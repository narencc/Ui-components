function installDemo(root) {
  const part = name => '[data-part~="ui-tlc__' + name + '"]';
  const status = root.querySelector('[role=status]'), text = status.querySelector(part('text'));
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const sample = state => document.getElementById(state + '-' + theme).content.querySelector('[role=status]');
  const waiting = sample('base'), finished = sample('phase3');
  const phases = ['Thinking','Searching the web','Reading 12 sources','Comparing pricing','Writing response','Thought for 10s'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  function paint(index) {
    if (!root.isConnected) return;
    const done = index === phases.length - 1, example = done ? finished : waiting;
    status.toggleAttribute('data-done',done);
    if (index === 0 || done) {
      const icon = status.querySelector(part('icon'));
      icon.replaceChildren(...example.querySelector(part('icon')).cloneNode(true).childNodes);
      icon.querySelectorAll('line').forEach((ray,i) => ray.style.animationDelay = (i - 8) * 100 + 'ms');
    }
    const previous = text.lastElementChild;
    const next = example.querySelector(part('label')).cloneNode(true);
    next.title = next.dataset.text = next.textContent = phases[index];
    text.append(next);
    text.style.width = Math.ceil(next.getBoundingClientRect().width + 1) + 'px';
    if (previous && index && !reduced.matches) {
      previous.setAttribute('aria-hidden','true');
      previous.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-6px)'}],{duration:320,fill:'forwards'}).finished.then(()=>previous.remove());
      next.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:460,easing:'ease-out'});
    } else previous?.remove();
    timer = setTimeout(() => paint((index + 1) % phases.length), done ? 2600 : 2000);
  }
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
