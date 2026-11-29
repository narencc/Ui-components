function installNative(api){
  const parts=componentParts(api,'ui-tbgc'),{one,all}=parts;
  const models=['Opus 5.5','GPT-5','Gemini Pro','Haiku 5.5'],limit=250000;
  let runs,timer,id=1225;
  const compact=n=>Math.round(n/1000)+'k';
  const cursor=chartCursor(api,parts,26,1,(tip,x)=>{
    const run=runs[x],head=one('tip-head',tip);head.querySelector('[dir]').textContent='Run #'+run.id;
    one('tip-muted',head).textContent=' · '+models[run.model];one('tip-row',tip).querySelector('b').textContent=compact(run.tokens);
    tip.style.bottom=Math.min(88,run.tokens/312500*100)+'%';
  });
  function draw(){
    const bars=all('bar'), over=runs.filter(r=>r.tokens>limit).length;
    for(const [i,r] of runs.entries()){
      const bar=bars[i],height=100*r.tokens/312500,cut=100*Math.min(1,limit/r.tokens);
      bar.style.setProperty('--h',height+'%');bar.style.height=height+'%';
      bar.style.setProperty('--cut',cut+'%');bar.style.setProperty('--c','var(--ui-tbgc-c'+r.model+')');
      bar.toggleAttribute('data-over',r.tokens>limit);
    }
    one('value').firstChild.textContent=compact(runs.reduce((sum,r)=>sum+r.tokens,0)/runs.length)+' ';
    one('state').textContent=over?over+' over budget':'Within budget';one('state').toggleAttribute('data-over',over>0);
    one('chart').ariaLabel='Tokens per run, '+runs.length+' runs, '+over+' over the limit – arrow keys show each one';
    cursor.refresh();
  }
  return {
    mounted(){
      clearInterval(timer);
      // Compact markup omits the inline values. Use the same run samples at either width.
      const samples = api.model.dictionary.filter(node => Array.isArray(node) && node[1]?.p === 'ui-tbgc__bar');
      runs=all('bar').map((bar,i)=>{
        if (!bar.style.getPropertyValue('--h')) bar.style.cssText += ';' + samples[i][1].style;
        return {id:1200+i,model:Number(bar.style.getPropertyValue('--c').match(/c(\d)/)?.[1]||0),tokens:Math.round(parseFloat(bar.style.getPropertyValue('--h'))*3125)};
      });
      cursor.mount();id=runs.at(-1).id;
      timer=setInterval(()=>{id++;runs.shift();runs.push({id,model:id%4,tokens:Math.round(166000+63900*Math.sin(id*1.7)+(id%17===0?90000:0))});draw();},2200);
    },keydown:cursor.keydown
  };
}
