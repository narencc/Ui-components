function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-ldgc');
  const ids=['merge','deploy','price','coupon','faq','deals','post','email'];
  const requires={deploy:'merge',deals:'price'};
  let entries,sequence,timer,origin,interacted;
  function undo(entry,undone){
    entry.undone=undone;api.setAttributes(entry.el,{'data-undone':undone?'':null});
    const act=one('act',entry.el);if(!act)return;
    act.ariaLabel=(undone?'Redo: ':'Undo: ')+entry.name;
    one('act-label',act).textContent=undone?'Redo':'Undo';
    act.querySelector('svg').style.transform=undone?'scaleX(-1)':'';
    one('time',entry.el).replaceChildren(...entry.time.map(n=>n.cloneNode(true)));
    if(undone)one('time',entry.el).textContent='Undone';
  }
  function add(el,id){
    const time=one('time',el), button=one('act',el);
    const entry={id,el,name:button?.ariaLabel?.replace(/^Undo: /,'')||el.textContent,
      original:performance.now()-(id==='merge'?1300:0),time:[...(time?.childNodes||[])],undone:false};
    entries.push(entry);
    if(entries.some(x=>x.id===requires[id]&&x.undone))undo(entry,true);
  }
  function draw(){
    const el=one('sum'),n=entries.length,u=entries.filter(i=>i.undone).length;el.firstElementChild.textContent=n+(n===1?' change':' changes');
    let badge=one('sum-undone',el);if(!u)badge?.remove();else{
      if(!badge)badge=api.insert(api.model.native.templates.badge,el);
      badge.querySelector('b').textContent=u;
    }
    for(const entry of entries){
      const t=one('time',entry.el),sec=Math.floor((performance.now()-entry.original)/100);
      if(t&&!entry.undone&&t.firstChild?.nodeType===3)t.firstChild.textContent=sec<2?'just now':sec<60?sec+'s ago':Math.floor(sec/60)+'m ago';
    }
  }
  function tick(){
    const elapsed=performance.now()-origin;
    if(sequence<ids.length&&elapsed>=1450+(sequence-1)*1100){
      const id=ids[sequence++],el=api.insert(api.model.native.templates[id],one('panel'));one('panel').prepend(el);add(el,id);enter(el);
    }
    draw();if(!interacted&&elapsed>24500)api.reset();
  }
  return {
    mounted(){clearInterval(timer);entries=[];sequence=1;interacted=false;origin=performance.now();add(one('row'),'merge');timer=setInterval(tick,160);},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      const entry=entries.find(x=>x.el.contains(b));if(!entry)return;
      interacted=true;const next=!entry.undone;undo(entry,next);
      for(const dep of entries.filter(x=>requires[x.id]===entry.id))undo(dep,next);
      draw();return true;
    }
  };
}
