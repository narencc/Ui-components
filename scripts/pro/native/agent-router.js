function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-artrc'),{tickets,jobs}=api.model.native.data,t=api.model.native.templates;
  const names=['Billing','Tech support','Sales','Support lead'],seed=['Invoice address change','API returns 502'];
  let destinations,request,index,routing,timer,working,last,filter,panel,inspected,humanList;
  const node=kind=>api.stage.querySelector('[data-part~="ui-artrc__node"][data-kind="'+kind+'"]');
  function close(){
    panel?.remove();panel=null;inspected=null;
    api.stage.querySelectorAll('[aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));
  }
  function open(title,trigger){
    close();if(!tickets[title]||!trigger)return;inspected=title;trigger.setAttribute('aria-expanded','true');
    const ticket=tickets[title],owner=destinations.get(title),spot=trigger.getBoundingClientRect(),dark=document.documentElement.classList.contains('dark');
    panel=document.createElement('section');panel.addEventListener('click',e=>e.stopPropagation());panel.setAttribute('role','dialog');panel.setAttribute('aria-label',title);
    Object.assign(panel.style,{position:'fixed',zIndex:'25',width:'248px',maxWidth:'calc(100vw - 12px)',boxSizing:'border-box',padding:'10px',borderRadius:'8px',fontSize:'12px',lineHeight:'16px',color:dark?'#eee':'#333',background:dark?'#202022':'white',boxShadow:'0 0 0 1px #8884,0 16px 36px #0004'});
    api.stage.append(panel);
    const heading=document.createElement('strong'),dismiss=document.createElement('button');heading.textContent=title;dismiss.type='button';dismiss.ariaLabel='Close';dismiss.textContent='×';dismiss.style.float='right';dismiss.onclick=close;
    const desc=document.createElement('p');desc.textContent=ticket.text;panel.append(dismiss,heading,desc);
    const scores={...ticket.scores};
    if(routing||destinations.has(title))scores[names[ticket.dest??seed.indexOf(title)]]=ticket.pct+'%';
    const choices=names.map((v,i)=>({v,i,p:scores[v]||'—'})).sort((a,b)=>(parseInt(b.p)||0)-(parseInt(a.p)||0));
    for(const {v,i,p} of choices){
      const b=document.createElement('button');b.type='button';b.ariaLabel=(owner===i?'Sent to ':'Send to ')+v+(p==='—'?'':', '+p);
      Object.assign(b.style,{display:'flex',alignItems:'center',gap:'8px',width:'100%',font:'inherit',color:'inherit',background:'transparent',border:'0',padding:'3px',cursor:'pointer'});
      const label=document.createElement('span'),value=document.createElement('span'),rail=document.createElement('span'),fill=document.createElement('i');
      label.textContent=v;value.textContent=p;label.style.width='80px';label.style.textAlign='left';Object.assign(rail.style,{flex:'1',height:'3px',background:'#8883'});Object.assign(fill.style,{display:'block',height:'100%',width:(parseInt(p)||0)+'%',background:['#9676dc','#34abc8','#49ba82','#dfa45c'][i]});rail.append(fill);b.append(label,rail,value);
      b.onclick=()=>{if(owner!==i){const incoming=request===title;destinations.delete(title);destinations.set(title,i);last=title;if(incoming){index++;request=jobs[index];routing=false;}paint();open(title,findMail(title)||[...api.stage.querySelectorAll('[data-ticket]')].find(el=>el.dataset.ticket===title)||node('router'));}};panel.append(b);
    }
    const reason=document.createElement('p');reason.textContent=ticket.why;panel.append(reason);
    panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,spot.left))+'px';
    panel.style.top=(spot.bottom+panel.offsetHeight+6>innerHeight?Math.max(4,spot.top-panel.offsetHeight-6):spot.bottom+6)+'px';enter(panel);
  }
  function findMail(title){return all('mail').find(m=>m.dataset.ticket===title);}
  function paint(){
    const ticket=tickets[request],router=node('router'),incoming=node('request'),lanes=all('lane');
    incoming.style.display=ticket?'':'none';
    const slot=one('slot');if(slot)one('slot-empty',slot)?.remove();
    if(ticket){
      one('name',incoming).textContent=request;one('model',incoming).textContent=ticket.sender;
      one('act',incoming).textContent=ticket.text;one('status',incoming).textContent=routing?'Routing':'New';
      one('last',incoming).textContent=routing?'Matching an agent…':'In the queue';
      api.setAttributes(incoming,{'data-status':routing?'routing':'idle'});
    }else if(slot)api.insert(t.noRequest,slot);
    one('act',router).textContent=routing?'Reading “'+request+'”':'Waiting for requests';one('status',router).textContent=routing?'Routing':'Idle';
    api.setAttributes(router,{'data-status':routing?'routing':'idle'});
    one('num',router).textContent=(routing?ticket.pct:tickets[last]?.pct||96)+'% sure';one('last',router).textContent=routing?request:last;
    const pending=[...destinations].filter(([,n])=>n===3).map(([title])=>title);
    if(one('human-n'))one('human-n').textContent=pending.length;humanList=pending;
    const normal=destinations.size-pending.length;
    one('sum').textContent=(routing?'1 routing · ':'')+(pending.length?pending.length+' needs you · ':'')+normal+' routed';
    const agents=all('node').filter(el=>el.dataset.kind==='agent');
    if(!lanes.length){
      const queue=all('node').filter(el=>el.dataset.kind==='request').slice(1);
      const delivered=[...destinations].reverse().slice(0,queue.length);
      queue.forEach((card,i)=>{
        const assignment=delivered[i];card.style.display=assignment?'':'none';if(!assignment)return;
        const [title,owner]=assignment,ticket=tickets[title];card.dataset.ticket=title;card.tabIndex=0;
        one('name',card).textContent=title;one('model',card).textContent=ticket.sender;one('act',card).textContent=ticket.text;
        one('last',card).textContent=names[owner]+' · '+ticket.pct+'% sure';card.ariaLabel=title+', to '+names[owner];
      });
    }
    agents.forEach((card,i)=>{
      const lane=lanes[i];
      const assigned=[...destinations].filter(([,n])=>i===n).map(([title])=>title).reverse();
      const busy=working?.i===i;
      one('act',card).textContent=busy?working.label:'Waiting for work';
      one('num',card).textContent=(assigned.length+(i===1?1:0))+' in queue';one('last',card).textContent=assigned[0]||'Nothing yet';
      api.setAttributes(card,{'aria-pressed':String(filter===i),'data-status':busy?'working':'idle'});
      (lane||card).style.opacity=filter<0||filter===i?'1':'.55';
      if(!lane){one('status',card).textContent=busy?'Working':i===3&&pending.length?'Needs you':'Idle';return;}
      const inbox=one('inbox',lane);one('inbox-n',inbox).textContent=assigned.length;
      one('inbox-empty',inbox)?.remove();one('inbox-list',inbox)?.remove();
      if(!assigned.length){api.insert(t.empty,inbox);return;}
      const list=api.insert(['ul',{p:'ui-artrc__inbox-list'}],inbox);
      for(const title of assigned){
        const ticket=tickets[title],li=api.insert(['li',{}],list),el=api.insert(t.mail,li);el.dataset.ticket=title;one('mail-title',el).textContent=title;one('mail-from',el).textContent=ticket.sender;
        el.querySelector('b').textContent=ticket.pct+'%';const tags=one('mail-tags',el);tags.replaceChildren();
        ticket.tags.forEach(tag=>api.insert(['span',{p:'ui-artrc__mail-tag'},tag],tags));
      }
    });
    all('link').forEach((link,i)=>api.setAttributes(link,{'data-lit':routing&&i===ticket?.dest?'':null}));
  }
  function advance(){
    if(panel){timer=setTimeout(advance,450);return;}
    if(!request){reset();return;}
    if(!routing){routing=true;working=null;paint();timer=setTimeout(advance,1050);return;}
    const ticket=tickets[request];destinations.set(request,ticket.dest);last=request;working={i:ticket.dest,label:ticket.work};
    index++;request=jobs[index];routing=false;paint();timer=setTimeout(advance,request?2350:4100);
  }
  function reset(){
    close();clearTimeout(timer);destinations=new Map(seed.map((s,i)=>[s,i]));filter=-1;index=0;request=jobs[0];last=seed[0];routing=false;working=null;paint();timer=setTimeout(advance,1500);
  }
  function interact(e){
    if(panel?.contains(e.target))return true;
    const mail=e.target.closest('[data-ticket]');if(mail){open(mail.dataset.ticket,mail);return true;}
    const card=e.target.closest('[data-kind]');if(card===node('request')&&request){open(request,card);return true;}
    if(card?.dataset.kind==='agent'){const i=all('node').filter(el=>el.dataset.kind==='agent').indexOf(card);filter=filter===i?-1:i;close();paint();return true;}
    if(e.target.closest('[data-part$="__human"]')&&humanList.length){open(humanList[0],one('human'));return true;}
    close();
  }
  return {mounted:reset,click:interact,keydown(e){if(e.key==='Escape'){close();return true;}if(['Enter',' '].includes(e.key)&&e.target.hasAttribute('tabindex')){e.preventDefault();return interact(e);}}};
}
