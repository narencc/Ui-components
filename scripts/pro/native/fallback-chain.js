function installNative(api){
  const {one,all}=componentParts(api,'ui-fbkc'),t=api.model.native.templates;
  const attempts=[
    {ms:1600,cost:0,result:'Rate limited · 429',code:'429 · Too many requests'},
    {ms:5000,cost:.0006,result:'Timed out',tokens:'1,284 in · 0 out'},
    {ms:1900,cost:.0021,result:'Answered · 412 tokens',tokens:'1,284 in · 412 out'}
  ];
  let interval,pin,hot,started,oldStatus,baseRows,responseHead;
  const money=v=>v===0?'$0':v<.0001?'<$0.0001':'$'+v.toFixed(4);
  const time=v=>v<1000?Math.round(v)+'ms':(v/1000).toFixed(1)+'s';
  const p=name=>({p:'ui-fbkc__'+name});
  function popup(){
    const target=pin||hot;
    all('hov').forEach(el=>{
      const tip=one('pop',el),on=el===target;
      tip.style.visibility=on?'visible':'hidden';tip.style.opacity=on?'1':'0';tip.style.pointerEvents='none';
    });
  }
  function detail(host,values){
    const rows=one('pop-rows',host);rows.replaceChildren();
    for(const [key,value] of Object.entries(values))api.insert(['span',p('pop-row'),['span',p('pop-label'),key],['span',p('pop-value'),value]],rows);
  }
  function progress(){
    const clock=(performance.now()-started)%13200;
    const elapsed=Math.max(0,Math.min(8500,clock-600));
    let end=0,sum=0,tried=0;
    const status=clock<600?'waiting':elapsed>=8500?'answered':'trying';
    const models=all('model');
    models.forEach((el,i)=>{
      const attempt=attempts[i],local=attempt?Math.max(0,Math.min(attempt.ms,elapsed-end)):0;
      const done=attempt&&local>=attempt.ms,running=attempt&&!done&&status!=='waiting'&&elapsed>=end,skipped=!attempt&&status==='answered';
      const s=done?(i===2?'answered':'failed'):running?'trying':skipped?'skipped':'waiting';
      if(done||running)tried++;const cost=attempt?attempt.cost*local/attempt.ms:0;sum+=cost;
      api.setAttributes(el,{'data-status':s});
      const word=done?attempt.result:running?'Trying…':skipped?'Not needed':i===tried&&tried?'Up next':'Waiting';
      one('status',el).textContent=one('status',el).title=word;
      const meta=one('meta',el);meta.firstElementChild.textContent=local||running?time(local):'–';meta.lastElementChild.textContent=local||running?money(cost):'';
      const blocks=[...one('blocks',el).children];
      blocks.forEach((b,j)=>{b.style.opacity=attempt&&local/5000>=j/blocks.length&&local>0?'1':'.22';});
      const badge=one('pop-badge',el);
      badge.textContent={waiting:word,trying:'Trying',failed:'Failed',answered:'Answered',skipped:'Not needed'}[s];
      const rows={Model:one('name',el).textContent,Time:done||running?time(local)+' of 5.0s':'up to 5.0s'};
      if(done||running)rows.Cost=money(cost);
      if(done&&attempt.code)rows.Code=attempt.code;if(done&&attempt.tokens)rows.Tokens=attempt.tokens;
      rows.Price=baseRows[i].Price;if(done&&s==='failed')rows.Why=attempt.result;detail(el,rows);
      if(attempt)end+=attempt.ms;
    });
    const summary=one('summary'),totals=all('total');
    api.setAttributes(summary,{'data-state':status});one('state').textContent=status==='trying'?'Attempt '+tried+' of 4':status==='answered'?'Answered':'Waiting';
    [time(elapsed),money(sum)].forEach((v,i)=>totals[i].lastChild.textContent=v);
    const from=all('node')[0],to=all('node')[1];
    one('pop-rows',from).lastElementChild.lastElementChild.textContent=tried+' of 4';
    api.setAttributes(to,{'data-state':status});
    one('node-sub',to).textContent=status==='answered'?'412 tokens':'Waiting…';
    const resp=one('pop',to);
    if(oldStatus!==status){
      one('pop-head',resp)?.remove();one('pop-quote',resp)?.remove();
      if(status==='answered'){resp.prepend(api.insert(t.responseQuote,resp));resp.prepend(api.insert(t.responseHead,resp));}
      else resp.prepend(responseHead.cloneNode(true));
      oldStatus=status;
    }
    detail(to,{'Time':time(elapsed),'Cost':money(sum),'Tried':tried+' of 4',...(status==='answered'?{Output:'412 tokens'}:{})});
  }
  return {
    mounted(){
      clearInterval(interval);started=performance.now();pin=hot=null;oldStatus=null;
      baseRows=all('model').map(el=>Object.fromEntries(all('pop-row',el).map(row=>[one('pop-label',row).textContent,one('pop-value',row).textContent])));
      responseHead=one('pop-head',all('node')[1]).cloneNode(true);
      all('hov').forEach(el=>{
        el.addEventListener('pointerenter',()=>{hot=el;popup();});
        el.addEventListener('pointerleave',()=>{hot=null;popup();});
        el.addEventListener('focus',()=>{hot=el;popup();});
        el.addEventListener('blur',()=>{hot=null;popup();});
      });
      popup();progress();interval=setInterval(progress,180);
    },
    click(e){const el=e.target.closest('[data-part~="ui-fbkc__hov"]');if(el){pin=pin===el?null:el;popup();return true;}},
    keydown(e){if(e.key==='Escape'){pin=hot=null;popup();return true;}}
  };
}
