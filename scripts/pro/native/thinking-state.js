function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-thinkc'),t=api.model.native.templates;
  const steps=['Reading 7 sources about the trip','Comparing flights and hotels','Checking dates against the team calendar','Drafting the offsite agenda'];
  let timer,clock,start,open,more,current,first,title;
  function linkSources(){
    all('source').filter(el=>el.tagName==='A').forEach((el,i)=>{el.href=api.model.native.data[i];el.rel='noopener noreferrer';});
  }
  function sources(){
    const group=one('sources'),button=one('more');
    group.querySelectorAll('[data-extra]').forEach(el=>el.remove());
    if(more)for(const id of [t.flight,t.hotel,t.stay]){
      const el=api.insert(id,group);el.dataset.extra='';button.before(el);enter(el);
    }
    button.textContent=more?'Show less':'+3 more';api.setAttributes(button,{'aria-expanded':String(more)});linkSources();
  }
  function fold(){
    const body=one('body');api.setAttributes(body,{'data-open':String(open)});api.setAttributes(one('head'),{'aria-expanded':String(open)});
    body.inert=!open;body.style.gridTemplateRows=open?'1fr':'0fr';
    body.style.opacity=open?'1':'0';body.style.transition=api.quiet.matches?'none':'grid-template-rows 220ms ease, opacity 200ms ease';
  }
  function advance(){
    const last=all('item').at(-1),label=one('label',last);api.setAttributes(last,{'data-active':null});
    if(current===0){label.textContent='Searched';api.setAttributes(label,{p:'ui-thinkc__label','data-text':'Searched'});}
    else api.setAttributes(label,{p:'ui-thinkc__label'});
    if(current<steps.length){
      const item=api.insert(t.step,one('list')),name=steps[current++];
      const text=one('label',item);text.textContent=name;text.dataset.text=name;enter(item);
      timer=setTimeout(advance,1300);
    }else{
      clearInterval(clock);api.setAttributes(api.stage.querySelector('[data-part="ui-thinkc"]'),{'data-done':'true'});
      one('title').textContent='Worked for 7s';enter(api.insert(t.done,one('list')));
      timer=setTimeout(restart,4100);
    }
  }
  function restart(){
    clearTimeout(timer);clearInterval(clock);current=0;start=performance.now();more=false;
    api.setAttributes(api.stage.querySelector('[data-part="ui-thinkc"]'),{'data-done':null});
    one('list').replaceChildren(first.cloneNode(true));
    one('title').replaceChildren(...[...title.cloneNode(true).childNodes]);
    sources();fold();
    clock=setInterval(()=>{const time=one('time');if(time)time.textContent=Math.floor((performance.now()-start)/1000)+'s';},150);
    timer=setTimeout(advance,2050);
  }
  return {
    mounted(){
      open=true;first=api.insert(t.search,document.createDocumentFragment());title=one('title').cloneNode(true);restart();
    },
    click(e){
      const b=e.target.closest('button');if(b===one('more')){more=!more;sources();return true;}
      if(b===one('head')){open=!open;fold();return true;}
    }
  };
}
