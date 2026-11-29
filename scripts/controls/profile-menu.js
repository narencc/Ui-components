function installDemo(root) {
  const items=[...root.querySelectorAll('[role=menuitem]')];
  root.addEventListener('keydown',e=>{
    const index=items.indexOf(e.target);if(index<0)return;
    const to={ArrowDown:(index+1)%items.length,ArrowUp:(index+items.length-1)%items.length,Home:0,End:items.length-1};
    if(e.key in to){e.preventDefault();items[to[e.key]].focus()}
  });
}
