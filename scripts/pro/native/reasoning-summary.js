function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rsc'),t=api.model.native.templates;
  const durations=[1.8,1.5,2.2,1.6,2.6,1.1],kinds=[0,0,1,2,3,3],models=[0,0,1,2,2,2];
  const total=durations.reduce((a,b)=>a+b),fmt=n=>n.toFixed(1)+'s';
  let started,timer,interacted,filter,focused,kindButtons,modelButtons,rows,segments,modelDetail,detail;
  let hoverKind=-1,hoverModel=-1;
  function trackHighlight(buttons,group) {
    buttons.forEach((button,i)=>{
      const highlight=(on)=>{
        if(group==='model')hoverModel=on?i:-1;
        else hoverKind=on?i:-1;
        draw();
      };
      button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight(true);});
      button.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')highlight(false);});
      button.addEventListener('focus',()=>{
        buttons.forEach(item=>item.tabIndex=item===button?0:-1);
        if(button.matches(':focus-visible'))highlight(true);
      });
      button.addEventListener('blur',()=>highlight(false));
    });
  }
  function disclose(b,on){
    const panel=document.getElementById(b.getAttribute('aria-controls'));if(!panel)return;
    api.setAttributes(b,{'aria-expanded':String(on)});api.setAttributes(panel,{'data-open':on?'':null,'inert':on?null:''});
    panel.style.gridTemplateRows=on?'1fr':'0fr';panel.style.overflow='hidden';panel.style.opacity=on?'1':'0';panel.style.transition=api.quiet.matches?'none':'grid-template-rows 200ms ease';
  }
  function draw(){
    const elapsed=(performance.now()-started)/1000+1.8;
    if(elapsed>total+5&&!interacted&&filter<0&&focused<0&&detail<0&&hoverKind<0&&hoverModel<0){api.reset();return;}
    const time=Math.min(total,elapsed);let cumulative=0;
    const kind=hoverKind>=0?hoverKind:filter, model=hoverModel>=0?hoverModel:focused;
    const emphasized=i=>kind>=0 ? kinds[i]===kind : model<0 || models[i]===model;
    const modelTimes=[0,0,0],kindTimes=[0,0,0,0],steps=[0,0,0];
    durations.forEach((duration,i)=>{
      const value=Math.max(0,Math.min(duration,time-cumulative)),visible=value>0;
      const row=rows[i],seg=segments[i];row.style.display=visible?'':'none';row.toggleAttribute('data-running',visible&&time<total&&value<duration);
      seg.style.flexGrow=value*1000;seg.toggleAttribute('data-dim',!emphasized(i));seg.style.display=visible?'':'none';
      one('step-time',row).textContent=fmt(value);seg.title=one('step-label',row).title+' · '+fmt(value);
      modelTimes[models[i]]+=value;kindTimes[kinds[i]]+=value;if(visible)steps[models[i]]++;cumulative+=duration;
    });
    one('rest').style.flexGrow=(total-time)*1000;one('rest').style.display=time===total?'none':'';
    const legend=[];
    kindButtons.forEach((b,i)=>{
      b.style.display=kindTimes[i]>0?'':'none';api.setAttributes(b,{'aria-pressed':String(i===kind)});
      b.toggleAttribute('data-dim',!kinds.some((kind,j)=>kind===i&&emphasized(j)));
      const value=fmt(kindTimes[i]);one('kind-time',b).textContent=value;if(kindTimes[i])legend.push(one('kind-name',b).textContent+' '+value);
    });
    one('bar').ariaLabel=legend.join(', ');one('total').textContent=time>=10?Math.round(time)+'s':fmt(time);one('label').textContent=time>=total?'Reasoned for':'Reasoning';
    if(time===total){
      const status=one('sr'),message='Reasoned for '+one('total').textContent+', '+rows.length+' steps';
      if(status.textContent!==message)status.textContent=message;
      if(interacted)clearInterval(timer);
    }
    modelButtons.forEach((b,i)=>{
      b.parentElement.toggleAttribute('data-dim',i!==focused&&!models.some((model,j)=>model===i&&emphasized(j)));
      const name=one('model-name',b).title,role=one('role',b).title,effort=['medium','high','max'][i];
      b.ariaLabel=name+', '+role+', '+fmt(modelTimes[i])+', '+effort+' effort';one('mtime',b).textContent=fmt(modelTimes[i]);
      const facts=one('md-facts',modelDetail[i]);if(facts?.children[1])facts.children[1].textContent=steps[i]+' step'+(steps[i]===1?'':'s');
    });
  }
  function chooseModel(i){
    const next=focused===i?-1:i;modelButtons.forEach((b,j)=>disclose(b,next===j));
    focused=next;filter=-1;draw();
  }
  return {
    mounted(){
      clearInterval(timer);interacted=false;started=performance.now();filter=focused=detail=hoverKind=hoverModel=-1;
      const list=one('steps'),bar=one('bar'),k=one('kinds');list.replaceChildren();bar.replaceChildren();k.replaceChildren();
      rows=durations.map((_,i)=>api.insert(t['step'+i],list));
      segments=rows.map(row=>{const seg=api.insert(t.seg,bar);seg.style.setProperty('--ui-rsc-k',row.style.getPropertyValue('--ui-rsc-k'));return seg;});
      api.insert(t.rest,bar);kindButtons=[0,1,2,3].map(i=>api.insert(t['kind'+i],k));one('grow').style.height='auto';
      modelButtons=all('model-btn');modelDetail=modelButtons.map((b,i)=>{const panel=one('more-in',b.parentNode);panel.replaceChildren();api.insert(t['model'+i],panel);disclose(b,false);return panel;});
      trackHighlight(kindButtons,'kind');trackHighlight(modelButtons,'model');
      [one('sources'),one('toggle')].forEach(b=>disclose(b,false));draw();timer=setInterval(draw,90);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      interacted=true;
      if(kindButtons.includes(b)){
        const i=kindButtons.indexOf(b);filter=hoverKind===i||filter===i?-1:i;draw();
      }else if(modelButtons.includes(b))chooseModel(modelButtons.indexOf(b));
      else if([one('sources'),one('toggle')].includes(b)){
        const buttons=[one('sources'),one('toggle')],i=buttons.indexOf(b);detail=detail===i?-1:i;
        buttons.forEach((btn,j)=>disclose(btn,detail===j));if(detail>=0)enter(document.getElementById(b.getAttribute('aria-controls')));
      }else return;return true;
    },
    keydown(e){
      if(e.key==='Escape'){
        if(focused<0&&detail<0&&filter<0)return;
        interacted=true;
        for(const button of [...modelButtons,one('sources'),one('toggle')]){
          if(button.ariaExpanded==='true')disclose(button,false);
        }
        focused=detail=filter=-1;draw();e.preventDefault();return true;
      }
      const isModel=modelButtons.includes(e.target);
      const group=isModel?modelButtons:kindButtons.filter(b=>b.style.display!=='none');
      const index=group.indexOf(e.target);
      if(index<0)return;
      const stride=isModel?1:2, last=group.length-1;
      const destinations={Home:0,End:last,ArrowLeft:index-1,ArrowRight:index+1,
        ArrowUp:index-stride,ArrowDown:index+stride};
      if(!Object.hasOwn(destinations,e.key))return;
      interacted=true;e.preventDefault();
      group[Math.max(0,Math.min(last,destinations[e.key]))].focus();
      return true;
    }
  };
}
