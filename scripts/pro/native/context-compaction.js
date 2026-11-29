function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-cpxc');
  const templates=api.model.native.templates, feed=Object.keys(templates).filter(k=>k.startsWith('entry'));
  const capacity=200000,trigger=160000;
  const short=n=>n<1000?String(n):Number((n/1000).toPrecision(3))+'K';
  const count=s=>Math.round(parseFloat(s)*(s.endsWith('K')?1000:1));
  let entries,position,timer,compacting;
  function total(){return entries.reduce((n,e)=>n+e.tokens,0);}
  function draw(){
    const used=total(),track=one('track');track.replaceChildren();
    for(const e of entries){
      const slice=api.insert(templates.slice,track);slice.style.width=100*e.tokens/capacity+'%';slice.style.setProperty('--ui-cpxc-c','var(--ui-cpxc-k-'+e.kind+')');
    }
    one('pct').textContent=Math.round(100*used/capacity)+'%';one('meta').querySelector('b').textContent=short(used);
    one('meta-end').textContent=short(capacity-used)+' left · compacts at 160K';
    api.setAttributes(one('meter'),{'aria-valuenow':String(used),'aria-valuetext':short(used)+' of 200K tokens'});
    one('btn').disabled=compacting;
  }
  function append(){
    if(compacting)return;
    if(position===feed.length){timer=setTimeout(api.reset,3200);return;}
    const el=api.insert(templates[feed[position++]],one('list')),tokens=count(one('tokens',el).textContent);
    entries.push({el,tokens,kind:el.dataset.kind});enter(el);draw();
    if(total()>=trigger)compact();else timer=setTimeout(append,630);
  }
  function compact(){
    if(compacting||entries.length<5)return;
    clearTimeout(timer);compacting=true;draw();
    const folded=entries.slice(2,-2),size=folded.reduce((n,r)=>n+r.tokens,0);
    for(const {el} of folded)if(!api.quiet.matches)el.animate([{opacity:1},{opacity:.28,translate:'0 -3px'}],{duration:420,fill:'forwards'});
    timer=setTimeout(()=>{
      const el=api.insert(templates.summary,one('list'));folded[0].el.before(el);
      for(const row of folded)row.el.remove();
      const tokens=Math.max(100,Math.round(size*.052/100)*100);
      one('ghosts',el)?.remove();one('tokens',el).textContent=short(tokens);one('was',el).textContent=folded.length+' entries · '+short(size);
      const title=position>=13?'Summary – bug found and fixed, all tests pass':'Summary of earlier work';
      one('label',el).textContent=title;el.ariaLabel=title+', '+short(tokens)+' tokens';
      entries.splice(2,folded.length,{el,kind:'summary',tokens});compacting=false;enter(el);draw();
      one('sr').textContent='Compacted '+folded.length+' entries, '+short(size)+' to '+short(tokens)+' tokens';timer=setTimeout(append,750);
    },800);
  }
  return {
    mounted(){clearTimeout(timer);position=0;compacting=false;entries=all('row').map(el=>({el,kind:el.dataset.kind,tokens:count(one('tokens',el).textContent)}));timer=setTimeout(append,850);},
    click(e){if(e.target.closest('button')===one('btn')){compact();return true;}}
  };
}
