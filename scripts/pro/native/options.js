// The input owns focus. Keep the active descendant and moving highlight with the filtered items.
function optionList(api, prefix, itemName, onActive) {
  const {one,all}=componentParts(api,prefix);
  let active, items;
  const field=()=>api.stage.querySelector('input');
  function choose(index,scroll) {
    active=items.length ? (index+items.length)%items.length : -1;
    const item=items[active];
    if(item)field().setAttribute('aria-activedescendant',item.id);else field().removeAttribute('aria-activedescendant');
    const pill=one('pill');
    if(pill){
      pill.style.opacity=item?'1':'0';
      if(item){const base=pill.offsetParent||item.parentElement; pill.style.height=item.offsetHeight+'px';
        pill.style.transform='translateY('+(item.getBoundingClientRect().top-base.getBoundingClientRect().top+base.scrollTop)+'px)';}
    }
    onActive(item);
    if(scroll && item)item.scrollIntoView({block:'nearest'});
    return item;
  }
  function filter(query) {
    const q=query.trim().toLowerCase();
    items=all(itemName).filter(e=>{
      const match=!q||e.textContent.toLowerCase().includes(q);
      e.style.display=match?'':'none';return match;
    });
    for(const group of all('group'))group.style.display=items.some(e=>group.contains(e))?'':'none';
    return choose(0,false);
  }
  return {
    filter, field, current:()=>items[active], items:()=>items,
    set(item){if(items.includes(item)) choose(items.indexOf(item),false);},
    move(key) {
      if(!items.length)return;
      choose(key==='Home'?0:key==='End'?items.length-1:active+(key==='ArrowUp'?-1:1),true);
    }
  };
}
