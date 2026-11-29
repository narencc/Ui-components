function installNative(api){
  const {one,all,radio,selector,enter}=componentParts(api,'ui-rclc'),t=api.model.native.templates,data=api.model.native.data;
  const planner='Plan four days in Lisbon in March – good food, one day trip, nothing too touristy.',packing='Add a packing list for March weather';
  const permissions=['Ask first','Auto-edit','Full access'];
  let queue,turn,words,position,state,timer,since,automatic,steered,perm,spent;
  function sendButton(){
    const b=one('round'),active=['Thinking','Writing'].includes(state),filled=one('field').value.trim();
    api.setAttributes(b,{'data-stop':active&&!filled?'':null,'aria-label':active?(filled?'Steer now (Enter)':'Stop the run (Esc)'):'Send (Enter)'});
    b.title=b.ariaLabel;
    const split=active && !!filled;
    b.style.display=split?'none':'';
    if (split && !one('btn')) {
      for (const [label,title] of [['Queue','Queue for when the run is done (⌥ Enter)'],['Steer','Steer the agent now (Enter)']]) {
        const action=api.insert(['button',{type:'button',p:'ui-rclc__btn',title},label],one('right'));
        action.dataset.action=label;action.toggleAttribute('data-solid',label==='Steer');
      }
    } else if (!split) all('btn').forEach(button=>button.remove());
    if(b.dataset.icon!==b.ariaLabel){b.dataset.icon=b.ariaLabel;b.replaceChildren();if(active&&!filled)api.insert(t.stop,b);else b.textContent='↑';}
    b.disabled=!active&&!filled;
  }
  function paint(){
    if(turn)one('state',turn).textContent=state+(state==='Writing'&&steered?' · steered':'');
    const active=['Thinking','Writing'].includes(state),field=one('field');
    field.placeholder=active?"Steer the agent, or queue what's next…":"Send a message…";field.ariaLabel=active?'Steer or queue a message':'Message';
    one('sr',one('write')).textContent=active?'Enter steers the agent now, Option Enter queues the message, Escape stops the run':'Enter sends, Shift Enter adds a line';
    const percent=Math.min(99,34+Math.floor(spent/13));one('ctx').title=percent+'% of the context window in use';
    const label=one('ctx').querySelector('b');if(label)label.textContent=percent+'%';
    one('ctx-fill')?.style.setProperty('stroke-dasharray',percent+' 100');
    api.stage.querySelector('[role=status]').textContent='Trip planner: '+state+(steered&&state==='Writing'?' · steered':'')+', '+queue.length+' queued';
    sendButton();
  }
  function showQueue(){
    let list=one('queue');
    if(!list){list=api.insert(t.queue,one('composer'));one('composer').prepend(list);}
    list.replaceChildren();list.hidden=!queue.length;list.style.display=queue.length?'':'none';
    queue.forEach((msg,i)=>{const el=api.insert(t.item,list);one('queued-text',el).textContent=msg;one('queued-text',el).title=msg;one('queued-n',el).textContent=i?'#'+(i+1):'Next';one('icon',el).ariaLabel='Remove “'+msg+'” from the queue';el.dataset.queueIndex=i;});
    paint();
  }
  function setState(value){
    state=value;since=performance.now();
    if(turn){
      const after=one('after',turn);after.replaceChildren();const note=api.insert(t.note,after);
      note.textContent=state==='Stopped'?'Stopped at '+position+' words':state==='Done'?'Done in 0:06':'Esc to stop';
      if(state==='Stopped')api.insert(t.actions,after);
    }
    paint();
  }
  function start(prompt,reuse){
    one('empty')?.remove();turn=reuse||api.insert(t.turn,one('log'));one('you',turn).textContent=prompt;one('answer',turn).replaceChildren();api.insert(t.dots,one('answer',turn));
    position=0;automatic=prompt===planner;steered=false;
    const text=automatic?data.intro:prompt.toLowerCase().includes('packing')?data.packing:'Noted – '+prompt.trim()+'.';
    words=text.match(/\S+\s*/g)||[];setState('Thinking');enter(turn);
  }
  function steer(text,scripted=false){
    if(!turn)return;const answer=one('answer',turn);one('dots',answer)?.remove();
    const chip=api.insert(t.steer,answer);chip.textContent=text;chip.title='You steered: '+text;
    answer.append(document.createTextNode(' '));steered=true;
    if(!scripted)automatic=false;
    const more=scripted?data.continued:'Noted – '+text.charAt(0).toLowerCase()+text.slice(1)+'. ';
    words.splice(position,0,...more.match(/\S+\s*/g));setState('Writing');
  }
  function tick(){
    const age=performance.now()-since;
    if(state==='Thinking'&&age>750){one('dots',turn)?.remove();setState('Writing');}
    if(state==='Writing'){
      const answer=one('answer',turn);answer.removeAttribute('data-empty');
      if(position<words.length){answer.append(document.createTextNode(words[position++]));spent++;}
      else if(automatic){automatic=false;steer('Keep it to three days',true);}
      else setState('Done');
      paint();
    }else if(state==='Done'&&queue.length&&age>900){const next=queue.shift();start(next);showQueue();}
  }
  function submit(enqueue){
    const field=one('field'),value=field.value.trim();if(!value)return;
    field.value='';
    if(['Writing','Thinking'].includes(state)){if(enqueue){queue.push(value);showQueue();}else steer(value);}
    else start(value);paint();
  }
  function menu(open){
    one('menu')?.remove();const button=one('perm');api.setAttributes(button,{'aria-expanded':String(open)});
    if(!open)return;
    const m=api.insert(t.menu,one('perm-wrap'));m.id=button.getAttribute('aria-controls');
    all('item',m).forEach((el,i)=>api.setAttributes(el,{'aria-checked':String(i===perm)}));all('item',m)[perm].focus();
  }
  return {
    mounted(){clearInterval(timer);perm=0;spent=0;queue=[packing];start(planner,one('turn'));showQueue();timer=setInterval(tick,85);},
    input:sendButton,
    click(e){const b=e.target.closest('button');if(!b){if(!e.target.closest(selector('perm-wrap')))menu(false);return;}
      if(b===one('perm'))menu(!one('menu'));
      else if(all('item').includes(b)){perm=all('item').indexOf(b);one('perm-label').textContent=permissions[perm];one('perm').ariaLabel='Permissions: '+permissions[perm];one('perm').title=one('item-text',b).innerText.split('\n').at(-1);menu(false);one('perm').focus();}
      else if(b.dataset.mode){radio([...one('mode').children],b);}
      else if(b.dataset.action){submit(b.dataset.action==='Queue');one('field').focus();}
      else if(b===one('round')){if(one('field').value.trim())submit(e.altKey);else if(['Thinking','Writing'].includes(state)){automatic=false;setState('Stopped');}}
      else if(b.closest(selector('queued'))){queue.splice(Number(b.closest(selector('queued')).dataset.queueIndex),1);showQueue();}
      else if(all('act').includes(b)){
        if(b.textContent==='Resume')setState('Writing');
        else if(b.textContent==='Retry')start(one('you',turn).textContent,turn);
        else{turn.remove();turn=null;state='Ready';if(!all('turn').length)api.insert(t.empty,one('log'));if(queue.length){start(queue.shift());showQueue();}else paint();}
      }else return;return true;
    },
    keydown(e){if(one('menu')){
        const items=all('item'),i=items.indexOf(document.activeElement);
        if(e.key==='Escape'){menu(false);one('perm').focus();}else if(['ArrowUp','ArrowDown'].includes(e.key))items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();else return;
      }else if(e.key==='Escape'&&['Writing','Thinking'].includes(state)){automatic=false;setState('Stopped');}
      else if(e.target===one('field')&&e.key==='Enter'&&!e.shiftKey)submit(e.altKey);
      else return;e.preventDefault();return true;}
  };
}
