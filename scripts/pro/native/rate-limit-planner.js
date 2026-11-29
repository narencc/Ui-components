function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-rlpc'),t=api.model.native.templates;
  const initial=[['Inbox triage',120,46,45,70],['Lead research',300,82,60,90],['Report writer',570,74,55,100],['Code review',750,36,30,60]];
  let runs,selected,edit,drag,serial;
  const clock=x=>{const m=(Math.round(x)+360+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function load(r,m){
    const age=m-r.start;
    if(age<0)return 0;
    if(age<r.rise)return r.peak*(1-Math.cos(Math.PI*age/r.rise))/2;
    // Ease into the exponential tail so overlapping runs peak smoothly.
    return r.peak*2**((28-Math.hypot(age-r.rise,28))/r.half);
  }
  function close(){
    const editor=one('editor');
    if(editor){const trigger=all('square',editor.closest(selector('lane'))).at(-1);trigger.ariaExpanded='false';editor.remove();trigger.focus({preventScroll:true});}
    edit=null;
  }
  function draw(){
    const list=one('lanes'),add=one('add-row')||one('add').parentElement.parentElement;
    all('lane').forEach(el=>{if(!runs.some(r=>r.id===el.dataset.run))el.remove();});
    runs.forEach((r,i)=>{
      let row=all('lane').find(n=>n.dataset.run===r.id);
      if(!row){row=api.insert(t.lane,list);add.before(row);row.dataset.run=r.id;enter(row);}
      api.setAttributes(row,{'data-on':r.id===selected?'':null});one('name',row).textContent=r.name;one('at',row).textContent=i?clock(r.start):'Running';
      const bar=one('bar',row);bar.ariaLabel=r.name;bar.setAttribute('aria-valuenow',r.start);bar.setAttribute('aria-valuetext',r.name+' starts at '+clock(r.start)+', up to '+r.peak+'k tokens a minute');
      bar.style.left=(100*r.start/1440)+'%';bar.style.width=(100*Math.min(1440-r.start,r.rise+r.half*3.5)/1440)+'%';one('bar-peak',row).textContent=r.peak+'k';
      let tools=one('row-tools',row);if(i&&!tools)tools=api.insert(t.tools,one('slot',row));if(tools){all('square',tools).forEach((b,j)=>b.ariaLabel=(j?'Edit ':'Remove ')+r.name);}
    });
    const samples=[];let peak=0,peakAt=0,volume=0;const chosen=runs.find(r=>r.id===selected);
    for(let m=0;m<=1440;m++){const val=runs.reduce((n,r)=>n+load(r,m),0);volume+=val;if(val>peak){peak=val;peakAt=m;}if(m%4===0)samples.push({m,val,sel:chosen?load(chosen,m):0});}
    const percent=Math.round(100*peak/120),state=percent>100?'over':percent>=80?'near':'ok';
    const badge=one('badge');badge.textContent=(state==='over'?'Over limit':state==='near'?'Close to limit':'Under limit')+' · peak '+percent+'%';api.setAttributes(badge,{'data-state':state});
    one('sub').textContent=runs.length+' runs · '+Math.round(volume/1000)+'M tokens · 120k / min';
    one('peak').textContent='Peak '+Math.round(peak)+'k · '+clock(peakAt);one('peak').style.left=(100*peakAt/1440)+'%';
    const svg=one('svg'),w=Number(svg.getAttribute('width'))||548,h=131,scale=Math.max(156,peak*1.12);svg.setAttribute('viewBox','0 0 '+w+' '+h);
    const path=key=>samples.map((s,i)=>(i?'L':'M')+(s.m/1440*w).toFixed(1)+' '+(h-h*s[key]/scale).toFixed(1)).join(' ');
    all('line',svg).forEach(line=>line.setAttribute('d',path(line.hasAttribute('data-sel')?'sel':'val')));
    svg.querySelectorAll('path[fill^="url"]').forEach(n=>{if(!n.closest('defs'))n.setAttribute('d',path('val')+' L '+w+' '+h+' H 0 Z');});
    one('foot').textContent='Today runs 12% above plan – at this pace the peak reaches '+Math.round(percent*1.12)+'% of the limit at '+clock(peakAt);
  }
  function select(r){selected=r.id;draw();}
  function open(r){
    close();select(r);edit=r;const row=all('lane').find(el=>el.dataset.run===r.id),el=api.insert(t.editor,one('slot',row));el.ariaLabel='Edit '+r.name;
    const inputs=[...el.querySelectorAll('input')];[r.name,clock(r.start),r.peak,r.rise,r.half].forEach((v,i)=>inputs[i].value=v);
    const trigger=all('square',row).at(-1);trigger.ariaExpanded='true';
    inputs[0].focus({preventScroll:true});enter(el);
  }
  function read(){
    if(!edit)return;const [name,at,peak,rise,half]=[...one('editor').querySelectorAll('input')].map(n=>n.value);
    edit.name=name||'New run';if(at){const [h,m]=at.split(':').map(Number);edit.start=clamp((h*60+m-360+1440)%1440,270,1380);}
    if(peak)edit.peak=clamp(+peak,1,10000);if(rise)edit.rise=clamp(+rise,1,1440);if(half)edit.half=clamp(+half,5,1440);draw();
  }
  function spread(){
    close();const others=runs.slice(1).sort((a,b)=>b.peak-a.peak);const assigned=[runs[0]];
    for(const r of others){let best=Infinity,target=r.start;
      for(let x=315;x<=1320;x+=15){const candidate={...r,start:x};let top=0;for(let m=x;m<1440;m+=10)top=Math.max(top,assigned.reduce((n,el)=>n+load(el,m),load(candidate,m)));
        const score=top+Math.abs(x-r.start)*.035;if(score<best){best=score;target=x;}}
      r.start=target;assigned.push(r);
    }draw();
  }
  api.stage.addEventListener('pointermove',e=>{if(!drag)return;const shift=(e.clientX-drag.x)/drag.width*1440;drag.r.start=clamp(Math.round((drag.start+shift)/15)*15,270,1380);draw();});
  api.stage.addEventListener('pointerup',()=>drag=null);api.stage.addEventListener('pointercancel',()=>drag=null);
  return {
    mounted(){runs=initial.map(([name,start,peak,rise,half],i)=>({id:['inbox','research','report','review'][i],name,start,peak,rise,half}));const original=all('lane');if(original[0])runs[0].id=original[0].dataset.run;edit=drag=null;serial=0;selected=runs[1].id;draw();},
    click(e){const b=e.target.closest('button'),row=e.target.closest(selector('lane')),r=row&&runs.find(v=>v.id===row.dataset.run);if(!b)return;
      if(b===one('add')){close();const item={id:'run-'+(++serial),name:'New run',start:Math.min(1380,Math.max(...runs.map(x=>x.start))+135),peak:74,rise:40,half:80};runs.push(item);select(item);}
      else if(b===one('done')){read();close();}
      else if(b===one('btn')||b===one('fix'))spread();
      else if(r&&all('square',row).includes(b)){if(b.ariaLabel.startsWith('Remove')){close();runs=runs.filter(v=>v!==r);selected=null;draw();}else open(r);}
      else if(r&&b===one('bar',row))select(r);
      else return;return true;},
    input(e){if(e.target.closest(selector('editor')))read();},
    pointerdown(e){const b=e.target.closest(selector('bar')),row=b?.closest(selector('lane')),r=runs.find(n=>n.id===row?.dataset.run);if(!r||r===runs[0])return;select(r);drag={r,x:e.clientX,start:r.start,width:one('slot',row).getBoundingClientRect().width};b.setPointerCapture(e.pointerId);},
    keydown(e){if(edit&&(e.key==='Escape'||e.key==='Enter')){close();return true;}const b=e.target.closest(selector('bar')),r=runs.find(x=>x.id===b?.closest(selector('lane')).dataset.run);
      if(!b||!r||r===runs[0])return;if(e.key==='Enter')open(r);else if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){r.start=e.key==='Home'?270:e.key==='End'?1380:clamp(r.start+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?60:15),270,1380);select(r);}
      else return;e.preventDefault();return true;}
  };
}
