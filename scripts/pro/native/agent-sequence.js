function installNative(api){
  const parts=componentParts(api,'ui-asqc'),{one,all,enter}=parts;
  const dialogs=diagramDialog(api,parts),messages=api.model.native.data,t=api.model.native.templates;
  const p=n=>({p:'ui-asqc__'+n});
  let timer,visible,empty,list,openCalls,replies,people;
  const moment=msg=>msg.meta[0].replace(/^Sent /,'');
  function fillDialog(){
    const card=dialogs.element,anchor=dialogs.anchor;if(!card)return;
    const person=all('head-chip').indexOf(anchor);
    if(person>=0){
      const name=people[person],seen=messages.slice(0,visible);
      const stats=one('card-stats',card)?.querySelectorAll('dd');
      if(stats){
        stats[0].textContent=seen.filter(m=>m.people[0]===name).length;
        stats[1].textContent=seen.filter(m=>m.people[1]===name).length;
      }
      const chip=all('chip',card).find(n=>['Idle','Working'].includes(n.textContent));
      if(chip)chip.textContent=openCalls.some(i=>messages[i].people[1]===name)?'Working':'Idle';
    }else{
      const i=Number(anchor.dataset.index),msg=messages[i];if(!msg)return;
      card.ariaLabel=msg.label;
      one('card-name',card).textContent=msg.people.join(' → ');
      one('card-stats',card)?.remove();
      let body=one('card-text',card);
      if(!body)body=api.insert(['div',p('card-text')],card);
      body.replaceChildren();
      api.insert(['b',{},msg.label],body);
      if(msg.detail){
        const pre=api.insert(['pre',{},msg.detail],body);
        Object.assign(pre.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',font:'inherit'});
      }
      const tags=one('card-tags',card);tags.replaceChildren();
      for(const tag of msg.tags)api.insert(['span',p('chip'),tag],tags);
      const meta=[...msg.meta];
      if(replies.has(i)){const reply=messages[replies.get(i)];meta[1]='Replied '+moment(reply);}
      api.insert(['p',{},meta.join(' · ')],body);
    }
    dialogs.position();
  }
  function receive(){
    if(visible===messages.length){restart();return;}
    const i=visible++,m=messages[i],body=one('body');
    if(!i){empty.remove();list=api.insert(['ol',{...p('list'),'aria-label':'Messages'}],body);}
    const row=api.insert(t['message'+i],list);row.dataset.index=i;
    enter(row);
    if(m.tags.includes('Reply')){
      const match=openCalls.findLastIndex(j=>messages[j].people[0]===m.people[1]&&messages[j].people[1]===m.people[0]);
      if(match>=0)replies.set(openCalls.splice(match,1)[0],i);
    }else if(m.tags.includes('Call'))openCalls.push(i);
    const height=Math.max(68,parseFloat(row.style.top)+48);
    body.style.height=height+'px';all('life').forEach(l=>l.style.height=(height+8)+'px');
    all('busy').forEach(n=>n.remove());
    for(const j of openCalls){
      const col=people.indexOf(messages[j].people[1]),stripe=api.insert(t.busy,body);
      stripe.style.left=all('life')[col].style.left;const source=all('msg')[j];
      stripe.style.top=source.style.top;stripe.style.height=(height-parseFloat(source.style.top)-14)+'px';
    }
    if(i===2)api.insert(t.frame,body);
    const summary=one('sum');summary.replaceChildren();
    if(openCalls.length)api.insert(['span',p('sum-run'),openCalls.length+' working'],summary);
    else if(messages.slice(0,visible).some(m=>m.tags.includes('Failed')))api.insert(['span',p('sum-fail'),'1 failure'],summary);
    summary.append(' '+visible+' '+(visible===1?'message':'messages')+' '+moment(m));
    fillDialog();
    timer=setTimeout(receive,i===messages.length-1?4300:i===2?320:895);
  }
  function restart(){
    clearTimeout(timer);visible=0;openCalls=[];replies=new Map();dialogs.close();
    all('busy').forEach(n=>n.remove());all('frame').forEach(n=>n.remove());list?.remove();
    one('body').append(empty);one('body').style.height='68px';all('life').forEach(l=>l.style.height='76px');
    one('sum').textContent='0 messages';timer=setTimeout(receive,600);
  }
  function show(trigger){
    const i=all('head-chip').indexOf(trigger);
    dialogs.open(trigger,i>=0?t['person'+i]:t.person0);fillDialog();
  }
  return {
    mounted(){
      api.stage.style.setProperty('--ui-asqc-g','40px');
      all('head-chip').forEach(chip=>chip.style.transform='translateX(-50%)');
      empty=one('empty')||document.createElement('p');empty.textContent='No messages yet';
      people=all('head-chip').map(n=>one('name',n)?.textContent||n.textContent);
      list=one('list');restart();
    },
    click(e){
      const trigger=e.target.closest('[data-part$="__head-chip"], [data-part$="__msg"]');
      if(trigger){show(trigger);return true;}
    },
    keydown(e){
      const msg=e.target.closest('[data-index]');if(!msg)return;
      if(['Enter',' '].includes(e.key)){e.preventDefault();show(msg);return true;}
      const index=Number(msg.dataset.index),next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:visible-1}[e.key];if(next===undefined)return;
      e.preventDefault();const row=all('msg')[Math.min(visible-1,Math.max(0,next))];msg.tabIndex=-1;row.tabIndex=0;row.focus();return true;
    }
  };
}
