  const popup=previewPopups(stage,theme), {part}=popup;
  const buttons=part('ui-icbc');
  const shortcuts={'Search runs':'⌘K','Filter':'F','Pin run':'P'};
  function tip(button){
    if(!button||popup.anchor===button)return;
    const panel=popup.sample('base','[role=tooltip]');
    const key=shortcuts[button.ariaLabel],kbd=panel.querySelector('kbd');
    panel.querySelector(part('ui-tipc__text')).textContent=button.ariaLabel;
    if(key)kbd.textContent=key;else kbd?.remove();
    popup.open(panel,button,{align:'center',gap:6});
    button.setAttribute('aria-describedby',panel.id);
  }
  popup.onMount(()=>{
    const panel=stage.querySelector('[role=tooltip]');
    if(panel){panel.remove();tip(stage.querySelector(buttons));}
  });
  for(const type of ['focusin','pointerover'])stage.addEventListener(type,e=>{const b=e.target.closest(buttons);if(b)tip(b);});
  for(const type of ['focusout','pointerout'])stage.addEventListener(type,e=>{
    if(popup.anchor?.contains(e.target)&&!popup.anchor.contains(e.relatedTarget)){
      popup.anchor.removeAttribute('aria-describedby');popup.close();
    }
  });
