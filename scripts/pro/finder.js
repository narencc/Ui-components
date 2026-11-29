function installFinder({stage,model,render,replace,insert,setAttributes,pause,quiet}) {
  const folders=model.finder.folders, entries=model.finder.entries;
  let pos=0,trail=[''],layout='icons',selected=null,query='';
  const path=()=>trail[pos];
  const rows=()=>[...stage.querySelectorAll('[data-item]')];
  const current=()=>folders[path()];
  const key=id=>path()+'/'+id;
  const panel=()=>stage.querySelector('[data-part~="ui-afdc__preview"]');
  const modal=()=>stage.querySelector('[data-part~="ui-afdc__look"][role=dialog]');
  function filter(){const search=query.trim().toLowerCase();rows().forEach(row=>row.toggleAttribute('data-filtered-out',!row.textContent.toLowerCase().includes(search)))}
  function select(id,focus=false){
    if(!current().items.some(r=>r.id===id))return;
    selected=id;pause();
    const detail=entries[key(id)];
    rows().forEach(row=>{const active=row.dataset.item===id;row.setAttribute('aria-selected',String(active));row.toggleAttribute('data-on',active);row.tabIndex=active?0:-1;if(active&&focus)row.focus({preventScroll:true})});
    if(detail?.panel!=null&&panel())replace(panel(),detail.panel);
  }
  function draw(){
    pause();render(current()[layout]);stage.firstElementChild.setAttribute('data-folder-view','');
    const back=stage.querySelector('[aria-label=Back]'),forward=stage.querySelector('[aria-label=Forward]');
    if(back)back.disabled=pos===0;if(forward)forward.disabled=pos===trail.length-1;
    const field=stage.querySelector('input');if(field)field.value=query;filter();if(selected)select(selected);
  }
  function go(next){if(!folders[next]||next===path())return;trail.splice(pos+1,Infinity,next);pos++;selected=null;query='';draw()}
  function open(id){if(!id)return;
    const next=key(id);
    if(folders[next]){go(next);return}
    const detail=entries[next];if(detail?.quick==null)return;
    close(false);const box=insert(detail.quick,panel()?.parentNode||stage);
    box.setAttribute('tabindex','-1');box.focus();if(!quiet.matches)box.animate([{transform:'scale(.97)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:140});
  }
  function close(focus=true){modal()?.remove();if(focus&&selected)select(selected,true)}
  stage.addEventListener('dblclick',e=>{const row=e.target.closest('[data-item]');if(row){e.stopImmediatePropagation();open(row.dataset.item)}},true);
  return {
    click(e){const target=e.target.closest('button,[data-item]');if(!target)return false;
      const action=target.getAttribute('aria-label')||target.title, row=target.closest('[data-item]');
      if(row){select(row.dataset.item,true);return true}
      if(action==='Back'||action==='Forward'){pos=Math.max(0,Math.min(trail.length-1,pos+(action==='Back'?-1:1)));selected=null;query='';draw();return true}
      if(action==='List'||action==='Icons'){layout=action.toLowerCase();draw();return true}
      if(target.closest('[data-part~="ui-afdc__crumbs"]')){
        const buttons=[...stage.querySelectorAll('[data-part~="ui-afdc__crumb"]')],i=buttons.indexOf(target);
        if(i>=0)go(path().split('/').slice(0,i+1).join('/'));return true;
      }
      if(modal()&&/close/i.test(action||target.textContent)){close();return true}
    },
    input(e){query=e.target.value||'';filter()},
    keydown(e){if(e.key==='Escape'){close();return true}if(e.target.matches('input'))return false;
      const visible=rows().filter(r=>!r.hasAttribute('data-filtered-out')),index=visible.findIndex(r=>r.dataset.item===selected);
      if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Home','End'].includes(e.key)&&visible.length){e.preventDefault();const offset=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;const i=e.key==='Home'?0:e.key==='End'?visible.length-1:Math.max(0,Math.min(visible.length-1,index+offset));select(visible[i].dataset.item,true);return true}
      if(e.key===' '||e.key==='Enter'){e.preventDefault();if(modal())close();else open(selected||visible[0]?.dataset.item);return true}
      if(e.key==='Backspace'&&pos>0){e.preventDefault();pos--;selected=null;query='';draw();return true}
    }
  };
}
