// A focused scrollport must accept keyboard input even on browsers that reserve arrow keys for the page.
function enableScrollKeys(view) {
  view.addEventListener('keydown', event => {
    if (event.target !== view || event.metaKey || event.ctrlKey || event.altKey) return;
    const horizontal = view.scrollWidth > view.clientWidth + 1;
    const vertical = view.scrollHeight > view.clientHeight + 1;
    const axes = {ArrowRight:['left',40],ArrowLeft:['left',-40],ArrowDown:['top',40],ArrowUp:['top',-40]};
    const step = axes[event.key];
    if (step && (step[0] === 'top' ? vertical : horizontal)) {
      event.preventDefault();
      view.scrollBy({[step[0]]:step[1]});
    } else if ((vertical || horizontal) && ['Home','End','PageDown','PageUp'].includes(event.key)) {
      event.preventDefault();
      const axis = vertical ? 'top' : 'left';
      if (event.key === 'Home' || event.key === 'End') {
        view.scrollTo({[axis]:event.key === 'Home' ? 0 : vertical ? view.scrollHeight : view.scrollWidth});
      } else {
        view.scrollBy({[axis]:(event.key === 'PageDown' ? 1 : -1) * (vertical ? view.clientHeight : view.clientWidth) * .9});
      }
    }
  });
}

function installDemo(root) {
  const observers = [];
  root.querySelectorAll('[data-part~="ui-codec"]').forEach(block => {
    const button = block.querySelector('button');
    const region = block.querySelector('[data-part~="ui-codec__sr"]');
    const viewport = block.querySelector('[data-part~="ui-codec__scroll"]');
    enableScrollKeys(viewport);
    const fit = () => {
      if (viewport.scrollWidth > viewport.clientWidth) viewport.tabIndex = 0;
      else viewport.removeAttribute('tabindex');
    };
    const observer = new ResizeObserver(fit);
    observer.observe(viewport); observers.push(observer);
    let timer;
    button.addEventListener('click', async () => {
      const lines = [...block.querySelectorAll('[data-part~="ui-codec__text"]')];
      const source = lines.map(line => line.textContent).join('\n') + (block.hasAttribute('data-numbers') ? '\n' : '');
      try {
        await navigator.clipboard.writeText(source);
      } catch {
        const text = document.createElement('textarea');
        text.style.cssText = 'position:fixed;opacity:0';
        text.value = source;
        document.body.append(text);
        text.select();
        const copied = document.execCommand('copy');
        text.remove();
        button.focus({preventScroll:true});
        if (!copied) return;
      }
      button.dataset.copied = 'true';
      button.setAttribute('aria-label', 'Copied');
      button.title = region.textContent = 'Copied';
      clearTimeout(timer);
      timer = setTimeout(() => {
        delete button.dataset.copied;
        button.setAttribute('aria-label', 'Copy code');
        button.title = 'Copy code';
        region.textContent = '';
      }, 1400);
    });
  });
  return () => observers.forEach(observer => observer.disconnect());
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
