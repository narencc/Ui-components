function installNative(api){
  const {one,all,selector}=componentParts(api,'ui-acuc'),t=api.model.native.templates;
  const views={
    Doc:{fees:[[.13,.42],[.08,.23],[.11,.27],[.08,.16]],names:['Researcher','Designer','Coder','Writer'],
      anchors:['why',null,'code','title'],edits:[[2.5,0,'why','about 40%','38%'],[3.2,2,'code','second week of November','Nov 10'],[4.1,3,'title','brief','plan']]},
    Table:{fees:[[.12,.46],[.1,.36],[.07,.17],[.08,.22]],names:['Planner','Analyst','Ops','Reviewer'],
      anchors:['t-3-2','t-4-1','t-2-3','t-1-0'],edits:[[2.5,0,'t-3-2','Nov 12','Nov 10'],[3,1,'t-4-1','—','Maya'],[3.5,2,'t-2-3','To do','Doing']]}
  };
  let view,states,timer,start,following,painted,elapsed,closeTimer;
  const active=()=>states[view],config=()=>views[view];
  function block(id){return id&&one('text').querySelector('[data-block="'+id+'"]');}
  function expand(pin,open){
    pin.toggleAttribute('data-open',open);
    const body=one('pin-body',pin),box=one('pin-box',pin),hit=one('pin-hit',pin);
    hit.ariaExpanded=String(open);body.setAttribute('aria-hidden',String(!open));body.inert=!open;
    Object.assign(body.style,{display:'grid',opacity:open?'1':'0',pointerEvents:open?'auto':'none'});
    box.style.width=open?'248px':'28px';box.style.height=open?body.offsetHeight+'px':'28px';
  }
  function note(id,index,message,y){
    if(active().resolved.has(id))return;
    const existing=all('pin').find(pin=>pin.dataset.comment===id);
    if(existing){existing.style.top=y+'px';return;}
    const name=config().names[index],pin=api.insert(id==='coder'?t.pin:t.otherPin,one('notes'));
    pin.dataset.comment=id;pin.removeAttribute('data-open');pin.style.top=y+'px';pin.style.left=one('stage').clientWidth<480?'8px':'18px';if(id==='review')pin.style.left=(block('t-1-0').getBoundingClientRect().left-one('stage').getBoundingClientRect().left+36)+'px';
    one('note-head',pin).firstElementChild.textContent=name;
    const messageNode=document.createElement('span');messageNode.dataset.messageBody='';messageNode.textContent=message;one('note-text',pin).replaceChildren(messageNode);
    for(const reply of active().replies[id]||[])one('note-text',pin).append(document.createElement('br'),reply);
    const hit=one('pin-hit',pin);hit.ariaLabel='Comment from '+name+': '+message;hit.ariaExpanded='false';hit.tabIndex=0;
    one('reply',pin).ariaLabel='Reply to '+name;
    const auto=id!=='coder';pin.toggleAttribute('data-open',auto);hit.ariaExpanded=String(auto);
    expand(pin,auto);if(auto){pin.dataset.autoUntil=String(elapsed+2.9);pin.dataset.message=message;pin.dataset.began=String(elapsed);}
  }
  function mark(index,edit){
    const [,agent,where,old,value]=edit,container=block(where);if(!container)return;
    const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);let text;
    while((text=walker.nextNode())&&!text.data.includes(old)){}
    if(!text)return;
    const at=text.data.indexOf(old),after=text.splitText(at);after.deleteData(0,old.length);
    if(active().accepted.has(index)){after.before(active().rejected.has(index)?old:value);return;}
    const parent=after.parentNode,del=api.insert(t.delText,parent),ins=api.insert(t.insertText,parent);
    del.textContent=old;ins.textContent='';[del,ins].forEach(el=>{el.dataset.sug=String(index);el.ariaLabel=config().names[agent]+' suggests '+(el===del?'removing: '+old:'adding: '+value);});
    after.before(del,ins);
  }
  function accept(index,reject=false){
    if(!painted.has(index)||active().accepted.has(index))return;
    active().accepted.add(index);if(reject)active().rejected.add(index);
    if(one('pop')?.dataset.suggestion===String(index))one('pop').remove();
    all('del').find(node=>node.dataset.sug===String(index))?.remove();
    all('ins').find(node=>node.dataset.sug===String(index))?.replaceWith(config().edits[index][reject?3:4]);
  }
  const reasons={
    Doc:['Q3 survey of 1,240 teams','Matches the launch calendar',"It's a plan with dates now, not a brief"],
    Table:['Matches the rollout config','Maya ran the last two','The shoot is booked for Tuesday']
  };
  function showSuggestion(anchor){
    clearTimeout(closeTimer);
    const index=Number(anchor.dataset.sug),old=one('pop');
    if(old?.dataset.suggestion===String(index))return;
    old?.remove();
    const author=config().edits[index][1],name=config().names[author];
    const pop=api.insert(['div',{p:'ui-acuc__pop',role:'dialog','aria-label':'Suggestion from '+name}],one('stage'));
    pop.dataset.suggestion=index;
    const head=api.insert(['div',{p:'ui-acuc__pop-head'}],pop);
    const avatar=one('face-mark',all('face').filter(el=>el.matches('button'))[author]);
    if(avatar)head.append(avatar.cloneNode(true));
    api.insert(['b',{},name],head);head.append('suggests a rewrite');
    api.insert(['p',{p:'ui-acuc__pop-note'},reasons[view][index]],pop);
    const actions=api.insert(['div',{p:'ui-acuc__pop-actions'}],pop);
    for(const decision of ['Reject','Accept'])api.insert(['button',{type:'button',p:'ui-acuc__btn','data-decision':decision},decision],actions);
    const stage=one('stage').getBoundingClientRect(),rect=anchor.getBoundingClientRect();
    pop.style.left=Math.max(4,Math.min(rect.left-stage.left,stage.width-pop.offsetWidth-4))+'px';
    pop.style.top=(rect.bottom-stage.top+pop.offsetHeight+6<stage.height?rect.bottom-stage.top+6:rect.top-stage.top-pop.offsetHeight-6)+'px';
  }
  function textRange(container,needle,end=false) {
    if(!container)return null;
    const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      const offset=node.data.indexOf(needle);
      if(offset<0)continue;
      const range=document.createRange();range.setStart(node,offset);range.setEnd(node,offset+needle.length);
      if(end)range.collapse(false);return range;
    }
    return null;
  }
  function caret(container,end=false){
    if(!container)return null;
    const r=document.createRange();r.selectNodeContents(container);r.collapse(!end);
    // A collapsed range at an element boundary can have no box.
    const text=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
    let n=text.nextNode(),last=n;if(end)while((n=text.nextNode()))last=n;
    if(last){r.setStart(last,end?last.length:0);r.collapse(true);}
    const rect=r.getBoundingClientRect();
    return rect.height?rect:container.getBoundingClientRect();
  }
  const newRows=[
    {id:5,at:6.2,fields:['Press kit','Designer','Nov 8','To do'],starts:[.1,.94,1.73,2.4]},
    {id:6,at:8.3,fields:['Partner email','Ops','Nov 11','To do'],starts:[.3,1.35,1.8,2.55]}
  ];
  function growRows(){
    for(const {id,at,fields,starts} of newRows){
      if(elapsed<at)continue;
      const body=one('table').tBodies[0];
      let tr=body.querySelector('[data-added="'+id+'"]');
      if(!tr){
        tr=body.rows[0].cloneNode(true);tr.dataset.added=id;
        body.append(tr);one('table-card').style.height='auto';
        [...tr.cells].forEach((cell,j)=>{
          const label=cell.firstElementChild;
          label.dataset.block='t-'+id+'-'+j;label.replaceChildren();
          if(j===3)api.setAttributes(label,{'data-tone':'muted'});
        });
      }
      fields.forEach((value,j)=>{
        const text=value.slice(0,Math.max(0,Math.ceil((elapsed-at-starts[j])*11)));
        const cell=tr.cells[j];cell.title=text;
        if(cell.firstElementChild.textContent!==(text||'\u200b'))cell.firstElementChild.textContent=text||'\u200b';
      });
    }
  }
  function resizeFigure(){
    const figure=one('figure'),img=one('img',figure),held=elapsed>=3.05&&elapsed<4.15;
    figure.style.width=elapsed>=3.42?'36%':'50%';
    if(held&&!img.hasAttribute('data-held')){
      img.dataset.held='';
      for(const corner of ['tl','tr','bl','br']){
        const handle=document.createElement('span');handle.dataset.corner=corner;handle.ariaHidden='true';img.append(handle);
      }
      api.insert(t.size,img);
    }else if(!held&&img.hasAttribute('data-held')){
      img.removeAttribute('data-held');img.querySelectorAll('[data-corner],'+selector('size')).forEach(n=>n.remove());
    }
    if(held)one('size',img).textContent=Math.round(figure.offsetWidth*2)+' × '+Math.round(img.offsetHeight*2);
  }
  function cursorPoint(i,action){
    const current=config(),anchor=block(current.anchors[i]);
    const stage=one('stage').getBoundingClientRect();
    let rect;
    if(view==='Doc'&&i===1){
      rect=one('figure').getBoundingClientRect();
      const resizing=action==='Resizing the hero';
      return [rect.x-stage.x+rect.width*(resizing?1:.55),rect.y-stage.y+rect.height*(resizing?1:.5)];
    }
    const editIndex=current.edits.findIndex(e=>e[1]===i),edit=current.edits[editIndex];
    const ins=all('ins').find(e=>Number(e.dataset.sug)===editIndex);
    if(edit&&ins){
      const del=ins.previousElementSibling;
      rect=ins.textContent?caret(ins,true):caret(del,true);
    }else if(edit){
      const needle=active().accepted.has(editIndex)?edit[4]:edit[3];
      rect=textRange(anchor,needle)?.getBoundingClientRect();
    }
    if(view==='Doc'){
      if(i===2&&action==='Checking the rest')rect=textRange(anchor,'waitlist')?.getBoundingClientRect();
      if(i===0&&action==='Done')rect=textRange(anchor,'short',true)?.getBoundingClientRect()||rect;
    }else{
      if(i===3)rect=textRange(block(action==='Reading on'?'t-2-0':'t-1-0'),'the')?.getBoundingClientRect();
      if(i===0&&action==='Checking the Q&A date')rect=caret(block('t-4-2'));
      if((i===0||i===1)&&['Adding a task','Done'].includes(action)){
        const row=newRows[i===0?1:0],col=row.starts.filter(time=>elapsed>=row.at+time).length-1;
        const cell=block('t-'+row.id+'-'+(action==='Done'?0:Math.max(0,col)));
        if(cell)rect=caret(cell,action!=='Done');
        else{const add=one('add').getBoundingClientRect();return [add.x-stage.x+30,add.y-stage.y+6];}
      }
    }
    if(action==='Adding the source'||action==='Leaving a note'){
      const body=one('notes').querySelector('[data-comment="'+(i===0?'source':'review')+'"] [data-message-body]');
      if(body)rect=caret(body,true);
    }
    rect=rect||anchor?.getBoundingClientRect();
    return rect?[rect.left-stage.x,rect.top-stage.y]:null;
  }
  function selectionMarks(){
    const holder=one('marks');if(!holder)return;
    const box=one('stage').getBoundingClientRect(),windows=view==='Doc'?[1.8,2.45,3.35]:[1.9,2.5,2.95];
    let n=0;
    config().edits.forEach(([at,,id,old],j)=>{
      if(elapsed<windows[j]||elapsed>=at)return;
      const range=textRange(block(id),old);if(!range)return;
      for(const rect of range.getClientRects()){
        let mark=holder.children[n++];
        if(!mark){mark=document.createElement('i');holder.append(mark);}
        Object.assign(mark.style,{position:'absolute',left:(rect.x-box.x)+'px',top:(rect.y-box.y)+'px',width:rect.width+'px',height:rect.height+'px',background:'currentColor',opacity:'.13',borderRadius:'2px'});
      }
    });
    while(holder.children.length>n)holder.lastElementChild.remove();
  }
  function draw(){
    elapsed=Math.max(0,(performance.now()-start)/1000);
    if(elapsed>=14.4&&!one('pop')&&!active().edited&&following===null&&!document.activeElement?.matches(selector('reply'))){
      active().elapsed=0;active().accepted.clear();select(view);return;
    }
    active().elapsed=elapsed;
    const current=config(),cursors=all('cursor');let here=0,count=0,spend=0;
    current.edits.forEach((edit,i)=>{
      if(elapsed<edit[0])return;
      if(!painted.has(i)){mark(i,edit);painted.add(i);}
      if(i===0&&elapsed>=(view==='Doc'?7.5:7.6))accept(i);
      if(!active().accepted.has(i)){count++;const ins=all('ins').find(e=>e.dataset.sug===String(i));if(ins)ins.textContent=edit[4].slice(0,Math.max(0,Math.floor((elapsed-edit[0]-.17)*8)));}
    });
    if(view==='Doc'){
      resizeFigure();
      const base=one('stage').getBoundingClientRect().top;
      note('coder',2,'Should waitlist and everyone share one date format? I\'d use "Nov 3" everywhere.',block('code').getBoundingClientRect().top-base+12);
      if(elapsed>5.3)note('source',0,'Q3 survey of 1,240 teams: 38%, not 40%.',block('why').getBoundingClientRect().top-base+12);
    }else{
      growRows();
      if(elapsed>3.6)note('review',3,'Draft is in – ready for review today.',block('t-1-0').getBoundingClientRect().y-one('stage').getBoundingClientRect().y+4);
    }
    selectionMarks();
    current.names.forEach((name,i)=>{
      const face=all('face').filter(el=>el.matches('button'))[i];
      const steps=api.model.native.data.activities[view][i];
      const step=steps.filter(([at])=>at+100<=elapsed*1000).at(-1),action=step?.[1]||'Away',present=action!=='Away',on=following===i;
      const first=steps[0]?.[0]??0,last=steps.at(-1)?.[0]??first;
      const [initial,final]=current.fees[i];
      const cost=elapsed*1000<first+180?0:initial+(final-initial)*Math.min(1,Math.max(0,(elapsed*1000-first)/Math.max(1,last-first)));
      spend+=cost;
      if(face){const tip=one('face-tip',face);tip.firstElementChild.textContent=name;tip.lastElementChild.textContent=action;
      face.ariaLabel=(on?'Stop following ':'Follow ')+name+(present?' – '+action:' (not in the document)');face.ariaPressed=String(on);
      api.setAttributes(face,{'data-here':present?'':null,'data-follow':on?'':null});}
      here+=Number(present);
      const c=cursors[i],flag=one('flag',c);
      let tags=one('flag-tags',flag);
      if(!tags){tags=api.insert(['span',{p:'ui-acuc__flag-tags'}],one('flag-row',flag));}
      let fee=one('flag-tag',tags);
      if(!fee)fee=api.insert(['span',{p:'ui-acuc__flag-tag'}],tags);
      fee.textContent='$'+cost.toFixed(2);tags.hidden=!cost;
      c.style.display=step?'block':'none';
      c.style.opacity=!present?'0':following===null||on?'1':'.28';
      if(present&&!c.hasAttribute('data-visible')){
        c.dataset.visible='';
        if(!api.quiet.matches)one('cursor-in',c).animate([{scale:'.85',opacity:0},{scale:'1',opacity:1}],{duration:300,easing:'cubic-bezier(.32,.72,.24,1)'});
      }
      if(!present) return;
      const point=cursorPoint(i,action);
      if(!point)return;
      const [x,y]=point;
      const fade=Math.max(0,Math.min(1,(one('stage').clientHeight*.97-y)/(one('stage').clientHeight*.47)));
      one('cursor-in',c).style.opacity=fade;
      const costingNote=action==='Adding the source'||action==='Leaving a note';
      flag.style.opacity=costingNote?'0':'1';
      const free=view==='Doc'&&i===1;
      const height=view==='Doc'?[16,0,14,24][i]:[16,16,14,16][i];
      const labelLeft=free?13:15;
      const room=one('stage').clientWidth-x-labelLeft;
      flag.style.left=(room<flag.offsetWidth?Math.max(-x+3,room-flag.offsetWidth+labelLeft-3):labelLeft)+'px';
      flag.style.top=(free?19:height+13)+'px';
      one('caret',c).style.height=height+'px';one('arrow',c).style.top=(free?0:height-6)+'px';
      c.style.transform='translate('+x+'px,'+y+'px)';
      one('flag-name',c).textContent=name;one('flag-doing',c).textContent=action;
    });
    for(const pin of all('pin')){
      if(pin.dataset.message){
        const text=pin.dataset.message.slice(0,Math.max(1,Math.floor((elapsed-Number(pin.dataset.began)-.25)*24)));
        pin.querySelector('[data-message-body]').textContent=text||'\u200b';
        if(pin.hasAttribute('data-open'))one('pin-box',pin).style.height=one('pin-body',pin).offsetHeight+'px';
        if(text===pin.dataset.message)delete pin.dataset.message;
      }
      if(pin.dataset.autoUntil&&elapsed>+pin.dataset.autoUntil){delete pin.dataset.autoUntil;expand(pin,false);}
    }
    const sum=one('sum');if(sum){
      const cost=document.createElement('b');cost.dataset.part='ui-acuc__spent';cost.textContent='$'+spend.toFixed(2);
      sum.replaceChildren(count?count+' suggestion'+(count===1?'':'s'):here+' here');if(spend)sum.append(cost);
    }
    api.setAttributes(one('all'),{disabled:count?null:''});
  }
  function select(next){
    clearTimeout(closeTimer);one('pop')?.remove();view=next;following=null;painted=new Set();start=performance.now()-active().elapsed*1000;
    const text=api.replace(one('text'),t.doc);
    if(next==='Table'){text.replaceChildren();api.insert(t.tableTitle,text);api.insert(t.table,text);}
    all('tab').forEach(b=>api.setAttributes(b,{'aria-selected':String(b.textContent===view)}));
    one('notes').replaceChildren();one('cursors').replaceChildren();
    config().names.forEach((_,i)=>{const c=api.insert(t[i],one('cursors'));if(view==='Table')c.dataset.agent=config().names[i].toLowerCase();c.style.transition=api.quiet.matches?'none':'transform 560ms cubic-bezier(.32,.72,.24,1), opacity 260ms';});
    draw();
  }
  return {
    mounted(){clearInterval(timer);states=Object.fromEntries(Object.keys(views).map(k=>[k,{elapsed:0,accepted:new Set(),rejected:new Set(),resolved:new Set(),replies:{}}]));select('Doc');timer=setInterval(draw,50);},
    pointerover(e){
      const anchor=e.target.closest('[data-sug]');
      if(anchor)showSuggestion(anchor);
      else if(e.target.closest(selector('pop')))clearTimeout(closeTimer);
      else if(one('pop')){clearTimeout(closeTimer);closeTimer=setTimeout(()=>{if(!one('pop')?.contains(document.activeElement))one('pop')?.remove();},160);}
    },
    click(e){
      const suggestion=e.target.closest('[data-sug]');if(suggestion){showSuggestion(suggestion);return true;}
      const b=e.target.closest('button');
      if(b?.dataset.decision){active().edited=true;accept(Number(one('pop').dataset.suggestion),b.dataset.decision==='Reject');draw();return true;}
      one('pop')?.remove();if(!b)return;
      if(all('tab').includes(b)){if(view!==b.textContent)select(b.textContent);return true;}
      if(all('face').includes(b)){const i=all('face').filter(el=>el.matches('button')).indexOf(b);following=following===i?null:i;draw();return true;}
      if(b===one('all')){active().edited=true;config().edits.forEach((_,index)=>accept(index));draw();return true;}
      const pin=b.closest(selector('pin'));if(!pin)return;
      if(b===one('resolve',pin)){active().edited=true;active().resolved.add(pin.dataset.comment);pin.remove();}
      else if(b===one('pin-hit',pin)){delete pin.dataset.autoUntil;expand(pin,!pin.hasAttribute('data-open'));}
      return true;},
    keydown(e){
      if(e.key==='Escape'){
        const pop=one('pop');
        if(pop){pop.remove();e.preventDefault();return true;}
        const pin=e.target.closest(selector('pin'));
        if(pin){delete pin.dataset.autoUntil;expand(pin,false);one('pin-hit',pin).focus();e.preventDefault();return true;}
      }
      if(e.target.matches(selector('reply'))&&e.key==='Enter'&&e.target.value.trim()){const pin=e.target.closest(selector('pin')),v=e.target.value.trim();active().edited=true;(active().replies[pin.dataset.comment]||=[]).push(v);one('note-text',pin).append(document.createElement('br'),v);e.target.value='';e.preventDefault();return true;}
      if(all('tab').includes(e.target)&&['ArrowLeft','ArrowRight'].includes(e.key)){select(view==='Doc'?'Table':'Doc');all('tab').find(b=>b.ariaSelected==='true').focus();e.preventDefault();return true;}}
  };
}
