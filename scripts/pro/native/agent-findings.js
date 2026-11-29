function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-afc'),{agents,findings}=api.model.native.data,t=api.model.native.templates;
  const limits=[24,18,12,10],durations=[24.8,23.8,25.5,16.9],names=Object.keys(agents);
  let filter,began,timer,records,previous;
  function totals(el,items){
    const crit=items.filter(x=>x.level==='critical').length,warn=items.filter(x=>x.level==='warning').length;
    el.ariaLabel=crit+' critical, '+warn+' warnings';
    el.querySelectorAll(':scope > [data-severity]').forEach(node=>{
      const n=node.dataset.severity==='critical'?crit:warn;
      node.dataset.zero=String(!n);node.querySelector('b').textContent=n;
    });
  }
  function feed(sec){
    const list=one('feed'),visible=records.filter(f=>!filter||f.owner===filter).slice(0,4);
    const signature=filter+'|'+visible.map(f=>f.title).join('|');
    if(previous!==signature){
      previous=signature;list.replaceChildren();list.style.setProperty('--ui-afc-shown',Math.max(1,visible.length));
      if(!visible.length)api.insert(t.empty,list);
      visible.forEach((record,i)=>{
        const li=api.insert(t.slot,list);li.style.transform='translateY('+(i*100)+'%)';
        api.replace(one('mark',li),t[record.level]);one('sr',li).textContent=record.level[0].toUpperCase()+record.level.slice(1)+': ';
        one('ftitle',li).textContent=record.title;one('who-name',li).textContent=record.owner;li.querySelector('code').textContent=record.place;
        if(!i)enter(li);
      });
    }
    all('time',list).forEach((el,i)=>{const age=Math.floor(sec-visible[i].when);el.textContent=age<1?'now':age<60?age+'s':Math.floor(age/60)+'m';});
  }
  function draw(){
    const sec=(performance.now()-began)/1000,counts=limits.map((n,i)=>Math.min(n,Math.floor(sec/durations[i]*n)));
    if(sec>26&&!filter){api.reset();return;}
    for(const [title,f] of Object.entries(findings)){
      const i=names.indexOf(f.owner);
      if(counts[i]>=f.check&&!records.some(r=>r.title===title))records.unshift({...f,title,when:f.check===0?-40:sec});
    }
    all('agent').forEach((el,i)=>{
      const name=names[i],done=counts[i]===limits[i];
      api.setAttributes(el,{'aria-pressed':String(name===filter),'data-status':done?'done':'running'});
      one('count',el).textContent=counts[i]+'/'+limits[i];
      const track=one('track',el);track.setAttribute('aria-valuenow',counts[i]);one('fill',el).style.width=(100*counts[i]/limits[i])+'%';
      const step=one('step',el);step.textContent=step.title=done?'All checks done':Object.entries(agents[name]).filter(([,n])=>n<=counts[i]).at(-1)[0];
      totals(one('found',el),records.filter(f=>f.owner===name));
    });
    totals(one('totals'),records);one('progress').textContent=counts.reduce((a,b)=>a+b,0)+' of 64 checks';feed(sec);
  }
  function select(name){
    filter=filter===name?null:name;one('chip')?.remove();
    if(filter){
      const chip=api.insert(t.chip,one('feed-head'));chip.title=one('chip-name',chip).textContent=filter;chip.ariaLabel='Show all agents (now only '+filter+')';enter(chip);
    }
    draw();
  }
  return {
    mounted(){clearInterval(timer);filter=null;began=performance.now();records=[];previous=null;draw();timer=setInterval(draw,170);},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('agent').includes(b))select(one('name',b).textContent);
      else if(b===one('chip'))select(filter);
      else if(all('finding').includes(b))b.dispatchEvent(new CustomEvent('findingselect',{bubbles:true,detail:{title:one('ftitle',b).textContent,location:b.querySelector('code').textContent}}));
      else return;return true;
    }
  };
}
