function installNative(api){
  const {one,all,radio,enter}=componentParts(api,'ui-mrc'),profiles=api.model.native.data,t=api.model.native.templates;
  const rates=[.0126,.0048,.0007,.0019],names=['Claude Opus 5.5','GPT-5.5','Gemini 3 Flash','Grok 5 Fast'];
  let draft,live,version,open,justDeployed,timer,previous;
  const price=state=>profiles[state.strategy].shares.reduce((sum,share,i)=>sum+rates[i]*share/100,0);
  const different=()=>JSON.stringify(draft)!==JSON.stringify(live);
  function close(){one('menu')?.remove();if(open!=null)api.setAttributes(all('pick-btn')[open],{'aria-expanded':'false'});open=null;}
  function draw(){
    const dirty=different(),profile=profiles[draft.strategy];
    radio(all('tab'),all('tab').find(b=>b.textContent===draft.strategy));
    one('price').querySelector('b').textContent='$'+price(draft).toFixed(4);
    const label=one('label');one('quiet',label)?.remove();one('delta',label)?.remove();
    if(dirty){const el=api.insert(t.delta,label),diff=(price(draft)/price(live)-1)*100;el.textContent=(diff<0?'−':'+')+Math.abs(Math.round(diff))+'% vs live';}
    else api.insert(t.quiet,label);
    all('share').forEach((el,i)=>{const strip=one('bar',el);strip.firstElementChild.style.width=profile.shares[i]+'%';strip.firstElementChild.style.transition='width 260ms ease';el.lastElementChild.textContent=profile.shares[i]+'%';});
    all('band').forEach((el,i)=>{if(profile.paths[i])el.setAttribute('d',profile.paths[i]);if(previous!==draft.strategy)enter(el);});previous=draft.strategy;
    const status=one('status');status.lastElementChild.textContent='Policy v'+version+' · '+(dirty?'Unsaved changes':justDeployed?'Deployed to chat-prod':'Live on chat-prod');
    status.firstElementChild.dataset.state=dirty?'dirty':'live';
    let revert=one('ghost');if(dirty&&!revert){revert=api.insert(t.revert,one('foot'));one('deploy').before(revert);}else if(!dirty)revert?.remove();
    const deploy=one('deploy');api.setAttributes(deploy,{'aria-disabled':String(!dirty)});deploy.textContent=justDeployed&&!dirty?'Deployed':'Deploy policy';
    api.setAttributes(one('switch'),{'aria-checked':String(draft.enabled)});
    one('rule').style.opacity=draft.enabled?'1':'.4';
    all('pick-btn').forEach((button,i)=>{
      const key=i?'to':'from',name=names[draft[key]];one('pick-name',button).textContent=name;
      const icon=all('logo',one('routes'))[draft[key]]?.querySelector('svg');const holder=one('pick-logo',button);if(icon&&holder){const clone=icon.cloneNode(true);clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));holder.replaceChildren(clone);}
      button.ariaLabel=(i?'Retry on: ':'If this model fails: ')+name;button.disabled=!draft.enabled;
    });
  }
  function menu(i){
    const was=open;close();if(was===i)return;open=i;
    const btn=all('pick-btn')[i],el=api.insert(t.menu,btn.parentNode),k=i?'to':'from';
    el.id='router-models';el.ariaLabel=i?'Retry on':'If this model fails';btn.setAttribute('aria-controls',el.id);
    api.setAttributes(btn,{'aria-expanded':'true'});one('menu-label',el).textContent=el.ariaLabel;
    all('item',el).forEach((item,j)=>{api.setAttributes(item,{'aria-checked':String(draft[k]===j)});});
    all('item',el)[draft[k]].focus();enter(el);
  }
  api.stage.addEventListener('pointerdown',e=>{if(open!=null&&!e.target.closest('[data-part~="ui-mrc__pick"]'))close();});
  return {
    mounted(){clearTimeout(timer);live={strategy:'Balanced',enabled:true,from:0,to:1};draft={...live};open=null;version=14;justDeployed=false;previous=null;draw();},
    click(e){const el=e.target.closest('button');if(!el)return;
      if(all('tab').includes(el)){draft.strategy=el.textContent;justDeployed=false;}
      else if(el===one('switch')){draft.enabled=!draft.enabled;close();justDeployed=false;}
      else if(all('pick-btn').includes(el)){menu(all('pick-btn').indexOf(el));return true;}
      else if(open!=null&&all('item').includes(el)){const k=open?'to':'from',other=open?'from':'to',id=all('item').indexOf(el);if(id===draft[other])draft[other]=draft[k];draft[k]=id;close();}
      else if(el===one('ghost')){draft={...live};close();justDeployed=false;}
      else if(el===one('deploy')&&different()){live={...draft};version++;justDeployed=true;clearTimeout(timer);timer=setTimeout(()=>{justDeployed=false;draw();},2600);}
      else return;draw();return true;
    },
    keydown(e){if(open==null)return;if(e.key==='Escape'){const b=all('pick-btn')[open];close();b.focus();}
      else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){const items=all('item'),i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowDown'?1:-1)+4)%4].focus();}
      else return;e.preventDefault();return true;}
  };
}
