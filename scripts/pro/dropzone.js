function installDropzone({stage,insert,model,setAttributes,pause}) {
  const q=(name,node=stage)=>node.querySelector('[data-part~="ui-dzc__'+name+'"]');
  const mb=1024*1024;
  let files=[],demoTimer,progressTimer,last;
  const cancelDemo=()=>clearTimeout(demoTimer);
  function idle(){const area=q('area');if(area){area.removeAttribute('data-dragging');q('title').textContent=matchMedia('(pointer: coarse)').matches?'Tap to choose files':'Drop files here or browse'}}
  function update(){
    const foot=q('foot'),active=files.filter(f=>f.status==='uploading');
    foot.replaceChildren();
    if(!files.length){foot.textContent='No files yet';return}
    foot.append(active.length?'Uploading '+active.length+' of '+files.length:files.filter(file=>file.status==='done').length+' of '+files.length+' uploaded');
    if(!active.length){const clear=document.createElement('button');clear.type='button';clear.textContent='Clear';clear.onclick=()=>{files=[];q('list').replaceChildren();update()};foot.append(clear)}
  }
  function paint(f){
    const row=f.row;setAttributes(row,{'data-status':f.status});q('name',row).textContent=f.name;
    const bar=q('bar',row),meta=q('meta',row);if(bar){bar.style.width=Math.round(100*f.progress)+'%';bar.style.opacity=f.status==='uploading'?'1':'0'}
    if(meta)meta.textContent=f.error|| (f.status==='done'?'Uploaded · '+(f.size/mb).toFixed(1)+' MB':(f.size*f.progress/mb).toFixed(1)+' of '+(f.size/mb).toFixed(1)+' MB · '+Math.max(1,Math.ceil(f.duration*(1-f.progress)))+'s left');
  }
  function retry(f){f.failedOnce=true;f.error='';f.status='uploading';f.progress=0;f.row.querySelector('[data-retry]')?.remove();paint(f);update()}
  function error(f,reason,retryable){
    f.status='error';f.error=reason;
    if(retryable){const b=document.createElement('button');b.type='button';b.dataset.retry='';b.textContent='↻';b.ariaLabel='Retry '+f.name;b.onclick=()=>retry(f);q('actions',f.row).prepend(b)}
    paint(f);update();
  }
  function add(name,size,demoFail=false){
    const row=insert(model.uploadRow,q('list')),f={name,size,row,progress:0,duration:Math.max(1.2,Math.min(9,size/mb+.65)),status:'uploading',error:'',demoFail,failedOnce:false};
    const remove=q('icon-btn',row);remove.ariaLabel='Remove '+name;remove.title=remove.ariaLabel;remove.onclick=()=>{files=files.filter(x=>x!==f);row.remove();update()};
    files.push(f);
    if(size>25*mb)error(f,'Too large – max 25 MB',false);
    else if(!stage.querySelector('input[type=file]').accept.split(',').some(ext=>name.toLowerCase().endsWith(ext)))error(f,(name.includes('.')?'.'+name.split('.').pop():'These')+" files aren't supported",false);
    else paint(f);
    update();
  }
  function progress(){
    const now=performance.now(),dt=document.hidden?0:Math.min(.25,(now-last)/1000);last=now;
    for(const f of files)if(f.status==='uploading'){
      f.progress=Math.min(1,f.progress+dt/f.duration);
      if(f.demoFail&&!f.failedOnce&&f.progress>.36){error(f,'Connection lost',true);continue}
      if(f.progress>=1){f.status='done';update()}
      paint(f);
    }
  }
  function start(){
    pause();clearInterval(progressTimer);cancelDemo();files=[];const input=stage.querySelector('input[type=file]'),area=q('area');
    q('body').style.removeProperty('height');
    q('list').replaceChildren();idle();update();
    area.onclick=()=>{cancelDemo();input.click()};
    input.onchange=()=>{cancelDemo();Array.from(input.files).forEach(f=>add(f.name,f.size));input.value='';idle()};
    area.ondragover=e=>{e.preventDefault();cancelDemo();area.dataset.dragging='true';q('title').textContent='Release to upload'};
    area.ondragleave=idle;area.ondrop=e=>{e.preventDefault();cancelDemo();for(const f of e.dataTransfer.files)add(f.name,f.size);idle()};
    demoTimer=setTimeout(()=>{for(const [name,size,fail] of [['Q3-Board-Report.pdf',4.2],['Hero-Shot.png',2.6],['Budget-2027.xlsx',1.3,true],['Product-Demo.mp4',36]])add(name,size*mb,fail)},1900);
    last=performance.now();progressTimer=setInterval(progress,120);
  }
  return {mounted:start,click(){return true}};
}
