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
