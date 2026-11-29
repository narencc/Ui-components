function installDemo(root) {
  const observers = [];
  for (const area of root.querySelectorAll('[data-part~="ui-sac"]')) {
    const view = area.querySelector('[data-part~="ui-sac__viewport"]');
    enableScrollKeys(view);
    const bar = area.querySelector('[data-axis]'), thumb = bar.firstElementChild;
    const vertical = bar.dataset.axis === 'y';
    const size = () => vertical ? view.clientHeight : view.clientWidth;
    const full = () => vertical ? view.scrollHeight : view.scrollWidth;
    const travel = () => vertical ? bar.clientHeight - thumb.offsetHeight : bar.clientWidth - thumb.offsetWidth;
    const offset = () => vertical ? view.scrollTop : view.scrollLeft;
    const point = e => vertical ? e.clientY : e.clientX;
    const scroll = pos => { if (vertical) view.scrollTop = pos; else view.scrollLeft = pos; };
    let idle;
    function update() {
      const track = vertical ? bar.clientHeight : bar.clientWidth;
      const range = full() - size();
      const length = Math.max(Math.min(24,track), Math.round(track * size() / Math.max(full(),1)));
      const at = range > 0 ? (track-length) * offset()/range : 0;
      if (vertical) thumb.style.height = length + 'px'; else thumb.style.width = length + 'px';
      thumb.style.transform = vertical ? 'translateY('+at+'px)' : 'translateX('+at+'px)';
      area.toggleAttribute('data-scroll-'+bar.dataset.axis, range > 1);
      area.style.setProperty('--fade-start', Math.min(24,offset())+'px');
      area.style.setProperty('--fade-end', Math.min(24,Math.max(0,range-offset()))+'px');
    }
    view.addEventListener('scroll', () => {
      update(); area.setAttribute('data-scrolling','');
      clearTimeout(idle); idle = setTimeout(()=>area.removeAttribute('data-scrolling'),650);
    }, {passive:true});
    bar.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const from = point(event), start = offset();
      if (!thumb.contains(event.target)) {
        const box = thumb.getBoundingClientRect();
        const step = from < (vertical ? box.top : box.left) ? -1 : 1;
        scroll(start + step*size()*.9);
        return;
      }
      thumb.setPointerCapture(event.pointerId);
      area.setAttribute('data-dragging','');
      const move = e => scroll(start + (point(e)-from)*(full()-size())/Math.max(1,travel()));
      thumb.addEventListener('pointermove',move);
      thumb.addEventListener('lostpointercapture',()=>{
        thumb.removeEventListener('pointermove',move); area.removeAttribute('data-dragging');
      },{once:true});
    });
    const observer = new ResizeObserver(update);
    observers.push(observer);
    observer.observe(view); observer.observe(view.firstElementChild);
    update();
  }
  return () => observers.forEach(observer => observer.disconnect());
}
