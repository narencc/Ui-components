function installInlineDiff({stage,pause,setAttributes,quiet}){
  const sel=p=>'[data-part~="ui-dfc__'+p+'"]';
  const all=p=>[...stage.querySelectorAll(sel(p))];
  let active=-1,states=[],history=[],demoTimer;
  const pending=()=>states.flatMap((state,i)=>state==='pending'?[i]:[]);
  function draw(){
    const items=all('chg'),open=pending(),pop=all('pop')[0];
    items.forEach((el,i)=>{
      const state=states[i],isPending=state==='pending';
      setAttributes(el,{'data-state':state,'data-active':i===active?'true':null});el.tabIndex=isPending?0:-1;
      const deleted=el.querySelector('del'),inserted=el.querySelector('ins');
      for(const fragment of [deleted,inserted]){
        if(!fragment)continue;
        const folded=fragment===deleted?state==='accepted':state==='rejected';
        fragment.setAttribute('aria-hidden',String(folded));
        fragment.style.fontSize=folded?'0px':'';
        fragment.style.padding=isPending?'':'0';
        fragment.style.margin=isPending?'':'0';
        fragment.style.textDecoration=isPending?'':'none';
        fragment.style.backgroundColor=isPending?'':'transparent';
        fragment.style.color=isPending?'':'inherit';
      }
    });
    const count=all('num')[0];if(count)count.textContent=open.length;
    const word=all('word')[0];if(word)word.textContent=open.length===1?'suggestion':'suggestions';
    all('layer').forEach((el,i)=>{const show=i===0?!!open.length:!open.length;el.hidden=!show;el.setAttribute('aria-hidden',String(!show));el.style.opacity=show?'1':'0';el.style.visibility=show?'visible':'hidden';el.style.pointerEvents=show?'auto':'none';el.inert=!show;el.toggleAttribute('data-show',show);if(show)for(const child of el.querySelectorAll('*'))child.style.visibility='visible';for(const b of el.querySelectorAll('button')){if(b.textContent.trim()==='Undo')b.disabled=!history.length;if(show)b.style.pointerEvents='auto'}});
    if(!pop)return;
    const show=active>=0&&open.includes(active);
    pop.hidden=false;pop.inert=!show;pop.setAttribute('aria-hidden',String(!show));
    if(show)pop.setAttribute('data-open','true');else pop.removeAttribute('data-open');
    for(const button of pop.querySelectorAll('button'))button.tabIndex=show?0:-1;
    Object.assign(pop.style,{display:'flex',position:'absolute',opacity:show?'1':'0',visibility:'visible',pointerEvents:show?'auto':'none',
      transform:show?'none':'translateY(4px) scale(.96)',right:'auto',bottom:'auto',zIndex:'4'});
    if(show){
      const anchor=items[active].getClientRects()[0],parent=pop.parentElement,card=parent.getBoundingClientRect();
      const scale=card.width/parent.offsetWidth;
      const left=(anchor.left-card.left+anchor.width/2)/scale-pop.offsetWidth/2;
      pop.style.left=Math.max(8,Math.min(parent.offsetWidth-pop.offsetWidth-8,left))+'px';
      pop.style.top=((anchor.top-card.top)/scale-pop.offsetHeight-6)+'px';
    }
  }
  function choose(index){if(!pending().includes(index))return;clearTimeout(demoTimer);pause();active=index;draw();all('chg')[index]?.focus({preventScroll:true})}
  function apply(accept,every){
    const open=pending(),targets=every?open:[active].filter(i=>open.includes(i));
    if(!targets.length)return;history.push(states.slice());
    for(const i of targets)states[i]=accept?'accepted':'rejected';
    const remaining=pending();active=every?-1:remaining.find(i=>i>active)??remaining[0]??-1;draw();
    const sr=all('sr')[0];if(sr)sr.textContent=(accept?'Accepted':'Rejected')+' '+targets.length+' suggestion'+(targets.length===1?'':'s')+'.'+(remaining.length?'':' All changes reviewed.');
  }
  function move(direction){
    const candidates=pending();if(!candidates.length)return;
    const from=candidates.indexOf(active),index=from<0?(direction<0?candidates.length-1:0):(from+direction+candidates.length)%candidates.length;choose(candidates[index]);
  }
  function startDemo(){
    clearTimeout(demoTimer);active=-1;history=[];states=all('chg').map(()=> 'pending');draw();
    if(quiet.matches)return;
    function review(index){
      if(index>=states.length){demoTimer=setTimeout(startDemo,3200);return;}
      active=index;draw();
      demoTimer=setTimeout(()=>{
        active=index;apply(index!==1,false);active=-1;draw();
        if(index+1===states.length)demoTimer=setTimeout(startDemo,3200);
        else demoTimer=setTimeout(()=>review(index+1),440);
      },1200);
    }
    demoTimer=setTimeout(()=>review(0),900);
  }
  return {
    mounted(){pause();startDemo()},
    click(e){
      const change=e.target.closest(sel('chg'));if(change){choose(all('chg').indexOf(change));return true}
      const b=e.target.closest('button');if(!b){active=-1;draw();return true}
      const name=b.ariaLabel||b.textContent.trim();
      if(/^(Undo|Accept|Reject)/.test(name))clearTimeout(demoTimer);
      if(name==='Undo'){if(history.length){states=history.pop();active=-1;draw()}}
      else if(/^(Accept|Reject)/.test(name))apply(name.startsWith('Accept'),/all/i.test(name));
      else if(/^(Previous|Next)/.test(name))move(name.startsWith('Next')?1:-1);
      else return false;return true;
    },
    keydown(e){if(e.ctrlKey||e.altKey||e.metaKey)return false;
      const key=e.key.toLowerCase();
      if(key==='escape'){active=-1;draw();return true}
      const change=e.target.closest(sel('chg'));
      if(change&&active<0)active=all('chg').indexOf(change);
      if(['y','n'].includes(key)&&active>=0){clearTimeout(demoTimer);e.preventDefault();apply(key==='y',false);return true}
      if(change&&['enter',' '].includes(key)){e.preventDefault();choose(all('chg').indexOf(change));return true}
      if(['arrowleft','arrowright'].includes(key)){e.preventDefault();move(key==='arrowleft'?-1:1);return true}
    }
  };
}
