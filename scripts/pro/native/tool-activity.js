function installNative(api){
  const parts=componentParts(api,'ui-aact'),{one,all}=parts;
  const {tools,days,counts}=api.model.native.data;
  let timer,seq=0;
  const cursor=chartCursor(api,parts,days.length,tools.length,(tip,x,y)=>{
    const n=counts[y][x],head=one('tip-head',tip),line=one('tip-row',tip);
    head.querySelector('[dir]').textContent=tools[y];line.firstElementChild.textContent='Day '+days[x];line.querySelector('b').textContent=n+(n===1?' call':' calls');
    tip.style.top=100*(y+.5)/tools.length+'%';tip.style.setProperty('--c','var(--ui-aact-c'+y+')');
  });
  function add(){
    const i=seq++%tools.length, x=days.length-1;
    counts[i][x]+=2+seq%6;
    const today=counts.reduce((s,r)=>s+r[x],0),total=counts.flat().reduce((a,b)=>a+b,0);
    one('value').firstChild.textContent=total.toLocaleString('en-US')+' ';one('pill').querySelector('b').textContent=today;
    one('chart').ariaLabel='Research agent activity: '+total.toLocaleString('en-US')+' calls over '+days.length+' days – arrow keys show each day and tool';
    const dot=all('dot')[i*days.length+x];dot.setAttribute('data-used','');dot.style.opacity=Math.min(1,.24+counts[i][x]/90);
    if(!api.quiet.matches)dot.animate([{scale:'.8'},{scale:'1.15'},{scale:'1'}],{duration:400});cursor.refresh();
  }
  return {mounted(){clearInterval(timer);cursor.mount();timer=setInterval(add,700);},keydown:cursor.keydown};
}
