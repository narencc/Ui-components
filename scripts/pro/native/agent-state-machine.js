function installNative(api){
  const parts=componentParts(api,'ui-asmc'),{one,all,enter}=parts,dialog=diagramDialog(api,parts),t=api.model.native.templates;
  const itinerary=[
    ['recall',1900,6],['found notes',1620,4],['needs data',1450,7],['tool result',1540,4],['not enough',1610,3],
    ['too big alone',1470,6],['Scout reported',1900,13],['not enough',1600,2],['needs approval',1460,6],
    ['approved',3370,41],['timeout, retry',1450,4],['tool result',1530,4],['code changed',1650,2],
    ['failing',1800,13],['patched',1750,9],['all green',1640,13],['sent',2200,12]
  ];
  let names,edges,current,visits,seconds,moves,used,timer,pinned;
  function stats(panel,values){
    const boxes=one('card-stats',panel)?.querySelectorAll('dd')||[];values.forEach((text,i)=>{if(boxes[i])boxes[i].textContent=text;});
  }
  function details(){
    const panel=dialog.element;if(!panel||!pinned)return;
    const state=names.indexOf(pinned),edge=edges.find(e=>e.name===pinned);
    if(state>=0){
      stats(panel,[visits[state]?seconds[state]+'s':'–',visits[state]?visits[state]+'×':'Not entered']);
      all('card-trigger',panel).forEach(label=>{const n=one('card-n',label.parentElement);if(n)n.textContent=(used.get(label.textContent)||0)+'×';});
      const actions=one('card-actions',panel);
      if(pinned==='Waiting for you'&&current===state&&!actions)api.insert(t.actions,panel);
      if(actions&&state!==current)actions.remove();
    }else if(edge)stats(panel,[used.get(pinned)?used.get(pinned)+'×':'Never']);
    dialog.position();
  }
  function paint(lastEdge){
    const currentName=names[current];one('moves').textContent=moves+' transition'+(moves===1?'':'s');
    const badge=one('state-badge'),state=currentName==='Waiting for you'?'waiting':currentName==='Fixing error'?'error':currentName==='Done'?'done':'active';
    api.setAttributes(badge,{'data-state':state});badge.textContent=state==='waiting'?'Waiting for you':state==='done'?'Done':state==='error'?'Fixing error':'Running · '+currentName;
    all('state').forEach((b,i)=>{
      const seen=visits[i]>0,now=i===current;
      api.setAttributes(b,{'data-now':now?'':null,'data-seen':seen?'':null});
      one('state-meta',b).textContent=seen?seconds[i]+'s · '+visits[i]+'×':'Not reached';
      b.ariaLabel=names[i]+(now?' – current state':'')+(seen?', entered '+visits[i]+' time'+(visits[i]===1?'':'s')+', '+seconds[i]+'s':', not reached yet');
    });
    all('count').forEach((b,i)=>{
      const edge=edges[i],count=used.get(edge.name)||0;
      api.setAttributes(b,{'data-never':count?null:'','data-active':edge.name===lastEdge?'':null});
      one('count-n',b).textContent=count+'×';
      b.ariaLabel=edge.name+': '+edge.from+' to '+edge.to+', '+(count?count+' time'+(count===1?'':'s'):'never');
      const g=all('edge')[i];if(g){api.setAttributes(g,{'data-state':edge.name===lastEdge?'active':count?'done':'idle'});if(edge.name===lastEdge&&!api.quiet.matches)g.animate([{opacity:.35},{opacity:1}],{duration:550});}
    });
    details();
  }
  function advance(){
    if(moves===itinerary.length){api.reset();return;}
    const [name,,time]=itinerary[moves],edge=edges.find(e=>e.name===name);
    used.set(name,(used.get(name)||0)+1);seconds[current]=Math.max(seconds[current],time);
    current=names.indexOf(edge.to);visits[current]++;moves++;
    const planned=itinerary[moves]?.[2]||0;seconds[current]+=planned;
    paint(name);timer=setTimeout(advance,itinerary[moves]?.[1]||4000);
  }
  function select(button,key){pinned=key;const el=dialog.open(button,t[key]);if(el)details();else pinned=null;}
  return {
    mounted(){
      // The state palette also contains coordinates for other diagram nodes.
      for (const part of ['state', 'count']) for (const node of all(part)) {
        const position=getComputedStyle(node);
        if(position.position==='absolute'){node.style.left=position.left;node.style.top=position.top;}
      }
      clearTimeout(timer);dialog.close();pinned=null;names=all('state').map(b=>one('state-name',b).textContent);
      edges=all('count').map(b=>{
        const label=b.ariaLabel,split=label.indexOf(': '),route=label.slice(split+2,label.lastIndexOf(', ')).split(' to ');
        return {name:label.slice(0,split),from:route[0],to:route[1]};
      });
      moves=current=0;visits=names.map((_,i)=>i===0?1:0);seconds=names.map((_,i)=>i===0?2:0);used=new Map();paint();timer=setTimeout(advance,itinerary[0][1]);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('btn').includes(b)&&current===names.indexOf('Waiting for you')){
        clearTimeout(timer);dialog.close();pinned=null;if(b.textContent==='Reject')api.reset();else advance();return true;
      }
      if(all('state').includes(b))select(b,names[all('state').indexOf(b)]);
      else if(all('count').includes(b))select(b,edges[all('count').indexOf(b)].name);
      else if(all('tile').includes(b)){const state=b.closest('[data-part~="ui-asmc__state"]');if(state)select(state,one('state-name',state).textContent);}
      else return;return true;
    }
  };
}
