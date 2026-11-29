  const popup=previewPopups(stage,theme), {part}=popup;
  const panelSelector=part('ui-popc'), infoSelector=part('pop-demo__info');
  const triggerSelector='button[aria-haspopup=dialog]';
  function showPanel(button,panel) {
    const info=button.matches(infoSelector);
    popup.open(panel,button,{side:info?'top':'bottom',align:info?'center':'end',gap:6});
  }
  popup.onMount(()=>{
    const panel=stage.querySelector(panelSelector);
    if(panel)showPanel(panel.parentElement.querySelector(triggerSelector),panel);
  });
  stage.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.matches(triggerSelector)){
      if(button===popup.anchor){popup.close();return;}
      const info=button.matches(infoSelector);
      const panel=popup.sample(info?'active1':'base',info?part('pop-demo__tip'):panelSelector);
      if(!info){
        const chosen=button.dataset.schedule || 'weekly';
        panel.querySelectorAll('input').forEach(input=>input.checked=input.value===chosen);
      }
      showPanel(button,panel);
    }else if(popup.panel?.contains(button)){
      if(button.textContent.trim()==='Save'){
        const selected=popup.panel.querySelector('input:checked');
        if(selected){
          popup.anchor.dataset.schedule=selected.value;
          const text=[...popup.anchor.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
          if(text)text.textContent={daily:'Every day',weekdays:'Weekdays',weekly:'Every Monday'}[selected.value];
        }
      }
      popup.close(undefined,true);
    }
  });
