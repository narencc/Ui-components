function installNative(api) {
  const {one, all, radio, enter} = componentParts(api, 'ui-prc');
  const actions = {once:'Allow once', timed:'Allow for 1 hour', always:'Always allow'};
  const requests = [
    {agent:'Coder',action:'push to main'},
    {agent:'Sales agent',action:'send 40 emails',tool:'Gmail · to customers',risk:'Risky',
      why:"Follow-ups for everyone who started a trial last week and hasn't logged in since.",label:'Recipients',count:40,
      items:[['anna.berg@northwind.com','Trial ends Fri'],['j.chen@lumen.io','Trial ends Sat'],['maria@acme-retail.co','Trial ends Sat']]},
    {agent:'Ops agent',action:'refund $240',tool:'Stripe · live mode',risk:'Destructive',
      why:'Two orders were charged twice after the checkout outage this morning.',label:'Refunds',count:2,
      items:[['Order #4821 · Lena Fischer','$120.00'],['Order #4822 · Tom Okafor','$120.00']]}
  ];
  const timers=new Set(),cards=new Map();
  const clock = t => new Date(t).toLocaleTimeString('en-GB', {hour:'2-digit',minute:'2-digit'});
  let original,stack;
  function stopDemo(){for(const timer of timers)clearTimeout(timer);timers.clear();}
  function later(time,action){timers.add(setTimeout(action,time));}
  function choose(record,scope){
    record.scope=scope;
    radio(all('scope',record.root),all('scope',record.root).find(b=>b.dataset.scope===scope));
    one('btn-label',record.root).textContent=actions[scope];
  }
  function mountRequest(index){
    const request=requests[index];
    const root=index?original.cloneNode(true):stack.firstElementChild;
    const card=one('card',root),ask=one('ask',root),record={root,card,ask,request,scope:'once'};
    cards.set(index,record);
    if(index){
      stack.append(root);
      root.dataset.risk=request.risk.toLowerCase();
      const title=one('title',root);
      title.firstElementChild.textContent=request.agent;title.lastElementChild.textContent=request.action;
      title.id='permission-title-'+index;card.setAttribute('aria-labelledby',title.id);
      one('why',root).id='permission-reason-'+index;card.setAttribute('aria-describedby',one('why',root).id);
      one('sub-text',root).textContent=request.tool;one('sub',root).title=request.tool;one('why',root).textContent=request.why;
      one('risk',root).lastChild.textContent=request.risk;
      one('label-text',root).textContent=request.label;one('count',root).textContent=request.count;
      all('item',root).forEach((el,i)=>{
        const item=request.items[i];if(!item){el.remove();return;}
        one('item-label',el).textContent=item[0];
        const meta=one('item-meta',el)||api.insert(['span',{p:'ui-prc__item-meta'}],el);meta.textContent=item[1];
      });
      if(request.count>request.items.length)api.insert(['button',{type:'button',p:'ui-prc__more','aria-expanded':'false'},'37 more'],one('preview',root));
      if(index===2){
        all('scope',root).find(el=>el.dataset.scope==='always')?.remove();
        api.insert(['span',{p:'ui-prc__hint'},"Destructive actions can't be allowed for always"],one('answer',root));
      }
      enter(root);
    }
    choose(record,'once');return record;
  }
  function restore(record){
    clearInterval(record.tick);record.card.replaceChildren(record.ask);record.card.setAttribute('role','dialog');
    api.setAttributes(record.root,{'data-state':'pending'});choose(record,record.scope);
    one('scope',record.root).focus({preventScroll:true});
  }
  function decide(record,allow,manual=false){
    if(!record||!one('ask',record.root))return;
    const {card,root,request}=record,state=allow?record.scope:'denied';
    card.replaceChildren();card.removeAttribute('role');
    api.setAttributes(root,{'data-state':allow?'allowed':'denied'});
    const result=api.insert(api.model.native.templates[state],card);enter(result);
    const head=one('result-head',root),note=one('result-note',root),now=Date.now();
    const setHead=title=>{head.textContent=title+' · '+request.action;head.title=head.textContent;};
    const message=text=>{note.textContent=text;note.title=text;};
    setHead({once:'Allowed once',timed:'Allowed for 1 hour',always:'Always allowed',denied:'Denied'}[state]);
    if(state==='once')message('At '+clock(now)+" · it won't carry over");
    if(state==='timed'){
      const until=clock(now+3600000);
      const tick=()=>{
        const ratio=Math.max(0,1-(Date.now()-now)/6000);
        message(Math.ceil(ratio*60)+' min left · until '+until);
        one('drain',root).style.transform='scaleX('+ratio+')';
        if(!ratio){
          clearInterval(record.tick);api.setAttributes(root,{'data-state':'expired'});setHead('Access expired');
          message(request.agent+' will ask again');one('ghost',root).textContent='Ask again';one('drain',root).remove();
        }
      };
      tick();record.tick=setInterval(tick,75);
    }
    if(manual)one('ghost',root).focus({preventScroll:true});
  }
  return {
    mounted(){
      stopDemo();for(const record of cards.values())clearInterval(record.tick);cards.clear();
      const opening=one('card').parentElement;stack=opening.parentElement;original=opening.cloneNode(true);
      mountRequest(0);if(api.quiet.matches)return;
      later(1500,()=>choose(cards.get(0),'timed'));later(2870,()=>decide(cards.get(0),true));
      later(4650,()=>mountRequest(1));later(7600,()=>decide(cards.get(1),false));
      later(9380,()=>{cards.get(0).root.remove();cards.delete(0);mountRequest(2);});
      later(12250,()=>decide(cards.get(2),true));later(14100,api.reset);
    },
    click(e){
      const button=e.target.closest('button');if(!button)return;
      const record=[...cards.values()].find(r=>r.root.contains(button));if(!record)return;
      if(button===one('more',record.root)){
        stopDemo();
        const expanded=button.getAttribute('aria-expanded')==='true';
        const list=one('item',record.root).parentElement;
        list.querySelectorAll('[data-extra-recipient]').forEach(el=>el.remove());
        if(!expanded)for(let i=record.request.items.length+1;i<=record.request.count;i++){
          const row=one('item',record.root).cloneNode(true);row.dataset.extraRecipient='';
          one('item-label',row).textContent='customer'+i+'@example.com';one('item-meta',row)?.remove();list.append(row);
        }
        button.ariaExpanded=String(!expanded);button.textContent=expanded?'37 more':'Show less';
      }
      else if(button.dataset.scope){if(button.dataset.scope===record.scope)return true;stopDemo();choose(record,button.dataset.scope);}
      else if(button===one('ghost',record.root)){stopDemo();restore(record);}
      else if(all('btn',record.root).includes(button)){stopDemo();decide(record,button.contains(one('btn-label',record.root)),true);}
      return true;
    }
  };
}
