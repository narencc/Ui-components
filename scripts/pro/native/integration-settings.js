function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-isc');
  let saved,zone,menu,menuTrigger,key,visible,panel,generator,timer;
  const site=()=>api.stage.querySelector('input[placeholder="yourstore.com"]');
  function clean(){return site().value.trim().replace(/^https?:\/\//i,'').replace(/\/$/,'');}
  function values(){return {domain:clean(),zone,enabled:one('switch').getAttribute('aria-checked')==='true',key};}
  function update(){
    const current=values(),valid=/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(current.domain);
    api.setAttributes(site(),{'aria-invalid':String(!valid)});
    one('hint').textContent=valid?"Your store's primary domain from Settings › Domains":"That doesn't look like a domain – try something like yourstore.com";
    const dirty=Object.keys(current).some(k=>current[k]!==saved[k]), section=one('save');
    api.setAttributes(section,{'data-open':dirty?'true':null,inert:dirty?null:''});
    section.style.gridTemplateRows=dirty?'1fr':'0fr';section.style.opacity=dirty?'1':'0';
    const save=all('btn').find(b=>b.textContent.trim()==='Save');if(save)save.disabled=!valid;
  }
  function closeMenu(focus=false){
    menu?.remove();menu=null;
    api.setAttributes(menuTrigger,{'aria-expanded':'false'});if(focus)menuTrigger.focus();
  }
  function openMenu(){
    menu=api.insert(api.model.native.templates.menu,one('zone'));menu.style.cssText+=';visibility:visible;opacity:1;pointer-events:auto;z-index:5';
    api.setAttributes(menuTrigger,{'aria-expanded':'true'});
    for(const option of all('option',menu))api.setAttributes(option,{'aria-selected':String(option.textContent===zone)});
    menu.querySelector('input').focus();enter(menu);
  }
  function setEnabled(enable){
    api.setAttributes(one('switch'),{'aria-checked':String(enable)});
    api.setAttributes(one('fold'),{'data-open':enable?'true':null,inert:enable?null:''});
    one('fold').style.gridTemplateRows=enable?'1fr':'0fr';
  }
  function renderKey(){
    panel?.remove();panel=null;generator.style.display=key?'none':'';
    generator.disabled=false;generator.querySelector('span').textContent='Generate a new API key';
    if(!key)return;
    panel=document.createElement('div');panel.style.cssText='display:flex;align-items:center;gap:6px;font:inherit;font-size:12px;min-width:0';
    const code=document.createElement('code');code.style.cssText='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    code.textContent=visible?key:'•'.repeat(24);panel.append(code);
    for(const [action,text] of [['visibility',visible?'Hide key':'Show key'],['copy','Copy key'],['rotate','Regenerate']]){
      const b=document.createElement('button');b.type='button';b.dataset.keyAction=action;b.ariaLabel=text;b.textContent=text;b.style.cssText='font:inherit;color:inherit;background:transparent;border:0;cursor:pointer';panel.append(b);
    }
    generator.after(panel);enter(panel);
  }
  function generate(){
    clearTimeout(timer);panel?.remove();panel=null;generator.style.display='';generator.disabled=true;generator.querySelector('span').textContent='Generating…';
    timer=setTimeout(()=>{
      const bytes=crypto.getRandomValues(new Uint8Array(16));
      key='sk_live_'+[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');visible=true;renderKey();update();
    },750);
  }
  return {
    mounted(){key='';visible=false;generator=one('generate');menuTrigger=one('zone-btn');zone=one('zone-value').textContent;saved=values();
      document.addEventListener('pointerdown',e=>{if(menu&&!one('zone').contains(e.target))closeMenu();});},
    input(e){
      if(e.target===site()){update();return;}
      if(menu&&e.target.matches('input')){
        const q=e.target.value.trim().toLowerCase();for(const option of all('option',menu))option.style.display=option.textContent.toLowerCase().includes(q)?'':'none';
      }
    },
    click(e){
      const b=e.target.closest('button,[role=option]');if(!b)return;
      if(b===one('switch')){setEnabled(b.getAttribute('aria-checked')!=='true');if(menu)closeMenu();}
      else if(b===menuTrigger){if(menu)closeMenu();else openMenu();}
      else if(menu&&all('option',menu).includes(b)){zone=b.textContent;one('zone-value').textContent=zone;closeMenu(true);}
      else if(b===generator||b.dataset.keyAction==='rotate')generate();
      else if(b.dataset.keyAction==='visibility'){visible=!visible;renderKey();}
      else if(b.dataset.keyAction==='copy'){navigator.clipboard?.writeText(key).catch(()=>{});b.textContent='Copied';}
      else if(b.textContent.trim()==='Discard'){
        clearTimeout(timer);site().value=saved.domain;zone=saved.zone;key=saved.key;setEnabled(saved.enabled);one('zone-value').textContent=zone;renderKey();if(menu)closeMenu();
      }else if(b.textContent.trim()==='Save'){site().value=clean();saved=values();}
      update();return true;
    },
    keydown(e){if(!menu)return;const opts=all('option',menu).filter(o=>o.style.display!=='none');
      if(e.key==='Escape'){e.preventDefault();closeMenu(true);return true;}
      if(['ArrowUp','ArrowDown'].includes(e.key)&&opts.length){e.preventDefault();const i=opts.indexOf(e.target);opts[(i+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length].focus();return true;}
      if(e.key==='Enter'&&e.target.matches('input')&&opts.length){e.preventDefault();opts[0].click();return true;}
    }
  };
}
