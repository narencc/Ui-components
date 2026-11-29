function installStream({stage,model,render,replace,pause,quiet}) {
  const q=name=>stage.querySelector('[data-part~="ui-rstrc__'+name+'"]');
  let index=0,section=0,status='writing',last=0,elapsed=0,timer=0,human=false,failed=false,paragraph,caret;
  function footer(key){const old=q('foot');if(old&&model.stream.footers[key]!=null)replace(old,model.stream.footers[key])}
  function change(next){
    status=next;const state=q('state');if(state)state.textContent=next==='writing'?'Writing':next==='failed'?'Failed':next==='stopped'?'Stopped':'';
    footer({writing:'Writing|StopEsc',stopped:'Stopped',failed:'|FailedRetry',done:'|6.4s · 182 tokens'}[next]);
    if(caret)caret.hidden=next!=='writing';
    last=0;
  }
  function newParagraph(){
    const body=q('body');paragraph=q('p')?.cloneNode(false)||document.createElement('p');
    paragraph.setAttribute('data-part','ui-rstrc__p');paragraph.style.opacity='1';paragraph.style.display='block';body.append(paragraph);
  }
  function tick(now){
    const dt=last&&!document.hidden?Math.min(80,now-last):0;last=now;elapsed+=dt;
    if(status==='writing'){
      const text=model.stream.paragraphs[section],step=quiet.matches?65:19;
      const next=Math.min(text.length,Math.floor(elapsed/step));
      if(next!==index){index=next;paragraph.textContent=text.slice(0,index);if(caret)paragraph.append(caret)}
      if(index===text.length){
        if(section===0){section++;index=0;elapsed=0;const note=document.createElement('small');note.textContent='Steered · Keep it shorter';q('body').append(note);newParagraph()}
        else change('done');
      }else if(section===1&&!human&&!failed&&index>70){failed=true;change('failed');elapsed=0}
    } else if(status==='failed'&&!human&&elapsed>1600){elapsed=index*(quiet.matches?65:19);change('writing')}
    if(status!=='done')timer=requestAnimationFrame(tick);
  }
  function start(){
    cancelAnimationFrame(timer);pause();render(model.initial);section=0;index=0;elapsed=0;last=0;human=false;failed=false;
    caret=q('caret')?.cloneNode(true);q('body').replaceChildren();newParagraph();change('writing');timer=requestAnimationFrame(tick);
  }
  function stop(){human=true;change('stopped')}
  return {mounted:start,click(event){
    const b=event.target.closest('button');if(!b)return false;const label=b.textContent.trim();
    if(/^Stop/.test(label))stop();
    else if(/Continue|Retry/.test(label)){human=true;elapsed=index*(quiet.matches?65:19);change('writing')}
    else if(label==='Dismiss'){status='done';q('foot')?.replaceChildren();if(caret)caret.remove()}
    else return false;return true;
  },keydown(event){if(event.key==='Escape'&&status==='writing'){event.preventDefault();stop();return true}}};
}
