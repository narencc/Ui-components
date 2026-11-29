function installQueue({stage,model,pause,setAttributes,quiet}) {
  const sel=s=>'[data-part~="ui-agqc__'+s+'"]';
  const q=(s,node=stage)=>node.querySelector(sel(s));
  const all=s=>[...stage.querySelectorAll(sel(s))];
  let slots=[],jobs=[],pool=[],shell,workerTemplate,clock=0,nextArrival=2,arrival=0,completed=0,failed=0,workers=4,stopped=false,timer=0,last=0,history=[],nextSample=1,inspector=null, anchor=null;
  const agents=['Sonnet 5.5','GPT-6 Sol','Gemini 3.8 Flash','Haiku 5','Claude Opus','GPT-5.5'];
  function make(name,kind,worker=-1,progress=0){
    const el=shell.cloneNode(true),duration=2.2+(arrival++*17%59)/10;
    q('job-name',el).textContent=name;el.tabIndex=0;el.removeAttribute('aria-hidden');el.disabled=false;
    const job={el,name,kind,worker,duration,progress,born:clock};
    jobs.push(job);q('jobs').append(el);return job;
  }
  function display(){
    const wrap=q('jobs'),flow=q('flow');if(!wrap||!flow)return;
    const origin=wrap.getBoundingClientRect(),head=all('col-head'),queueRect=head[0].getBoundingClientRect();
    const waiting=jobs.filter(j=>j.worker<0),running=jobs.length-waiting.length;
    slots.forEach((el,i)=>{el.style.display=i<workers?'':'none';el.toggleAttribute('data-busy',jobs.some(j=>j.worker===i))});
    const ready=slots[0].getBoundingClientRect();
    jobs.forEach(j=>{
      const queued=j.worker<0,position=waiting.indexOf(j),slot=slots[j.worker],rail=slot&&q('rail',slot);
      const rect=rail?.getBoundingClientRect()||queueRect;
      j.el.hidden=queued&&position>4;
      j.el.style.translate=(rect.left-origin.left)+'px '+(queued?ready.top-origin.top+position*32:rect.top-origin.top)+'px';
      j.el.style.width=rect.width+'px';j.el.style.height='28px';
      const progress=Math.min(1,j.progress/j.duration);j.el.style.setProperty('--p',progress);j.el.style.animationDelay='0s';
      const status=queued?'queued':'running';
      if(j.el.dataset.status!==status)setAttributes(j.el,{'data-status':status,'data-shape':queued?'chip':'bar'});
      const fill=q('fill',j.el);if(fill)fill.style.width=(progress*100)+'%';
      q('job-meta',j.el).textContent=(queued?clock-j.born:j.progress).toFixed(1)+'s';
      j.el.ariaLabel=j.name+', '+j.kind+', '+(queued?'waiting, position '+(position+1):'running '+Math.round(progress*100)+'%');
    });
    const stats=all('stat');[waiting.length,running,Math.round(60*workers/4.6),Math.ceil(waiting.length*4.6/workers)+'s'].forEach((val,i)=>{const n=stats[i]&&q('num',stats[i]);if(n)n.textContent=val});
    if(stats[1]&&q('of',stats[1]))q('of',stats[1]).textContent='/'+workers;
    head.forEach((h,i)=>{const n=h.querySelector('b,strong')||h.lastElementChild;if(n)n.textContent=i?running+'/'+workers:waiting.length});
    all('bin-count').forEach((n,i)=>n.textContent=i?failed:completed);
    q('stepper-value').textContent=workers;
    const less=stage.querySelector('[aria-label="One worker less"]'),more=stage.querySelector('[aria-label="One worker more"]');
    if(less)less.disabled=workers<=1;if(more)more.disabled=workers>=6;
    wrap.ariaLabel='Jobs: '+running+' running, '+waiting.length+' waiting';
    const bottom=slots[workers-1]?.getBoundingClientRect().bottom;
    if(bottom)flow.style.minHeight=(Math.max(bottom,ready.top+Math.min(5,waiting.length)*32)-flow.getBoundingClientRect().top+18)+'px';
  }
  function sample(){
    history.push(jobs.filter(j=>j.worker<0).length);if(history.length>96)history.shift();
    const svg=q('svg');if(!svg||history.length<2)return;const width=svg.viewBox.baseVal.width;
    const line=history.map((v,i)=>(i?'L':'M')+(width*i/(history.length-1)).toFixed(1)+','+v).join('');
    q('line').setAttribute('d',line);q('area').setAttribute('d',line+'L'+width+',0L0,0Z');
  }
  function advance(){
    for(let i=0;i<workers;i++)if(!jobs.some(j=>j.worker===i)){const job=jobs.find(j=>j.worker<0);if(job)job.worker=i}
  }
  function tick(now){
    const dt=last&&!document.hidden?Math.min(.25,(now-last)/1000):0;last=now;
    if(!stopped){
      clock+=dt;
      for(const j of [...jobs])if(j.worker>=0){
        j.progress+=dt;
        if(j.progress>=j.duration){if(anchor===j.el)close();if((completed+failed)%23===0)failed++;else completed++;j.el.remove();jobs.splice(jobs.indexOf(j),1)}
      }
      if(clock>=nextArrival){const record=pool[arrival%pool.length];make(record[0],record[1]);nextArrival=clock+.8+arrival%5*.23}
      advance();if(clock>=nextSample){sample();nextSample=clock+1}display();
    }
    timer=setTimeout(()=>tick(performance.now()),100);
  }
  function start(){
    clearTimeout(timer);inspector?.remove();pause();jobs=[];slots=all('slot');shell=q('job')?.cloneNode(true);
    if(!shell||!slots.length)return;
    workerTemplate=slots.at(-1).cloneNode(true);workers=Math.min(6,slots.length);
    const initial=all('job').map((e,i)=>[q('job-name',e).textContent,e.dataset.kind||'Tool call',e.dataset.status==='running'?i:-1]);
    pool=model.jobs?.length?model.jobs:initial.map(r=>r.slice(0,2));q('jobs').replaceChildren();
    clock=0;arrival=0;nextArrival=2;nextSample=1;last=0;stopped=false;
    const counts=all('bin-count');completed=parseInt(counts[0]?.textContent)||0;failed=parseInt(counts[1]?.textContent)||0;
    let i=0;for(const [name,kind,idx] of initial)make(name,kind,idx<0?-1:i++%workers,idx<0?0:1.1);
    const line=q('line')?.getAttribute('d')||'';history=[...line.matchAll(/(?:M|L| )[-\d.]+,([-\d.]+)/g)].map(m=>Math.max(0,Math.round(Number(m[1])))).slice(-96);
    const base=slots[0].getBoundingClientRect(),second=slots[1]?.getBoundingClientRect(),dy=second?second.y-base.y:46;
    while(slots.length<6){
      const n=workerTemplate.cloneNode(true),prev=slots.at(-1);prev.after(n);
      const offset=getComputedStyle(prev).translate.split(' ').map(parseFloat);n.style.translate=(offset[0]||0)+'px '+((offset[1]||0)+dy)+'px';q('who-name',n).textContent=agents[slots.length];slots.push(n);
    }
    display();tick(performance.now());
  }
  function close(){
    inspector?.remove();inspector=null;
    if(anchor?.isConnected){anchor.setAttribute('aria-expanded','false');anchor.focus({preventScroll:true})}
    anchor=null;
  }
  function show(el,title,body,job){
    inspector?.remove();anchor?.setAttribute('aria-expanded','false');anchor=el;
    inspector=document.createElement('div');inspector.dataset.proInspector='';
    inspector.setAttribute('role','dialog');inspector.ariaLabel=title+' details';el.setAttribute('aria-expanded','true');
    const h=document.createElement('strong'),p=document.createElement('p');
    h.textContent=title;p.textContent=body;inspector.append(h,p);
    function button(label,action){
      const node=document.createElement('button');node.type='button';node.textContent=label;node.onclick=action;inspector.append(node);return node;
    }
    if(job){
      const waiting=jobs.filter(item=>item.worker<0), index=waiting.indexOf(job);
      const details=document.createElement('dl');
      const fields=index<0?[['Running',job.progress.toFixed(1)+'s'],['Worker',agents[job.worker]]]:
        [['Waiting',(clock-job.born).toFixed(1)+'s'],['Position',(index+1)+' of '+waiting.length]];
      fields.push(['Priority',job.high?'High':'Normal'],['Attempt','1 of 3']);
      for(const [key,value] of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;details.append(dt,dd)}
      inspector.append(details);
      if(index>0)button('Move to front',()=>{
        jobs.splice(jobs.indexOf(job),1);jobs.unshift(job);job.high=true;
        display();show(el,title,body,job);
      });
      button('Cancel',()=>{const index=jobs.indexOf(job);if(index>=0){jobs.splice(index,1);job.el.remove()}close();display();q('btn')?.focus()});
    }
    const dismiss=button('Close',close);dismiss.ariaLabel='Close details';
    stage.append(inspector);
    const r=el.getBoundingClientRect();
    inspector.style.left=Math.max(4,Math.min(r.x,innerWidth-inspector.offsetWidth-4))+'px';
    inspector.style.top=Math.max(4,Math.min(r.bottom+3,innerHeight-inspector.offsetHeight-4))+'px';
    dismiss.focus({preventScroll:true});
  }
  return {mounted:start,click(e){const b=e.target.closest('button');if(!b)return false;const name=b.ariaLabel||'';
    if(/pause the queue|resume the queue/i.test(name)){stopped=!stopped;b.ariaLabel=stopped?'Resume the queue':'Pause the queue';b.setAttribute('aria-pressed',String(stopped));q('btn-text',b).textContent=stopped?'Resume':'Pause';const pill=q('pill');pill.lastChild.textContent=stopped?'Paused':'Live';return true}
    if(/one worker/.test(name.toLowerCase())){workers=Math.min(6,Math.max(1,workers+(/more/.test(name)?1:-1)));for(const j of jobs)if(j.worker>=workers)j.worker=-1;advance();display();return true}
    const j=jobs.find(j=>j.el===b);if(j){show(b,j.name,j.kind+' · '+(j.worker<0?'Waiting':'Running'),j);return true}
    if(b.closest(sel('bin'))){const bin=b.closest(sel('bin'));show(b,q('bin-label',bin).textContent,q('bin-count',bin).textContent+' jobs');return true}
  },keydown(e){if(e.key==='Escape'&&inspector?.isConnected){close();return true}}};
}
