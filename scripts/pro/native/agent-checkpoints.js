function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-ackc'), t=api.model.native.templates;
  const ticks=[9,21,17,34,41,26,38,24,11], costs=[2,6,4,9,12,6,13,6,3];
  let log,head,attempt,timer,manual;
  const svg='http://www.w3.org/2000/svg';
  function drawRail(){
    const rail=one('rail'),height=log.length*30;
    rail.setAttribute('height',height);rail.style.height=height+'px';rail.replaceChildren();
    const xy=i=>[22+14*Math.min(log[i].lane,2),15+30*i];
    for(const [i,step] of log.entries()){
      const [x,y]=xy(i);
      if(step.parent>=0){
        const [px,py]=xy(step.parent),line=document.createElementNS(svg,'path');
        const curve=x===px?'V'+y:'C'+px+' '+(py+15)+' '+x+' '+(py+13)+' '+x+' '+(py+27)+'V'+y;
        line.setAttribute('d','M'+px+' '+py+curve);line.setAttribute('fill','none');line.setAttribute('stroke',step.live?'#6987ba':'#929399');
        line.setAttribute('stroke-width','1.4');rail.append(line);
      }
    }
    for(const [i,step] of log.entries()){
      const [x,y]=xy(i),dot=document.createElementNS(svg,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y);
      dot.setAttribute('r',i===head?'4.2':'3.5');dot.setAttribute('fill',!step.live?'#88898e':step.kind===5?'#e59463':'#6c91cb');rail.append(dot);
    }
  }
  function paint(){
    const active=new Set();for(let i=head;i>=0;i=log[i].parent)active.add(i);
    for(const [i,s] of log.entries()){
      const current=i===head;s.live=active.has(i);
      const status=s.stopped?'stopped':s.kind===5?'failed':s.running?'running':'done',node=s.node;
      api.setAttributes(node,{'data-status':status,'data-live':s.live?'':null,'data-head':current?'':null,'aria-current':current?'step':null,tabindex:current?'0':'-1'});
      node.ariaLabel=one('name',node).textContent+(current?', current':' – press Enter to rewind here');
      node.style.opacity=s.live?'1':'.55';
      let rewind=one('rewind',node);
      if(!current&&!rewind)rewind=api.insert(t.rewind,node);
      if(current)rewind?.remove();
      if(s.stopped&&!one('stopped',node))api.insert(t.stopped,one('meta',node));
    }
    const cost=log.reduce((sum,r)=>sum+costs[r.kind],0)/100;
    one('sum').textContent=log.length+' checkpoint'+(log.length===1?'':'s')+(attempt>1?' · '+attempt+' attempts':'')+' · $'+cost.toFixed(2);
    drawRail();
  }
  function append(kind,parent,newBranch){
    const node=api.insert(t['step'+kind],one('list')),previous=log.at(-1),elapsed=(previous?.seconds||0)+ticks[kind];
    if(previous)previous.running=false;
    one('stopped',node)?.remove();one('badge',node)?.remove();
    one('time',node).textContent=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
    const badge=one('attempt',node);if(badge)badge.remove();
    if(newBranch){const label=api.insert(t.attempt,node);label.textContent='Attempt '+attempt;one('name',node).after(label);}
    log.push({kind,parent,node,seconds:elapsed,lane:newBranch?(log[parent]?.lane||0)+1:log[parent]?.lane||0,running:true});
    head=log.length-1;paint();enter(node);
    clearTimeout(timer);timer=setTimeout(()=>{
      const step=log[head];step.running=false;paint();
      if(kind===5){timer=setTimeout(()=>branch(log.findLastIndex(s=>s.kind===3&&s.live),false),780);}
      else if(kind===8){if(!manual)timer=setTimeout(api.reset,4000);}
      else timer=setTimeout(()=>append(kind+1,head,false),300);
    },650);
  }
  function branch(index,user){
    if(index<0 || user&&index===head)return;
    clearTimeout(timer);manual=user||manual;
    if(log[head].running){log[head].running=false;log[head].stopped=true;}
    attempt++;append(6,index,true);
  }
  return {
    mounted(){
      clearTimeout(timer);manual=false;log=[];head=-1;attempt=1;
      for(const row of all('row'))row.remove();
      append(0,-1,false);
    },
    click(e){
      const b=e.target.closest('[data-part$="__rewind"]');if(!b)return;
      branch(log.findIndex(s=>s.node.contains(b)),true);return true;
    },
    keydown(e){
      const index=log.findIndex(s=>s.node.contains(e.target));if(index<0)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();branch(index,true);return true;}
      const next={ArrowUp:Math.max(0,index-1),ArrowDown:Math.min(log.length-1,index+1),Home:0,End:log.length-1}[e.key];
      if(next!==undefined){e.preventDefault();log[next].node.focus();return true;}
    }
  };
}
