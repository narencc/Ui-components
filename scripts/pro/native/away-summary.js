function installNative(api) {
  const {one, all, enter} = componentParts(api,'ui-awc');
  const outcomes = {ingest:'Answered: Kafka · deploying to staging',weekly:'Answered: the whole team · sent',billing:'Retried · synced all 3,900 invoices'};
  function fold(shell, open) {
    api.setAttributes(shell,{'data-open':open?'':null,'data-settled':open?'':null});
    shell.firstElementChild.inert=!open;
    shell.style.transition=api.quiet.matches?'none':'grid-template-rows 240ms ease, opacity 200ms ease';
    shell.style.gridTemplateRows=open?'1fr':'0fr';
    shell.style.opacity=open?'1':'0';
  }
  function showCard(show) {
    const [divider,card]=all('fold');
    fold(divider,!show);fold(card,show);
    api.setAttributes(one('done-btn'),{'aria-expanded':String(show)});
    api.setAttributes(one('divider-btn'),{'aria-expanded':String(show)});
    (show?one('done-btn'):one('divider-btn')).focus({preventScroll:true});
  }
  function resolve(row) {
    if(!row.isConnected)return;
    const name=one('name',row).textContent, detail=one('detail',row), button=one('act',row);
    api.setAttributes(row,{'data-kind':'done'});
    api.setAttributes(button,{'data-kind':'done','aria-label':'Open: '+name,'aria-busy':null});
    button.disabled=false; button.replaceChildren(one('act-label',button));
    one('act-label',button).textContent='Open';
    detail.textContent=detail.title=outcomes[row.dataset.row];
    const source=all('row').find(n=>n!==row&&n.dataset.kind==='done');
    one('mark',row).replaceChildren(...[...one('mark',source).childNodes].map(n=>n.cloneNode(true)));
    enter(detail);
    const labels=[];
    for(const counter of all('count')){
      const kind=one('dot',counter).dataset.kind, n=all('row').filter(el=>el.dataset.kind===kind).length;
      const text=n+' '+(kind==='needs-you'?(n===1?'needs you':'need you'):kind);
      counter.style.display=n?'':'none';
      one('n',counter).textContent=text;
      const sep=one('sep',counter);if(sep)sep.style.display=labels.length?'':'none';
      if(n)labels.push(text);
    }
    one('counts').ariaLabel=labels.join(', ');
    const needs=labels.find(l=>l.includes('need'));
    one('sr',one('divider-btn')).textContent=needs?', '+needs:'';
    one('dot',one('divider-btn')).style.display=needs?'':'none';
    one('sr').textContent=name+': done. '+(needs || 'Nothing needs you');
  }
  return {click(e){
    const b=e.target.closest('button');if(!b)return;
    if(b===one('divider-btn')||b===one('done-btn'))showCard(b===one('divider-btn'));
    else if(b===one('more')){
      const open=b.getAttribute('aria-expanded')!=='true';
      fold(one('extra'),open);api.setAttributes(b,{'aria-expanded':String(open)});
      b.firstChild.textContent=open?'Show less':'Show 3 more';
    } else {
      const row=b.closest('[data-row]');if(!row)return;
      if(row.dataset.kind==='failed'){
        if(b.disabled)return true;
        b.disabled=true;b.setAttribute('aria-busy','true');
        api.insert(['span',{p:'ui-awc__spin','aria-hidden':'true'}],b);
        setTimeout(()=>resolve(row),1100);
      } else if(row.dataset.kind==='needs-you')resolve(row);
    }
    return true;
  }};
}
