function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-cac');
  let active,opener,timers,copyTimer,manual;
  const label=id=>one('chip-name',all('chip').find(chip=>chip.dataset.source===id)).textContent;
  function caption(text){one('swap').textContent=text;}
  function highlight(id,origin){
    for(const marker of all('marker'))api.setAttributes(marker,{'data-lit':marker===origin || (!origin && marker.dataset.source===id)?'':null});
    for(const segment of all('seg')){
      const hit=origin?.closest('[data-part$="__seg"]')===segment || (!origin && id && [...segment.querySelectorAll('[data-source]')].some(n=>n.dataset.source===id));
      api.setAttributes(segment,{'data-hl':hit?'':null,'data-dim':id&&!hit?'':null});
    }
    for(const chip of all('chip'))api.setAttributes(chip,{'data-lit':id===chip.dataset.source?'':null,'data-dim':id&&id!==chip.dataset.source?'':null});
  }
  function show(id,origin){
    active=id;clearTimeout(copyTimer);
    const fold=one('fold'),clip=one('clip');
    for(const button of api.stage.querySelectorAll('button[data-source]'))api.setAttributes(button,{'aria-expanded':String(!!id&&id===button.dataset.source)});
    api.setAttributes(fold,{inert:id?null:'','data-open':id?'':null,'aria-label':id?'Source '+label(id):'Source'});
    fold.style.transition=api.quiet.matches?'none':'grid-template-rows 240ms ease';
    fold.style.gridTemplateRows=id?'1fr':'0fr';
    clip.replaceChildren();highlight(id,origin);
    if(id){
      opener=origin;
      const view=api.insert(api.model.native.templates[id],clip),dest=one('pv-domain',view).title;
      if(/^https:\/\//.test(dest))view.querySelector('a').href=dest;
      caption('Quote from '+label(id));enter(view);
    }else caption('5 of 6 sentences backed by a source');
  }
  function intervene(){manual=true;timers.forEach(clearTimeout);}
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);clearTimeout(copyTimer);timers=[];manual=false;active=null;
      const root=api.stage.firstElementChild;
      if(!api.quiet.matches){
        const demo=(delay,fn)=>timers.push(setTimeout(()=>{if(root.isConnected&&!manual)fn();},delay));
        demo(700,()=>highlight('caching',all('marker')[0]));
        demo(1900,()=>highlight(null));
        demo(3800,()=>show('prompts',all('chip')[1]));
        demo(7800,()=>show(null));
      }
    },
    pointerover(e){const b=e.target.closest('button[data-source]');if(b){intervene();highlight(b.dataset.source,b);caption(label(b.dataset.source)+' · '+b.ariaLabel.split(' – ').at(-1));}},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      intervene();
      if(b.dataset.source){show(active===b.dataset.source?null:b.dataset.source,b);return true;}
      if(b===one('close')){show(null);opener?.focus();return true;}
      if(b===one('action')){if(active)caption('Quote from '+label(active));return true;}
      if(b.getAttribute('aria-label')==='Copy quote'){
        navigator.clipboard?.writeText(one('quote').textContent).catch(()=>{});
        one('btn-text').textContent='Copied';caption('Quote copied');
        clearTimeout(copyTimer);copyTimer=setTimeout(()=>{if(active){one('btn-text').textContent='Copy quote';caption('Quote from '+label(active));}},1500);
        return true;
      }
    },
    keydown(e){if(e.key==='Escape'&&active){intervene();show(null);opener?.focus();return true;}}
  };
}
