function installFlow({stage,model,insert,setAttributes,pause,quiet}) {
  const sel=p=>'[data-part~="ui-flbc__'+p+'"]',q=(p,n=stage)=>n.querySelector(sel(p)),all=(p,n=stage)=>[...n.querySelectorAll(sel(p))];
  let trigger=null,menu=null,epoch=0,id=0,testing=false,selected=null,removed=null;
  function close(){if(menu){menu.remove();menu=null}trigger?.setAttribute('aria-expanded','false')}
  function openMenu(button){
    pause();close();trigger=button;button.setAttribute('aria-expanded','true');
    menu=insert(model.flow.menu,stage);
    const b=button.getBoundingClientRect();Object.assign(menu.style,{position:'fixed',zIndex:'5',visibility:'visible',opacity:'1',pointerEvents:'auto',right:'auto',bottom:'auto',transform:'none',margin:'0'});
    menu.style.left=Math.max(4,Math.min(b.left,innerWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(b.bottom+5,innerHeight-menu.offsetHeight-4))+'px';
    menu.querySelector('button')?.focus();
  }
  function updateCount(){
    const count=all('step').length,head=q('head');if(!head)return;
    const walker=document.createTreeWalker(head,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){const n=walker.currentNode;if(/\d+ steps?/.test(n.data)){n.data=n.data.replace(/\d+ steps?/,count+' steps');break}}
  }
  function updateLinks() {
    for (const link of all('link')) {
      const item=link.closest(sel('item'));
      const previous=link.parentElement===item ? item.previousElementSibling : link.previousElementSibling;
      const step=previous?.matches(sel('item')) && q('step',previous);
      if(step)q('plus',link).ariaLabel='Add a step after '+q('title',step).textContent;
    }
  }
  function selectStep(step) {
    for(const button of all('remove'))button.remove();
    for(const node of all('step')){
      setAttributes(node,{'data-selected':node===step?'':null});
      setAttributes(q('card',node),{'aria-pressed':String(node===step)});
    }
    selected=step;
    q('foot').textContent=step?'⌥ ↑↓ moves · ⌫ removes · Esc deselects':'Add steps with the + on each line';
    if(step && step.dataset.kind!=='trigger'){
      const remove=insert(model.flow.remove,step);remove.ariaLabel='Remove '+q('title',step).textContent;
    }
  }
  function removeStep(step) {
    if(testing || !step || step.dataset.kind==='trigger')return;
    const item=step.closest(sel('item'));
    removed={item,parent:item.parentElement,next:item.nextElementSibling};
    const title=q('title',step).textContent;item.remove();selectStep(null);updateCount();updateLinks();
    const foot=q('foot');foot.textContent='Removed '+title+' ';insert(model.flow.undo,foot).focus();
  }
  function undo() {
    if(!removed)return;
    const {item,parent,next}=removed;parent.insertBefore(item,next?.parentElement===parent?next:null);
    removed=null;selectStep(null);updateCount();updateLinks();q('card',item)?.focus();
  }
  function move(step,direction) {
    const item=step.closest(sel('item')), sibling=direction<0?item.previousElementSibling:item.nextElementSibling;
    if(!sibling?.matches(sel('item')) || q('step',sibling).dataset.kind==='trigger')return;
    if(direction<0)sibling.before(item);else sibling.after(item);
    updateLinks();q('card',step).focus();
  }
  function add(button){
    const key=button.getAttribute('data-kind')||button.textContent.trim();
    const selected=model.flow.options.find(o=>o.label===button.textContent.trim()||key===o.key);if(!selected)return;
    const link=trigger.closest(sel('link')),host=link.parentElement,before=host.matches(sel('item'))?host:link,parent=before.parentElement;
    const item=insert(selected.item,parent);parent.insertBefore(item,before);
    const step=q('step',item);step.dataset.step='local-'+(++id);setAttributes(step,{'data-status':'idle'});
    const card=q('card',step),title=q('title',step);title.textContent=selected.title;
    if(q('detail',step))q('detail',step).textContent=selected.detail;
    if(q('tag',step))q('tag',step).textContent=selected.title==='If / else'?'If / else':'Action';
    const prev=q('plus',item);if(prev)prev.ariaLabel=trigger.ariaLabel;trigger.ariaLabel='Add a step after '+selected.title;
    if(selected.title==='If / else'){
      for(const lane of all('lane',item))for(const child of [...lane.children])if(child.matches(sel('item')))child.remove();
    }
    for(const label of item.querySelectorAll('[id]')){
      const previous=label.id;label.id='local-flow-'+id+'-'+previous;
      if(card.getAttribute('aria-describedby')===previous)card.setAttribute('aria-describedby',label.id);
    }
    close();selectStep(step);updateCount();updateLinks();card.focus();
    if(!quiet.matches)item.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:180});
  }
  function test(){
    pause();close();const token=++epoch,steps=all('step'),run=q('run'),footer=q('foot');testing=true;
    selectStep(null);
    const lastLane = node => {
      for(let lane=node.closest(sel('lane'));lane;lane=lane.parentElement.closest(sel('lane'))){
        if(lane!==lane.parentElement.lastElementChild)return false;
      }
      return true;
    };
    const path = steps.filter(lastLane);
    for (const step of steps) {
      const skipped=!lastLane(step);
      setAttributes(step,{'data-status':skipped?'skipped':'idle'});
      q('num',step).textContent='–';
      if(skipped)q('tag',step).textContent='Skipped';
    }
    run.disabled=true;run.textContent='Running';
    function tick(i) {
      if(token!==epoch||!run.isConnected)return;
      if(i===path.length){run.disabled=false;run.textContent='Run test';testing=false;footer.textContent='Passed · '+i+' steps ran';return;}
      const step=path[i], kind=step.dataset.kind, duration=kind==='agent'?1700:kind==='wait'?1000:650;
      setAttributes(step,{'data-status':'running'});q('tag',step).textContent='Running';
      footer.textContent='Running · '+q('title',step).textContent;
      if(!quiet.matches)q('meter',step)?.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration});
      setTimeout(()=>{
        if(token!==epoch||!run.isConnected)return;
        setAttributes(step,{'data-status':'done'});
        q('tag',step).textContent='Passed';q('num',step).textContent=(duration/1000).toFixed(1)+'s';tick(i+1);
      },duration);
    }
    tick(0);
  }
  return {
    mounted(){epoch++;testing=false;menu=null;trigger=null;selected=null;removed=null},
    click(e){const b=e.target.closest('button');if(menu&&b&&menu.contains(b)){add(b);return true}
      if(b?.matches(sel('remove'))){removeStep(b.closest(sel('step')));return true}
      if(b?.matches(sel('undo'))){undo();return true}
      if(b?.matches(sel('card'))){if(!testing){close();const step=b.closest(sel('step'));selectStep(step===selected?null:step);}return true}
      if(b===q('run')){test();return true}
      if(b?.matches(sel('plus'))){if(!testing){if(menu&&b===trigger)close();else openMenu(b)}return true}
      if(menu)close();
    },
    keydown(e){if(!menu){
      if(!selected || testing)return false;
      if(e.key==='Escape'){e.preventDefault();selectStep(null);return true}
      if(['Delete','Backspace'].includes(e.key)){e.preventDefault();removeStep(selected);return true}
      if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(selected,e.key==='ArrowUp'?-1:1);return true}
      return false;
    }if(e.key==='Escape'){e.preventDefault();close();trigger?.focus();return true}
      const options=[...menu.querySelectorAll('button')],i=options.indexOf(document.activeElement);
      if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();options[e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();return true}
    }
  };
}
