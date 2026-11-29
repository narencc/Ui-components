function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-cwc');
  const base=[4200,12800,46100,108600,3900],limit=200000;
  const fmt=n=>n>=1000?(n/1000).toFixed(1).replace(/\.0$/,'')+'K':String(n);
  let amounts,colours,files,open,busy,saved,animation,timers,inspected,latestCaption,pinned,reveal;
  function caption(s){
    latestCaption=s;
    const row=all('part')[inspected];
    one('caption').textContent=row&&!busy?one('label',row).title+' · '+Math.round(100*amounts[inspected]/limit)+'% of the window':s;
  }
  function paint(previous=amounts,animate=true){
    cancelAnimationFrame(animation);
    const values=all('value'),sum=amounts.reduce((a,b)=>a+b,0),percentage=Math.round(100*sum/limit),began=performance.now();
    one('sr').textContent=fmt(sum)+' of 200K tokens used, '+percentage+' percent';
    function update(now){
      const f=animate&&!api.quiet.matches?Math.min(1,(now-began)/520):1;
      const v=amounts.map((n,i)=>Math.round(previous[i]+(n-previous[i])*(1-(1-f)**3)));
      v.forEach((n,i)=>{values[i].textContent=fmt(n);values[i].title=amounts[i].toLocaleString('en-US')+' tokens';});
      const total=v.reduce((a,b)=>a+b,0);one('big').textContent=fmt(inspected>=0?v[inspected]:total);one('pill').textContent=Math.round(total*100/limit)+'%';
      if(f<1)animation=requestAnimationFrame(update);
    }
    update(began);
    const cells=all('cell');let end=0,index=0;
    amounts.forEach((n,i)=>{
      end+=n;const stop=Math.round(end/limit*cells.length);
      for(;index<stop;index++){const cell=cells[index];cell.removeAttribute('data-free');cell.style.backgroundColor=colours[i];cell.style.opacity='1';}
    });
    for(;index<cells.length;index++){const cell=cells[index];cell.setAttribute('data-free','');cell.style.backgroundColor=colours[5];}
  }
  function fold(){
    const part=all('part')[2],main=one('main',part),body=all('fold',part).find(f=>!f.matches('[data-part*="--item"]'));
    api.setAttributes(main,{'aria-expanded':String(open)});api.setAttributes(body,{'data-open':open?'':null});
    body.inert=!open;body.style.gridTemplateRows=open?'1fr':'0fr';body.style.opacity=open?'1':'0';
    body.style.transition=api.quiet.matches?'none':'grid-template-rows 220ms ease';
  }
  function remove(button){
    const item=button.closest('[data-part$="__item"]'),name=one('item-label',item).textContent;
    if(!files.has(name))return;const previous=[...amounts];amounts[2]-=files.get(name);files.delete(name);
    const shell=item.closest('[data-part*="__fold--item"]')||item;
    shell.remove();if(!files.size)api.insert(['li',{p:'ui-cwc__empty'},'Nothing attached'],one('items'));
    paint(previous);caption(fmt(limit-amounts.reduce((a,b)=>a+b,0))+' free');
  }
  function compact(){
    if(busy||saved)return;
    busy=true;const b=one('compact');b.disabled=true;one('compact-text').textContent='Compacting…';caption('Compacting…');
    timers.push(setTimeout(()=>{
      busy=false;const prev=[...amounts];amounts[3]=Math.round(amounts[3]*.28);saved=prev[3]-amounts[3];paint(prev);
      api.setAttributes(b,{'aria-label':'Conversation is compacted','data-done':''});one('compact-text').textContent='Compacted';
      caption('Saved '+fmt(saved)+' tokens');enter(one('caption'));
    },1450));
  }
  function stopDemo(){clearTimeout(reveal);clearTimeout(timers[0]);}
  function inspect(i){
    if(i<0&&pinned>=0)i=pinned;
    if(i===inspected)return;
    inspected=i;paint(amounts,false);caption(latestCaption);
  }
  return {
    pointerover(e){inspect(all('part').findIndex(row=>row.contains(e.target)));},
    mounted(){
      (timers||[]).forEach(clearTimeout);cancelAnimationFrame(animation);timers=[];amounts=[...base];pinned=inspected=-1;latestCaption='24.4K left';open=false;busy=false;saved=0;
      files=new Map(all('item').map(li=>[one('item-label',li).textContent,parseFloat(one('item-value',li).textContent)*1000]));
      colours=all('swatch').map(el=>getComputedStyle(el).backgroundColor);
      colours[5]=getComputedStyle(all('cell').at(-1)).backgroundColor;
      api.stage.onpointerleave=()=>inspect(-1);
      clearTimeout(reveal);paint(amounts,false);fold();
      if(!api.quiet.matches) reveal=setTimeout(()=>{open=true;fold();},3200);
      timers.push(setTimeout(compact,6300));
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;stopDemo();
      if(b===one('action')){api.reset();stopDemo();return true;}
      if(b===one('compact')){pinned=3;inspect(3);compact();return true;}
      if(all('remove').includes(b)){remove(b);return true;}
      if(b===one('main',all('part')[2])){open=!open;fold();return true;}
    }
  };
}
