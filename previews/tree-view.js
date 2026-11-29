function installDemo(root) {
  const tree=root.querySelector('[role=tree]'), part=name=>'[data-part~="ui-tvc__'+name+'"]';
  const item='[role=treeitem]', get=(node,k)=>node.querySelector(part(k));
  const extras={
    prompts:[['system','system.md'],['tools','tools.md'],['style','style-guide.md']],
    'runs/418':[['report','report.md','12 KB'],['sources','sources.csv','48 rows'],['charts','charts']],
    'runs/418/charts':[['revenue','revenue-by-region.png']],
    'runs/417':[['report','report.md','9 KB']],
    knowledge:[['pricing','pricing-2026-competitor-analysis-final-v3-reviewed.pdf','2.4 MB']],memory:[]
  };
  const file=tree.querySelector('[data-id=readme]'),folder=tree.querySelector('[data-id=prompts]');
  const meta=get(folder,'meta').cloneNode(false), group=get(tree,'group').cloneNode(false);
  const directLabel=node=>get(node.firstElementChild,'label');
  for(const [parent,children] of Object.entries(extras)){
    const node=tree.querySelector('[data-id="'+parent+'"]');
    const fold=get(node,'fold'), list=group.cloneNode(false);fold.replaceChildren(list);
    for(const [i,[key,title,detail]] of children.entries()){
      const id=parent+'/'+key, child=(extras[id]?folder:file).cloneNode(true);
      const level=Number(node.getAttribute('aria-level'))+1;
      child.dataset.id=id;child.tabIndex=-1;child.setAttribute('aria-level',level);child.setAttribute('aria-posinset',i+1);
      child.setAttribute('aria-setsize',children.length);child.setAttribute('aria-selected','false');
      const label=directLabel(child);label.textContent=title;label.id='label-'+id;child.setAttribute('aria-labelledby',label.id);
      child.removeAttribute('aria-describedby');const row=child.firstElementChild;get(row,'meta')?.remove();row.title=title;
      if(detail){const m=meta.cloneNode(false);m.textContent=detail;m.id='meta-'+id;row.append(m);child.setAttribute('aria-describedby',m.id)}
      if(extras[id]){child.setAttribute('aria-expanded','false');get(child,'fold').replaceChildren()}
      list.append(child);
    }
    if(!children.length){const empty=document.createElement('li');empty.setAttribute('role','none');empty.textContent='Empty';list.append(empty)}
  }
  const nodes=[...tree.querySelectorAll(item)], parent=n=>n.parentElement.closest(item);
  const visible=()=>nodes.filter(n=>n.getAttribute('aria-disabled')!=='true'&&!n.closest('[hidden]'));
  function open(n,on){
    n.setAttribute('aria-expanded',String(on));const fold=get(n,'fold');fold.hidden=!on;fold.inert=!on;
    if(on)fold.removeAttribute('aria-hidden');
  }
  function focus(n){if(!n)return;nodes.forEach(el=>el.tabIndex=el===n?0:-1);n.focus({preventScroll:true});n.scrollIntoView({block:'nearest'})}
  function select(n){nodes.forEach(el=>el.setAttribute('aria-selected',String(el===n)));
    const path=[];for(let p=n;p;p=parent(p))path.unshift(directLabel(p).textContent);
    root.querySelector('[data-part~="tv-demo__foot"]').textContent=path.join(' / ');
  }
  for(const n of nodes)if(n.hasAttribute('aria-expanded'))open(n,false);
  tree.onclick=e=>{
    const row=e.target.closest(part('row')),n=row?.closest(item);if(!n||n.getAttribute('aria-disabled')==='true')return;
    focus(n);if(!e.target.closest(part('chev')))select(n);
    if(n.hasAttribute('aria-expanded'))open(n,n.getAttribute('aria-expanded')!=='true');
  };
  let typed='',timer;
  tree.onkeydown=e=>{
    const n=e.target.closest(item);if(!n||e.metaKey||e.ctrlKey||e.altKey)return;
    const list=visible(),index=list.indexOf(n),branch=n.hasAttribute('aria-expanded'),expanded=n.getAttribute('aria-expanded')==='true';
    switch(e.key){
      case 'ArrowDown':focus(list[index+1]);break;case 'ArrowUp':focus(list[index-1]);break;
      case 'Home':focus(list[0]);break;case 'End':focus(list.at(-1));break;
      case 'ArrowRight':if(branch){if(!expanded)open(n,true);else focus(list.find(el=>parent(el)===n))}break;
      case 'ArrowLeft':if(expanded)open(n,false);else focus(parent(n));break;
      case 'Enter':select(n);if(branch)open(n,!expanded);break;case ' ':select(n);break;
      default:if(e.key.length!==1)return;typed+=e.key.toLowerCase();clearTimeout(timer);timer=setTimeout(()=>typed='',650);
        focus([...list.slice(index+1),...list.slice(0,index+1)].find(el=>directLabel(el).textContent.toLowerCase().startsWith(typed)));
    }
    e.preventDefault();
  };
  return ()=>clearTimeout(timer);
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
