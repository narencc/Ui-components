function installNative(api){
  const {one,all,selector,radio,enter}=componentParts(api,'ui-mpc');
  let memories,groups,categories,category,newCategory,editor,removed,adding,searching,enabled,sequence;
  const foldOf=el=>el.closest(selector('fold'));
  const rowFor=el=>memories.find(r=>r.node.contains(el));
  function fold(node,open){
    api.setAttributes(node,{'data-open':open?'':null,inert:open?null:''});
    node.style.gridTemplateRows=open?'1fr':'0fr';
    node.style.opacity=open?'1':'0';node.style.overflow='hidden';
  }
  function caption(text){
    const foot=one('foot'),box=one('caption',foot);box.textContent=text;
    one('action--undo',foot)?.remove();
    if(removed)api.insert(api.model.native.templates.undo,foot);
  }
  function paint(msg){
    const query=one('input').value.trim().toLowerCase(),visible=new Set(),tally=new Map();
    for(const memory of memories){
      const {node,group}=memory,txt=memory.text;
      const show=(!category||category===group)&&(!query||(txt+' '+categories[group]).toLowerCase().includes(query));
      node.closest('li').style.display=show?'':'none';
      if(show)visible.add(group);
      tally.set(group,(tally.get(group)||0)+1);
      api.setAttributes(node,{'data-paused':memory.paused?'':null});
      for(const button of node.querySelectorAll('[data-act]')){
        const action=button.dataset.act,verb=action==='pause'?(memory.paused?'Resume':'Pause'):action==='edit'?'Edit':'Forget';
        button.ariaLabel=verb+' “'+txt+'”';
      }
      const tag=one('tag',node);if(tag)tag.style.opacity=memory.paused?'1':'0';
    }
    for(const [i,g] of groups.entries())g.style.display=visible.has(i+1)?'':'none';
    fold(foldOf(one('empty')),!visible.size);
    const chips=all('chip');for(const [i,c] of chips.entries())one('chip-count',c).textContent=i?(tally.get(i)||0):memories.length;
    radio(chips,chips[category]);one('count').textContent=memories.length;
    const paused=memories.filter(m=>m.paused).length;
    caption(msg||(!enabled?'Memory is off':adding?'Pick a category · Enter to save':editor?'Enter to save · Esc to cancel':memories.length+' memories'+(paused?' · '+paused+' paused':'')));
  }
  function showSearch(on){
    searching=on;const box=one('search'),field=one('input'),button=one('search-open');
    api.setAttributes(box,{inert:on?null:''});api.setAttributes(button,{'aria-expanded':String(on)});
    Object.assign(box.style,{visibility:on?'visible':'hidden',opacity:on?'1':'0',pointerEvents:on?'auto':'none'});
    if(on){box.style.width='100%';field.focus();}else{box.style.width='';field.value='';button.focus();}
    paint();
  }
  function form(on){
    adding=on;const panel=one('new'),b=one('add');
    fold(foldOf(panel),on);b.setAttribute('aria-expanded',String(on));
    panel.querySelector('textarea').value='';all('text-btn',panel).at(-1).disabled=true;
    newCategory=category||1;radio(all('cat'),all('cat')[newCategory-1]);
    if(on)panel.querySelector('textarea').focus();
    paint();
  }
  function edit(memory){
    cancelEdit();editor=memory;
    const node=memory.node;memory.original=[...node.childNodes];node.replaceChildren();api.setAttributes(node,{'data-editing':''});
    const field=api.insert(api.model.native.templates.editor,node);field.value=memory.text;
    api.insert(api.model.native.templates.editActions,node);field.focus();field.select();paint();
  }
  function cancelEdit(){
    if(!editor)return;editor.node.replaceChildren(...editor.original);api.setAttributes(editor.node,{'data-editing':null});delete editor.original;editor=null;
  }
  function save(){
    const field=editor?editor.node.querySelector('textarea'):one('new').querySelector('textarea'),text=field.value.trim();if(!text)return;
    if(editor){
      const m=editor;cancelEdit();m.text=text;one('text',m.node).textContent=text;
    }else if(adding){
      const li=api.insert(api.model.native.templates.memory,one('items',groups[newCategory-1])),node=one('item',li);
      node.dataset.memory='local-'+(++sequence);one('text',node).textContent=text;one('source-name',node).textContent='You added';one('date',node).textContent='Just now';
      one('items',groups[newCategory-1]).prepend(li);memories.unshift({node,text,group:newCategory,paused:false});form(false);enter(li);
    }
    removed=null;paint();
  }
  return {
    mounted(){
      groups=all('group').map(h=>h.closest('section'));categories=['All',...all('group').map(h=>h.textContent.trim())];
      memories=groups.flatMap((g,i)=>all('item',g).map(node=>({node,group:i+1,text:one('text',node).textContent,paused:node.hasAttribute('data-paused')})));
      sequence=0;category=0;editor=removed=null;adding=searching=false;enabled=true;
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      const memory=rowFor(b);
      if(b===one('switch')){enabled=!enabled;api.setAttributes(b,{'aria-checked':String(enabled)});fold(foldOf(one('note')), !enabled);}
      else if(all('chip').includes(b)){category=all('chip').indexOf(b);cancelEdit();}
      else if(b===one('search-open')){showSearch(true);return true;}
      else if(searching&&one('search').contains(b)){showSearch(false);return true;}
      else if(b===one('add')){cancelEdit();form(!adding);return true;}
      else if(all('cat').includes(b)){newCategory=all('cat').indexOf(b)+1;radio(all('cat'),b);}
      else if(b.dataset.act==='edit'){if(adding)form(false);edit(memory);return true;}
      else if(b.dataset.act==='pause')memory.paused=!memory.paused;
      else if(b.dataset.act==='forget'){
        const li=memory.node.closest('li');removed={memory,li,next:li.nextElementSibling,parent:li.parentElement};li.remove();memories=memories.filter(m=>m!==memory);
        paint('Forgot “'+memory.text+'”');return true;
      }else if(b===one('action--undo')&&removed){const {memory,li,parent,next}=removed;parent.insertBefore(li,next?.parentElement===parent?next:null);memories.push(memory);removed=null;enter(li);}
      else if(b.textContent.trim()==='Save'){save();return true;}
      else if(b.textContent.trim()==='Cancel'){if(editor)cancelEdit();else form(false);}
      paint();return true;
    },
    input(e){
      if(e.target===one('input'))paint();
      if(e.target.matches('textarea')){const scope=editor?.node||one('new');all('text-btn',scope).at(-1).disabled=!e.target.value.trim();}
    },
    keydown(e){
      if(e.target.matches('textarea')&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();save();return true;}
      if(e.key==='Escape'){if(editor){cancelEdit();paint();}else if(adding)form(false);else if(searching)showSearch(false);else return;return true;}
    }
  };
}
