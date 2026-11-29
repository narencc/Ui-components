// The active template contains both the field and its open menu.
(() => {
  const stage = document.querySelector('main');
  let observer;
  let place;
  function bind() {
    observer?.disconnect();
    place = null;
    const panel = stage.querySelector('[data-part="ui-dpkc__panel"], [data-part="ui-selc__list"], [data-part="ui-tpkc__list"]');
    if (!panel) return;
    const field = panel.parentElement;
    const anchor = field.querySelector('[data-part$="__trigger"], [data-part="ui-tpkc__box"]');
    if (!anchor) return;
    const calendar = panel.dataset.part === 'ui-dpkc__panel';
    // The top layer keeps the popup visible outside the form's clipping ancestors.
    if (panel.showPopover) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
    }
    Object.assign(panel.style, {position: 'fixed', inset: 'auto', margin: '0', zIndex: '3'});
    place = () => {
      const rect = anchor.getBoundingClientRect();
      const gap = calendar ? 6 : 4;
      panel.style.width = Math.min(innerWidth - 8, calendar ? 240 : rect.width) + 'px';
      panel.style.maxHeight = '';
      const below = innerHeight - rect.bottom - gap - 4;
      const above = rect.top - gap - 4;
      const flip = below < panel.offsetHeight && above > below;
      panel.style.maxHeight = Math.max(1, flip ? above : below) + 'px';
      panel.style.overflowY = 'auto';
      panel.style.left = Math.max(4, Math.min(rect.left, innerWidth - panel.offsetWidth - 4)) + 'px';
      panel.style.top = (flip ? rect.top - gap - panel.offsetHeight : rect.bottom + gap) + 'px';
    };
    observer = new ResizeObserver(place);
    observer.observe(anchor);
    place();
  }
  new MutationObserver(bind).observe(stage, {childList: true});
  window.addEventListener('resize', () => place?.());
  window.addEventListener('scroll', () => place?.(), true);
  bind();
})();
