function installSchedule(api){
  const {stage,model,quiet,setAttributes}=api;
  const one=(name,root=stage)=>root.querySelector('[data-part~="ui-srn__'+name+'"]');
  const all=(name,root=stage)=>[...root.querySelectorAll('[data-part~="ui-srn__'+name+'"]')];
  const tiles=()=>[...stage.querySelectorAll('[data-card],[data-chip]')];
  const cells=()=>[...stage.querySelectorAll('[data-cell]:not([data-past=true])')].sort((a,b)=>a.dataset.cell-b.dataset.cell);
  const baseId=tile=>(tile.dataset.card||tile.dataset.chip).split('@')[0];
  const size=tile=>parseFloat(one('tag',tile).textContent)||0;
  const load=cell=>all('tile',cell).reduce((sum,t)=>sum+size(t),0);
  const cellName=cell=>all('day')[Math.floor(Number(cell.dataset.cell)/3)].textContent+' · '+all('time')[Number(cell.dataset.cell)%3].textContent;
  let picked,target,info,opened,filter,auto,clock,ghost;
  function announce(text){one('sr').textContent=text;}
  function close(){
    info?.remove();info=null;
    if(opened){setAttributes(opened,{'aria-expanded':'false','data-open':null});opened=null;}
  }
  function inspect(tile){
    if(tile===opened){close();return;}
    close();opened=tile;setAttributes(tile,{'aria-expanded':'true','data-open':'true'});
    const record=model.schedule[baseId(tile)],cell=tile.closest('[data-cell]');if(!record)return;
    info=document.createElement('div');info.setAttribute('role','dialog');info.ariaLabel=record.title;
    info.style.cssText='position:fixed;z-index:8;width:min(264px,94vw);padding:12px;border:1px solid #8884;border-radius:9px;background:Canvas;color:CanvasText;box-shadow:0 4px 16px #0002;font:12px/1.45 Inter,system-ui';
    info.style.colorScheme=document.documentElement.classList.contains('dark')?'dark':'light';
    const heading=document.createElement('strong'),desc=document.createElement('p'),details=document.createElement('dl'),hint=document.createElement('small');
    heading.textContent=record.title;desc.textContent=record.desc;desc.style.cssText='margin:5px 0 10px;opacity:.75';
    details.style.cssText='display:grid;grid-template-columns:1fr 1.4fr;gap:5px;margin:0 0 8px';
    for(const [key,value] of Object.entries(record.rows)){
      const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.style.cssText='margin:0;text-align:right';dd.textContent=key==='Session'&&cell?cellName(cell):value;details.append(dt,dd);
    }
    hint.textContent=cell&&record.rows.Session==='Not scheduled yet'?'Drag to move it to another session':record.hint;info.append(heading,desc,details,hint);stage.append(info);
    const box=tile.getBoundingClientRect();info.style.left=Math.max(4,Math.min(innerWidth-info.offsetWidth-4,box.left))+'px';
    info.style.top=Math.max(4,Math.min(innerHeight-info.offsetHeight-4,box.bottom+4))+'px';
    if(!quiet.matches)info.animate([{opacity:0,translate:'0 -3px'},{opacity:1,translate:'0 0'}],{duration:150});
  }
  function highlight(agent){
    filter=agent;
    all('agent').forEach(b=>setAttributes(b,{'aria-pressed':String(b.ariaLabel===filter)}));
    for(const tile of tiles()){
      const dim=!!filter&&model.schedule[baseId(tile)]?.rows.Agent!==filter;
      setAttributes(tile,{'data-dim':dim?'true':null});tile.style.opacity=dim?'.33':'';
    }
  }
  function refresh(){
    for(const cell of cells()){
      const used=load(cell);cell.title=used+'% of the session limit booked';
      const bar=one('use',cell)?.querySelector('i');if(bar)bar.style.width=Math.min(100,used)+'%';
    }
    const remaining = stage.querySelectorAll('[data-card]').length;
    const count=one('count');if(count)count.textContent=remaining;
    const empty=one('empty');
    if (empty) { empty.style.opacity=remaining?'0':'1'; empty.ariaHidden=String(remaining>0); }
    highlight(filter);
  }
  function choose(cell){
    if(!cells().includes(cell))return;
    target?.removeAttribute('data-local-target');target=cell;cell.setAttribute('data-local-target','');announce(cellName(cell)+' – room to drop');
  }
  function release(){picked?.removeAttribute('aria-grabbed');target?.removeAttribute('data-local-target');picked=target=null;}
  function pick(tile){
    if(tile?.dataset.movable!=='true')return false;
    close();picked=tile;tile.setAttribute('aria-grabbed','true');choose(tile.closest('[data-cell]')||cells()[0]);return true;
  }
  function book(tile,first,focus){
    const from=tile.closest('[data-cell]');if(first===from)return false;
    let remaining=size(tile);const slots=[];
    for(const cell of cells().filter(c=>+c.dataset.cell>=+first.dataset.cell)){
      const room=100-load(cell)+(cell===from?size(tile):0);
      if(room<=0)continue;const amount=Math.min(remaining,room);slots.push({cell,amount});remaining-=amount;if(!remaining)break;
    }
    if(remaining||!slots.length||slots[0].cell!==first){announce('Not enough room in this session');return false;}
    const id=baseId(tile),sample=stage.querySelector('[data-chip]'),rect=tile.getBoundingClientRect(),card=tile.hasAttribute('data-card');
    (card?tile.closest('li'):tile).remove();
    slots.forEach(({cell,amount},i)=>{
      const chip=document.createElement('li');chip.className=sample?.className||tile.className;
      chip.dataset.part='ui-srn__tile ui-srn__chip';chip.dataset.chip=!card&&slots.length===1?tile.dataset.chip:id+'@'+cell.dataset.cell;
      chip.dataset.movable='true';chip.tabIndex=0;chip.draggable=true;chip.setAttribute('role','button');chip.setAttribute('aria-expanded','false');
      chip.append(...[...tile.childNodes].map(n=>n.cloneNode(true)));one('tag',chip).textContent=amount+'%';cell.querySelector('ul').append(chip);
      if(!quiet.matches){const dest=chip.getBoundingClientRect();chip.animate([{translate:(rect.left-dest.left)+'px '+(rect.top-dest.top)+'px'},{translate:'0 0'}],{duration:240,easing:'ease-out'});}
      if(focus&&!i)chip.focus({preventScroll:true});
    });
    refresh();announce('Moved to '+cellName(first));return true;
  }
  function drop(){if(picked&&target)book(picked,target,true);release();}
  function mode(on){
    auto=on;clearInterval(clock);
    for(const radio of stage.querySelectorAll('[data-mode][role=radio]'))setAttributes(radio,{'aria-checked':String((radio.dataset.mode==='auto')===on),tabindex:(radio.dataset.mode==='auto')===on?'0':'-1'});
    if(on)clock=setInterval(()=>{
      if(picked||opened)return;
      const tile=stage.querySelector('[data-card]');if(!tile){clearInterval(clock);return;}
      const first=cells().find(c=>load(c)<100);if(first)book(tile,first,false);
    },1950);
  }
  return {
    mounted(){
      api.pause();release();close();filter=null;ghost=false;
      // Compact previews can start partway through auto-scheduling. Restore moved jobs to their queue slots.
      const available=stage.querySelector('[data-card][data-movable=true]');
      for (const slot of all('slot')) {
        if(slot.dataset.gone!=='true')continue;
        const tile=slot.querySelector('[data-card]');
        for (const chip of stage.querySelectorAll('[data-chip^="'+tile.dataset.card+'#"]'))chip.remove();
        slot.removeAttribute('data-gone');slot.className=available.parentElement.className;
        tile.className=available.className;tile.tabIndex=0;tile.dataset.movable='true';
      }
      refresh();
      for(const tile of tiles())tile.draggable=tile.dataset.movable==='true';
      mode(true);
      stage.ondragstart=e=>{if(pick(e.target.closest('[data-movable=true]')))e.dataTransfer.setData('text/plain',baseId(picked));};
      stage.ondragover=e=>{if(picked){e.preventDefault();choose(e.target.closest('[data-cell]'));}};
      stage.ondrop=e=>{if(picked){e.preventDefault();choose(e.target.closest('[data-cell]'));drop();}};stage.ondragend=release;
      document.addEventListener('pointerdown',e=>{if(info&&!info.contains(e.target)&&!opened.contains(e.target))close();});
    },
    click(e){
      if(ghost){ghost=false;return true;}
      const b=e.target.closest('button'),tile=e.target.closest('[data-card],[data-chip]');
      if(tile){inspect(tile);return true;}
      if(b?.dataset.mode){mode(b.dataset.mode==='auto');return true;}
      if(b&&all('agent').includes(b)){highlight(filter===b.ariaLabel?null:b.ariaLabel);return true;}
    },
    keydown(e){
      const tile=e.target.closest('[data-card],[data-chip]');
      if(!picked&&e.key===' '&&tile){e.preventDefault();return pick(tile);}
      if(!picked&&e.key==='Enter'&&tile){e.preventDefault();inspect(tile);return true;}
      if(e.key==='Escape'){if(picked||info){e.preventDefault();release();close();return true;}return;}
      if(!picked)return;
      if(e.key===' '||e.key==='Enter'){e.preventDefault();drop();return true;}
      const delta={ArrowLeft:-3,ArrowRight:3,ArrowUp:-1,ArrowDown:1}[e.key];
      if(delta){e.preventDefault();const i=+target.dataset.cell+delta;choose(cells().find(c=>+c.dataset.cell===i));return true;}
    },
    pointerdown(e){
      const tile=e.target.closest('[data-movable=true]');if(e.pointerType!=='touch'||!tile)return;
      const x=e.clientX,y=e.clientY;
      function move(ev){if(!picked&&Math.hypot(ev.clientX-x,ev.clientY-y)>8)pick(tile);if(picked)choose(document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-cell]'));}
      function end(){window.removeEventListener('pointermove',move);if(picked){drop();ghost=true;}}
      window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true});
    }
  };
}
