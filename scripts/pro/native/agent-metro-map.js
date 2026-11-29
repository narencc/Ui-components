function installNative(api){
  const parts=componentParts(api,'ui-ammc'),{one,all}=parts,dialogs=diagramDialog(api,parts),routes=api.model.native.data,t=api.model.native.templates;
  const stops=new Map(),lineDurations=[2250,1900,2050,1750,2100,2300];let start,timer,active,positions;
  function syncCard(){
    const el=dialogs.element;if(!el||!active)return;
    if(active.kind==='station'){
      const chips=all('chip',el);
      if(chips[1])chips[1].textContent=active.btn.dataset.state==='now'?'Train here':active.btn.dataset.state==='done'?'Reached':'Not reached';
    }else{
      const i=active.i,p=positions[i],list=one('card-stops',el);
      if(!list)return;
      [...list.children].forEach((stop,j)=>{stop.dataset.state=j===p?'now':j<p?'done':'ahead';
        let tag=one('chip',stop);if(tag&&p!==j)tag.remove();
        if(p===j&&!tag){tag=document.createElement('span');tag.dataset.part='ui-ammc__chip';tag.textContent='Now';stop.append(tag);}
      });
    }
  }
  function draw(){
    const elapsed=performance.now()-start;
    const now=new Set(),done=new Set(),canvas=one('canvas'),lines=all('line'),trains=all('train');
    routes.forEach((route,i)=>{
      const progress=Math.max(0,(elapsed-(i>0?i*300:0))/lineDurations[i]),p=Math.min(route.stops.length-1,Math.floor(progress)),next=Math.min(route.stops.length-1,p+1);
      positions[i]=p;for(let j=0;j<p;j++)done.add(route.stops[j]);now.add(route.stops[p]);
      const a=stops.get(route.stops[p]),b=stops.get(route.stops[next]);
      const x=n=>parseFloat(n.style.left),y=n=>parseFloat(n.style.top);
      if(a&&b&&trains[i]){const f=Math.max(0,Math.min(1,(progress-p-.35)/.65));trains[i].style.transform='translate('+(x(a)+(x(b)-x(a))*f)+'px,'+(y(a)+(y(b)-y(a))*f)+'px) translate(-50%,-50%)';}
      const legend=all('legend-item')[i];legend.ariaLabel=route.name+' line, '+route.model+' – at '+route.stops[p]+', '+p+' of '+route.stops.length+' stations';
      const focus=dialogs.element&&active?.kind==='route'&&active.i!==i;lines[i]?.toggleAttribute('data-dim',!!focus);
      if(lines[i])lines[i].style.opacity=focus?'.22':'1';
    });
    for(const [name,button] of stops){const state=now.has(name)?'now':done.has(name)?'done':'ahead';api.setAttributes(button,{'data-state':state});
      const prefix=button.ariaLabel.split(',')[0]+', '+routes.filter(r=>r.stops.includes(name)).map(r=>r.name).join(' and ')+' line';
      button.ariaLabel=prefix+', '+(state==='now'?'a train is here':state==='done'?'reached':'not reached yet');
    }
    if(canvas&&elapsed>20500&&!dialogs.element){start=performance.now();}
    syncCard();
  }
  function open(b){
    const legends=all('legend-item'),i=legends.indexOf(b),name=i>=0?routes[i].name+' line':one('name',b)?.textContent;
    if(t[name]==null)return;
    active={kind:i>=0?'route':'station',i,btn:b};dialogs.open(b,t[name]);syncCard();
  }
  return {mounted(){clearInterval(timer);dialogs.close();active=null;positions=[];start=performance.now();stops.clear();all('station').forEach(el=>stops.set(one('name',el).textContent,el));draw();timer=setInterval(draw,90);},
    click(e){const b=e.target.closest('button');if(b&&(all('station').includes(b)||all('legend-item').includes(b))){open(b);return true;}},
    keydown(e){if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
      const opts=e.target.closest('[data-part$="__legend"]')?all('legend-item'):all('station'),i=opts.indexOf(e.target);if(i<0)return;
      opts[(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+opts.length)%opts.length].focus();e.preventDefault();return true;}}
}
