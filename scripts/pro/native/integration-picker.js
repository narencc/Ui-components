function installNative(api) {
  const {one,all,enter}=componentParts(api,'ui-ipc');
  const catalog=api.model.native.data;
  let connected,badge,empty,selected;
  function detail(item) {
    for(const row of all('item'))api.setAttributes(row,{'aria-selected':String(row===item)});
    if(!item)return;
    const id=item.dataset.id, info=catalog[id], name=item.querySelector('b').textContent;
    const changed=selected!==id;selected=id;
    const host=one('detail'),on=connected.has(id);
    host.querySelector('h3').textContent='affectUI + '+name;
    one('host').textContent=info.host;
    one('desc').textContent=info.desc;
    const features=one('features').querySelectorAll('li span:last-child');
    info.features.forEach((value,i)=>{if(features[i])features[i].textContent=value;});
    const tile=one('tile--brand'),logo=one('logo',item);tile.replaceChildren(...[...logo.childNodes].map(n=>n.cloneNode(true)));
    for(const el of tile.querySelectorAll('[id]')){
      const old=el.id;el.id='detail-'+old;for(const paint of tile.querySelectorAll('[fill]'))if(paint.getAttribute('fill')==='url(#'+old+')')paint.setAttribute('fill','url(#'+el.id+')');
    }
    if(logo.style.getPropertyValue('--ui-ipc-brand'))tile.style.setProperty('--ui-ipc-brand',logo.style.getPropertyValue('--ui-ipc-brand'));
    api.setAttributes(one('switch'),{'aria-label':(on?'Disconnect ':'Connect ')+name,'aria-checked':String(on)});
    badge.style.display=on?'':'none';
    one('count').textContent=connected.size+' of '+Object.keys(catalog).length+' connected';
    if(changed)enter(one('info'));
  }
  const list=optionList(api,'ui-ipc','item',detail);
  function flip() {if(!selected)return; if(connected.has(selected))connected.delete(selected);else connected.add(selected);detail(list.current());}
  function refresh(){
    for(const el of empty)el.remove();empty=[];
    const q=list.field().value,match=list.filter(q);one('detail').style.display=match?'':'none';
    if(!match){
      selected=null;
      for(const [parent,text] of [[one('list'),'No integrations match “'+q+'”'],[one('body'),'Pick an integration to see what it does']]){
        const p=document.createElement('p');p.textContent=text;p.style.cssText='margin:auto;padding:20px;color:inherit;text-align:center;font-size:13px;opacity:.65';parent.append(p);empty.push(p);
      }
    }
  }
  return {
    mounted(){badge=one('state');empty=[];connected=new Set(all('item',all('group')[0]).map(e=>e.dataset.id));refresh();},
    input:refresh,
    click(e){const item=e.target.closest('[role=option]');if(item){list.set(item);return true;}if(e.target.closest('[role=switch]')){flip();return true;}},
    keydown(e){
      if((e.metaKey||e.ctrlKey)&&e.key==='/'){e.preventDefault();list.field().focus();return true;}
      if(e.target!==list.field())return;
      if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();list.move(e.key);return true;}
      if(e.key==='Enter'){e.preventDefault();flip();return true;}
      if(e.key==='Escape'){list.field().value='';refresh();return true;}
    }
  };
}
