function installNative(api) {
  const {one,all,enter}=componentParts(api,'ui-stc'), templates=api.model.native.templates;
  const duration=[1.4,4.6,5.2,2.6,1.8];
  const examples=["Use Postgres 16 syntax – prod isn't on 17 yet","Keep the old users view for a week"];
  let step,spent,elapsed,paused,touched,instructions,timer,previous,demoTime;
  const field=()=>api.stage.querySelector('textarea');
  const clock=seconds=>Math.floor(seconds/60)+'m '+String(Math.floor(seconds%60)).padStart(2,'0')+'s';
  function header(){
    const ended=step===duration.length,status=ended?'done':paused?'paused':'running';
    const state=one('state'),icon=one('icon-btn'),label=paused?'Resume the run':'Pause the run';
    api.setAttributes(state,{'data-status':status});
    api.setAttributes(state.closest('[data-part="ui-stc"]'),{'data-status':status});
    state.replaceChildren(one('pulse',state),document.createTextNode(ended?'Done in '+clock(elapsed):paused?'Paused':'Running · '+clock(elapsed)));
    one('count').textContent=ended?'5 steps':'Step '+(step+1)+' of 5';
    icon.hidden=ended;icon.style.display=ended?'none':'';
    if(icon.ariaLabel!==label){
      icon.ariaLabel=label;icon.title=paused?'Resume':'Pause';
      const svg=icon.querySelector('svg');
      if(!icon.playbackIcon)icon.playbackIcon=svg.innerHTML;
      svg.innerHTML=paused?'<path d="m5 3 8 5-8 5z" fill="currentColor"/>':icon.playbackIcon;
    }
  }
  function rows(){
    all('step').forEach((row,i)=>{
      const status=i<step?'done':i===step?'active':'pending';
      if(row.dataset.status!==status||one('step-icon',row).dataset.status!==status){
        api.setAttributes(row,{'data-status':status,'aria-current':i===step?'step':null});
        api.replace(one('step-icon',row),templates[status]);
      }
      one('step-time',row).textContent=i<step?duration[i].toFixed(1)+'s':i===step&&!paused?spent.toFixed(1)+'s':'';
    });
    header();
  }
  function queue(){
    let group=one('queue');
    if(!instructions.length){group?.remove();return;}
    if(!group){group=api.insert(templates.queue,one('card'));one('compose').before(group);}
    one('label',group).querySelector('span').textContent=instructions.length;
    const list=one('queued',group);list.replaceChildren();
    instructions.forEach(text=>{
      const chip=api.insert(templates.chip,list);
      one('chip-text',chip).textContent=text;one('chip-x',chip).ariaLabel='Remove “'+text+'”';
    });
  }
  function apply(text,now){
    if(step>=duration.length)return;
    const row=all('step')[step],note=api.insert(now?templates.interrupted:templates.picked,row);
    one('note-text',note).textContent=text;enter(note);
    one('sr').textContent=now?'Interrupted: '+text:'Opus 5.5 picked up: '+text;
    if(step===2&&text===examples[0])one('step-title',row).textContent='Write migration 0042 for Postgres 16';
    if(now)spent=0;
  }
  function send(text,now){
    if(!text.trim()||step>=duration.length)return;
    if(now&&!paused)apply(text.trim(),true);
    else{instructions.push(text.trim());queue();one('sr').textContent='Queued for the next step: '+text.trim();}
    field().value='';one('send').disabled=true;
  }
  function tick(){
    const now=performance.now(),delta=(now-previous)/1000;previous=now;
    if(paused)return;
    if(step===duration.length){if(!touched&&now-demoTime>4500)api.reset();return;}
    elapsed+=delta;spent+=delta;
    if(!touched){
      const t=elapsed-126;
      if(t>1&&t<3.5)field().value=examples[0].slice(0,Math.ceil((t-1)*20));
      if(t>=3.5&&t<4&&!instructions.length)send(examples[0],false);
      if(step===2&&spent>2&&!all('note').some(n=>n.textContent.includes(examples[1])))apply(examples[1],true);
    }
    if(spent>=duration[step]){
      step++;spent=0;
      if(step<duration.length){instructions.splice(0).forEach(text=>apply(text,false));queue();}
      else{demoTime=now;one('compose').hidden=true;one('compose').style.display='none';const hint=document.createElement('span');hint.textContent='Notes still in the queue were not used';one('card').append(hint);}
    }
    rows();
  }
  return {
    mounted(){
      clearInterval(timer);step=1;spent=0;elapsed=126;paused=touched=false;instructions=[];previous=performance.now();demoTime=previous;
      field().value='';one('send').disabled=true;
      field().oninput=()=>{touched=true;one('send').disabled=!field().value.trim();};
      field().onfocus=()=>{if(!touched){field().value='';one('send').disabled=true;}touched=true;};queue();rows();timer=setInterval(tick,90);
    },
    click(e){
      const button=e.target.closest('button');if(!button)return;touched=true;
      if(button===one('icon-btn')){paused=!paused;previous=performance.now();rows();}
      else if(button===one('send'))send(field().value,false);
      else{
        const index=all('chip').findIndex(node=>node.contains(button));if(index<0)return;
        if(all('chip-btn').includes(button)&&paused)send(instructions[index],false);
        else{const [text]=instructions.splice(index,1);if(all('chip-btn').includes(button))apply(text,true);queue();}
      }
      return true;
    },
    keydown(e){
      if(e.target!==field()||e.key!=='Enter'||e.shiftKey||e.isComposing)return;
      e.preventDefault();touched=true;send(field().value,e.metaKey||e.ctrlKey);return true;
    }
  };
}
