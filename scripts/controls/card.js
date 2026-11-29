function installDemo(root) {
  const cards=[...root.querySelectorAll('li[data-interactive]')];
  const styles=cards.map(card=>[card.className,card.querySelector('button').className]);
  root.addEventListener('click',event=>{
    const selected=event.target.closest('li[data-interactive]');
    if(!selected)return;
    cards.forEach(card=>{
      const active=card===selected, button=card.querySelector('button');
      [card.className,button.className]=styles[active?0:1];
      card.toggleAttribute('data-selected',active); button.setAttribute('aria-pressed',String(active));
    });
  });
}
