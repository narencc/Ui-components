// All four metrics share a day selection and time range. The plot and tooltip use the same series.
function installNative(api){
  const {one,all,radio}=componentParts(api,'ui-trc');
  const stat=api.model.slug==='stat-card', ranges=api.model.native.data;
  const tagged=(name,parent=api.stage)=>parent.querySelector('[data-part~="'+name+'"]');
  const graphs=()=>[...api.stage.querySelectorAll('[data-part="ui-trc"]')];
  let range='7D', mode='Area', index=-1;
  function number(text) {
    const n=parseFloat(text.replace(/[^.\d-]/g,'')), suffix=text.slice(-1).toLowerCase();
    return n*({k:1000,m:1e6,b:1e9}[suffix]||1);
  }
  function scale(metric) {
    const ys=metric.points.map(p=>number(p.value)),maximum=Math.max(...ys),minimum=Math.min(...ys);
    const top=metric.axis?.length?number(metric.axis[0]):maximum+(maximum-minimum)*.125;
    const base=metric.axis?.length||metric.bar?0:minimum-(maximum-minimum)*.125;
    return v=>Math.max(0,Math.min(100,(top-number(v))/(top-base||1)*100));
  }
  function paths(graph,metric,variant) {
    const plot=one('plot',graph),lines=one('lines',graph), n=metric.points.length,y=scale(metric);
    let bars=one('bars',graph);
    if(variant==='bar'){
      if(lines)lines.style.display='none';
      if(!bars){bars=api.insert(api.model.native.templates.bars,plot);plot.prepend(bars);}
      bars.style.display=''; const model=one('bar',bars).cloneNode(true);bars.replaceChildren();
      for(const [i,point] of metric.points.entries()){
        const vals=point.previous?[point.value,point.previous]:[point.value],width=85/n/vals.length;
        vals.forEach((value,k)=>{
          const bar=model.cloneNode(false), h=100-y(value);Object.assign(bar.style,{
            left:(100*(i+.5)/n-width*vals.length/2+k*width)+'%',width:Math.max(.3,width-.35)+'%',
            top:100-h+'%',height:h+'%',opacity:k?'.38':'1'
          });bars.append(bar);
        });
      }
    }else if(lines){
      if(bars)bars.style.display='none';lines.style.display='';
      const path=key=>metric.points.map((p,i)=>(i?'L':'M')+(100*i/(n-1)).toFixed(2)+','+y(p[key]||p.value).toFixed(2)).join('');
      for(const line of all('line',lines))line.setAttribute('d',path(line.hasAttribute('data-previous')?'previous':'value'));
      const fill=one('fill',lines);if(fill){fill.setAttribute('d',path('value')+'L100,100L0,100Z');fill.style.display=variant==='line'?'none':'';}
    }
  }
  function inspect(i) {
    index=i;
    graphs().forEach((graph,j)=>{
      const metric=ranges[range][j],point=metric.points[i],tip=one('tooltip',graph)||one('tag',graph),marker=one('marker',graph);
      for(const el of [tip,marker].filter(Boolean)){
        el.style.opacity=point?'1':'0';el.setAttribute('data-open',String(!!point));
      }
      if(!point)return;
      const bar=graph.dataset.variant==='bar', x=bar?100*(i+.5)/metric.points.length:100*i/(metric.points.length-1),y=scale(metric);
      tip.style.left=x+'%';tip.dataset.side=x>50?'left':'right';
      tip.style.transform=x>50?'translateX(calc(-100% - 4px))':'translateX(4px)';
      if(one('date',tip)){
        one('date',tip).textContent=point.date;all('num',tip).forEach((v,k)=>v.textContent=k?point.previous:point.value);
      }else{
        tip.querySelector('b').textContent=point.value;tip.querySelector('span').textContent=point.date;tip.style.top=y(point.value)+'%';
      }
      const guide=one('guide',graph);if(guide)guide.style.left=x+'%';
      all('dot',graph).forEach((dot,k)=>{dot.style.left=x+'%';dot.style.top=y(k&&point.previous?point.previous:point.value)+'%';});
      if(bar){const bars=all('bar',graph),channels=point.previous?2:1;bars.forEach((b,k)=>b.style.opacity=Math.floor(k/channels)===i?'1':'.4');}
    });
  }
  function draw() {
    for(const group of api.stage.querySelectorAll('[role=radiogroup]')){
      const options=[...group.querySelectorAll('[role=radio]')];radio(options,options.find(b=>[range,mode].includes(b.textContent)));
    }
    graphs().forEach((graph,i)=>{
      const metric=ranges[range][i],card=graph.closest('section');
      const variant=!stat&&i===0?mode.toLowerCase():graph.dataset.variant;
      graph.dataset.variant=variant; paths(graph,metric,variant);
      const axis=one('xaxis',graph);if(axis){
        const indexes=[0,Math.floor((metric.points.length-1)/2),metric.points.length-1];
        [...axis.children].forEach((s,k)=>s.textContent=metric.points[indexes[k]].date.split(', ').at(-1));
        [...one('yaxis',graph).children].forEach((s,k)=>s.textContent=metric.axis[k]);
      }
      if(stat){
        const v=tagged('ui-statc__value',card);for(const span of v.children)span.textContent=metric.summary[0];
        const change=tagged('ui-statc__change',card),vs=tagged('ui-statc__vs',card);
        [...change.querySelectorAll('span')].forEach((s,k)=>s.textContent=metric.meta[k]);
        vs.textContent=vs.title=metric.meta.at(-1);
      }else if(i){
        tagged('trd-demo__small-value',card).textContent=metric.summary[0];
      }else{
        tagged('trd-demo__value',card).firstChild.textContent=metric.summary[0]+' ';
        tagged('trd-demo__delta',card).textContent=metric.summary[1];
      }
      if(!api.quiet.matches)one('plot',graph).animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:600,easing:'ease-out'});
    });
    inspect(-1);
  }
  return {
    mounted(){
      for(const plot of all('plot')){
        plot.addEventListener('pointermove',e=>{
          const b=plot.getBoundingClientRect(),count=ranges[range][0].points.length;
          inspect(Math.max(0,Math.min(count-1,Math.round((e.clientX-b.left)/b.width*(count-1)))));
        });
        plot.addEventListener('pointerleave',()=>inspect(-1));plot.addEventListener('blur',()=>inspect(-1));
      }
    },
    click(e){
      const b=e.target.closest('[role=radio]');if(!b)return;
      if(b.textContent in ranges)range=b.textContent;else mode=b.textContent;
      draw();return true;
    },
    keydown(e){
      if(!all('plot').includes(e.target))return;
      const last=ranges[range][0].points.length-1;
      const next={ArrowRight:Math.min(last,index+1),ArrowLeft:Math.max(0,index-1),Home:0,End:last,Escape:-1};
      if(e.key in next){e.preventDefault();inspect(next[e.key]);return true;}
    }
  };
}
