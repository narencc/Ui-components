function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-alc'),t=api.model.native.templates;
  const work=[
    ['r1',0,3,11,'done'],['r2',0,21,0,'running'],['w1',1,15,19,'running'],
    ['v1',2,1,10,'done'],['o1',3,3,6.5,'failed'],['o2',3,18,0,'waiting'],['v2',2,34,0,'running']
  ];
  const labels={running:'Running',done:'Done',failed:'Failed',waiting:'Needs you'};
  let began,timer,decision,anchor,active;
  const buttons=()=>new Map(all('block').map(el=>[el.dataset.task,el]));
  function close(){one('pop')?.remove();if(anchor)api.setAttributes(anchor,{'data-open':null,'aria-expanded':'false'});anchor=null;active=null;}
  function draw(){
    const elapsed=(performance.now()-began)/2000,now=30+elapsed;
    if(now>47&&!active){api.reset();return;}
    const lanes=all('lane');
    for(const lane of lanes)lane.style.transform='translateX('+(-100*elapsed/30)+'%)';
    const lane=lanes[2];
    if(now>=34&&!buttons().has('v2')&&lane)enter(api.insert(t.review,lane));
    const map=buttons(),states=['Idle','Idle','Idle','Idle'];let running=0,needs=0;
    work.forEach(([id,owner,start,length,initial])=>{
      const button=map.get(id);if(!button)return;
      let status=initial;
      if(id==='w1'&&now>=34)status='done';
      if(id==='o2'&&decision)status=decision.status;
      else if(id==='o2'&&elapsed>=9&&!active){decision={status:'running',at:now};status='running';}
      let end=status==='waiting'||status==='running'?now:id==='o2'?decision.at:start+length;
      const slot=button.closest(selector('slot')),mins=Math.round(end-start);
      api.setAttributes(button,{'data-status':status,'aria-label':all('name')[owner].textContent+': '+button.title+' – '+labels[status]+(status==='done'?', took ':', ')+mins+'m'});
      api.setAttributes(slot,{'data-status':status});slot.style.left=(100*start/30)+'%';slot.style.width=100*(end-start)/30+'%';
      if(status==='running')running++;
      if(status==='waiting'){needs++;states[owner]='Needs you';}
      const flag=one('flag',button);if(flag)flag.style.display=status==='waiting'?'':'none';
    });
    if(anchor)position();
    const sum=one('summary');sum.querySelector('[data-kind=running]').textContent=running+' running';
    const ask=sum.querySelector('[data-kind=needs]');if(ask){ask.textContent=needs+' needs you';ask.style.display=needs?'':'none';}
    all('state').forEach((el,i)=>{el.textContent=states[i];api.setAttributes(el,{'data-show':states[i]==='Idle'?null:'','aria-hidden':String(states[i]==='Idle')});});
    one('sr').textContent=needs?needs+' task need you':running+' running';
  }
  function open(button){
    const id=button.dataset.task;if(anchor===button){close();return;}
    close();anchor=button;active=id;api.setAttributes(button,{'aria-expanded':'true','data-open':''});
    const key=id==='o2'?(button.dataset.status==='waiting'?'ask':button.dataset.status==='failed'?'rejected':'approved'):id==='v2'?'v1':id;
    const pop=api.insert(t[key],one('track'));pop.id=button.getAttribute('aria-controls')||'task-details';
    if(id==='v2'){one('tip-list',pop).textContent='Review pricing copy';}
    if(one('tip-head',pop))one('tip-head',pop).lastElementChild.textContent='· '+labels[button.dataset.status]+' · '+button.ariaLabel.match(/\d+m$/)?.[0];
    position();enter(pop);
  }
  function position(){
    const pop=one('pop'),track=one('track');if(!anchor||!pop)return;
    const region=track.getBoundingClientRect(),bounds=anchor.getBoundingClientRect(),scale=region.width/track.offsetWidth;
    const center=(bounds.left+bounds.width/2-region.left)/scale-pop.offsetWidth/2;
    Object.assign(pop.style,{position:'absolute',top:((bounds.bottom-region.top)/scale+4)+'px',right:'auto',
      left:Math.max(-10,Math.min(track.offsetWidth-pop.offsetWidth,center))+'px',translate:'none',transform:'none',zIndex:5});
  }
  return {mounted(){clearInterval(timer);decision=null;anchor=active=null;began=performance.now();draw();timer=setInterval(draw,240);},
    click(e){const b=e.target.closest('button');if(b&&all('btn').includes(b)){decision={status:b.textContent.trim()==='Approve'?'running':'failed',at:30+(performance.now()-began)/2000};close();draw();}
      else if(b?.dataset.task)open(b);else{close();return;}return true;},
    keydown(e){if(e.key==='Escape'&&active){const b=anchor;close();b.focus();return true;}}
  };
}
