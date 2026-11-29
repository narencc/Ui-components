function installNative(api){
  const {one,all,radio,enter}=componentParts(api,'ui-mdpc');
  const models=api.model.native.data;
  let chosen,active,open,thinking,web,effort;
  function paint(){
    const options=all('option'),model=models[chosen],name=model.name,trigger=one('trigger');
    options.forEach((o,i)=>api.setAttributes(o,{'aria-selected':String(i===chosen),'data-active':i===active?'':null,'data-lit':i===active?'':null}));
    one('list').setAttribute('aria-activedescendant',options[active].id);
    trigger.ariaLabel='Model: '+name;
    one('name',trigger).title=name;one('swap-item',trigger).textContent=name;
    const glyph=one('glyph',trigger),icon=one('glyph',options[chosen]);
    if(icon)glyph.replaceChildren(...[...icon.childNodes].map(n=>n.cloneNode(true)));
    all('toggle').forEach((b,i)=>api.setAttributes(b,{'aria-checked':String(i===0?thinking:web)}));
    api.setAttributes(one('fold'),{inert:thinking?null:'','data-open':thinking?'':null});
    one('fold').style.gridTemplateRows=thinking?'1fr':'0fr';
    radio(all('seg-btn'),all('seg-btn').find(b=>b.dataset.effort===effort));
    all('flag',trigger).forEach((f,i)=>f.style.display=(i===0?thinking:web)?'':'none');
    const announcement=model.estimates[thinking?effort:'normal'];
    one('sr').textContent=announcement;
    const estimate=announcement.match(/about ([\d.]+s) to the first token, (\$[\d.]+) per million tokens/);
    one('caption').textContent=estimate?'~'+estimate[1]+' first token · '+estimate[2]+' / M tokens':'Picks per message';
  }
  function reveal(on){
    open=on;active=chosen;const pop=one('pop'),trigger=one('trigger');
    api.setAttributes(trigger.parentElement,{'data-open':on?'':null});
    api.setAttributes(trigger,{'aria-expanded':String(on)});
    api.setAttributes(pop,{inert:on?null:''});
    Object.assign(pop.style,{visibility:on?'visible':'hidden',opacity:on?'1':'0',pointerEvents:on?'auto':'none'});
    if(on){paint();enter(pop);one('list').focus({preventScroll:true});}else trigger.focus({preventScroll:true});
  }
  function select(i){chosen=active=i;paint();reveal(false);}
  return {
    mounted(){
      chosen=all('option').findIndex(o=>o.getAttribute('aria-selected')==='true');active=chosen;effort='medium';thinking=false;web=false;open=false;
      document.addEventListener('pointerdown',e=>{if(open&&!one('pop').contains(e.target)&&!one('trigger').contains(e.target))reveal(false);});
    },
    click(e){
      if(e.target.closest('[data-part$="__trigger"]')){reveal(!open);return true;}
      const opt=e.target.closest('[role=option]');if(opt){select(all('option').indexOf(opt));return true;}
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.effort)effort=b.dataset.effort;
      else if(b===all('toggle')[0])thinking=!thinking;
      else if(b===all('toggle')[1])web=!web;else return;
      paint();return true;
    },
    keydown(e){
      if(!open&&e.target===one('trigger')&&e.key==='ArrowDown'){e.preventDefault();reveal(true);return true;}
      if(!open)return;
      if(e.key==='Escape'){e.preventDefault();reveal(false);return true;}
      if(e.target!==one('list'))return;
      const max=all('option').length-1;
      if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();active=e.key==='Home'?0:e.key==='End'?max:(active+(e.key==='ArrowDown'?1:-1)+max+1)%(max+1);paint();return true;}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();select(active);return true;}
    }
  };
}
