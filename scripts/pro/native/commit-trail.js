function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-cmtc'),tpl=api.model.native.templates;
  const branches={main:['version','invoice','rounding','tax'],'invoice-pdf':['pdf','fonts','route'],'tax-rates':['cache','vat']};
  let branch,arrivals,pending,expanded,timers,origin;
  function close(focus=false){
    one('menu')?.remove();api.setAttributes(one('branch'),{'aria-expanded':'false'});if(focus)one('branch').focus();
  }
  function menu(){
    if(one('menu')){close();return;}
    const el=api.insert(tpl.menu,one('switch'));api.setAttributes(one('branch'),{'aria-expanded':'true'});el.id=one('branch').getAttribute('aria-controls');
    all('option',el).forEach(b=>{
      const chosen=one('option-name',b).textContent===branch;api.setAttributes(b,{'aria-checked':String(chosen)});
      let tick=one('option-tick',b);
      if(!tick&&chosen){const original=one('option-tick',el);if(original)b.append(original.cloneNode(true));}
      if(tick)tick.style.visibility=chosen?'visible':'hidden';
    });enter(el);
  }
  function toggle(b,open){
    const panel=document.getElementById(b.getAttribute('aria-controls'));if(!panel)return;
    api.setAttributes(b,{'aria-expanded':String(open)});api.setAttributes(panel,{'data-open':open?'true':null,'inert':open?null:''});
    panel.style.gridTemplateRows=open?'1fr':'0fr';panel.style.maxHeight=open?'none':'0';panel.style.overflow='hidden';
    panel.style.transition=api.quiet.matches?'none':'grid-template-rows 200ms ease';panel.style.opacity=open?'1':'0';
    api.setAttributes(b.parentNode,{'data-expanded':open?'true':null});
  }
  function render(){
    const list=one('list');list.replaceChildren();list.ariaLabel='Commits – '+branch;
    const count=branch==='main'?9+arrivals.length:branches[branch].length;
    one('count').textContent=count+' commits';one('branch-name').textContent=branch;one('branch').ariaLabel='Switch branch: '+branch;
    const commits=branch==='main'?[...(pending?['pending']:[]),...arrivals,...branches.main]:branches[branch];
    commits.forEach((id,i)=>{
      const el=api.insert(tpl[id],list);el.style.setProperty('--ui-cmtc-i',i);
      if(id==='pending'){const arc=one('arc',el);if(arc&&!api.quiet.matches)arc.animate([{rotate:'0deg'},{rotate:'360deg'}],{duration:1050,iterations:Infinity});return;}
      [one('row',el),...all('subrow',el)].forEach((b,j)=>{
        const key=branch+'/'+id+'/'+j;b.dataset.commitKey=key;const defaultOpen=id==='invoice'&&j===0;
        toggle(b,expanded.has(key)?expanded.get(key):defaultOpen);
        const time=one('time',b)||b.querySelector('time');
        if(time){const minutes=parseInt(time.textContent);const panel=document.getElementById(b.getAttribute('aria-controls')),date=panel&&one('date',panel);
          if(date&&minutes){const when=new Date(origin-minutes*60000);date.textContent=when.toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});}}
      });
    });
  }
  function select(name){if(!(name in branches))return;branch=name;close(true);render();enter(one('list'));}
  function add(id){
    pending=false;arrivals.unshift(id);if(branch==='main'){render();enter(one('item'));one('sr',one('list').parentElement.parentElement).textContent='New commit';}
  }
  function outside(e){if(one('menu')&&!one('switch').contains(e.target))close();}
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);timers=[];branch='main';arrivals=[];expanded=new Map();pending=false;origin=Date.now();render();
      const schedule=(fn,ms)=>timers.push(setTimeout(fn,ms));
      [['webhooks',1500],['refunds',8500]].forEach(([id,ms])=>{
        schedule(()=>{pending=true;if(branch==='main')render();},ms);schedule(()=>add(id),ms+2800);
      });
      schedule(()=>{if(branch==='main'&&expanded.size===0)api.reset();},18500);
      document.addEventListener('pointerdown',outside);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b===one('branch'))menu();
      else if(all('option').includes(b))select(one('option-name',b).textContent);
      else if(b.dataset.commitKey){const on=b.getAttribute('aria-expanded')!=='true';expanded.set(b.dataset.commitKey,on);toggle(b,on);}
      else if(all('copy').includes(b)){
        const hash=one('hash',b.parentElement)?.textContent; if(hash)navigator.clipboard?.writeText(hash).catch(()=>{});
        b.ariaLabel='Copied';b.title='Copied';timers.push(setTimeout(()=>{b.ariaLabel=b.title='Copy hash';},1200));
      }else return;return true;
    },
    keydown(e){
      if(e.key==='Escape'&&one('menu')){close(true);return true;}
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      if(e.target===one('branch')&&!one('menu'))menu();
      const opts=one('menu')?all('option'):[...api.stage.querySelectorAll('[data-cmtc-row]')].filter(b=>!b.closest('[inert]'));
      if(!opts.length)return;const n=opts.indexOf(e.target);
      e.preventDefault();opts[e.key==='Home'?0:e.key==='End'?opts.length-1:(n+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length].focus();return true;
    }
  };
}
