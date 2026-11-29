function installDemo(root) {
  const part = name => '[data-part~="' + name + '"]';
  const rows = root.querySelector(part('pgn-democ__rows'));
  const sample = rows.firstElementChild.cloneNode(true);
  const column = (row,name) => row.querySelector(part('pgn-democ__'+name));
  const names = [...new Set([...rows.children].map(row => column(row,'name').textContent))];
  const agents = [...new Set([...rows.children].map(row => column(row,'agent').textContent))];
  const nav = root.querySelector(part('ui-pgnc__pages'));
  const [back,forward] = nav.querySelectorAll(part('ui-pgnc__step'));
  const active = nav.querySelector('[aria-current=page]').parentElement.cloneNode(true);
  const other = nav.querySelector('[data-page="2"]').parentElement.cloneNode(true);
  const gap = nav.querySelector(part('ui-pgnc__gap')).cloneNode(true);
  const range = root.querySelector(part('ui-pgnc__range'));
  const select = root.querySelector('select');
  const total = Number(root.querySelector(part('pgn-democ__count')).textContent.replace(/[^0-9]/g,''));
  let page = 1, size = Number(select.value);
  function draw(target, focus = false) {
    const pages = Math.ceil(total / size);
    page = Math.max(1, Math.min(pages,target));
    const start = (page-1)*size, end = Math.min(total,start+size);
    const fragment = document.createDocumentFragment();
    for (let i=start; i<end; i++) {
      const row = sample.cloneNode(true);
      column(row,'id').textContent = '#' + (4821-i);
      column(row,'name').textContent = names[i%names.length];
      column(row,'agent').textContent = agents[i%agents.length];
      const seconds = 18 + (i*37)%290;
      column(row,'time').textContent = seconds<60 ? seconds+'s' : Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s';
      fragment.append(row);
    }
    rows.replaceChildren(fragment); rows.scrollTop=0;
    range.firstChild.textContent = (start+1).toLocaleString('en-US')+'–'+end.toLocaleString('en-US')+' ';
    const show = n => pages<=7 || n===1 || n===pages || (page<=4 && n<=5) ||
      (page>=pages-3 && n>=pages-4) || Math.abs(n-page)<=1;
    const items = [back.parentElement];
    let last = 0;
    for (let n=1;n<=pages;n++) {
      if (!show(n)) continue;
      if (n>last+1) items.push(gap.cloneNode(true));
      const item = (n===page ? active : other).cloneNode(true), button=item.firstElementChild;
      button.dataset.page=n; button.textContent=n; button.ariaLabel='Page '+n;
      items.push(item); last=n;
    }
    items.push(forward.parentElement); nav.replaceChildren(...items);
    back.setAttribute('aria-disabled',String(page===1));
    forward.setAttribute('aria-disabled',String(page===pages));
    if (focus) nav.querySelector('[aria-current=page]').focus({preventScroll:true});
  }
  nav.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button || button.getAttribute('aria-disabled')==='true') return;
    draw(button.dataset.page ? Number(button.dataset.page) : page+(button===back?-1:1),Boolean(button.dataset.page));
  });
  select.addEventListener('change',()=>{
    const offset=(page-1)*size;
    size=Number(select.value); draw(Math.floor(offset/size)+1);
  });
}

// Mount the matching example when the preview opens or crosses its compact breakpoint.
(() => {
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const theme = new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  let cleanup;
  function mount() {
    cleanup?.();
    const template = document.getElementById((compact.matches ? 'mobile-' : 'base-') + theme);
    stage.replaceChildren(template.content.cloneNode(true));
    cleanup = installDemo(stage.firstElementChild);
  }
  compact.addEventListener('change', mount);
  mount();
})();
