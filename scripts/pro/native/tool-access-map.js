function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-tamc'),t=api.model.native.templates;
  let agent,id,idx,calls,editing,draft,timers;
  const book=()=>calls[agent],entry=()=>book()[id];
  function map(){
    const frame=one('map');
    const compact=!one('lines',frame);
    const positions=compact?all('tool',frame).map(el=>el.getAttribute('style')||''):[];
    const cardStyle=one('card',frame).getAttribute('style')||'';
    for(const part of ['lines','card','tools']){
      const el=one(part,frame);if(el)api.replace(el,t[part+agent]);
    }
    if(compact){
      one('card',frame).style.cssText=cardStyle;
      all('tool',frame).forEach((el,i)=>el.style.cssText=positions[i]||'');
    }
    frame.removeAttribute('inert');frame.removeAttribute('aria-hidden');frame.style.display='';
    one('stage').ariaLabel='Tools of '+agent;
    all('agent-tab').forEach(b=>{const selected=b.textContent.trim()===agent;api.setAttributes(b,{'aria-selected':String(selected),tabindex:selected?'0':'-1'});});
    const visible=Object.keys(book()).length,count=Object.values(book()).reduce((n,e)=>n+e.calls.length,0);
    one('sum-tools').textContent=visible+'/9 tools';one('sum-calls').textContent='· '+count+' calls';
    all('tool',frame).forEach(b=>{
      const records=book()[b.dataset.tool]?.calls;if(!records||!records.length)return;
      const name=one('tool-name',b).textContent,top=records[0];
      const state=top.status==='running'?'running':top.status==='failed'?'failed':'used';
      b.ariaLabel=name+', '+state+', '+records.length+(records.length===1?' call':' calls')+' – open its calls';
      api.setAttributes(b,{'data-state':state});one('tool-meta',b).textContent=state==='running'?'Running':state==='failed'?'Failed':'Last call '+top.time;
      const badge=one('badge',b)||api.insert(['span',{p:'ui-tamc__badge'}],one('tool-top',b));badge.textContent=records.length+'×';
    });
    if(id)panel();
  }
  function back(){one('panel')?.remove();id=null;editing=false;const frame=one('map');frame.inert=false;frame.style.display='';frame.removeAttribute('aria-hidden');}
  function panel(){
    one('panel')?.remove();const tool=all('tool').find(b=>b.dataset.tool===id),name=one('tool-name',tool).textContent;
    const frame=one('map');frame.style.display='none';frame.inert=true;frame.setAttribute('aria-hidden','true');
    const panel=api.insert(t.panel,one('stage'));panel.ariaLabel='Calls to '+name;one('panel-name',panel).textContent=name;
    one('panel-desc',panel).textContent=entry().desc;one('panel-sum',panel).textContent=entry().calls.length+(entry().calls.length===1?' call':' calls');
    one('tile',panel)?.replaceWith(one('tile',tool).cloneNode(true));
    const body=one('panel-body',panel);
    if(!entry().calls.length){body.replaceChildren();api.insert(t.empty,body).textContent=agent+" hasn't called it yet";return;}
    const list=one('calls',body);list.replaceChildren();
    entry().calls.forEach((call,i)=>{
      const li=api.insert(['li',{}],list),button=api.insert(t.call,li);
      api.setAttributes(button,{'aria-pressed':String(idx===i),tabindex:i===idx?'0':'-1'});
      api.setAttributes(one('call-icon',button),{'data-status':call.status});
      one('call-text',button).title=one('call-text',button).textContent=call.label;one('call-time',button).textContent=call.time;
      if(call.replay)api.insert(t.chip,button);
    });
    const call=entry().calls[idx],code=all('code',body),meta=all('label-meta',body),buttons=all('btn',body);
    code[0].textContent=call.code[0];code[1].textContent=call.code[1];meta.forEach((el,i)=>el.textContent=call.meta[i]||'');
    if(editing){const input=api.replace(code[0],t.editor);input.value=draft;input.oninput=()=>{
      draft=input.value;let ok=true;try{JSON.parse(draft);}catch{ok=false;}
      input.setAttribute('aria-invalid',String(!ok));buttons[1].disabled=!ok;
    };buttons[0].textContent='Cancel';buttons[1].textContent='Run';input.focus();}
    if(call.status==='running'){api.replace(code[1],t.waiting);buttons.forEach(b=>b.disabled=true);}
  }
  function run(owner,tool,base,input,replay){
    const records=calls[owner][tool].calls;
    const values=JSON.parse(input);
    const label=Object.entries(values??{}).map(([key,v])=>key+': '+JSON.stringify(v)).join(', ');
    const next={...base,label:label||base.label,replay,status:'running',time:'…',code:[input,'Waiting for the result'],meta:[base.meta[0],'']};
    records.unshift(next);
    if(owner===agent){if(id===tool){if(replay)idx=0;else idx++;}map();}
    timers.push(setTimeout(()=>{
      next.status=base.status==='failed'?'failed':'done';next.time=base.time;next.code[1]=base.code[1];next.meta[1]=base.time;
      if(owner===agent)map();
    },replay?900:1650));
  }
  function choose(who){back();agent=who;map();enter(one('card'));}
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);timers=[];calls=structuredClone(api.model.native.data);id=null;agent='Coder';editing=false;idx=0;
      one('panel')?.remove();map();
      for(const [i,k] of ['db','github','stripe','github'].entries())timers.push(setTimeout(()=>{
        if(id||agent!=='Coder')return;const base=calls.Coder[k].calls.find(c=>c.status==='done');
        if(base)run('Coder',k,base,base.code[0],false);
      },1800+i*5400));
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('agent-tab').includes(b))choose(b.textContent.trim());
      else if(all('tool').includes(b)){if(!book()[b.dataset.tool])return true;id=b.dataset.tool;idx=0;editing=false;panel();enter(one('panel'));}
      else if(b===one('back'))back();
      else if(all('call').includes(b)){idx=all('call').indexOf(b);editing=false;panel();}
      else if(all('btn').includes(b)){
        const first=b===one('btn'),record=entry().calls[idx];
        if(first){editing=!editing;draft=record.code[0];panel();}
        else{const input=editing?draft:record.code[0];editing=false;run(agent,id,record,input,true);}
      }else return;return true;
    },
    keydown(e){
      if(e.key==='Escape'&&id){if(editing){editing=false;panel();}else back();return true;}
      const tabs=all('agent-tab'),rows=all('call'),group=tabs.includes(e.target)?tabs:rows;
      if(!group.includes(e.target)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();const i=(group.indexOf(e.target)+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+group.length)%group.length;
      group[i].click();(group===tabs?all('agent-tab'):all('call'))[i].focus();return true;
    }
  };
}
