// A focused chart keeps its cursor while the underlying series changes.
function chartCursor(api, parts, columns, rows, describe) {
  const {one,all}=parts;
  let x=columns-1,y=0,tip=null;
  function select(cx,cy){
    x=Math.max(0,Math.min(columns-1,cx));y=Math.max(0,Math.min(rows-1,cy));
    const chart=one('chart'),plot=one('plot');
    if(!tip){tip=api.insert(api.model.native.templates.tip,plot);chart.setAttribute('aria-describedby',tip.id);}
    api.setAttributes(chart,{'data-picking':''});
    const side=x/columns>.5?'left':'right';
    api.setAttributes(tip,{'data-side':side});tip.style.left=100*(x+.5)/columns+'%';
    tip.style.transform=side==='left'?'translateX(calc(-100% - 5px))':'translateX(5px)';
    tip.style.opacity='1';tip.style.visibility='visible';tip.style.pointerEvents='none';
    describe(tip,x,y);
    const marks=all(rows===1?'bar':'dot');
    for(let i=0;i<marks.length;i++){
      const mark=marks[i],active=i===y*columns+x;
      if(rows===1)mark.toggleAttribute('data-on',active);
      mark.style.opacity=active?'1':'.55';
    }
  }
  function clear(){
    tip?.remove();tip=null;one('chart').removeAttribute('aria-describedby');one('chart').removeAttribute('data-picking');
    for(const el of all(rows===1?'bar':'dot')){el.removeAttribute('data-on');el.style.opacity='';}
  }
  function mount(){
    const chart=one('chart');chart.addEventListener('focus',()=>select(columns-1,0));chart.addEventListener('blur',clear);
    chart.addEventListener('pointermove',e=>{
      const box=one('plot').getBoundingClientRect();
      select(Math.floor((e.clientX-box.left)/box.width*columns),Math.floor((e.clientY-box.top)/box.height*rows));
    });
    chart.addEventListener('pointerleave',clear);
  }
  return {
    mount, refresh(){if(tip)select(x,y);},
    keydown(e){
      if(e.target!==one('chart'))return;
      if(e.key==='Escape'){clear();return true;}
      const point={ArrowLeft:[x-1,y],ArrowRight:[x+1,y],ArrowUp:[x,y-1],ArrowDown:[x,y+1],Home:[0,y],End:[columns-1,y]}[e.key];
      if(point){e.preventDefault();select(...point);return true;}
    }
  };
}
