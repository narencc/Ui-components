function installNative(api){
  const {one,all}=componentParts(api,'ui-atsc');
  const format=n=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m';
  let minutes,timer,tick=0,selected=-1;
  function draw(){
    const total=minutes.reduce((a,b)=>a+b,0), ticks=all('tick'), labels=[...one('legend').children], list=[...one('parts').children];
    one('value').textContent=format(total);one('parts').ariaLabel='Support agent this week: '+format(total);
    let cumulative=0;
    for(const [i,v] of minutes.entries()){
      const share=Math.round(v*100/total),name=labels[i].textContent;
      one('time',list[i]).textContent=format(v);one('pct',list[i]).firstChild.textContent=share+'%';
      list[i].ariaLabel=name+': '+format(v)+', '+share+'%';labels[i].toggleAttribute('data-on',i===selected);
      list[i].style.opacity=selected===-1||selected===i?'1':'.5';
      const end=Math.round((minutes.slice(0,i+1).reduce((a,b)=>a+b,0)/total)*ticks.length);
      for(;cumulative<end;cumulative++){const el=ticks[cumulative];el.style.setProperty('--c','var(--ui-atsc-c'+i+')');el.style.opacity=selected===-1||selected===i?'1':'.25';}
    }
  }
  return {mounted(){
    clearInterval(timer);selected=-1;tick=0;minutes=all('time').map(e=>{const [h,m]=e.textContent.match(/\d+/g).map(Number);return h*60+m;});
    for(const [i,row] of [...one('parts').children].entries()){
      const select=()=>{selected=i;draw();}, clear=()=>{selected=-1;draw();};
      row.addEventListener('pointerenter',select);row.addEventListener('focus',select);row.addEventListener('pointerleave',clear);row.addEventListener('blur',clear);
    }
    timer=setInterval(()=>{const i=[0,1,0,2,0,1,0,3][tick++%8];minutes[i]+=4+tick%5;draw();},1400);
  }};
}
