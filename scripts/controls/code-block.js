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
