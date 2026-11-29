// Recompute the longest path when a span's duration changes.
function installCriticalPath({stage,pause,reset,setAttributes}) {
  let graph,active;
  const part=s=>'[data-part~="ui-crpc__'+s+'"]';
  function read(){
    const plot=stage.querySelector(part('plot')),origin=plot.getBoundingClientRect();
    const nodes=[...plot.querySelectorAll(part('span'))].map(el=>{
      const box=el.getBoundingClientRect(),description=el.ariaLabel||'';
      const seconds=Number(description.match(/, ([\d.]+) s,/)?.[1]);
      return {el,x:box.left-origin.left,y:box.top-origin.top,w:box.width,h:box.height,description,seconds,extra:0,shift:0,parents:[]};
    });
    const scales=nodes.filter(n=>n.seconds>0).map(n=>n.w/n.seconds).sort((a,b)=>a-b);
    const scale=scales[Math.floor(scales.length/2)]||4;
    const edges=[];
    for(const el of plot.querySelectorAll(part('edge'))){
      const line=el.querySelector('path');if(!line?.getTotalLength())continue;
      const length=line.getTotalLength(),a=line.getPointAtLength(0),b=line.getPointAtLength(length);
      const nearest=(pt,end,exclude)=>nodes.filter(n=>n!==exclude).reduce((best,n)=>{
        const dx=Math.abs(n.x+(end?n.w:0)-pt.x),dy=Math.abs(n.y+n.h/2-pt.y);
        return dx+dy*1.5<best.dist?{dist:dx+dy*1.5,n}:best;
      },{dist:Infinity,n:null}).n;
      const parent=nearest(a,true),child=nearest(b,false,parent);
      if(!parent||!child||child.x<=parent.x)continue;
      child.parents.push(parent);edges.push({el,line,parent,child});
    }
    return {plot,nodes,scale,edges,end:Math.max(...nodes.map(n=>n.x+n.w))};
  }
  function update(n,extra){
    n.extra=Math.max(5-n.w,Math.min(graph.plot.clientWidth-n.x-n.w,extra));
    for(const node of [...graph.nodes].sort((a,b)=>a.x-b.x)){
      // Preserve measured slack between predecessors and this span.
      const original=Math.max(...node.parents.map(p=>p.x+p.w));
      const current=Math.max(...node.parents.map(p=>p.x+p.w+p.shift+p.extra));
      node.shift=node.parents.length?current-original:0;
      node.el.style.translate=node.shift+'px 0';node.el.style.width=node.w+node.extra+'px';
      const time=Math.max(.1,node.seconds+node.extra/graph.scale);
      const duration=time.toFixed(1)+' s'+(node.extra?', was '+node.seconds+' s':'');
      node.el.setAttribute('aria-label',node.description.replace(/, [\d.]+ s,/,', '+duration+','));
    }
    for(const edge of graph.edges){
      const p=edge.parent,c=edge.child,x=p.x+p.w+p.shift+p.extra,y=p.y+p.h/2,to=c.x+c.shift,ty=c.y+c.h/2;
      const mid=(x+to)/2;edge.line.setAttribute('d',`M${x} ${y}H${mid}V${ty}H${to}`);
      const arrow=edge.el.querySelector(part('head-tip'));if(arrow)arrow.setAttribute('d',`M${to-4} ${ty-3}L${to} ${ty}L${to-4} ${ty+3}Z`);
    }
    const end=Math.max(...graph.nodes.map(node=>node.x+node.w+node.shift+node.extra)),delta=(end-graph.end)/graph.scale;
    const marker=stage.querySelector(part('end'));if(marker)marker.style.transform='translateX('+end+'px)';
    stage.querySelector(part('reset')).disabled=!graph.nodes.some(node=>Math.abs(node.extra)>.01);
    const result=stage.querySelector(part('pill'));
    if(result){result.textContent=Math.abs(delta)<.2?'Run ends at the same time':'Run ends '+Math.abs(delta).toFixed(1)+'s '+(delta>0?'later':'earlier');result.setAttribute('aria-hidden','false')}
    const hint=stage.querySelector(part('hint'));if(hint)hint.textContent=n.el.textContent.trim()+' · '+((n.w+n.extra)/graph.scale).toFixed(1)+' s';
  }
  function pick(el){
    if(!graph||!graph.plot.isConnected)graph=read();active=graph.nodes.find(n=>n.el===el);if(!active)return;
    pause();for(const n of graph.nodes)setAttributes(n.el,{'aria-pressed':String(n===active)});
  }
  return {
    click(e){if(e.target.closest(part('reset'))){graph=null;active=null;reset();return true}const el=e.target.closest(part('span'));if(el){pick(el);return true}},
    pointerdown(e){const el=e.target.closest(part('span'));if(!el)return;pick(el);if(!active)return;
      const n=active,x=e.clientX,initial=n.extra;el.focus();el.setPointerCapture?.(e.pointerId);
      const move=event=>update(n,initial+event.clientX-x);el.addEventListener('pointermove',move);const finish=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointercancel',finish)};el.addEventListener('pointerup',finish,{once:true});el.addEventListener('pointercancel',finish,{once:true});
    },
    keydown(e){const el=e.target.closest(part('span'));if(el&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(el);update(active,active.extra+(e.key==='ArrowRight'?1:-1)*graph.scale*(e.shiftKey ? 0.5 : 0.1));return true}}
  };
}
