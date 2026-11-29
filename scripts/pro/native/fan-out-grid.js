function installNative(api){
  const {one,all,selector}=componentParts(api,'ui-fogc'),domains=api.model.native.data,t=api.model.native.templates;
  const workers=16,bad=new Set([61,143,212]);
  let jobs,available,timer,began,filter,point,pinned,tip,cells;
  function delay(i,attempt){return 580+((i*239+attempt*167)%1340);}
  function schedule(now){
    jobs.forEach((job,i)=>{
      if((job.state==='running'||job.state==='retrying')&&now>=job.end){
        if(job.attempt===1&&i%31===7){job.state='retrying';job.attempt++;job.end=now+delay(i,2);}
        else{job.state=bad.has(i)&&!job.manual?'failed':'done';available.push(job.worker);}
      }
    });
    for(let i=0;i<jobs.length&&available.length;i++){
      const job=jobs[i];if(job.state!=='queued')continue;
      job.worker=available.shift();job.state='running';job.start=now;job.attempt++;job.end=now+delay(i,job.attempt);
    }
  }
  function show(i){
    point=i;
    if(i==null){tip?.remove();tip=null;return;}
    const job=jobs[i],state=job.state;
    if(!tip){
      tip=document.createElement('div');tip.setAttribute('role','tooltip');tip.dataset.part='ui-fogc__tip';one('panel').append(tip);
      Object.assign(tip.style,{position:'fixed',zIndex:9,padding:'8px 10px',border:'1px solid #8885',color:'CanvasText',background:'Canvas',borderRadius:'8px',boxShadow:'0 4px 16px #0002',pointerEvents:'none',fontSize:'12px'});
      tip.append(document.createElement('b'),document.createElement('span'),document.createElement('div'));
    }
    tip.firstElementChild.textContent=domains[i];tip.children[1].textContent='  '+state[0].toUpperCase()+state.slice(1);
    const spent=Math.max(1,Math.round(Math.min(performance.now()-began,job.end)-job.start));
    tip.lastElementChild.textContent=state==='queued'?'Waiting for a worker':'Researcher '+(job.worker+1)+' · '+(spent<1000?spent+'ms':(spent/1000).toFixed(1)+'s')+' · $'+(spent*.000006).toFixed(3);
    const bounds=cells[i].getBoundingClientRect();tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,bounds.left))+'px';tip.style.top=Math.max(6,Math.min(innerHeight-tip.offsetHeight-6,bounds.bottom+4))+'px';
  }
  function draw(){
    const now=performance.now()-began;schedule(now);
    const counts={done:0,running:0,retrying:0,failed:0,queued:0};
    jobs.forEach((job,i)=>{counts[job.state]++;const cell=cells[i];if(cell.dataset.status!==job.state)api.setAttributes(cell,{'data-status':job.state});cell.style.opacity=filter&&filter!==job.state?'.2':'1';cell.style.outline=i===point?'1px solid currentColor':'';});
    all('key').forEach(el=>{one('n',el).textContent=counts[el.dataset.status];api.setAttributes(el,{'aria-pressed':String(filter===el.dataset.status),'data-zero':counts[el.dataset.status]?null:''});el.style.display=counts[el.dataset.status]||filter===el.dataset.status?'inline-flex':'none';});
    const sum=one('sum'),[done,spent]=sum.querySelectorAll('b');done.textContent=counts.done;spent.textContent='$'+(counts.done*.0125+(counts.running+counts.retrying)*.003).toFixed(2);
    const pending=counts.running+counts.retrying+counts.queued;
    one('time').textContent=!pending?(now/1000).toFixed(1)+'s total':counts.done?'~'+Math.max(1,Math.round(pending/13))+'s left':Math.round(now)+'ms so far';
    one('sr').textContent=counts.done+' of '+domains.length+' done'+(counts.failed?', '+counts.failed+' failed':'')+'.';
    if(counts.failed&&!one('retry'))api.insert(t.retry,one('foot'));else if(!counts.failed)one('retry')?.remove();
    if(point!=null)show(point);
    if(!pending)clearInterval(timer);
  }
  api.stage.addEventListener('pointerout',e=>{if(!pinned&&e.target.closest(selector('grid'))&&!one('grid').contains(e.relatedTarget))show(null);});
  return {
    mounted(){clearInterval(timer);began=performance.now();filter=point=null;pinned=false;tip=null;cells=all('cell');jobs=domains.map(()=>({state:'queued',worker:0,start:0,end:0,attempt:0,manual:false}));available=Array.from({length:workers},(_,i)=>i);draw();timer=setInterval(draw,110);},
    click(e){const el=e.target.closest('button'),cell=e.target.closest(selector('cell'));
      if(el&&all('key').includes(el)){filter=filter===el.dataset.status?null:el.dataset.status;draw();}
      else if(el&&el===one('retry')){jobs.filter(j=>j.state==='failed').forEach(j=>{j.state='queued';j.manual=true;});clearInterval(timer);draw();timer=setInterval(draw,110);}
      else if(cell){show(cells.indexOf(cell));pinned=!pinned;one('grid').focus();}
      else return;return true;},
    pointerover(e){const cell=e.target.closest(selector('cell'));if(!pinned&&cell)show(cells.indexOf(cell));},
    keydown(e){
      if(e.target!==one('grid'))return;
      const i=point??-1,cols=Math.max(1,cells.findIndex(el=>el.offsetTop>cells[0].offsetTop));
      if(e.key==='Escape'){pinned=false;show(null);}
      else if(e.key==='Enter'){pinned=!pinned;show(Math.max(i,0));}
      else if(['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const n=e.key==='Home'?0:e.key==='End'?jobs.length-1:i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols})[e.key];show(Math.max(0,Math.min(jobs.length-1,n)));}
      else return;e.preventDefault();return true;}
  };
}
