function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-gatec'),t=api.model.native.templates;
  const titles={price:'Change prices in pricing.ts',mail:'Email 1,284 trial users',browser:'Start a browser agent'};
  const holds={price:['Deploy to production','Post to #launch'],mail:['Schedule the send'],browser:['Compare checkout flows']};
  let pending,focus,history,blocked,edit,timers,drafts,manual;
  function expand(button,fold,on){
    api.setAttributes(button,{'aria-expanded':String(on)});api.setAttributes(fold,{'data-open':on?'':null});
    fold.inert=!on;fold.style.gridTemplateRows=on?'1fr':'0fr';fold.style.opacity=on?'1':'0';
    fold.style.transition=api.quiet.matches?'none':'grid-template-rows 180ms ease';
  }
  function state(){
    const n=pending.length,decided=history.length+1,total=decided+n;
    const steps=pending.reduce((n,k)=>n+holds[k].length,0);
    const status=blocked?'stopped':n?'waiting':'running',message=blocked?'Stopped at “'+titles[blocked]+'”':n?'Paused – '+steps+' step'+(steps===1?' waits':'s wait')+' on '+n+' gate'+(n===1?'':'s'):'Running – nothing waits';
    const stats=all('stat');stats[0].querySelector('dd').textContent=n;stats[1].querySelector('dd').textContent=decided+'/'+total;
    one('run').textContent=one('run').title=message;
    const pill=one('pill');api.setAttributes(pill,{'data-state':status});pill.textContent=blocked?'Stopped':n?'Waiting on you':'Running';
    api.setAttributes(one('summary').parentElement,{'data-state':status});
    const index=pending.indexOf(focus),pager=one('pager');pager.inert=n<2;pager.style.opacity=n<2?'0':'1';
    one('page-n').textContent=(index+1)+' of '+n;
    const held=one('holds');held.textContent=focus?'Holds '+holds[focus].length+' step'+(holds[focus].length>1?'s':'')+': '+holds[focus].join(', '):'';
    held.title=focus?holds[focus].join(', '):'';
    const stack=one('stack');stack.setAttribute('data-count',n);stack.ariaLabel=n+' requests waiting – '+(index+1)+' of '+n;
  }
  function card(){
    const pile=one('pile');pile.replaceChildren();
    pending.filter(k=>k!==focus).forEach((key,i)=>{
      const b=api.insert(t.back,pile);one('back-text',b).textContent=titles[key];b.dataset.request=key;b.style.setProperty('--ui-gatec-k',i+1);
    });
    const el=api.insert(!focus?t.empty:focus==='price'?t.price:t.mail,pile);
    if(!focus){
      one('empty-title').textContent=blocked?'Run stopped':'Nothing waits for you';
      one('empty-sub').textContent=blocked?'“'+titles[blocked]+'” was rejected – nothing after it runs':'New requests show up here as the agents ask';
    }else{
      if(focus==='browser'){
        el.ariaLabel=titles.browser+' – waiting for you';one('card-action',el).textContent=titles.browser;
        one('card-agent',el).textContent='Researcher';one('card-why',el).textContent='Signs up for competitor trials on its own';
        api.replace(one('section',el),t.prompt);one('context',el).textContent='Searched competitor pricing · Read 3 pricing pages';
        one('btn',el).textContent='Ask for changes';
      }
      if(edit){
        const section=one('section',el),actions=one('actions',el);
        const input=api.insert(focus==='mail'?t.editMessage:t.editNote,section);
        if(focus==='mail'){const data=one('data',section);input.value=drafts[focus]??data.textContent;data.remove();}else input.value=drafts[focus]||'';
        actions.replaceChildren();api.insert(t.cancel,actions);const submit=api.insert(t.submit,actions);
        input.oninput=()=>{drafts[focus]=input.value;submit.disabled=!input.value.trim();};input.oninput();input.focus();
      }
    }
    one('stack').style.setProperty('--ui-gatec-front-h',el.offsetHeight+'px');
    state();enter(el);
  }
  function decide(key,result,note=''){
    if(!pending.includes(key))return;
    const i=pending.indexOf(key);pending.splice(i,1);history.unshift({key,result,note});
    if(result==='rejected')blocked=key;
    if(focus===key){focus=pending[Math.min(i,pending.length-1)];edit=false;}
    const rows=one('rows'),row=api.insert(t[key+'Row'],rows);rows.prepend(row);
    const text={approved:'Approved',rejected:'Stopped the run',edited:'Approved with changes'}[result];
    api.setAttributes(row,{'data-status':result});
    const outcome=one('row-tag',row)||one('row-outcome',row).firstChild;outcome.textContent=text;
    if(note){const body=one('row-body',row);const n=one('note',body)||api.insert(t.note,body);n.textContent='Changed to: '+note;}
    if(result!=='rejected'&&key==='browser')one('note',row)?.remove();
    card();enter(row);all('sr').at(-1).textContent=text+': '+titles[key]+(pending.length?'':'. Nothing waits any more');
  }
  function next(n){
    if(pending.length<2)return;edit=false;focus=pending[(pending.indexOf(focus)+n+pending.length)%pending.length];card();
  }
  function autoplay(fn,ms){timers.push(setTimeout(()=>{if(!manual)fn();},ms));}
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);timers=[];manual=false;drafts={};pending=['price','mail'];focus='price';history=[];blocked=null;edit=false;card();
      autoplay(()=>decide('price','approved'),3550);
      autoplay(()=>{pending.push('browser');card();},5200);
      autoplay(()=>decide('mail','edited',one('data')?.textContent||''),7400);
      autoplay(()=>decide('browser','rejected'),10600);
      autoplay(api.reset,14000);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;manual=true;
      if(all('page').includes(b))next(b===all('page')[0]?-1:1);
      else if(b.dataset.request){focus=b.dataset.request;edit=false;card();}
      else if(b===one('more')||all('row-head').includes(b)){expand(b,one('fold',b.parentElement),b.getAttribute('aria-expanded')!=='true');}
      else if(all('btn').includes(b)){
        const label=b.textContent.trim();
        if(label==='Approve')decide(focus,'approved');
        else if(label==='Reject')decide(focus,'rejected');
        else if(label==='Approve with changes')decide(focus,'edited',one('edit').value.trim());
        else{edit=label!=='Cancel';card();}
      }else return;
      return true;
    },
    keydown(e){if(e.target.matches('textarea'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();manual=true;next(e.key==='ArrowLeft'?-1:1);return true;}}
  };
}
