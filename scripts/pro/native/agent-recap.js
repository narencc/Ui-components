function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rcp');
  const resolved={refund:'Approved',merge:'Merged',sync:'Fixed'};
  let originalFeet;
  function counts(){
    const cards=all('card');
    const open=kind=>cards.filter(c=>c.dataset.kind===kind && ['open','busy'].includes(c.dataset.state)).length;
    for(const lane of all('lane'))one('lane-n',lane).textContent=open(lane.dataset.kind);
    for(const counter of one('counts').children){
      const kind=counter.dataset.kind;
      counter.querySelector('b').textContent=open(kind)+(kind==='done'?cards.filter(c=>c.dataset.state==='resolved').length:0);
    }
  }
  function change(card,state){
    const {cardId:id,kind}=card.dataset,foot=one('card-foot',card),name=one('card-title',card).textContent;
    api.setAttributes(card,{'data-state':state,'data-seen':'true'});
    foot.replaceChildren(...[...originalFeet.get(id).childNodes].map(n=>n.cloneNode(true)));
    const status=one('status',foot);
    if(state==='busy'){
      const main=foot.querySelector('[data-focus="main"]');
      api.setAttributes(main,{'aria-busy':'true',disabled:''});
      one('btn-label',main).textContent=kind==='needs'?'Working…':'Retrying…';
      api.insert(['span',{p:'ui-rcp__spin','aria-hidden':'true'}],main);
    } else if(state!=='open'){
      const action=state==='resolved'?'Undo':'Redo';
      foot.replaceChildren(status);
      status.replaceChildren();
      api.insert(['span',{p:'ui-rcp__state'},state==='resolved'?resolved[id]:'Undone'],status);
      api.insert(['button',{p:'ui-rcp__btn',type:'button','data-focus':action.toLowerCase(),'aria-label':action+': '+name},action],foot);
    }
    counts();enter(foot);
  }
  function highlight(card){
    const dots=all('dot'),index=['tickets','stale','triage','refund','sync','merge'].indexOf(card.dataset.cardId);
    dots.forEach((node,i)=>api.setAttributes(node,{'data-on':i===index?'true':null}));
    one('frame').textContent=one('time',card).textContent+' · '+one('card-title',card).textContent;
  }
  return {
    mounted(){
      originalFeet=new Map(all('card').map(c=>[c.dataset.cardId,one('card-foot',c).cloneNode(true)]));
      for(const card of all('card')){
        api.setAttributes(card,{'data-seen':null});
        card.addEventListener('pointerenter',()=>highlight(card));
        card.addEventListener('focusin',()=>highlight(card));
      }
      counts();
      const order=['tickets','stale','triage','refund','sync','merge'];
      order.forEach((id,i)=>{
        const card=all('card').find(c=>c.dataset.cardId===id);
        setTimeout(()=>{if(card.isConnected){api.setAttributes(card,{'data-seen':'true'});enter(card);}},api.quiet.matches?0:i*140);
      });
    },
    click(e){
      const button=e.target.closest('button'),card=button?.closest('[data-card-id]');
      if(!card || card.dataset.state==='busy')return;
      const action=button.textContent.trim(), name=one('card-title',card).textContent;
      highlight(card);
      if(action==='Review')return true;
      if(action==='Undo'||action==='Redo'){
        change(card,action==='Undo' && card.dataset.kind==='done'?'undone':'open');
        one('sr').textContent=(action==='Undo'?'Undone: ':'Redone: ')+name;
      }else{
        change(card,'busy');
        one('sr').textContent=(card.dataset.kind==='needs'?'Working on: ':'Retrying: ')+name;
        setTimeout(()=>{
          if(!card.isConnected)return;
          change(card,'resolved');one('sr').textContent=resolved[card.dataset.cardId]+': '+name;
        },1000);
      }
      return true;
    }
  };
}
