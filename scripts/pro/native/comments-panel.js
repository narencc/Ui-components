function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-cpc'),templates=api.model.native.templates;
  let comments,filter,newest,ascendingId;
  const sortButton=()=>one('sort').querySelector('button');
  function render(){
    all('tab').forEach((tab,i)=>api.setAttributes(tab,{'aria-selected':String(filter===i),tabindex:filter===i?'0':'-1'}));
    const count=comments.filter(c=>c.edit&&!c.resolved&&!c.applied).length;
    one('count').textContent=count;one('count').style.display=count?'':'none';
    const order=[...comments].sort((a,b)=>newest?b.id-a.id:a.id-b.id);
    for(const comment of order){
      const show=filter===0 || (filter===1?comment.question:comment.edit);
      comment.el.style.display=show?'':'none';
      one('list').append(comment.el);
      const button=one('resolve',comment.el);
      api.setAttributes(comment.el,{'data-resolved':comment.resolved?'':null});
      api.setAttributes(button,{'aria-label':comment.resolved?'Reopen comment':'Resolve comment','aria-pressed':String(comment.resolved),title:comment.resolved?'Reopen':'Resolve'});
      if(!comment.edit)continue;
      const actions=one('actions',comment.el);
      actions.replaceChildren();
      if(comment.resolved && !comment.applied)continue;
      if(comment.applied){
        api.insert(['span',{p:'ui-cpc__btn'},'Edit applied'],actions);
        api.insert(['button',{p:'ui-cpc__btn',type:'button'},'Undo'],actions);
      }else{
        const fragment=api.insert(templates.actions,actions);
        actions.replaceChildren(...fragment.childNodes);
        if(comment.busy){
          const run=one('btn',actions);run.disabled=true;run.replaceChildren();
          api.insert(templates.spin,run);api.insert(templates.shimmer,run);
        }
      }
    }
  }
  function menu(open){
    one('menu')?.remove();api.setAttributes(sortButton(),{'aria-expanded':String(open)});
    if(!open)return;
    const popup=api.insert(templates.menu,one('sort')),opts=all('menu-item',popup);
    opts[newest?0:1].append(one('menu-check',popup));
    opts.forEach((o,i)=>api.setAttributes(o,{'aria-checked':String(i===(newest?0:1))}));
    enter(popup);
  }
  function add(){
    const field=one('input'),value=field.value.trim();if(!value)return;
    const el=api.insert(templates.comment,one('list')),text=one('text',el),edit=/^\/edit(?:\s|$)/i.test(value);
    text.textContent=value;
    if(edit){
      text.replaceChildren();api.insert(['span',{p:'ui-cpc__command'},'/Edit'],text);
      text.append(' '+value.replace(/^\/edit\s*/i,''));
      api.insert(templates.actions,el);
    }
    one('time',el).dateTime=new Date().toISOString();
    comments.push({id:++ascendingId,el,edit,question:!edit&&value.includes('?'),resolved:false,applied:false,busy:false});
    field.value='';one('send').disabled=true;render();enter(el);field.focus();
  }
  return {
    mounted(){
      filter=0;newest=true;ascendingId=0;
      comments=all('item').reverse().map(el=>({el,id:++ascendingId,edit:!!one('command',el),question:one('text',el).textContent.includes('?'),resolved:false,applied:false,busy:false}));
      one('composer').addEventListener('submit',e=>{e.preventDefault();add();});
      const host=api.stage.firstElementChild;
      document.addEventListener('pointerdown',function outside(e){
        if(!host.isConnected){document.removeEventListener('pointerdown',outside);return;}
        if(one('menu')&&!one('sort').contains(e.target))menu(false);
      });
    },
    input(e){if(e.target===one('input'))one('send').disabled=!e.target.value.trim();},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('tab').includes(b)){filter=all('tab').indexOf(b);render();enter(one('list'));return true;}
      if(b===sortButton()){menu(!one('menu'));return true;}
      if(b.getAttribute('role')==='menuitemradio'){newest=b.textContent.includes('Newest');menu(false);render();sortButton().focus();return true;}
      if(b===one('send')){e.preventDefault();add();return true;}
      const c=comments.find(item=>item.el.contains(b));
      if(!c)return;
      if(b===one('resolve',c.el)){c.resolved=!c.resolved;if(!c.resolved)c.applied=false;render();return true;}
      if(b.textContent==='Undo'){c.applied=c.resolved=false;render();return true;}
      if(b.textContent==='Run edit'&&!c.busy){
        c.busy=true;render();setTimeout(()=>{if(c.el.isConnected){c.busy=false;c.applied=c.resolved=true;render();enter(one('actions',c.el));}},1050);
        return true;
      }
    },
    keydown(e){
      if(e.key==='Escape' && one('menu')){menu(false);sortButton().focus();return true;}
      if(['ArrowLeft','ArrowRight'].includes(e.key) && all('tab').includes(e.target)){
        e.preventDefault();filter=(filter+(e.key==='ArrowRight'?1:2))%3;render();all('tab')[filter].focus();return true;
      }
      if(['ArrowDown','ArrowUp'].includes(e.key)&&one('menu')){
        e.preventDefault();const opts=all('menu-item');opts[(opts.indexOf(e.target)+1)%opts.length].focus();return true;
      }
    }
  };
}
