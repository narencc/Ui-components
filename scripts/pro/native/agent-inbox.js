function installNative(api){
  const {one,all,radio,enter}=componentParts(api,'ui-aic'),t=api.model.native.templates;
  const starting={migrate:372,crm:0,review:220,notes:78,digest:252},finished={migrate:'Migrated 48,210 rows',crm:'Merged 1,312 duplicates'};
  let cards,seconds,clock,demo,jobs,mode,expanded;
  function time(value){return value<60?value+'s':Math.floor(value/60)+'m '+String(value%60).padStart(2,'0')+'s';}
  function paintTime(){
    cards.forEach((c,id)=>{const n=one('time',c);if(n)n.textContent=time(seconds[id]);});
  }
  function fold(id){
    expanded=id;
    cards.forEach((c,key)=>{
      const open=id===key,f=one('fold',c);
      api.setAttributes(c,{'data-open':open?'':null});api.setAttributes(f,{'data-open':open?'':null});api.setAttributes(one('card-main',c),{'aria-expanded':String(open)});
      f.inert=!open;f.style.gridTemplateRows=open?'1fr':'0fr';f.style.opacity=open?'1':'0';
      f.style.transition=api.quiet.matches?'none':'grid-template-rows 460ms cubic-bezier(.32,.72,.24,1), opacity '+(open?'320ms 100ms':'240ms');
    });
  }
  function view(name){
    mode=name;api.setAttributes(api.stage.querySelector('[data-part="ui-aic"]'),{'data-view':name});
    radio(all('view'),all('view').find(b=>b.textContent.toLowerCase()===name));
    const lanes=one('lanes');lanes.style.display='grid';lanes.style.gridTemplateColumns=name==='list'||innerWidth<580?'minmax(0,1fr)':'repeat(3,minmax(0,1fr))';
    for(const c of cards.values()){
      const word=one('state-word',c);
      if(word)word.style.display=name==='list'||['waiting','failed'].includes(c.dataset.status)?'inline':'none';
    }
  }
  function appendStep(c,message){
    const steps=one('steps',c),last=steps.lastElementChild.cloneNode(true);
    steps.lastElementChild.removeAttribute('data-last');last.firstElementChild.textContent=message;
    last.lastElementChild.textContent='now';last.setAttribute('data-last','');steps.append(last);
    while(steps.children.length>4)steps.firstElementChild.remove();
  }
  function change(c,status,msg){
    const id=c.dataset.id;
    api.setAttributes(c,{'data-status':status});
    const old=one('state',c);api.replace(old,t[status]);
    const actions=one('actions',c),template=t[status==='failed'?'failedActions':status==='waiting'?'waitingActions':'normalActions'];
    if(actions)api.replace(actions,template);
    const lanes=all('cards'),to=status==='running'?1:status==='done'?2:0;
    if(c.parentElement!==lanes[to])lanes[to].prepend(c);
    all('lane').forEach(l=>one('count',l).textContent=one('cards',l).children.length);
    appendStep(c,msg);one('sr').textContent=one('title',c).textContent+': '+msg;
    view(mode);paintTime();fold(expanded);enter(c);
  }
  function run(c,action){
    const id=c.dataset.id;clearTimeout(jobs.get(id));
    if(action==='Reject'){change(c,'failed','Rejected by you');return;}
    if(action==='Retry')seconds[id]=0;
    change(c,'running',action==='Approve'?'Approved by you – running on production':id==='crm'?'Retrying with a slower pace':'Retrying migration');
    jobs.set(id,setTimeout(()=>{if(c.isConnected&&c.dataset.status==='running'){if(expanded===id)expanded=null;change(c,'done',finished[id]||'Run completed');}},4100));
  }
  return {
    mounted(){
      clearInterval(clock);clearTimeout(demo);if(jobs)jobs.forEach(clearTimeout);
      jobs=new Map();cards=new Map(all('card').map(c=>[c.dataset.id,c]));seconds={...starting};expanded=null;view('board');fold(null);
      clock=setInterval(()=>{cards.forEach((c,id)=>{if(['running','waiting'].includes(c.dataset.status))seconds[id]++;});paintTime();},1000);
      demo=setTimeout(()=>{
        fold('migrate');
        demo=setTimeout(()=>{
          run(cards.get('migrate'),'Approve');
          demo=setTimeout(()=>fold(null),650);
        },3000);
      },850);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('view').includes(b)&&b.textContent.toLowerCase()===mode)return true;
      clearTimeout(demo);
      if(all('view').includes(b)){view(b.textContent.toLowerCase());return true;}
      const c=b.closest('[data-id]');if(!c)return;
      if(b===one('card-main',c)){fold(expanded===c.dataset.id?null:c.dataset.id);return true;}
      const action=b.textContent.trim();
      if(['Approve','Reject','Retry'].includes(action)){run(c,action);return true;}
    }
  };
}
