function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-cmpc');
  const {data:profiles,templates:t}=api.model.native;
  let agent,started,timer,before,hovered,finished,observer,emptyFates; 
  const fmt=n=>n>=1000?Number((n/1000).toFixed(n>=100000?0:1))+'k':String(Math.round(n));
  function layout(items,x,y,w,h){
    if(!items.length)return;
    if(items.length===1){
      const tile=items[0].node;
      Object.assign(tile.style,{position:'absolute',left:(x+2)+'px',top:(y+2)+'px',width:Math.max(0,w-4)+'px',height:Math.max(0,h-4)+'px',transform:'none',overflow:'hidden'});
      return;
    }
    const total=items.reduce((s,v)=>s+v.value,0);let n=1,weight=items[0].value;
    while(n<items.length-1&&Math.abs(total/2-weight-items[n].value)<Math.abs(total/2-weight))weight+=items[n++].value;
    const split=weight/total;
    if(w>=h){layout(items.slice(0,n),x,y,w*split,h);layout(items.slice(n),x+w*split,y,w*(1-split),h);}
    else {layout(items.slice(0,n),x,y,w,h*split);layout(items.slice(n),x,y+h*split,w,h*(1-split));}
  }
  function closeTip(){one('tip')?.remove();hovered=null;}
  function tip(node){
    if(!node||node===hovered)return;
    closeTip();hovered=node;const name=node.dataset.source,p=profiles[agent],item=p.tiles.find(v=>v.name===name);
    const popup=api.insert(t['tip'+name]??t.tip,one('area'));one('tip-name',popup).textContent=name;
    one('tip-meta',popup).textContent=(item?.label||'Free')+' · '+fmt(+node.dataset.value)+' tokens · '+Math.round(+node.dataset.value/p.limit*100)+'%';
    if(!t['tip'+name])one('tip-detail',popup).textContent=name==='Free'?'Available context window':name;
    const a=one('area').getBoundingClientRect(),r=node.getBoundingClientRect();
    Object.assign(popup.style,{position:'absolute',zIndex:8,left:Math.max(2,Math.min(a.width-popup.offsetWidth-2,r.left-a.left))+'px',top:Math.max(0,Math.min(a.height-popup.offsetHeight,r.top-a.top+r.height/2))+'px',pointerEvents:'none'});enter(popup);
  }
  function draw(){
    const profile=profiles[agent],now=(performance.now()-started)/1000,cut=profile.tiles.find(i=>i.name==='Summary').at;
    if(now>=cut&&!finished){
      finished=true;one('status')?.remove();const compare=api.insert(t.compare,one('bar'));one('sum').before(compare);
      const f=api.insert(t.fates,one('fates-row'));[...f.children].forEach((el,i)=>el.textContent=profile.fates[i]);one('fates-row').replaceChildren(f);enter(compare);
    }else if(!finished&&now>cut-1&&!one('status')){one('sum').before(api.insert(t.status,one('bar')));}
    const after=finished&&!before,items=[],area=one('area');let used=0;
    for(const item of profile.tiles){
      if(item.name==='Summary'?!after:now<item.at||(after&&!item.kept))continue;
      const factor=finished||!item.at?1:Math.min(1,Math.max(.01,(now-item.at)/.7));
      const growth=item.kind==='chat'&&!finished?Math.min(1,Math.max(.08,(now-item.at)/(cut-item.at))):1;
      const value=Math.max(1,Math.round(item.amount*factor*growth));items.push({...item,value});used+=value;
    }
    if(finished){
      const target=profile.fates[0].split(' → ')[before?0:1];
      if(target&&target.endsWith('k')){const total=parseFloat(target)*1000,adjust=total-used;
        const flexible=items.find(v=>v.name===(before?'Chat':'Summary'));if(before&&flexible&&flexible.value+adjust>0)flexible.value+=adjust;
        used=total;
      }
    }
    // The live map keeps source families in document order as new tiles join.
    const chatIndex=items.findIndex(item=>item.kind==='chat');
    if(chatIndex>=0){
      const [chat]=items.splice(chatIndex,1);
      const results=items.findIndex(item=>item.kind==='result');
      items.splice(results<0?items.length:results,0,chat);
    }
    items.push({name:'Free',kind:'free',label:'Free',value:Math.max(1,profile.limit-used)});
    const visible=new Set(items.map(i=>i.name));
    all('tile').forEach(node=>{if(!visible.has(node.dataset.source)){if(hovered===node)closeTip();node.remove();}});
    items.forEach(item=>{
      let node=all('tile').find(el=>el.dataset.source===item.name);
      if(!node){node=api.insert(t[item.kind]??t.tile,area);node.dataset.source=item.name;node.tabIndex=0;node.style.transition='left .3s, top .3s, width .3s, height .3s';}
      item.node=node;node.dataset.value=item.value;node.dataset.kind=item.kind;node.ariaLabel=item.name+', '+item.label+' – '+fmt(item.value)+' tokens';
      one('name',node).textContent=item.name;one('tokens',node).textContent=fmt(item.value)+(item.kind==='free'?'':' · '+item.label);
    });
    items.forEach((item,index)=>{if(area.children[index]!==item.node)area.insertBefore(item.node,area.children[index]||null);});
    layout(items,0,0,area.clientWidth,area.clientHeight);
    const sum=one('used');sum.textContent=fmt(used);sum.parentNode.replaceChildren(sum,' / '+fmt(profile.limit));one('pct').textContent=Math.round(used/profile.limit*100)+'%';
    one('compare')?.querySelectorAll('button').forEach(b=>b.ariaPressed=String(before===(b.textContent==='Before')));
  }
  function closeMenu(){one('menu')?.remove();one('agent').ariaExpanded='false';}
  function select(name){
    agent=name;before=finished=false;started=performance.now();closeMenu();closeTip();one('area').replaceChildren();one('compare')?.remove();one('status')?.remove();
    one('fates-row').replaceChildren(emptyFates.cloneNode(true));
    one('model').textContent=agent;one('limit').textContent=fmt(profiles[agent].limit);one('agent').title=agent;draw();
  }
  function menu(){
    const m=api.insert(t.menu,one('pick'));one('agent').ariaExpanded='true';all('option',m).forEach(b=>b.setAttribute('aria-checked',String(one('option-name',b).textContent===agent)));enter(m);
  }
  return {mounted(){clearInterval(timer);observer?.disconnect();emptyFates=one('fates-row').firstElementChild.cloneNode(true);select(Object.keys(profiles)[0]);timer=setInterval(draw,180);
    observer=new ResizeObserver(draw);observer.observe(one('area'));
    one('area').addEventListener('pointerleave',closeTip);api.stage.addEventListener('pointerdown',e=>{if(!e.target.closest(selector('pick')))closeMenu();});},
    click(e){const option=e.target.closest(selector('option')),tile=e.target.closest(selector('tile')),b=e.target.closest('button');
      if(option){select(one('option-name',option).textContent);one('agent').focus();}else if(b===one('agent')){if(one('menu'))closeMenu();else menu();}
      else if(b&&b.closest(selector('compare'))){before=b.textContent==='Before';closeTip();draw();}else if(tile)tip(tile);else return;return true;},
    pointerover(e){const node=e.target.closest(selector('tile'));if(node)tip(node);},
    keydown(e){if(e.key==='Escape'){closeTip();closeMenu();return true;}const choices=all('option');if(choices.length&&['ArrowDown','ArrowUp'].includes(e.key)){choices[(choices.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length].focus();e.preventDefault();return true;}
      if(e.target.closest(selector('tile'))&&['Enter',' '].includes(e.key)){tip(e.target.closest(selector('tile')));e.preventDefault();return true;}}
  };
}
