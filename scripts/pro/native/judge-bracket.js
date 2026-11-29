function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-jbc'),{answers,matches}=api.model.native.data;
  const p=name=>({p:'ui-jbc__'+name});
  let timer,playing,completed,selected,following,contenders,portraits;
  function winner(i){return Number(matches[i].scores[0])>Number(matches[i].scores[1])?0:1;}
  function names(i){
    if(i<4)return contenders.slice(i*2,i*2+2);
    const children=i===6?[4,5]:i===5?[2,3]:[0,1];
    return children.map(j=>j<completed?names(j)[winner(j)]:null);
  }
  function renderPanel(){
    const box=one('panel-in'),info=matches[selected],judged=selected<completed;
    const head=one('panel-head'),versus=one('versus');
    box.replaceChildren(head,versus);versus.replaceChildren();
    one('panel-name',head).textContent=info.round;
    one('panel-meta',head).textContent=judged?'Judged by Claude Opus':playing&&selected===completed?'Claude Opus is comparing…':'Not judged yet';
    names(selected).forEach((name,k)=>{
      const won=judged&&winner(selected)===k;
      const answer=api.insert(['div',{...p('answer'),'data-won':won?'':null}],versus);
      const heading=api.insert(['div',p('answer-head')],answer);
      if(name)heading.append(portraits.get(name).cloneNode(true));
      api.insert(['span',p('answer-name'),name||'To be decided'],heading);
      if(won)api.insert(['span',p('badge'),'Winner'],heading);
      if(judged)api.insert(['span',p('score'),info.scores[k]],heading);
      if(name)api.insert(['span',p('answer-meta'),answers[name].meta],answer);
      api.insert(['p',{...p('output'),dir:'auto',tabindex:'0','aria-label':'Answer of '+(name||'pending contestant')},name?answers[name].output:'Waits for the round before.'],answer);
    });
    if(judged){
      api.insert(['p',p('reason'),info.reason],box);
      if(selected===6){
        const actions=api.insert(['div',p('actions')],box);
        api.insert(['button',{...p('btn'),type:'button'},'Use '+names(6)[winner(6)]],actions);
      }
    }
    one('panel').style.height='auto';
  }
  function paint(){
    all('match').forEach((match,i)=>{
      const pair=names(i),done=i<completed,judging=playing&&i===completed;
      api.setAttributes(match,{'aria-pressed':String(i===selected),'data-live':judging?'':null,disabled:pair.every(n=>!n)?'':null,
        'aria-label':matches[i].round+': '+pair.map(n=>n||'to be decided').join(' against ')+(done?', '+pair[winner(i)]+' won':judging?', being judged':'')});
      all('slot',match).forEach((slot,k)=>{
        const name=pair[k];slot.replaceChildren();
        api.setAttributes(slot,{'data-empty':name?null:'','data-won':done&&k===winner(i)?'':null,'data-lost':done&&k!==winner(i)?'':null});
        if(!name)return;
        const inner=api.insert(['span',p('slot-in')],slot);inner.append(portraits.get(name).cloneNode(true));
        api.insert(['span',p('name'),name],inner);
        if(done)api.insert(['span',p('score'),matches[i].scores[k]],slot);
        if(done&&i===6&&k===winner(i))api.insert(api.model.native.templates.cup,slot);
      });
    });
    all('line').forEach((line,i)=>{const j=Math.floor(i/2);if(j<6)api.setAttributes(line,{'data-state':j>=completed?'open':i%2===winner(j)?'won':'lost'});});
    one('sum').textContent=completed===7?names(6)[winner(6)]+' wins':(completed<4?'Quarterfinal':completed<6?'Semifinal':'Final')+' · '+completed+'/7';
    renderPanel();
  }
  function advance(){
    if(!playing){playing=true;}else completed++;
    if(following)selected=Math.min(6,completed);
    paint();enter(one('panel-in'));
    if(completed===7){
      playing=false;
      timer=setTimeout(()=>{completed=0;playing=false;following=true;selected=0;paint();timer=setTimeout(advance,1700);},10000);
    }else timer=setTimeout(advance,1800);
  }
  return {
    mounted(){
      clearTimeout(timer);completed=0;playing=false;following=true;selected=0;
      const slots=all('match').slice(0,4).flatMap(match=>all('slot',match));
      contenders=slots.map(slot=>one('name',slot).textContent);
      portraits=new Map(slots.map((slot,i)=>[contenders[i],one('tile',slot).cloneNode(true)]));
      timer=setTimeout(advance,1700);
    },
    click(e){
      const match=e.target.closest('[data-key]');
      if(match){
        selected=all('match').indexOf(match);following=false;paint();enter(one('panel-in'));return true;
      }
      if(e.target.closest('button')===one('btn')&&one('btn'))return true;
    }
  };
}
