function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-agmc'),data=api.model.native.data,t=api.model.native.templates;
  const activities=['Collecting the v3.2 issues','Comparing v3.1…main','Drafting the release notes','Building the preview','Publishing v3.2.0','Announcing in #releases','Reading the customer thread','Looking up the refund policy','Checking the orders sheet','Matching order #20931','Writing the reply','Closing SUP-4821'];
  const names=['Claude Opus 5.5','GPT-5'],roles=['Release agent · web-app v3.2','Support agent · ticket #4821'];
  let job,step,elapsed,clock,state,stamp,timer,folded,allowed,records,view,age,panel;
  const label=s=>s[0].toUpperCase()+s.slice(1),time=n=>'0:'+String(Math.floor(n)).padStart(2,'0');
  function currentText(){if(state==='done')return 'Finished in '+Math.round(clock)+'s';if(state==='failed')return 'The orders sheet is locked';if(state==='approval')return 'Ready to ship';if(state==='cancelled')return 'Cancelled after '+Math.round(clock)+'s';if(state==='idle')return 'No task yet';return (state==='paused'?'Paused · ':'')+activities[step];}
  function status(){return state==='approval'?'Needs you':label(state);}
  function info(record){
    const old=one('info');old?.remove();if(panel===record){panel=null;return;}panel=record;if(record==null)return;
    const details=data[record],el=api.insert(t.info,one('card')),title=one('info-title',el);
    one('info-label',title).textContent=details.title;one('info-sub',title).textContent=details.tool;
    el.ariaLabel=details.title;one('info-detail',el).textContent=details.detail;one('info-output',el).textContent=details.output;
    const facts=one('info-facts',el),values=['+'+time(records.slice(0,records.indexOf(record)).reduce((n,i)=>n+data[i].duration,0)),details.duration.toFixed(1)+'s',Math.round(details.duration/Math.max(details.duration,clock)*100)+'%',record===8?'Failed':'Done'];
    facts.querySelectorAll('dd').forEach((node,i)=>node.textContent=values[i]);
    Object.assign(el.style,{zIndex:5,top:'auto',bottom:'0',transform:'none'});enter(el);
  }
  function build(){
    const root=api.stage.querySelector('[data-part="ui-agmc"]');root.replaceChildren();root.dataset.status=state;panel=null;
    if(folded){const icon=api.insert(t.icon,root);one('icon-name',icon).textContent=names[job];icon.ariaLabel=names[job]+': '+status()+' – '+currentText()+' – open';return;}
    const card=api.insert(t.card,root);card.ariaLabel=names[job]+': '+status()+' – '+currentText();
    one('name',card).textContent=names[job];one('role',card).textContent=roles[job];
    const stateLabel=one('state',card);api.setAttributes(stateLabel,{'data-status':state});one('roll',stateLabel).textContent=status();
    const well=one('well',card);api.setAttributes(well,{'data-status':state});one('well-line',well).textContent=currentText();
    if(state==='approval'||state==='done'){const note=document.createElement('small');note.textContent=state==='approval'?'gh release create v3.2.0 --latest':job?'Refund sent · ticket closed':'v3.2.0 is live · 14 changes';well.append(note);}
    const strip=one('strip');strip.replaceChildren();records.concat(state==='running'||state==='paused'?[step]:[]).forEach((id,i)=>{const seg=api.insert(t.seg,strip);seg.dataset.state=i<records.length?id===8?'failed':'done':'running';seg.style.flexGrow=data[id].duration;seg.title=data[id].title+' · '+data[id].duration+'s';});
    let list=one('steps',card);if(!list){list=api.insert(t.steps,card);one('foot',card).before(list);}list.replaceChildren();
    for(const id of [...records].reverse()){const li=api.insert(t[id],list);li.dataset.index=id;const hit=one('step-hit',li);hit.ariaLabel=data[id].title+' – details';hit.setAttribute('aria-expanded','false');}
    list.style.setProperty('--ui-agmc-shown',Math.min(records.length,3));list.style.maxHeight='110px';list.style.overflowY='auto';
    const group=one('controls');group.replaceChildren();group.style.width='auto';
    if(['paused','running'].includes(state)){api.insert(t.group,group);one('seg-label',group).textContent=state==='paused'?'Resume':'Pause';}
    else if(state==='approval'){api.insert(t.decline,group);api.insert(t.allow,group);}
    else if(state==='failed')api.insert(t.retry,group);
    one('where').textContent=state==='idle'?'':(job?Math.min(5,Math.max(1,step-5-(step>=9?1:0))):Math.min(6,step+1))+'/'+(job?5:6);sync();
  }
  function sync(){
    if(folded){const text=one('icon-meta');if(text)text.textContent=time(clock);return;}
    const c=one('clock');if(c)c.textContent=time(clock);
    const cost=one('cost');const amount='$'+(clock*(job?.0036:.006)).toFixed(3);cost.textContent=amount;cost.ariaLabel='Cost so far '+amount;
  }
  function reset(next=0){job=next;step=job?6:0;elapsed=clock=age=0;state='running';records=[];allowed=false;build();}
  function change(s){state=s;age=0;build();}
  function tick(){
    const now=performance.now(),dt=Math.min(.5,(now-stamp)/1000);stamp=now;age+=dt;
    if(state!=='running'){if(state==='done'&&age>4)change('idle');else if(state==='idle'&&age>2.5)reset(job?0:1);else if(state==='cancelled'&&age>3)change('idle');return;}
    elapsed+=dt;clock+=dt;sync();
    if(elapsed<data[step].duration)return;
    records.push(step);elapsed=0;
    if(step===8){change('failed');return;}
    if(step===5||step===11){change('done');return;}
    step++;if(step===4&&!allowed)change('approval');else build();
  }
  function action(name){
    if(name==='Pause')change('paused');else if(name==='Resume')change('running');
    else if(name.includes('Cancel')||name.includes('Decline'))change('cancelled');
    else if(name.includes('Allow')){allowed=true;change('running');}
    else if(name==='Try again'){step=9;change('running');}
    else return false;return true;
  }
  return {
    mounted(){clearInterval(timer);stamp=performance.now();folded=false;reset();timer=setInterval(tick,100);},
    click(e){const b=e.target.closest('button');if(!b)return;
      if(b===one('fold')||b===one('icon')){folded=!folded;build();}
      else if(b===one('info-close'))info(null);
      else if(all('step-hit').includes(b)){const id=Number(b.parentElement.dataset.index);info(id);b.setAttribute('aria-expanded',String(panel===id));}
      else if(b.textContent.trim()==='Log'){b.dispatchEvent(new CustomEvent('openlog',{bubbles:true,detail:{model:names[job],steps:records.map(i=>data[i].title)}}));}
      else if(!action(b.textContent.trim()))return;return true;},
    keydown(e){if(e.key==='Escape'&&panel!=null){info(null);return true;}if(state==='approval'&&['Escape','Enter'].includes(e.key)){action(e.key==='Enter'?'Allow':'Decline');e.preventDefault();return true;}}
  };
}
