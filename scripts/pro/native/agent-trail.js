function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-atrc'),t=api.model.native.templates;
  let started,phase,folded,ask,timer,agreed;
  function fold(i){
    const step=all('step')[i],row=one('row',step),body=i===4?one('ask',step):one('subs',step);if(!body)return;
    const open=i===4?ask:!folded.has(i);
    const b=i===4?one('needs',step):row;if(b)api.setAttributes(b,{'aria-expanded':String(open)});
    api.setAttributes(body,{'data-open':open?'true':null,'inert':open?null:''});
    body.style.gridTemplateRows=open?'1fr':'0fr';body.style.overflow='hidden';body.style.opacity=open?'1':'0';
    body.style.transition=api.quiet.matches?'none':'grid-template-rows 230ms ease,opacity 140ms ease';
  }
  function row(i,key,state){
    const step=all('step')[i];api.replace(one('row',step),t[key]);api.setAttributes(step,{'data-state':state,'aria-current':state==='running'?'step':null});
    return step;
  }
  function next(p){
    phase=p;const patch=all('step')[2],release=all('step')[3],gate=all('step')[4];
    switch(p){
      case 1:
        row(2,'testing','running');api.insert(t.tests,one('sublist',patch));break;
      case 2:
        one('status',patch).textContent='Editing';api.insert(t.results,one('sublist',patch));break;
      case 3:
        row(2,'patchDone','done');folded.add(2);row(3,'releaseActive','running');
        api.insert(t.wire,release);api.insert(t.releaseLog,release);one('count').textContent='3/5';break;
      case 4:
        api.insert(t.issue,one('sublist',release));break;
      case 5:
        row(3,'releaseDone','done');folded.add(3);row(4,'gate','needs-you');api.insert(t.ask,gate);
        one('count').textContent='4/5';one('sr').textContent='Write the release note: done. Open a pull request: needs you';ask=false;break;
    }
    [2,3,4].forEach(fold);enter(one('row',all('step')[p<3?2:p<5?3:4]));
  }
  function update(){
    const elapsed=(performance.now()-started)/1000,deadlines=[5.2,12.6,15.2,20.2,25.2];
    while(phase<5&&elapsed>=deadlines[phase])next(phase+1);
    const i=phase<3?2:phase<5?3:4,el=all('step')[i],clock=one('clock',el);
    if(clock&&phase<5)clock.textContent=(i===2?Math.floor(21+elapsed):Math.max(1,Math.floor(elapsed-15)))+'s';
    if(agreed&&performance.now()-agreed>1800&&phase===6){
      phase=7;const gate=all('step')[4];api.setAttributes(gate,{'data-state':'done','aria-current':null});
      one('status',gate).textContent='Done';one('count').textContent='5/5';one('sr').textContent='Open a pull request: done';
    }
  }
  return {
    mounted(){clearInterval(timer);started=performance.now();folded=new Set();ask=false;agreed=0;phase=0;timer=setInterval(update,120);},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      const i=all('step').findIndex(s=>s.contains(b));if(i<0)return;
      if(all('ask-btn').includes(b)){
        const gate=all('step')[i];one('ask',gate).remove();ask=false;
        if(b.textContent.trim()==='Approve'){row(4,'opening','running');agreed=performance.now();phase=6;}
        else{api.setAttributes(gate,{'data-state':'skipped'});one('needs',gate).textContent='Declined';one('sr').textContent='Open a pull request: declined';phase=7;}
      }else if(i===4&&phase===5){ask=!ask;fold(4);}
      else if(i===2||i===3){if(folded.has(i))folded.delete(i);else folded.add(i);fold(i);}
      else return;return true;
    }
  };
}
