function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rsc'),t=api.model.native.templates;
  const durations=[1.8,1.5,2.2,1.6,2.6,1.1],kinds=[0,0,1,2,3,3],models=[0,0,1,2,2,2];
  const total=durations.reduce((a,b)=>a+b),fmt=n=>n.toFixed(1)+'s';
  let started,timer,filter,focused,count,kindButtons,modelButtons,rows,segments,modelDetail,detail,opened;
  function disclose(b,on){
    const panel=document.getElementById(b.getAttribute('aria-controls'));if(!panel)return;
    api.setAttributes(b,{'aria-expanded':String(on)});api.setAttributes(panel,{'data-open':on?'':null,'inert':on?null:''});
    panel.style.gridTemplateRows=on?'1fr':'0fr';panel.style.overflow='hidden';panel.style.opacity=on?'1':'0';panel.style.transition=api.quiet.matches?'none':'grid-template-rows 200ms ease';
  }
  function draw(){
    const elapsed=(performance.now()-started)/1000+1.8;
    if(elapsed>15&&!opened){api.reset();return;}
    const time=Math.min(total,elapsed);let cumulative=0;
    const modelTimes=[0,0,0],kindTimes=[0,0,0,0],steps=[0,0,0];
    durations.forEach((duration,i)=>{
      const value=Math.max(0,Math.min(duration,time-cumulative)),visible=value>0;
      const row=rows[i],seg=segments[i];row.style.display=visible&&(filter<0||filter===kinds[i])?'':'none';row.toggleAttribute('data-running',visible&&value<duration);
      seg.style.flexGrow=value*1000;seg.style.opacity=filter<0||filter===kinds[i]?'1':'.23';seg.style.display=visible?'':'none';
      one('step-time',row).textContent=fmt(value);seg.title=one('step-label',row).title+' · '+fmt(value);
      modelTimes[models[i]]+=value;kindTimes[kinds[i]]+=value;if(visible)steps[models[i]]++;cumulative+=duration;
    });
    one('rest').style.flexGrow=(total-time)*1000;one('rest').style.display=time===total?'none':'';
    const legend=[];
    kindButtons.forEach((b,i)=>{
      b.style.display=kindTimes[i]>0?'':'none';api.setAttributes(b,{'aria-pressed':String(i===filter)});
      const value=fmt(kindTimes[i]);one('kind-time',b).textContent=value;if(kindTimes[i])legend.push(one('kind-name',b).textContent+' '+value);
    });
    one('bar').ariaLabel=legend.join(', ');one('total').textContent=fmt(time);one('label').textContent=time>=total?'Reasoned for':'Reasoning';
    modelButtons.forEach((b,i)=>{
      const name=one('model-name',b).title,role=one('role',b).title,effort=['medium','high','max'][i];
      b.ariaLabel=name+', '+role+', '+fmt(modelTimes[i])+', '+effort+' effort';one('mtime',b).textContent=fmt(modelTimes[i]);
      const facts=one('md-facts',modelDetail[i]);if(facts?.children[1])facts.children[1].textContent=steps[i]+' step'+(steps[i]===1?'':'s');
    });
  }
  function chooseModel(i){
    const next=focused===i?-1:i;modelButtons.forEach((b,j)=>disclose(b,next===j));
    focused=next;filter=-1;opened=next>=0||detail>=0;draw();
  }
  return {
    mounted(){
      clearInterval(timer);started=performance.now();filter=focused=detail=-1;opened=false;
      const list=one('steps'),bar=one('bar'),k=one('kinds');list.replaceChildren();bar.replaceChildren();k.replaceChildren();
      rows=durations.map((_,i)=>api.insert(t['step'+i],list));
      segments=rows.map(row=>{const seg=api.insert(t.seg,bar);seg.style.setProperty('--ui-rsc-k',row.style.getPropertyValue('--ui-rsc-k'));return seg;});
      api.insert(t.rest,bar);kindButtons=[0,1,2,3].map(i=>api.insert(t['kind'+i],k));one('grow').style.height='auto';
      modelButtons=all('model-btn');modelDetail=modelButtons.map((b,i)=>{const panel=one('more-in',b.parentNode);panel.replaceChildren();api.insert(t['model'+i],panel);disclose(b,false);return panel;});
      [one('sources'),one('toggle')].forEach(b=>disclose(b,false));draw();timer=setInterval(draw,90);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(kindButtons.includes(b)){
        const i=kindButtons.indexOf(b);filter=i===filter?-1:i;opened=filter>=0;draw();
      }else if(modelButtons.includes(b))chooseModel(modelButtons.indexOf(b));
      else if([one('sources'),one('toggle')].includes(b)){
        const buttons=[one('sources'),one('toggle')],i=buttons.indexOf(b);detail=detail===i?-1:i;opened=detail>=0||focused>=0;
        buttons.forEach((btn,j)=>disclose(btn,detail===j));if(detail>=0)enter(document.getElementById(b.getAttribute('aria-controls')));
      }else return;return true;
    },
    keydown(e){
      if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
      const group=modelButtons.includes(e.target)?modelButtons:kindButtons.filter(b=>b.style.display!=='none');if(!group.includes(e.target))return;
      const i=(group.indexOf(e.target)+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+group.length)%group.length;e.preventDefault();group[i].focus();return true;
    }
  };
}
