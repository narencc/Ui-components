function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-pac');
  const attempts=[
    {duration:7.8,seconds:156,cost:.31,score:78,read:'Reading checkout.spec.ts',work:'Adding a retry with backoff',result:'20/20 runs green · adds 1.4s per test'},
    {duration:6.3,seconds:126,cost:.27,score:94,read:'Reading payment.ts',work:'Mocking the payment API',result:'20/20 runs green · suite 30% faster'},
    {duration:8.3,seconds:104,cost:.18,score:0,read:'Reading checkout.spec.ts',work:'Waiting for the network to settle',result:'Still flaky – 3 of 20 runs failed'}
  ];
  let timer,resetTimer,origin,finished,chosen,manual;
  function choose(index,user){
    chosen=index;manual=user||manual;
    if(manual)clearTimeout(resetTimer);
    all('row').forEach((row,i)=>{
      const button=one('use',row);if(!button)return;
      const active=i===chosen,name=one('name-text',row).textContent;
      api.setAttributes(button,{'aria-checked':String(active),'data-on':active?'':null,'aria-label':(active?'Using ':'Use ')+name+', score '+attempts[i].score});
      button.textContent=active?'In use':'Use this one';
    });
  }
  function finish(i,row){
    const attempt=attempts[i],templates=api.model.native.templates;
    finished.add(i);api.setAttributes(row,{'data-status':attempt.score?'done':'failed'});
    one('line',row).textContent=attempt.result;one('score',row).replaceChildren();
    if(attempt.score)one('score',row).textContent=attempt.score;else api.insert(templates.failed,one('score',row));
    one('meta',row).textContent=Math.floor(attempt.seconds/60)+'m '+String(attempt.seconds%60).padStart(2,'0')+'s · $'+attempt.cost.toFixed(2);
    if(attempt.score){
      if(i===1)api.insert(templates.best,one('name',row));
      const button=api.insert(templates.use,one('meta-slot',row));enter(button);
      if(!manual && (chosen<0||attempt.score>attempts[chosen].score))choose(i,false);else choose(chosen,false);
    }
  }
  function tick(){
    const elapsed=(performance.now()-origin)/1000,rows=all('row');let total=0;
    for(const [i,a] of attempts.entries()){
      const progress=Math.min(1,elapsed/a.duration), cost=Math.round(a.cost*progress*100)/100, row=rows[i];total+=cost;
      if(finished.has(i))continue;
      row.style.setProperty('--p',progress);one('fill',row).style.transform='scaleX('+progress+')';
      if(progress>=1){finish(i,row);continue;}
      one('pct',row).textContent=Math.floor(progress*100)+'%';
      one('meta',row).textContent='$'+cost.toFixed(2);
      const line=progress<.2?a.read:progress<.46?a.work:'Running tests '+Math.max(1,Math.round((progress-.46)/.54*20))+'/20';
      one('line',row).textContent=line;
    }
    const [count,cost]=one('sum').querySelectorAll('b');count.textContent=finished.size;cost.textContent='$'+total.toFixed(2);
    if(finished.size===attempts.length){clearInterval(timer);if(!manual)resetTimer=setTimeout(api.reset,7300);}
  }
  return {
    mounted(){clearInterval(timer);clearTimeout(resetTimer);origin=performance.now()-120;finished=new Set();chosen=-1;manual=false;tick();timer=setInterval(tick,85);},
    click(e){const b=e.target.closest('[role=radio]');if(!b)return;choose(all('row').indexOf(b.closest('[data-part$="__row"]')),true);return true;}
  };
}
