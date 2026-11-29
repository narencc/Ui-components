function installNative(api) {
  const {one, all, radio, selector, enter}=componentParts(api,'ui-adlc');
  let rows,level,timer;
  function update(animate) {
    const levels=all('level'), lists=all('list'), counts=[0,0];
    radio(levels,levels[level]);
    for(const el of all('empty')) el.remove();
    for(const row of rows) {
      const pin=one('pin',row), locked=pin.getAttribute('aria-pressed')==='true';
      const asks=locked || level===0 || level===1 && !!one('risk',row);
      const list=lists[Number(asks)], moved=row.parentElement!==list;
      list.append(row); row.toggleAttribute('data-asks',asks); counts[Number(asks)]++;
      if(moved && animate) enter(row);
    }
    counts.forEach((n,i)=>{
      one('roll',all('group')[i]).textContent=n;
      if(!n){const li=document.createElement('li');li.textContent=i?'Nothing waits for your approval':'Every action waits for you'; li.dataset.part='ui-adlc__empty';lists[i].append(li);api.setAttributes(li,{});}
    });
    all('sr')[0].textContent=['Every action waits for your approval','Safe actions run, risky ones wait for you','Everything runs, except what you locked'][level];
    all('sr')[1].textContent=levels[level].textContent+': '+counts[0]+' on its own, '+counts[1]+' ask first';
  }
  return {
    mounted() {
      clearInterval(timer);rows=all('row'); level=1;
      if(!api.quiet.matches) timer=setInterval(()=>{level=(level+1)%3;update(true);},3500);
    },
    click(e) {
      const b=e.target.closest('button');if(!b)return;
      clearInterval(timer);
      if(b.matches(selector('level')))level=Number(b.dataset.level);
      else if(b.matches(selector('pin'))) {
        const locked=b.getAttribute('aria-pressed')!=='true', row=b.closest(selector('row')), name=one('label',row).textContent;
        api.setAttributes(b,{'aria-pressed':String(locked),'aria-label':locked?name+' always asks – unlock':'Always ask before: '+name,
          title:locked?'Always asks – click to follow the dial again':'Always ask, whatever the dial says'});
        row.toggleAttribute('data-locked',locked);
      }
      update(true);b.focus({preventScroll:true});return true;
    }
  };
}
