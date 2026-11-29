function installNative(api) {
  const composer=installChatComposer(api),{one,all,selector,enter}=componentParts(api,'ui-dcc'),t=api.model.native.templates;
  const tasks=['Ingest pipeline','Client dashboard','Weekly update'];
  const questions=['Which queue should the ingest service use?','Which empty state for the dashboard?','Send the weekly update to Northwind?'];
  let index,waiting,small,choice,drafts;
  const message=text=>api.stage.querySelector('[data-part="dc-demo__text"]').textContent=text;
  const items=()=>[...one('box').querySelectorAll('[role=option]')];
  function updateSend(field) {
    const send=one('send'),disabled=!field.value.trim();
    api.setAttributes(send,{'aria-disabled':String(disabled),tabindex:disabled?'-1':'0'});
    send.disabled=disabled;
  }
  function refresh(){
    const inner=one('inner');inner.replaceChildren();if(!waiting.length)return;
    const box=api.insert(small?t.mini:t.full,inner),id=waiting[index];
    if(small){one('task',box).textContent=waiting.length+' decision'+(waiting.length===1?'':'s')+' waiting';enter(box);return;}
    const body=one('body',box);one('task',box).textContent=tasks[id];one('count',box).textContent=(index+1)+' of '+waiting.length;
    one('pager',box).style.display=waiting.length>1?'':'none';
    const q=one('q',body);q.textContent=questions[id];q.id='decision-question';
    box.setAttribute('aria-labelledby',q.id);body.replaceChildren(q);
    if(id===2)api.insert(t.facts,body);
    const opts=api.insert([t.rows,t.tiles,t.approve][id],body);opts.setAttribute('aria-labelledby',q.id);
    const own=api.insert(t['own'+id],body),field=one('input',own);
    field.ariaLabel='Something else: '+questions[id];field.value=drafts[id]||'';updateSend(field);
    items().forEach((node,i)=>{node.tabIndex=i===choice?0:-1;api.setAttributes(node,{'aria-selected':String(i===choice)});});
    enter(body);
  }
  function page(by){if(!waiting.length)return;index=(index+by+waiting.length)%waiting.length;choice=0;refresh();}
  function later(){small=true;one('sr').textContent='Later – '+waiting.length+' decisions waiting';refresh();}
  function resolve(value){
    if(!value?.trim())return;
    const reply=value==='Approve'?'Approved':value==='Decline'?'Declined':value.trim();message(reply+' – on it.');
    waiting.splice(index,1);index=Math.max(0,Math.min(index,waiting.length-1));choice=0;
    one('sr').textContent='Answered: '+value+'. '+(waiting.length?waiting.length+' decision'+(waiting.length>1?'s':'')+' waiting':'All decisions answered');refresh();
  }
  function pick(node){const label=one('title',node)?.textContent||node.innerText.split('\n').filter(x=>x!=='Recommended'&&!/^\d+$/.test(x)).at(-1);resolve(label);}
  return {
    mounted(){waiting=[0,1,2];index=0;choice=0;small=false;drafts={};composer.mounted();refresh();},
    click(e){if(composer.click(e))return true;
      const box=one('box'),b=e.target.closest('button');if(!b||!box?.contains(b))return;
      if(b.dataset.step)page(b.dataset.step==='next'?1:-1);
      else if(b===one('show')){small=false;refresh();}
      else if(b===one('link'))later();
      else if(b===one('send'))resolve(one('input').value);
      else if(b.matches('[role=option]'))pick(b);
      else return;return true;
    },
    pointerover(e){composer.pointerover(e);},
    input(e){if(e.target===one('input')){drafts[waiting[index]]=e.target.value;updateSend(e.target);}},
    keydown(e){
      if(composer.keydown(e))return true;
      if(!waiting.length||small||e.metaKey||e.ctrlKey||e.altKey)return;
      const field=one('input');
      if(e.target===field){if(e.key==='Enter')resolve(field.value);else return;}
      else if(e.target.matches('input,textarea')||e.target.closest('[data-part="dc-demo__composer"]'))return;
      else if(e.key==='Escape')later();
      else if(/^\d$/.test(e.key)){const n=Number(e.key)-1;if(n===items().length)field.focus();else if(items()[n])pick(items()[n]);else return;}
      else if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key)){const opts=items();choice=(choice+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+opts.length)%opts.length;opts.forEach((b,i)=>api.setAttributes(b,{'aria-selected':String(i===choice)}));opts[choice].focus();}
      else return;e.preventDefault();return true;
    }
  };
}
