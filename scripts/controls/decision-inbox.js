function installDemo(root) {
  const part = name => '[data-part~="ui-dic__'+name+'"]';
  const items = [...root.querySelectorAll(part('item'))];
  const empty = root.querySelector(part('empty'));
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const confirmation = document.getElementById('active0-'+theme).content.querySelector(part('done'));
  root.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button || !button.closest(part('actions'))) return;
    const item = button.closest(part('item')), done = confirmation.cloneNode(true);
    done.lastElementChild.textContent = button.textContent;
    item.dataset.answered = 'true';
    button.parentElement.replaceChildren(done);
    const left = items.filter(node => !node.hasAttribute('data-answered')).length;
    root.querySelector(part('head')+' span').textContent = left===2 ? '2 need your input' : left ? '1 needs your input' : 'All caught up';
    if (!left) empty.style.display='block';
    const row = item.closest(part('row'));
    setTimeout(()=>{row.dataset.gone='true'; row.inert=true;},1100);
  });
}
