function installDemo(root) {
  const labels=['Invite sent','Got it','Turned on','Connected','Link sent','Opened','Switched','Key created','Export started'];
  const tips=[...root.querySelectorAll('[data-part~="ui-tpc__tip"]')];
  const theme=document.documentElement.classList.contains('dark')?'dark':'light';
  const template=document.getElementById('active0-'+theme).content.querySelector('[role=status]');
  let completed=0;
  tips.forEach((tip,i)=>{
    const button=tip.querySelector('button');
    button.onclick=()=>{const status=template.cloneNode(true);status.lastChild.textContent=labels[i];
      button.replaceWith(status);tip.dataset.done='';completed++;
      root.querySelector('[data-part~="ui-tpc__count"]').textContent=completed+'/'+tips.length+' done';};
  });
}
