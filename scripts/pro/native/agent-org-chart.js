function installNative(api){
  const parts=componentParts(api,'ui-aocc'),{one,all,enter}=parts,t=api.model.native.templates,popup=diagramDialog(api,parts);
  const requests=[
    {owner:1,agent:3,name:'Refunds',text:'Refund €640 for order #48213?',note:t.noteRefund},
    {owner:4,agent:6,name:'Test runner',text:'One flaky test – rerun or skip?',note:t.noteTest}
  ];
  let pending,timers,docs,labels;
  function status(i){return requests.some(r=>r.agent===i&&pending.has(r))?'Waiting':i===7&&!docs?'Idle':'Working';}
  function details(){
    const card=popup.element;if(!card)return;
    const i=all('card').indexOf(popup.anchor),ask=one('ask',card);ask?.remove();
    const req=requests.find(r=>r.owner===i&&pending.has(r));
    if(req){
      const section=api.insert(t.ask,card);one('pop-head',card).after(section);
      one('ask-from',section).textContent=req.name+' asks';one('ask-text',section).textContent=req.text;
    }
    const facts=one('facts',card);
    if(facts){
      [...facts.children].filter(n=>n.firstElementChild.textContent==='Asks').forEach(n=>n.remove());
      const q=requests.find(r=>r.agent===i&&pending.has(r));
      if(q)api.insert(['div',{},['dt',{},'Asks'],['dd',{},one('name',all('card')[q.owner]).textContent+' – '+q.text]],facts);
    }
    const statusEl=one('status',card);if(statusEl)statusEl.textContent=status(i);
    const members=i===1?[2,3]:i===4?[5,6,7]:[];
    const list=one('pop-list',card);
    members.forEach((n,j)=>{const el=list?.children[j]?.lastElementChild;if(el)el.textContent=status(n);});
    popup.position();
  }
  function paint(){
    const cards=all('card');
    cards.forEach((card,i)=>{
      const req=requests.find(r=>r.owner===i&&pending.has(r)),agent=card.dataset.kind==='agent',word=status(i);
      const label=labels[i].replace(/, (Working|Waiting|Idle),/,', '+word+',').replace(/, \d+ request waiting/,'');
      api.setAttributes(card,{'aria-label':label+(req?', 1 request waiting':''),'aria-selected':String(card===popup.anchor)});
      const st=one('status',card);
      if(agent&&st){st.textContent=word;api.setAttributes(st,{'data-status':word.toLowerCase()});}
      const note=one('asking',card);
      if(req&&!note){const marker=api.insert(req.note,one('foot',card)||card);enter(marker);}
      if(!req)note?.remove();
      const owned=one('owns',card);if(owned)owned.style.display=req?'none':'';
    });
    const head=one('state');head.querySelector('[data-requests]')?.remove();
    if(pending.size){
      const count=api.insert(['span',{p:'ui-aocc__wait','data-requests':''},pending.size+' waiting'],head);head.prepend(count);
    }
    one('roll',one('count')).textContent=[2,3,5,6,7].filter(i=>status(i)==='Working').length;
    details();
  }
  function loop(){
    timers.forEach(clearTimeout);timers=[];docs=false;pending.clear();paint();
    function after(ms,fn){timers.push(setTimeout(()=>{fn();paint();},ms));}
    requests.forEach((q,i)=>after(i?7800:1540,()=>{pending.add(q);one('sr').textContent=q.name+' asks '+one('name',all('card')[q.owner]).textContent+': '+q.text;}));
    after(5000,()=>docs=true);
    after(11950,()=>pending.delete(requests[0]));
    after(15220,()=>pending.delete(requests[1]));
    after(18500,()=>docs=false);timers.push(setTimeout(loop,20300));
  }
  function choose(card){
    popup.open(card,t['person'+all('card').indexOf(card)]);paint();
  }
  return {
    mounted(){popup.close();(timers||[]).forEach(clearTimeout);timers=[];labels=all('card').map(c=>c.ariaLabel);pending=new Set();loop();},
    click(e){
      const b=e.target.closest('button');
      if(b&&['Reply','Approve'].includes(b.textContent)){
        const req=requests.find(r=>r.owner===all('card').indexOf(popup.anchor));pending.delete(req);paint();return true;
      }
      const card=e.target.closest('[role=treeitem]');if(card){choose(card);return true;}
    },
    keydown(e){
      const cards=all('card'),i=cards.indexOf(e.target);if(i<0)return;
      if(['Enter',' '].includes(e.key)){e.preventDefault();choose(cards[i]);return true;}
      const n={ArrowLeft:i-1,ArrowUp:i-1,ArrowDown:i+1,ArrowRight:i+1,Home:0,End:cards.length-1}[e.key];
      if(n!==undefined){e.preventDefault();cards[Math.min(cards.length-1,Math.max(0,n))].focus();return true;}
    }
  };
}
