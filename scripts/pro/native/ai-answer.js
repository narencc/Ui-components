function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-ansc'),tpl=api.model.native.templates;
  const topics=['Where should we hold the team offsite in Lisbon?','Compare the houses with the hotel','Draft a three-day agenda'];
  const sources=[['Offsite plan','notion','notion.so'],['#team-offsite','slack','slack.com'],['Alfama – the oldest','wiki','en.wikipedia.org'],['BER and MUC','flights','google.com'],['Two linked houses','airbnb','airbnb.com'],['Hotels in Baixa','booking','booking.com']];
  let topic,timer,shown,words,phase,began,vote,anchor,locked;
  function dismiss(){if(anchor)anchor.removeAttribute('aria-describedby');one('pop')?.remove();anchor=null;locked=false;}
  function cite(el,pin=false){
    if(!el)return;
    if(anchor===el){if(pin)locked=true;return;}
    dismiss();const label=el.title||one('title',el)?.textContent||el.textContent,items=sources.filter(([s])=>label.includes(s));
    if(!items.length)return;
    const tip=api.insert(tpl.pop,one('card'));tip.replaceChildren();
    items.forEach(([,key,site])=>{
      const item=api.insert(tpl[key],tip);item.href='https://'+site;item.tabIndex=0;
      if(items.length>1)one('snippet',item)?.remove();
    });
    anchor=el;locked=pin;tip.id='answer-source-details';el.setAttribute('aria-describedby',tip.id);
    const r=el.getBoundingClientRect(),parent=one('card').getBoundingClientRect(),scale=parent.width/one('card').offsetWidth||1;
    const left=Math.max(4,Math.min((r.left-parent.left)/scale,one('card').clientWidth-tip.offsetWidth-4));
    Object.assign(tip.style,{left:left+'px',top:((r.bottom-parent.top)/scale+4)+'px',opacity:'1',visibility:'visible',zIndex:'5'});enter(tip);
  }
  function reasons(open){
    const el=one('reasons');api.setAttributes(el,{'data-open':String(open)});el.inert=!open;
    el.style.gridTemplateRows=open?'1fr':'0fr';el.style.opacity=open?'1':'0';el.style.overflow='hidden';
    el.querySelectorAll('button').forEach(b=>b.tabIndex=open?0:-1);
  }
  function footer(key){one('foot').remove();one('reasons').before(api.insert(tpl[key],one('card')));}
  function mark(next){
    phase=next;api.setAttributes(one('card').parentElement,{'data-phase':phase});
    const text=next==='reading'?'Reading 6 sources':next==='writing'?'Writing':'Answer';
    const label=one('label-text');label.textContent=text;label.dataset.text=text;
    one('answer').setAttribute('aria-busy',String(next==='reading'||next==='writing'));
  }
  function finish(stopped){
    clearInterval(timer);mark(stopped?'stopped':'done');
    if(!stopped){words.forEach(w=>w.style.display='');api.insert(tpl['related'+topic],one('inner'));enter(one('follow'));}
    footer('actions');
    const status=one('status');status.textContent=stopped?'Stopped':'Answered in '+((performance.now()-began)/1000).toFixed(1)+'s';
    status.title=status.textContent;
  }
  function start(index){
    clearInterval(timer);dismiss();topic=index;vote='';reasons(false);one('follow')?.remove();
    one('body').style.height='auto';one('question').textContent=topics[index];
    api.replace(one('answer'),tpl['answer'+index]);
    words=all('w');words.forEach(w=>w.style.display='none');
    all('cite').forEach(c=>{c.removeAttribute('aria-describedby');c.removeAttribute('data-lit');});
    began=performance.now();shown=0;mark('reading');footer('stop');
    timer=setInterval(()=>{
      const elapsed=performance.now()-began;if(elapsed<800)return;
      if(phase==='reading')mark('writing');
      const n=Math.min(words.length,Math.ceil((elapsed-800)/32));
      for(;shown<n;shown++){const w=words[shown];w.style.display='';if(!api.quiet.matches)w.animate([{opacity:.2},{opacity:1}],{duration:120});}
      if(shown===words.length)finish(false);
    },35);
  }
  function feedback(which){
    vote=vote===which?'':which;
    all('action').filter(b=>b.hasAttribute('aria-pressed')).forEach(b=>api.setAttributes(b,{'aria-pressed':String(b.ariaLabel===vote)}));
    reasons(vote==='Bad answer');
  }
  function outside(e){if(anchor&&!anchor.contains(e.target)&&!one('pop')?.contains(e.target))dismiss();}
  return {
    mounted(){
      clearInterval(timer);anchor=null;locked=false;
      all('source').forEach(el=>{const item=sources.find(([s])=>el.textContent.includes(s));if(item&&el.tagName==='A')el.href='https://'+item[2];});
      document.addEventListener('pointerdown',outside);
      api.stage.onpointerleave=()=>{if(!locked)dismiss();};
      start(0);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('cite').includes(b)){cite(b,true);return true;}
      if(all('follow-item').includes(b)){const i=topics.findIndex(q=>b.textContent.includes(q));if(i>=0)start(i);}
      else if(b===one('stop'))finish(true);
      else if(b.ariaLabel==='Regenerate')start(topic);
      else if(b.ariaLabel==='Copy answer'){navigator.clipboard?.writeText(one('answer').innerText).catch(()=>{});one('status').textContent='Copied';}
      else if(['Good answer','Bad answer'].includes(b.ariaLabel))feedback(b.ariaLabel);
      else if(one('reasons').contains(b)){one('status').textContent='Feedback sent';reasons(false);}else return;
      return true;
    },
    pointerover(e){const el=e.target.closest('[data-part~="ui-ansc__cite"],[data-part~="ui-ansc__source"]');if(el&&!locked)cite(el);else if(!el&&!locked&&!one('pop')?.contains(e.target))dismiss();},
    keydown(e){if(e.key==='Escape'){dismiss();return true;}}
  };
}
