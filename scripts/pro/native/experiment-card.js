function installNative(api){
  const {one,all,radio,enter}=componentParts(api,'ui-xcc');
  const metrics=api.model.native.data, visitors=['4,790 visitors · baseline','4,812 visitors · 96% confidence','4,755 visitors · 62% confidence'];
  const letter=i=>'ABC'[i];
  let metric,selected,open,feedback,reveal;
  function sync(){
    const rows=all('row'),buttons=all('metric'),dataset=metrics[metric],leader=dataset.lead[0],lead=one('lead');
    const winner=rows['ABC'.indexOf(leader)],name=one('label',winner).textContent;
    lead.querySelector('b').textContent=leader;
    lead.lastChild.textContent=dataset.lead.split('\n')[1];
    api.setAttributes(one('toggle'),{'aria-expanded':String(open),'aria-label':'Signup button copy, Running, '+name+' is ahead by '+dataset.lead.replace(/[^\d.]/g,'')+' percent'});
    api.setAttributes(api.stage.querySelector('[data-part~="ui-xcc"]'),{'data-open':open?'':null});
    for(const fold of all('fold')){
      fold.inert=!open;fold.style.gridTemplateRows=open?'1fr':'0fr';fold.style.opacity=open?'1':'0';
      fold.style.transition=api.quiet.matches?'none':'grid-template-rows 240ms ease, opacity 180ms ease';
    }
    const current=buttons.find(b=>b.textContent===metric);
    radio(buttons,current);
    const thumb=one('thumb');thumb.style.transform='translateX('+current.offsetLeft+'px)';thumb.style.width=current.offsetWidth+'px';
    const values=dataset.rows.map(r=>parseFloat(r.value.replace('$',''))), max=Math.max(...values),min=Math.min(...values);
    rows.forEach((row,i)=>{
      const r=dataset.rows[i],picked=i===selected;
      api.setAttributes(row,{'aria-checked':String(picked),'aria-label':r.aria,'data-picked':picked?'':null,'data-passed':selected>=0&&!picked?'':null});
      one('value',row).textContent=r.value;one('lift',row).textContent=r.lift;
      api.setAttributes(one('lift',row),{'data-tone':r.tone});
      one('bar',row).style.transform='scaleX('+values[i]/max+')';
      all('col')[i].style.setProperty('--ui-xcc-size',.38+.62*(values[i]-min)/(max-min||1));
    });
    const caption=one('caption'),foot=one('foot');let action=one('action');
    if(selected<0){caption.textContent='Pick a winner';action?.remove();}
    else {
      caption.textContent=feedback?one('label',rows[selected]).textContent+' picked':letter(selected)+' · '+visitors[selected];
      action=action||api.insert(api.model.native.templates.action,foot);
      action.title=one('action-text',action).textContent='Ship '+letter(selected);
    }
  }
  function pick(i){selected=i;feedback=false;sync();enter(one('caption'));}
  return {
    mounted(){
      clearTimeout(reveal);metric='Conversion';selected=-1;open=false;feedback=false;sync();
      if(!api.quiet.matches) reveal=setTimeout(()=>{open=true;sync();},700);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;clearTimeout(reveal);
      if(b===one('toggle'))open=!open;
      else if(all('metric').includes(b)){metric=b.textContent;feedback=false;}
      else if(all('row').includes(b)){pick(all('row').indexOf(b));return true;}
      else if(b===one('action'))feedback=true;else return;
      sync();return true;
    },
    keydown(e){
      if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
      const choices=all('row').includes(e.target)?all('row'):all('metric');
      if(!choices.includes(e.target))return;
      e.preventDefault();const b=choices[(choices.indexOf(e.target)+(['ArrowRight','ArrowDown'].includes(e.key)?1:2))%choices.length];b.click();b.focus();return true;
    }
  };
}
