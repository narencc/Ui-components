function installNative(api){
  const parts=componentParts(api,'ui-aggc'),{one,all}=parts,dialog=diagramDialog(api,parts,true),t=api.model.native.templates;
  const calls=api.model.native.data,agents=['Orchestrator','Researcher','Analyst','Coder','Writer'];
  let started,timer,selected,entries,actions,status,price,active,painted;
  // Compact labels are abbreviated. The disc keeps the canonical agent or tool name.
  const nodeName=node=>one('disc',node).getAttribute('aria-label').split(',')[0];
  const byName=name=>all('node').find(n=>nodeName(n)===name);
  function show(name){
    const n=byName(name);if(!n)return;
    selected=name;const panel=dialog.open(one('disc',n),t[name]??t.GitHub);
    if(panel){one('card-name',panel).textContent=name;panel.ariaLabel=name;detail();}
  }
  function detail(){
    const panel=dialog.element;if(!panel)return;
    const recent=entries.filter(c=>c.source===selected||c.target===selected).reverse(),name=selected;
    const doing=one('doing',panel),pill=one('pill',panel),foot=one('card-foot',panel);
    if(doing)doing.textContent=actions[name]||'Waiting for a job';
    if(pill)pill.textContent=status[name]||'Idle';
    let list=one('calls',panel);if(!list){list=api.insert(t.list,panel);foot.before(list);}
    list.replaceChildren();
    for(const c of recent.slice(0,5)){
      const item=api.insert(t.line,list),incoming=c.target===name,other=incoming?c.source:c.target;
      one('call-who',item).textContent=other;one('call-label',item).textContent=' · '+c.action;one('call-text',item).title=other+' · '+c.action;
      one('sr',item).textContent=incoming?'From':'To';one('call-dir',item).style.transform=incoming?'':'rotate(180deg)';
      const sym=byName(other)?.querySelector('button svg');if(sym){const icon=one('call-icon',item);icon.replaceChildren(sym.cloneNode(true));}
      if(!active.includes(c))one('call-end',item).textContent=c.error?'Failed':c.result;
      api.setAttributes(item,{'data-status':active.includes(c)?'pending':c.error?'error':'ok'});
    }
    if(!recent.length)list.remove();
    const cost=one('card-cost',panel);if(cost)cost.textContent='$'+(price[name]||0).toFixed(2);
    foot.lastElementChild.textContent=recent.length+' call'+(recent.length===1?'':'s')+' in the last minute';dialog.position();
  }
  function paint(){
    const time=(performance.now()-started)/1000;
    if(time>20&&!dialog.element){api.reset();return;}
    entries=calls.filter(c=>c.start<=time);active=entries.filter(c=>c.start+.85>time);
    const signature=entries.length+'-'+active.length;if(signature===painted)return;painted=signature;
    price={};status={};actions={Orchestrator:'Splitting the launch into four jobs',You:'Asked for the pricing launch'};
    for(const c of entries){
      actions[c.source]=c.action;actions[c.target]=c.action;
      if(agents.includes(c.source))price[c.source]=(price[c.source]||0)+.012;
      for(const name of [c.source,c.target])status[name]=active.includes(c)?'Working':c.error?'Failed':'Idle';
      if(c.target==='You'&&c.source==='Writer')status.Writer='Needs you';
      if((c.target==='Stripe'||c.source==='Stripe')&&!byName('Stripe'))api.insert(t.stripeNode,one('nodes'));
    }
    all('node').forEach(n=>{
      const name=nodeName(n),s=status[name]||'Idle',disc=one('disc',n),kind=n.dataset.kind;
      const key=s==='Needs you'?'waiting':s.toLowerCase();api.setAttributes(n,{'data-status':key});
      const amount=entries.filter(c=>c.source===name||c.target===name).length;
      disc.ariaLabel=name+', '+kind+', '+key+': '+(actions[name]||'Waiting for a job')+'. '+amount+' calls in the last minute';
    });
    const sum=one('sum');sum.children[1].textContent=(byName('Stripe')?7:6)+' tools';
    sum.children[2].textContent=entries.length+' calls/min';one('sum-cost').textContent='$'+Object.values(price).reduce((a,b)=>a+b,0).toFixed(2);
    let alerts=one('alerts');if(!alerts){alerts=api.insert(t.alerts,one('stage'));}alerts.replaceChildren();
    for(const name of agents.filter(n=>['Needs you','Failed'].includes(status[n]))){
      const failed=status[name]==='Failed';
      const mark=['svg',{viewBox:'0 0 24 24',width:'14',height:'14',fill:'none','aria-hidden':'true'},
        ['path',{d:failed?'M12 7v6 M12 17.5v.1':'M12 6.5V12l3 2.5',stroke:'currentColor','stroke-linecap':'round','stroke-width':'3'}]];
      const chip=api.insert(['button',{type:'button',p:'ui-aggc__chip','data-kind':failed?'error':'waiting'},mark,name+' '+status[name].toLowerCase()],alerts);
      chip.dataset.agent=name;
    }
    const svg=one('svg');
    svg.querySelectorAll('[data-call-animation]').forEach(n=>n.remove());
    if(!api.quiet.matches)for(const c of active){
      const ends=[byName(c.source),byName(c.target)];if(ends.some(n=>!n))continue;
      const origin=svg.getBoundingClientRect(),scale=svg.clientWidth/origin.width;
      const points=ends.map(n=>{const r=one('disc',n).getBoundingClientRect();return [(r.left+r.width/2-origin.left)*scale,(r.top+r.height/2-origin.top)*scale];});
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.dataset.callAnimation='';path.setAttribute('d','M'+points[0]+' L'+points[1]);path.setAttribute('stroke',c.error?'#e46855':'#6995dc');path.setAttribute('stroke-dasharray','7 150');path.setAttribute('fill','none');svg.append(path);path.animate([{strokeDashoffset:150},{strokeDashoffset:0}],{duration:650,iterations:Infinity});
    }
    detail();
  }
  return {
    mounted(){clearInterval(timer);dialog.close();selected=null;painted='';started=performance.now();paint();timer=setInterval(paint,170);},
    click(e){
      if(e.target.closest('[data-part~="ui-aggc__close"]')){dialog.close(true);return true;}
      const chip=e.target.closest('[data-agent]');if(chip){show(chip.dataset.agent);return true;}
      const n=e.target.closest('[data-part~="ui-aggc__node"]');if(n){show(nodeName(n));return true;}
    }
  };
}
