function installNative(api){
  const parts=componentParts(api,'ui-ltrc'),{one,all}=parts;
  const samples=api.model.native.data.map(row=>({...row})), count=samples.length;
  const value=n=>n<1000?Math.round(n)+'ms':(n/1000).toFixed(1)+'s';
  const hour=n=>String(n%24).padStart(2,'0');
  let timer,sequence=0;
  const cursor=chartCursor(api,parts,count,1,(tip,x)=>{
    const sample=samples[x], head=one('tip-head',tip);
    head.firstChild.textContent=hour(sample.hour)+':00';one('tip-muted',head).textContent=' · '+sample.runs+' runs';
    const rows=all('tip-row',tip);rows[0].querySelector('b').textContent=value(sample.high);rows[1].querySelector('b').textContent=value(sample.low);
    tip.style.bottom=Math.min(84,sample.high/4000*100)+'%';
  });
  function draw(){
    const max=Math.max(3200,...samples.map(s=>s.high))*1.22,latest=samples.at(-1);
    const bars=all('bar'), labels=one('labels').children;
    samples.forEach((s,i)=>{
      const bar=bars[i];bar.style.bottom=100*s.low/max+'%';bar.style.height=100*(s.high-s.low)/max+'%';
      labels[i].textContent=hour(s.hour);labels[i].style.visibility=i%4===3?'visible':'hidden';
    });
    one('value').textContent=(latest.low/1000).toFixed(1)+' – '+(latest.high/1000).toFixed(1)+'s';
    one('pill').querySelector('b').textContent=value(latest.high);one('state').textContent=latest.high>2500?'Above target':'Stable range';
    cursor.refresh();
  }
  function append(){
    const last=samples.at(-1),seed=++sequence;
    const low=Math.round(660+160*Math.sin(seed*.9)), high=Math.round(low+1100+310*Math.cos(seed*1.3));
    samples.shift();samples.push({hour:(last.hour+1)%24,low,high,runs:Math.round(275+70*Math.sin(seed*.8))});draw();
  }
  return {mounted(){clearInterval(timer);cursor.mount();timer=setInterval(append,2600);},keydown:cursor.keydown};
}
