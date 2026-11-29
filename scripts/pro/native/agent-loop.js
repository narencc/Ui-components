function installNative(api){
  const parts=componentParts(api,'ui-alpc'),{one,all,enter}=parts,dialog=diagramDialog(api,parts),t=api.model.native.templates;
  const buildWork=['Writing the coupon field and its API route','Moving Pay out of the sticky footer','Rounding the discount before tax','Adding an error state for bad codes'];
  const buildResults=['Changed 6 files, +214 −38','Pay no longer overlaps on mobile','Totals match to the cent','Added the error state and a test'];
  const names=['Plan','Build','QA','Review','Security'],activity=['Reading the issue and the checkout code','','Running 6 browser checks','Reading the diff','Scanning the new route and the deps'];
  const namesOfArtifacts=['Checkout · 375px','Checkout · 1440px','Coupon applied','Build log','Security scan'];
  const fmt=n=>n<1000?Math.round(n).toLocaleString('en-US'):Number((n/1000).toFixed(n<10000?1:0))+'K';
  const clock=s=>s>=60?Math.floor(s/60)+'m '+String(Math.floor(s%60)).padStart(2,'0')+'s':Math.floor(s)+'s';
  let active,iteration,counts,infos,started,timer,spent,total,pinned;
  function budget(){return [15000,[43000,29000,27000,27000][iteration],iteration<2?19000:15000,iteration===2?14000:10000,12000][active];}
  function length(){return [2100,iteration===0?2600:1900,iteration===0?2200:1750,1900,2050][active];}
  function updateCard(){
    const el=dialog.element;if(!el||!pinned)return;
    const i=names.indexOf(pinned);
    if(i>=0){
      const rec=infos[i],stats=one('card-stats',el)?.querySelectorAll('dd')||[];
      [rec.visits?clock(rec.sec):'–',rec.visits?fmt(rec.tokens):'–',rec.visits?rec.visits+'×':'Not yet'].forEach((s,i)=>{if(stats[i])stats[i].textContent=s;});
      const status=one('status',el);if(status)status.textContent=i===active?'Running':rec.done?'Done':'Queued';
      const text=one('card-text',el);if(text)text.textContent=rec.note;
    }
  }
  function draw(now){
    const done=active===5,ratio=done?1:Math.min(1,(now-started)/length());
    const amount=done?0:budget()*ratio,time=spent+(done?0:ratio*length()*.03);
    const nums=one('nums');nums.replaceChildren();
    ['Iteration '+(iteration+1),clock(time),fmt(total+amount)+' tokens'].forEach(v=>api.insert(['span',{},v],nums));
    const badge=one('badge');api.setAttributes(badge,{'data-state':done?'done':'active'});badge.textContent=done?'Done':'Running · '+names[active];
    all('step').forEach((b,i)=>{
      const rec=infos[i],state=i===active?'running':rec.done?'done':'queued',tokens=rec.tokens+(i===active?amount:0);
      api.setAttributes(b,{'data-status':state});
      one('step-sum',b).textContent=rec.note;one('step-meta',b).firstElementChild.textContent=tokens?fmt(tokens)+' tokens':'–';
      let rail=one('bar',b);
      if(!rail&&i===active)rail=api.insert(['span',{p:'ui-alpc__bar','aria-hidden':'true'},['i',{}]],b);
      const bar=rail?.firstElementChild;if(bar)bar.style.width=(i===active?ratio*100:rec.done?100:0)+'%';
      b.ariaLabel=names[i]+', step '+(i+1)+' of 5: '+state[0].toUpperCase()+state.slice(1)+', '+one('step-model',b).title+'. '+rec.note;
    });
    all('count').forEach((b,i)=>{one('count-n',b).textContent=counts[i]+'×';b.toggleAttribute('data-never',!counts[i]);b.ariaLabel=b.ariaLabel.split(',')[0]+', '+(counts[i]?counts[i]+'×':'never');if(counts[i])b.style.pointerEvents='auto';});
    all('art').forEach((b,i)=>{
      const who=i<3?2:i===3?1:4,ready=infos[who].completed>0,sub=one('art-step',b);
      const label=ready?(i<3?'Screenshot':'Log'):'Pending';sub.textContent=label+' · '+names[who];
      b.ariaLabel=namesOfArtifacts[i]+', from '+names[who]+', '+label.toLowerCase();
      if(ready&&!b.dataset.ready){b.dataset.ready='true';api.setAttributes(b,{'data-status':'ready'});if(i<3)api.replace(one('thumb',b),t[['mobile','desktop','coupon'][i]]);}
    });
    updateCard();
    if(!done&&ratio>=1)advance(now);
    else if(done&&now-started>4300&&!dialog.element)api.reset();
  }
  function advance(now){
    const rec=infos[active],step=active;rec.sec+=length()*.03;spent+=length()*.03;rec.tokens+=budget();total+=budget();rec.completed++;
    rec.note=['Split the coupon feature into 4 changes',buildResults[iteration],iteration===0?'2 of 6 checks failed':iteration===1?'1 of 6 checks failed':'6 of 6 checks passed',iteration===2?'Asked for an error state':'Approved – 2 small nits','No issues found – PR #482 is ready'][step];rec.done=true;
    if(step===2&&iteration<2||step===3&&iteration===2){
      counts[step-2]++;iteration++;active=1;infos.slice(2).forEach(r=>r.done=false);
    }else active++;
    if(active<5){infos[active].visits++;infos[active].note=active===1?buildWork[iteration]:activity[active];}
    started=now;
  }
  return {
    mounted(){
      // The state palette also contains coordinates for other diagram nodes.
      for (const part of ['count', 'step']) for (const node of all(part)) {
        const position=getComputedStyle(node);
        if(position.position==='absolute'){node.style.left=position.left;node.style.top=position.top;}
      }
      clearInterval(timer);dialog.close();pinned=null;active=iteration=0;spent=total=0;started=performance.now();counts=[0,0,0];
      infos=names.map((_,i)=>({visits:i?0:1,sec:0,tokens:0,done:false,completed:0,note:i?'Waiting for its turn':activity[0]}));
      draw(started);timer=setInterval(()=>draw(performance.now()),100);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      const key=all('step').includes(b)?one('step-name',b).textContent:all('count').includes(b)?b.ariaLabel.split(':')[0]:all('art').includes(b)?one('art-title',b).textContent:null;
      if(!key||t[key]===undefined)return;
      pinned=key;dialog.open(b,t[key]);updateCard();return true;
    }
  };
}
