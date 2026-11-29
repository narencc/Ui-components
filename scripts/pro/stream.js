function installStream({stage, model, render, replace, pause, quiet}) {
  const part=name=>'[data-part~="ui-rstrc__'+name+'"]';
  const q=name=>stage.querySelector(part(name));
  const texts=model.stream.paragraphs;
  const shorter='Keep it shorter', followup='Then draft the email to the finance team';
  let timer, section, index, status, manual, interrupted, failed, queued, removed, elapsed, last;
  let paragraph, paragraphTemplate, caret;
  function chip(text) {
    q('chips')?.remove();
    if (!text) return;
    const line=document.createElement('div'), remove=document.createElement('button');
    line.dataset.part='ui-rstrc__chips'; line.append('Next · '+text);
    remove.type='button'; remove.textContent='×'; remove.ariaLabel='Remove “'+text+'”';
    remove.onclick=()=>{removed.add(text);line.remove()}; line.append(remove); q('head').before(line);
  }
  function paragraphStart() {
    paragraph=paragraphTemplate.cloneNode(false); paragraph.style.opacity='1';
    q('body').append(paragraph); paragraph.append(caret);
  }
  function change(next) {
    status=next; elapsed=0; q('cut')?.remove(); q('fail')?.remove();
    q('state').textContent=next==='writing'?'Writing':'';
    const keys={writing:'Writing|StopEsc',stopped:'Stopped',failed:'|FailedRetry',done:'|6.4s · 182 tokens'};
    replace(q('foot'),model.stream.footers[keys[next]]);
    if(next==='stopped'||next==='failed') {
      const note=document.createElement('small'); note.dataset.part='ui-rstrc__'+(next==='failed'?'fail':'cut');
      note.textContent=next==='failed'?'Rate limit – the model is busy. Retrying picks up from here.':'Stopped'; q('body').append(note);
    }
    caret.hidden=next!=='writing';
    const sr=stage.querySelector('[role=status]');
    if(sr)sr.textContent={writing:'Writing an answer',stopped:'Answer stopped',failed:'Answer failed',done:'Answer finished'}[next];
  }
  function tick(now) {
    elapsed+=last?Math.min(100,now-last):0; last=now;
    if(status==='writing') {
      const interval=quiet.matches?65:19;
      const count=Math.floor(elapsed/interval); elapsed%=interval;
      index=Math.min(texts[section].length,index+count);
      if (count) {
        if (paragraph.firstChild.nodeType!==Node.TEXT_NODE) paragraph.prepend(document.createTextNode(''));
        paragraph.firstChild.data=texts[section].slice(0,index);
      }
      if(!section && !interrupted && index>=texts[0].indexOf(' Then open')) {
        interrupted=true; if(!manual)change('stopped');
      } else if(!section && !queued && index>=190) {queued=true;chip(shorter)}
      else if(index===texts[section].length) {
        if(section)change('done');
        else {
          if(!removed.has(shorter)) {const bend=document.createElement('div'); bend.dataset.part='ui-rstrc__bend';bend.setAttribute('role','separator');bend.ariaLabel='Changed course: '+shorter; bend.textContent='↳  Steered · '+shorter; q('body').append(bend)}
          section=1;index=0;paragraphStart();chip(followup);
        }
      } else if(section && !failed && index>=60){failed=true;change('failed')}
    } else if(!manual && ((status==='stopped'&&elapsed>=2200)||(status==='failed'&&elapsed>=2200)))change('writing');
    if(status!=='done')timer=requestAnimationFrame(tick);
  }
  function start() {
    cancelAnimationFrame(timer);pause();render(model.initial);q('chips')?.remove();
    paragraphTemplate=q('p') || document.createElement('p');
    caret=q('caret') || document.createElement('span'); q('body').replaceChildren();
    section=index=elapsed=last=0; manual=interrupted=failed=queued=false; removed=new Set();
    paragraphStart(); change('writing'); timer=requestAnimationFrame(tick);
  }
  return {mounted:start,click(event) {
    const button=event.target.closest('button'); if(!button)return false;
    const label=button.getAttribute('aria-label')||button.textContent.trim();
    if(/^Stop/.test(label)){manual=interrupted=true;change('stopped')}
    else if(/^(Continue|Retry)$/.test(label)){manual=true;change('writing')}
    else if(label==='Dismiss'){
      cancelAnimationFrame(timer); status='dismissed';
      const answer=q('head').parentElement;
      const announcement=document.createElement('span');
      announcement.className=stage.querySelector('[role=status]')?.className||'';
      announcement.setAttribute('role','status'); announcement.textContent='Answer dismissed';
      answer.replaceWith(announcement);
    }
    else if(label==='Regenerate answer')start();
    else if(label==='Copy answer')navigator.clipboard?.writeText([...q('body').querySelectorAll('p')].map(p=>p.textContent).join('\n\n')).catch(()=>{});
    else return label.startsWith('Remove');
    return true;
  },keydown(event){if(event.key==='Escape'&&status==='writing'){event.preventDefault();manual=interrupted=true;change('stopped');return true}}};
}
