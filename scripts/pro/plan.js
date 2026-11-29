function installPlan({stage,pause,reset,quiet}) {
  const find=(node,s)=>node.querySelector('[data-part~="ui-plc__'+s+'"]');
  const steps=()=>[...stage.querySelectorAll('[data-part~="ui-plc__step"]')];
  let timer, demoTimer, dragged, template, editing=false, running=false, automatic=false;
  function takeControl() {
    automatic=false;
    clearTimeout(demoTimer);
  }
  for (const type of ['pointerdown','keydown','input']) {
    stage.addEventListener(type,takeControl,true);
  }
  function refresh(){const rows=steps();rows.forEach((row,i)=>{find(row,'num').textContent=i+1;find(row,'remove')?.setAttribute('aria-label','Remove step '+(i+1)+': '+find(row,'name').textContent)});find(stage,'state-label').textContent='Plan · '+rows.length+' steps'}
  function move(row,before){const old=row.getBoundingClientRect();row.parentNode.insertBefore(row,before);refresh();if(!quiet.matches)row.animate([{transform:'translateY('+(old.top-row.getBoundingClientRect().top)+'px)'},{transform:'none'}],{duration:180,easing:'ease-out'});row.focus()}
  function rename(row){if(editing||running)return;pause();editing=true;const name=find(row,'name'),old=name.textContent,input=document.createElement('input');input.value=old;input.setAttribute('aria-label','Step name');name.replaceChildren(input);const finish=save=>{if(!editing)return;editing=false;name.textContent=(save&&input.value.trim())||old;refresh();row.focus()};input.onblur=()=>finish(true);input.onkeydown=e=>{if(['Enter','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();finish(e.key==='Enter')}};input.focus();input.select()}
  function add(){const input=stage.querySelector('input[placeholder="Add step"]');if(!input?.value.trim()||running)return;
    const row=(template||steps()[0]).cloneNode(true);find(row,'name').textContent=input.value.trim();find(row,'sub')?.replaceChildren();find(stage,'list').append(row);input.value='';refresh();input.focus()}
  let position=0, retried=false, started=0;
  function status(text) {
    const foot=find(stage,'foot');
    foot.replaceChildren();
    const label=document.createElement('span');
    label.setAttribute('role','status'); label.textContent=text; foot.append(label);
  }
  function advance() {
    const rows=steps(), row=rows[position];
    if (!row) {
      status('Done in '+Math.round((performance.now()-started)/1000)+'s');
      const again=document.createElement('button');
      again.type='button'; again.textContent='Run again';
      again.onclick=()=>{running=false; refresh(); run()};
      find(stage,'foot').append(again);
      if(automatic)demoTimer=setTimeout(reset,3400);
      return;
    }
    row.setAttribute('aria-current','step'); find(row,'num').textContent='…';
    status('Running · '+(position+1)+' of '+rows.length);
    timer=setTimeout(()=>{
      row.removeAttribute('aria-current');
      if (!retried && find(row,'tool')?.textContent==='slides.create') {
        find(row,'num').textContent='!';
        const failure=document.createElement('span'), retry=document.createElement('button');
        failure.dataset.planError=''; failure.append('Slides API timed out after 30s');
        retry.type='button'; retry.textContent='Retry from here'; failure.append(retry);
        find(row,'main').append(failure); status('Stopped · step '+(position+1)+' failed');
        retry.onclick=()=>{retried=true; failure.remove(); advance()};
        if(automatic)demoTimer=setTimeout(()=>retry.click(),1700);
        return;
      }
      find(row,'num').textContent='✓'; position++; advance();
    },1400);
  }
  function run() {
    if(running||!steps().length)return;
    pause(); running=true; position=0; retried=false; started=performance.now();
    stage.dataset.planRunning='';
    for(const row of steps())row.draggable=false;
    advance();
  }
  stage.addEventListener('dblclick',e=>{const row=e.target.closest('[data-part~="ui-plc__step"]');if(row)rename(row)});
  stage.addEventListener('dragstart',e=>{if(running){e.preventDefault();return}dragged=e.target.closest('li');if(dragged)e.dataTransfer.setData('text/plain',find(dragged,'name').textContent)});
  stage.addEventListener('dragover',e=>{if(dragged)e.preventDefault()});
  stage.addEventListener('drop',e=>{if(!dragged)return;e.preventDefault();const row=e.target.closest('li');if(row&&row!==dragged)move(dragged,row);dragged=null});
  return {
    mounted(){
      pause(); clearTimeout(timer); clearTimeout(demoTimer); running=false; editing=false; template=null; dragged=null;
      delete stage.dataset.planRunning;
      const rows=steps(), slide=rows.find(row=>find(row,'tool')?.textContent==='slides.create');
      const memo=rows.find(row=>find(row,'tool')?.textContent==='docs.write');
      if(slide && memo && slide.previousElementSibling===memo) memo.before(slide);
      refresh();
      automatic=!quiet.matches;
      if(automatic)demoTimer=setTimeout(()=>{
        if(slide && memo)slide.before(memo);
        refresh(); demoTimer=setTimeout(run,1500);
      },1300);
    },
    pointerdown(e){const row=e.target.closest('li');if(row&&!running){row.draggable=true;template??=row.cloneNode(true)}},
    click(e){const row=e.target.closest('li'),b=e.target.closest('button');if(!b)return !!row;
      if(row&&b===find(row,'remove')){if(!running){template??=row.cloneNode(true);const name=find(row,'name').textContent;row.remove();refresh();const sr=find(stage,'sr');if(sr)sr.textContent='Removed “'+name+'”'}return true}
      if(b===find(stage,'run')){run();return true}
      if(b.textContent.trim()==='Cancel'){clearTimeout(timer);running=false;reset();return true}
    },
    keydown(e){if(e.target.placeholder==='Add step'&&e.key==='Enter'){e.preventDefault();add();return true}
      const row=e.target.closest('li');if(!row||editing||running)return false;
      if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='ArrowUp'&&row.previousElementSibling)move(row,row.previousElementSibling);else if(e.key==='ArrowDown'&&row.nextElementSibling)move(row,row.nextElementSibling.nextElementSibling);return true}
      if(e.key==='Enter'){e.preventDefault();rename(row);return true}
      if(e.key==='Delete'){template??=row.cloneNode(true);row.remove();refresh();return true}
    }
  };
}
