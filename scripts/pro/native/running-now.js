function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rnc'),t=api.model.native.templates;
  const plans={
    ingest:['Reading documents','Preparing chunks','Embedding chunks','Writing the index','Done'],
    refund:['Reviewing account','Checking the order','Issuing the refund','Done'],
    report:['Collecting results','Drafting the summary','Building 4 charts','Checking numbers','Formatting the PDF','Done'],
    deps:['Updating packages','Running 212 tests','Checking dependencies','Opening a pull request','Done'],
    leads:['Loading 420 leads','Matching companies','Finding titles','Scoring leads','Writing CRM scores','Saving updates','Done']
  };
  const questions={refund:'Approve a $240 refund to Acme',leads:'Which CRM field gets the score?'};
  let jobs,open,timer,selected,interacted,finished;
  function toggle(on){
    open=on;const panel=one('panel'),trigger=one('trigger');
    api.setAttributes(trigger,{'aria-expanded':String(open)});api.setAttributes(trigger.parentElement,{'data-open':String(open)});
    panel.inert=!open;panel.style.display=open?'':'none';if(open)enter(panel);
  }
  function summary(){
    const trigger=one('trigger'),run=jobs.filter(j=>j.status==='running').length,waiting=jobs.filter(j=>j.status==='needs-you').length;
    const chevron=one('chev');trigger.replaceChildren();
    function part(k,count,label){
      const el=api.insert(t[k],trigger);one('n',el).textContent=count;one('word',el).textContent=label;
    }
    if(run||!waiting)part('runSummary',run,'running');
    if(waiting){if(run)api.insert(t.separator,trigger);part('waitSummary',waiting,waiting===1?'needs you':'need you');}
    trigger.append(chevron);trigger.ariaLabel='Background tasks: '+[run||!waiting?run+' running':'',waiting?waiting+(waiting===1?' needs you':' need you'):''].filter(Boolean).join(', ');
  }
  function render(j){
    const i=j.index,plan=plans[j.id],s=j.status,name=j.name,wait=s==='needs-you';
    const message=wait?questions[j.id]:plan[i],row=j.row,main=one('main',row),step=one('step',row);
    api.setAttributes(row,{'data-state':s});main.ariaLabel=name+' – '+(wait?'Needs you':s==='paused'?'Paused':s)+'. '+message+'. '+i+' of '+(plan.length-1)+' steps';
    step.textContent=(s==='paused'?'Paused · ':'')+message;enter(step);
    main.lastElementChild.remove();const count=api.insert(wait?t.badge:t.steps,main);if(!wait)count.textContent=i+'/'+(plan.length-1);
    const pie=one('pie',row);if(pie)pie.style.strokeDasharray=(12.566*i/(plan.length-1))+' 12.566';
    const act=one('act',row);act.replaceChildren();
    const b=api.insert(t[wait?'needs':s==='running'?'pause':s==='paused'?'resume':'done'],act);
    if(b.tagName==='BUTTON')b.ariaLabel=wait?'Open '+name+' – needs you':(s==='paused'?'Resume ':'Pause ')+name;
  }
  function tick(){
    const now=performance.now();
    jobs.forEach(j=>{
      if(j.status!=='running'||now<j.due)return;j.index++;j.due=now+j.duration;
      if(j.index===plans[j.id].length-1)j.status='done';
      else if(j.id==='leads'&&j.index===3&&!j.approved)j.status='needs-you';
      render(j);summary();
    });
    if(!interacted&&now-finished>26500)api.reset();
  }
  function action(j,main){
    if(j.status==='done')return;
    if(j.status==='needs-you'){j.status='running';j.approved=true;}
    else if(main)return;
    else j.status=j.status==='running'?'paused':'running';
    j.due=performance.now()+j.duration;render(j);summary();
    one('sr').textContent=j.name+': '+j.status;
  }
  function outside(e){if(open&&!one('trigger').parentElement.contains(e.target))toggle(false);}
  return {
    mounted(){
      clearInterval(timer);finished=performance.now();interacted=false;open=true;selected=0;
      jobs=all('row').map((row,i)=>({row,id:row.dataset.id,name:one('title',row).textContent,index:[2,1,1,1,0][i],status:['running','needs-you','running','paused','running'][i],duration:[5200,5100,4200,5300,4400][i],due:finished+[5500,5500,1900,6000,3800][i]}));
      jobs.forEach(render);summary();toggle(true);timer=setInterval(tick,150);document.addEventListener('pointerdown',outside);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;interacted=true;
      if(b===one('trigger'))toggle(!open);
      else if(b===one('all'))toggle(false);
      else{const j=jobs.find(j=>j.row.contains(b));if(!j)return;action(j,b===one('main',j.row));}
      return true;
    },
    keydown(e){
      if(e.key==='Escape'&&open){toggle(false);one('trigger').focus();return true;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();if(!open)toggle(true);const rows=all('main');selected=(rows.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;rows[selected].focus();return true;
    }
  };
}
