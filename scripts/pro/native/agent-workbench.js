function installNative(api){
  const parts=componentParts(api,'ui-awbc'),{one,all,enter}=parts,dialog=diagramDialog(api,parts),t=api.model.native.templates;
  const tasks=[
    ["Reading Ryan's request",null,null,1500],['Reading budget-q4.xlsx',null,null,2050],
    ["Checking Marc's calendar next week",1,'Checked Marc’s calendar',2150],['Booking Tue 10:30 – 11:00',1,'Booked Tue 10:30 – 11:00',1700],
    ['Sharing budget-q4.xlsx with Marc',2,'Shared budget-q4.xlsx with Marc',1750],['Sending the invite to Marc',0,'Sent the invite to Marc',2030]
  ];
  const apps=['Gmail','Google Calendar','Google Drive'];
  let n,records,timer,original;
  function popFacts(){
    const panel=dialog.element;if(!panel)return;
    const name=panel.ariaLabel.split(' – ')[0],i=apps.indexOf(name);
    if(i<0)return;
    const history=one('pop-run',panel);one('pop-none',panel)?.remove();
    for(const old of history.querySelectorAll('[data-log-entry]'))old.remove();
    const list=records[i];
    for(const text of list.length?list:["Not called yet"]){
      const p=api.insert(['p',{p:'ui-awbc__pop-none'},text],history);p.dataset.logEntry='';
    }
    dialog.position();
  }
  function paint(){
    const done=n===tasks.length,active=tasks[n],last=Math.min(n,tasks.length-1),work=one('work');
    const status=n<0?'Idle':done?'Done':'Working';one('state').textContent=status;one('agent').dataset.state=status.toLowerCase();
    work.replaceChildren();
    for(let j=0;j<3;j++){
      if(last-j<0){api.insert(n<0&&j===0?t.waiting:t.space,work);continue;}
      const el=api.insert(t.step,work),live=!done&&j===0;
      api.setAttributes(el,{'data-live':live?'':null});one('step-text',el).textContent=tasks[last-j][0];
      if(!live){const icon=one('step-icon',el);icon.textContent='✓';}
      else if(!api.quiet.matches)one('spin',el)?.animate([{rotate:'0deg'},{rotate:'360deg'}],{duration:900,iterations:Infinity});
      if(j===0)enter(el);
    }
    const activeTool=active?.[1];apps.forEach((app,i)=>{
      const tag=all('tag')[i],body=all('tool-last')[i],used=records[i].length>0,busy=i===activeTool;
      tag.textContent=busy?'Calling':used?'Used':'Ready';const card=tag.closest('[data-part~="ui-awbc__card"]');if(card)card.dataset.state=busy?'calling':used?'used':'ready';
      body.style.visibility=busy?'hidden':'visible';one('tool-what',body).textContent=used?records[i].at(-1):original[i][0];
      one('tool-when',body).textContent=used?'Just now':original[i][1];
    });
    const wire=n<0||done?-1:n<2?n:2+activeTool;
    all('wire').forEach((el,i)=>{api.setAttributes(el,{'data-on':i===wire?'':null});if(i===wire&&!api.quiet.matches)el.animate([{strokeDashoffset:38,opacity:.4},{strokeDashoffset:0,opacity:1}],{duration:900,iterations:Infinity});});
    popFacts();
  }
  function advance(){
    if(n>=0&&n<tasks.length){const [,i,result]=tasks[n];if(i!==null)records[i].push(result);}
    if(n===tasks.length){api.reset();return;}
    n++;paint();timer=setTimeout(advance,tasks[n]?.[3]||3900);
  }
  return {
    mounted(){clearTimeout(timer);dialog.close();n=-1;records=[[],[],[]];original=all('tool-last').map(el=>[one('tool-what',el).textContent,one('tool-when',el).textContent]);paint();timer=setTimeout(advance,580);},
    click(e){
      const button=e.target.closest('[data-awbc-trigger]');if(!button)return;
      const name=button.ariaLabel.split(' – ')[0],template=t[name];if(template===undefined)return;
      const el=dialog.open(button,template);
      if(el){
        const card=button.closest('[data-part~="ui-awbc__card"],[data-part~="ui-awbc__file-item"]')||button;
        el.style.width=Math.min(card.clientWidth,innerWidth-12)+'px';
        el.style.display='grid';el.style.height='auto';el.style.right='auto';el.style.bottom='auto';
        button.setAttribute('aria-controls',el.id);dialog.position();popFacts();
      }
      return true;
    }
  };
}
