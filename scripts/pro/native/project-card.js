function installNative(api){
  const {one,all,selector,radio}=componentParts(api,'ui-pcc');
  let member=null;
  const done=t=>t.getAttribute('aria-checked')==='true';
  const statusOpen=()=>one('status').getAttribute('aria-expanded')==='true';
  function fold(el,open){
    api.setAttributes(el,{inert:open?null:'','data-open':open?'':null});
    el.style.gridTemplateRows=open?'1fr':'0fr';el.style.opacity=open?'1':'0';el.style.overflow='hidden';
  }
  function toggleStatus(open){
    api.setAttributes(one('status'),{'aria-expanded':String(open)});fold(one('fold--status'),open);
  }
  function progress(){
    const tasks=all('task'),n=tasks.filter(done).length;
    one('num').textContent=n;
    all('seg').forEach((s,i)=>api.setAttributes(s,{'data-done':i<n?'':null}));
    one('toggle').ariaLabel=one('name').textContent+': '+n+' of '+tasks.length+' done, '+one('status-text').textContent+', due Oct 24';
    const label=member?one('avatar',member).textContent:null;
    const subset=tasks.filter(t=>!label||one('avatar',t).textContent===label);
    for(const t of tasks)api.setAttributes(t,{'data-dim':subset.includes(t)?null:''});
    one('caption').textContent=member?member.title+' · '+subset.filter(done).length+' of '+subset.length+' done':(n===tasks.length?'All done':(tasks.length-n)+' left');
  }
  return {
    mounted(){if(one('toggle').getAttribute('aria-expanded')==='false')one('toggle').click();},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b===one('toggle')){
        const open=b.getAttribute('aria-expanded')!=='true';api.setAttributes(b,{'aria-expanded':String(open)});
        api.setAttributes(one('card').parentElement,{'data-open':open?'':null});
        for(const control of [one('status'),...all('member')]){
          control.tabIndex=open?0:-1;control.style.pointerEvents=open?'auto':'none';if(open){control.style.position='relative';control.style.zIndex='2';}
        }
        for(const section of all('fold').filter(el=>el!==one('fold--status')))fold(section,open);
        if(!open)toggleStatus(false);
      }else if(b===one('status'))toggleStatus(!statusOpen());
      else if(b.matches(selector('option'))){
        radio(all('option'),b);one('status-text').textContent=b.title;one('status').title=b.title;
        api.setAttributes(one('status'),{'data-tone':b.dataset.tone});toggleStatus(false);progress();one('status').focus();
      }else if(b.matches(selector('task'))){api.setAttributes(b,{'aria-checked':String(!done(b))});progress();}
      else if(b.matches(selector('member'))){
        member=member===b?null:b;for(const person of all('member'))api.setAttributes(person,{'aria-pressed':String(person===member)});progress();
      }
      return true;
    },
    keydown(e){if(e.key==='Escape'&&statusOpen()){toggleStatus(false);one('status').focus();return true;}}
  };
}
