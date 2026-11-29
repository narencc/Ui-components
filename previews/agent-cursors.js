// Component parts keep their captured theme styles. Controllers own all mutable state.
function componentParts(api, prefix) {
  const selector = name => '[data-part~="'+prefix+'__'+name+'"]';
  const one = (name, parent = api.stage) => parent.querySelector(selector(name));
  const all = (name, parent = api.stage) => [...parent.querySelectorAll(selector(name))];
  function radio(buttons, current) {
    for (const button of buttons) {
      api.setAttributes(button, {'aria-checked':String(button === current), tabindex:button === current ? '0' : '-1'});
    }
  }
  function enter(node) {
    if (!node || api.quiet.matches) return;
    // A component's own entrance curve takes precedence over the fallback.
    if (node.getAnimations().some(a => a instanceof CSSAnimation)) return;
    node.animate([{opacity:0, translate:'0 4px'}, {opacity:1, translate:'0 0'}], {duration:180, easing:'ease-out'});
  }
  return {one, all, selector, radio, enter};
}

function installNative(api){
  const {one,all,selector}=componentParts(api,'ui-acuc'),t=api.model.native.templates;
  const views={
    Doc:{rates:[.011,.016,.008,.006],names:['Researcher','Designer','Coder','Writer'],
      anchors:['why',null,'code','title'],edits:[[2.5,0,'why','about 40%','38%'],[3.2,2,'code','second week of November','Nov 10'],[4.1,3,'title','brief','plan']]},
    Table:{rates:[.012,.009,.007,.005],names:['Planner','Analyst','Ops','Reviewer'],
      anchors:['t-3-2','t-4-1','t-2-3','t-1-0'],edits:[[2.5,0,'t-3-2','Nov 12','Nov 10'],[3,1,'t-4-1','—','Maya'],[3.5,2,'t-2-3','To do','Doing']]}
  };
  let view,session,timer,start,following,painted,elapsed,closeTimer;
  const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const active=()=>session,config=()=>views[view];
  function block(id){return id&&one('text').querySelector('[data-block="'+id+'"]');}
  function sizePin(pin){
    const stageWidth=one('stage').clientWidth;
    const width=Math.max(28,Math.min(248,stageWidth-16));
    const open=pin.hasAttribute('data-open'),anchor=parseFloat(pin.style.left);
    const box=one('pin-box',pin),body=one('pin-body',pin);
    body.style.width=width+'px';
    box.style.left=(open?Math.max(8,Math.min(anchor,stageWidth-width-8))-anchor:0)+'px';
    box.style.width=(open?width:28)+'px';
    box.style.height=(open?body.offsetHeight:28)+'px';
  }
  function expand(pin,open){
    pin.toggleAttribute('data-open',open);
    const body=one('pin-body',pin),hit=one('pin-hit',pin);
    hit.ariaExpanded=String(open);body.setAttribute('aria-hidden',String(!open));body.inert=!open;
    for(const control of body.querySelectorAll('input,button'))control.tabIndex=open?0:-1;
    Object.assign(body.style,{display:'grid',opacity:open?'1':'0',pointerEvents:open?'auto':'none'});
    sizePin(pin);
  }
  function note(id,index,message,y){
    if(active().resolved.has(id))return;
    const existing=all('pin').find(pin=>pin.dataset.comment===id);
    const stage=one('stage');
    const x=id==='review'?Math.round(phraseCaret(block('t-1-0'),'the').left-stage.getBoundingClientRect().left):
      (stage.clientWidth<480?8:18);
    if(existing){existing.style.top=y+'px';existing.style.left=x+'px';return;}
    const name=config().names[index],pin=api.insert(id==='coder'?t.pin:t.otherPin,one('notes'));
    pin.dataset.comment=id;pin.removeAttribute('data-open');pin.style.top=y+'px';pin.style.left=x+'px';
    const icon=faceIcons[index]?.firstElementChild;
    if(icon)one('pin-mark',pin).replaceChildren(icon.cloneNode(true));
    one('note-head',pin).firstElementChild.textContent=name;
    const messageNode=document.createElement('span');messageNode.dataset.messageBody='';messageNode.textContent=message;one('note-text',pin).replaceChildren(messageNode);
    const hit=one('pin-hit',pin);hit.ariaLabel='Comment from '+name+': '+message;hit.ariaExpanded='false';hit.tabIndex=0;
    one('reply',pin).ariaLabel='Reply to '+name;
    const auto=id!=='coder';pin.toggleAttribute('data-open',auto);hit.ariaExpanded=String(auto);
    const box=one('pin-box',pin);
    if(auto)box.style.transition='none';
    expand(pin,auto);
    if(auto){
      box.getBoundingClientRect();
      box.style.removeProperty('transition');
      pin.dataset.autoUntil=String(elapsed+2.9);
      pin.dataset.message=message;
      pin.dataset.began=String(elapsed);
    }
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
    const lineBreak=document.createElement('wbr');
    if(parent.hasAttribute('data-from')){
      const suffix=parent.cloneNode(false);
      suffix.dataset.from=Number(parent.dataset.from)+at+old.length;
      suffix.append(after);
      parent.after(del,lineBreak,ins,suffix);
    }else after.before(del,lineBreak,ins);
  }
  function accept(index,reject=false){
    if(!painted.has(index)||active().accepted.has(index))return;
    active().accepted.add(index);if(reject)active().rejected.add(index);
    if(one('pop')?.dataset.suggestion===String(index))one('pop').remove();
    all('del').find(node=>node.dataset.sug===String(index))?.remove();
    const insertion=all('ins').find(node=>node.dataset.sug===String(index));
    if(insertion?.previousElementSibling?.tagName==='WBR')insertion.previousElementSibling.remove();
    insertion?.replaceWith(config().edits[index][reject?3:4]);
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
    const face=all('face').filter(el=>el.matches('button'))[author];
    const avatar=face?one('face-mark',face):faceIcons[author];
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
  function phraseCaret(container,needle,end=false){
    const range=textRange(container,needle);
    if(!range)return null;
    range.collapse(!end);
    return range.getBoundingClientRect();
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
    {id:5,show:5.75,at:6.2,fields:['Press kit','Designer','Nov 8','To do'],starts:[.1,.94,1.76,2.4]},
    {id:6,show:8.05,at:8.3,fields:['Partner email','Ops','Nov 11','To do'],starts:[.32,1.35,1.88,2.57]}
  ];
  function growRows(){
    for(const {id,show,at,fields,starts} of newRows){
      if(elapsed<show)continue;
      const body=one('table').tBodies[0];
      let tr=body.querySelector('[data-added="'+id+'"]');
      if(!tr){
        tr=body.rows[0].cloneNode(true);tr.dataset.added=id;
        body.append(tr);
        [...tr.cells].forEach((cell,j)=>{
          const label=cell.firstElementChild;
          label.dataset.block='t-'+id+'-'+j;label.replaceChildren();
          if(j===3)api.setAttributes(label,{'data-tone':'gray'});
        });
      }
      fields.forEach((value,j)=>{
        const text=value.slice(0,Math.max(0,1+Math.floor((elapsed-at-starts[j])/.05)));
        const cell=tr.cells[j];cell.title=text;
        if(cell.firstElementChild.textContent!==(text||'\u200b'))cell.firstElementChild.textContent=text||'\u200b';
      });
    }
    one('table-card').style.height=one('table').offsetHeight+'px';
  }
  function resizeFigure(){
    const figure=one('figure'),img=one('img',figure),held=elapsed>=3.05&&elapsed<4.15;
    const fraction=elapsed>=3.42?.36:.5;
    figure.style.width=(fraction*100)+'%';
    if(held&&!img.hasAttribute('data-held')){
      img.dataset.held='';
      for(const corner of ['tl','tr','bl','br']){
        const handle=document.createElement('span');handle.dataset.corner=corner;handle.ariaHidden='true';img.append(handle);
      }
      api.insert(t.size,img);
    }else if(!held&&img.hasAttribute('data-held')){
      img.removeAttribute('data-held');img.querySelectorAll('[data-corner],'+selector('size')).forEach(n=>n.remove());
    }
    if(held){
      // The compact document reports dimensions on its 1200px image canvas.
      const compact=one('stage').clientWidth<=480;
      const width=compact?Math.round(1200*fraction):figure.offsetWidth*2;
      const height=compact?Math.round(width*9/16):img.offsetHeight*2;
      one('size',img).textContent=width+' × '+height;
    }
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
      const del=all('del').find(node=>Number(node.dataset.sug)===editIndex);
      rect=ins.textContent?caret(ins,true):caret(del,true);
    }else if(edit){
      const needle=active().accepted.has(editIndex)&&!active().rejected.has(editIndex)?edit[4]:edit[3];
      rect=phraseCaret(anchor,needle);
    }
    if(view==='Doc'){
      if(i===2&&action==='Checking the rest')rect=phraseCaret(anchor,'waitlist');
      if(i===0&&action==='Done')rect=phraseCaret(anchor,'brief,')||rect;
    }else{
      if(i===3)rect=phraseCaret(block(action==='Reading on'?'t-2-0':'t-1-0'),'the');
      if(i===0&&action==='Checking the Q&A date')rect=caret(block('t-4-2'));
      if((i===0||i===1)&&['Adding a task','Done'].includes(action)){
        const row=newRows[i===0?1:0],col=row.starts.filter(time=>elapsed>=row.at+time).length-1;
        const cell=block('t-'+row.id+'-'+(action==='Done'?0:Math.max(0,col)));
        if(cell&&(action==='Done'||elapsed>=row.at))rect=caret(cell,action!=='Done');
        else{const add=one('add').getBoundingClientRect();return [add.x-stage.x+30,add.y-stage.y+6];}
      }
    }
    if(action==='Adding the source'||action==='Leaving a note'){
      const body=one('notes').querySelector('[data-comment="'+(i===0?'source':'review')+'"] [data-message-body]');
      if(body)rect=caret(body,true);
    }
    rect=rect||anchor?.getBoundingClientRect();
    return rect?[rect.left-stage.x,rect.top-stage.y,rect.height]:null;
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
  function isWriting(agent,action,seconds){
    if(action==='Adding a task'){
      const row=newRows[agent===0?1:0];
      return seconds>=row.at+row.starts[0];
    }
    if(action==='Adding the source'||action==='Leaving a note')return true;
    const edit=config().edits.find(item=>item[1]===agent);
    return edit&&seconds>=edit[0]&&['Fixing the number','Fixing the date','Renaming','Assigning','Updating the status'].includes(action);
  }
  function updateSpending(now){
    const activities=api.model.native.data.activities[view];
    const lastDeparture=Math.max(...activities.map(steps=>steps.at(-1)[0]));
    const tick=Math.min(Math.floor((now-start+0.5)/500),Math.ceil(lastDeparture/500));
    while(session.billedTick<tick){
      // Charge for the activity in progress immediately before each half-second boundary.
      const time=++session.billedTick*500-(view==='Doc'?100:0);
      activities.forEach((steps,i)=>{
        const action=steps.filter(([at])=>at<time).at(-1)?.[1];
        if(!action||action==='Away')return;
        if(!session.costs[i])session.costs[i]=.04+Math.random()*.1;
        session.costs[i]+=config().rates[i]*(isWriting(i,action,time/1000-.0001)?1.8:1);
      });
    }
  }
  function draw(){
    const now=performance.now();
    elapsed=Math.max(0,(now-start)/1000-(view==='Doc'?.1:0));
    const readingComment = all('pin').some(pin => pin.hasAttribute('data-open') && !pin.dataset.autoUntil);
    if(elapsed>=14.4&&!one('pop')&&!readingComment&&!active().edited&&following===null&&!document.activeElement?.matches(selector('reply'))){
      select(view);return;
    }
    updateSpending(now);
    const current=config(),cursors=all('cursor');let here=0,count=0,spend=0;
    current.edits.forEach((edit,i)=>{
      if(elapsed<edit[0])return;
      if(!painted.has(i)){mark(i,edit);painted.add(i);}
      if(i===0&&elapsed>=(view==='Doc'?7.5:7.6))accept(i);
      if(active().accepted.has(i))return;
      count++;
      const ins=all('ins').find(e=>e.dataset.sug===String(i));
      if(ins){
        const cadence=view==='Doc'?[.165,.12,.12]:[.12,.11,.11];
        const characters=1+Math.floor((elapsed-edit[0]-.25)/cadence[i]);
        const next=edit[4].slice(0,Math.max(0,characters));
        if(ins.textContent!==next)ins.textContent=next;
      }
    });
    if(view==='Doc'){
      resizeFigure();
      const base=one('stage').getBoundingClientRect().top;
      note('coder',2,'Should waitlist and everyone share one date format? I\'d use "Nov 3" everywhere.',block('code').getBoundingClientRect().top-base+12);
      if(elapsed>5.3)note('source',0,'Q3 survey of 1,240 teams: 38%, not 40%.',block('why').getBoundingClientRect().top-base+12);
    }else{
      growRows();
      if(elapsed>3.6)note('review',3,'Draft is in – ready for review today.',block('t-1-0').getBoundingClientRect().y-one('stage').getBoundingClientRect().y+3);
    }
    selectionMarks();
    current.names.forEach((name,i)=>{
      const face=all('face').filter(el=>el.matches('button'))[i];
      const steps=api.model.native.data.activities[view][i];
      const step=steps.filter(([at])=>at<=elapsed*1000).at(-1),action=step?.[1]||'Away',present=action!=='Away',on=following===i;
      const cost=session.costs[i];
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
      fee.textContent=cost?currency.format(cost):'';tags.hidden=!cost;
      c.style.display=step?'block':'none';
      c.style.opacity=!present?'0':following===null||on?'1':'.28';
      const firstAppearance=present&&!c.hasAttribute('data-visible');
      one('flag-name',c).textContent=name;
      one('flag-doing',c).textContent=present?action:'';
      flag.toggleAttribute('data-idle',!present);
      if(firstAppearance){
        c.dataset.visible='';
        if(!api.quiet.matches)one('cursor-in',c).animate([{scale:'.85',opacity:0},{scale:'1',opacity:1}],{duration:300,easing:'cubic-bezier(.32,.72,.24,1)'});
      }
      if(!present) return;
      const point=cursorPoint(i,action);
      if(!point)return;
      const [x,y,textHeight]=point;
      const fade=Math.max(0,Math.min(1,(one('stage').clientHeight*.97-y)/(one('stage').clientHeight*.47)));
      one('cursor-in',c).style.opacity=fade;
      const writingNote=action==='Adding the source'||action==='Leaving a note';
      flag.style.opacity=writingNote?'0':'1';
      const free=view==='Doc'&&i===1;
      const height=free?0:(textHeight||14);
      const labelLeft=free?13:15;
      const rightLimit=one('stage').clientWidth+3-flag.offsetWidth;
      flag.style.left=Math.max(0,Math.min(x+labelLeft,rightLimit))-x+'px';
      flag.style.top=(free?19:height+13)+'px';
      one('caret',c).style.height=height+'px';one('arrow',c).style.top=(free?0:height-6)+'px';
      const editing=current.edits.some(([at,agent,,,value])=>agent===i&&elapsed>=at&&elapsed<at+.4+value.length*.165);
      const tracking=editing||writingNote||free&&one('img').hasAttribute('data-held');
      c.style.transition=api.quiet.matches||firstAppearance?'none':
        (tracking?'transform 110ms linear':'transform 560ms cubic-bezier(.32,.72,.24,1)')+', opacity 260ms';
      c.style.transform='translate('+x+'px,'+y+'px)';
      if(firstAppearance)c.getBoundingClientRect();
    });
    for(const pin of all('pin')){
      if(pin.dataset.message){
        const text=pin.dataset.message.slice(0,Math.max(1,Math.floor((elapsed-Number(pin.dataset.began)-.25)*24)));
        pin.querySelector('[data-message-body]').textContent=text||'\u200b';
        if(text===pin.dataset.message)delete pin.dataset.message;
      }
      if(pin.hasAttribute('data-open'))sizePin(pin);
      if(pin.dataset.autoUntil&&elapsed>+pin.dataset.autoUntil){delete pin.dataset.autoUntil;expand(pin,false);}
    }
    const sum=one('sum');if(sum){
      const cost=document.createElement('b');cost.dataset.part='ui-acuc__spent';cost.textContent=currency.format(spend);
      sum.replaceChildren(count?count+' suggestion'+(count===1?'':'s'):here+' here');if(spend)sum.append(cost);
    }
    api.setAttributes(one('all'),{disabled:count?null:''});
  }
  let faceIcons=[];
  function select(next){
    const changed=view&&view!==next;
    clearTimeout(closeTimer);one('pop')?.remove();view=next;following=null;painted=new Set();start=performance.now();
    session={costs:config().names.map(()=>0),billedTick:0,accepted:new Set(),rejected:new Set(),resolved:new Set()};
    const text=api.replace(one('text'),t.doc);
    if(next==='Table'){text.replaceChildren();api.insert(t.tableTitle,text);api.insert(t.table,text);}
    const faces=all('face').filter(el=>el.matches('button'));
    faces.forEach((face,i)=>{
      const index=next==='Table'&&i<2?1-i:i,icon=one('face-mark',face);
      if(icon&&faceIcons[index])icon.replaceChildren(...Array.from(faceIcons[index].childNodes,n=>n.cloneNode(true)));
    });
    if(changed&&!api.quiet.matches)one('sheet').animate([{opacity:0,filter:'blur(2px)',transform:'translateY(4px)'},{opacity:1,filter:'blur(0px)',transform:'none'}],{duration:380,easing:'cubic-bezier(.32,.72,.24,1)'});
    all('tab').forEach(b=>api.setAttributes(b,{'aria-selected':String(b.textContent===view)}));
    one('notes').replaceChildren();one('cursors').replaceChildren();
    config().names.forEach((_,i)=>{const c=api.insert(t[i],one('cursors'));if(view==='Table')c.dataset.agent=config().names[i].toLowerCase();c.style.transition=api.quiet.matches?'none':'transform 560ms cubic-bezier(.32,.72,.24,1), opacity 260ms';});
    draw();clearInterval(timer);timer=setInterval(draw,50);
  }
  return {
    mounted(){clearInterval(timer);view=null;
      // The narrow toolbar shows two faces. Comments and suggestions can come from all four.
      const template=document.getElementById('base-'+(document.documentElement.classList.contains('dark')?'dark':'light'));
      faceIcons=all('face',template.content).filter(el=>el.matches('button')).map(face=>one('face-mark',face));
      select('Doc');},
    pointerover(e){
      const anchor=e.target.closest('[data-sug]');
      if(anchor)showSuggestion(anchor);
      else if(e.target.closest(selector('pop')))clearTimeout(closeTimer);
      else if(one('pop')){
        clearTimeout(closeTimer);
        closeTimer=setTimeout(()=>{
          const pop=one('pop'), focus=document.activeElement;
          if(pop && !pop.contains(focus) && focus?.closest('[data-sug]')?.dataset.sug!==pop.dataset.suggestion)pop.remove();
        },160);
      }
    },
    click(e){
      for(const pin of all('pin')){
        if(pin.hasAttribute('data-open')&&!pin.contains(e.target)){
          delete pin.dataset.autoUntil;
          expand(pin,false);
        }
      }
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
      if(e.target.matches(selector('reply')) && e.key==='Enter' && e.target.value.trim()){
        // Submitting clears the composer. The pinned card continues to show the original comment.
        active().edited=true;
        e.target.value='';
        e.preventDefault();
        return true;
      }
      if(all('tab').includes(e.target)&&['ArrowLeft','ArrowRight'].includes(e.key)){select(view==='Doc'?'Table':'Doc');all('tab').find(b=>b.ariaSelected==='true').focus();e.preventDefault();return true;}}
  };
}

// Local preview runtime. The DOM stays mounted while individual controls, rows and paths change.
(() => {
  'use strict';
  const model = JSON.parse(document.getElementById('pro-model').textContent);
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const quiet = matchMedia('(prefers-reduced-motion:reduce)');
  const theme = (new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme) === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const svg = 'http://www.w3.org/2000/svg';
  const nsTags = new Set('svg path g rect line polyline polygon ellipse circle defs mask pattern stop linearGradient radialGradient clipPath text tspan use marker animate animateTransform'.split(' '));
  const select = 'button:not(:disabled),a[href^="#"],input:not([type=hidden]):not([type=file]),textarea,select,summary,[role=button],[role=radio],[role=treeitem],[role=tab],[role=option],[role=menuitem],[role=checkbox],[role=switch],[role=slider],[tabindex]:not([tabindex="-1"]),[draggable=true]';
  const part = e => e?.getAttribute?.('data-part') || '';
  const label = e => (e?.getAttribute?.('aria-label') || e?.title || e?.placeholder || e?.innerText || e?.textContent || '').trim().replace(/\s+/g,' ').slice(0,95);
  const normalized = s => s.toLowerCase().replace(/\d+(?:[.,:]\d+)*/g,'#');
  const root = () => stage.firstElementChild;
  const at = (path, base=root()) => path.reduce((n,i)=>n?.childNodes[i],base);
  const attrMap = model.dictionary || [];
  function unpack(encoded) {
    if (typeof encoded === 'number') return attrMap[encoded];
    return encoded;
  }
  const palettes = new Map();
  function palette() {
    const layout = compact.matches ? 'mobile' : 'base';
    if (palettes.has(layout)) return palettes.get(layout);
    const groups = new Map();
    for (const [key, rows] of Object.entries(model.palette[theme])) {
      groups.set(key,rows);
    }
    // Prefer the exact compact/desktop geometry for nodes already in the opening view.
    const template = document.getElementById(layout+'-'+theme);
    for (const e of template.content.querySelectorAll('*')) {
      const key = e.localName+'|'+part(e)+'|'+part(e.parentElement).split(' ')[0];
      const rows=groups.get(key)||[];
      const flags=visualFlags(e);
      groups.set(key,[[flags,e.className?.baseVal??e.className],...rows.filter(r=>r[0]!==flags)]);
    }
    palettes.set(layout,groups);
    return groups;
  }
  function visualFlags(e) {
    const pairs=[];
    for(const a of e.attributes)if(/^(data-(?!part)|aria-(checked|selected|expanded|pressed|current|disabled|invalid)|disabled$|hidden$|inert$|type$|role$|fill$|stroke$)/.test(a.name))pairs.push(a.name+'='+a.value);
    let ancestor=e.parentElement;
    for(let i=0;i<6&&ancestor&&ancestor!==stage;i++,ancestor=ancestor.parentElement){
      const group=part(ancestor).split(' ')[0];if(!group)continue;
      for(const key of ['data-open','data-state','data-mode','data-view','data-side','data-status','aria-expanded','aria-selected','aria-checked','inert','hidden']){
        if(ancestor.hasAttribute(key))pairs.push('^'+group+':'+key+'='+ancestor.getAttribute(key));
      }
    }
    return pairs.sort().join('|');
  }
  function restyle(e) {
    if(e.nodeType!==1)return;
    const key=e.localName+'|'+part(e)+'|'+part(e.parentElement).split(' ')[0];
    const rows=palette().get(key)||(!model.extraClasses[key]&&palette().get(e.localName+'|'+part(e)+'|*'));
    if(rows?.length) {
      const flags=visualFlags(e),target=flags.split('|');
      let best=rows[0],score=-Infinity;
      for(const row of rows) {
        if(row[0]===flags){best=row;break}
        const a=row[0].split('|'),n=a.filter(k=>target.includes(k)).length*3-Math.abs(a.length-target.length);
        if(n>score){best=row;score=n}
      }
      if(best[1])e.setAttribute('class',best[1]);
    } else if(model.extraClasses[key]) e.setAttribute('class',model.extraClasses[key]);
  }
  function setAttributes(e,attrs,initial=false) {
    if(e.nodeType!==1)return;
    const oldFlags=visualFlags(e),oldPart=part(e);
    for(const [k,v] of Object.entries(attrs)) {
      if(k==='p'){if(v)e.setAttribute('data-part',v);else e.removeAttribute('data-part');continue}
      if(/^on/i.test(k)||['srcdoc','action','formaction'].includes(k))continue;
      if((k==='href'||k==='xlink:href')&&v&&!v.startsWith('#'))continue;
      if(k==='src'&&v&&model.media[v]){e.setAttribute('src',model.media[v]);continue}
      if(v===null){e.removeAttribute(k);continue}
      if(k==='popover')continue;
      if(k==='value'&&e===document.activeElement&&!initial)continue;
      if(k==='value'&&('value' in e)&&e.type!=='file')e.value=v;
      if(e.getAttribute(k)!==String(v))e.setAttribute(k,v);
    }
    if(!e.getAttribute('class')||oldFlags!==visualFlags(e)||oldPart!==part(e)){
      restyle(e);
      if(!initial&&Object.keys(attrs).some(k=>['data-open','data-mode','data-state','data-view','inert','hidden','aria-expanded','aria-selected'].includes(k))){
        for(const child of e.querySelectorAll('*'))restyle(child);
      }
    }
  }
  function build(data,parent) {
    data=unpack(data);
    if(typeof data==='string')return document.createTextNode(data);
    const [tag,attributes,...children]=data;
    const node=nsTags.has(tag)||parent?.namespaceURI===svg?document.createElementNS(svg,tag):document.createElement(tag);
    parent?.append(node);
    setAttributes(node,attributes,true);
    for(const child of children){const n=build(child,node);if(n.parentNode!==node)node.append(n)}
    return node;
  }
  function encode(n) {
    if(n.nodeType===3)return n.data;
    const attrs={};
    for(const a of n.attributes){if(a.name==='class')continue;attrs[a.name==='data-part'?'p':a.name]=a.value}
    if(n.matches('input:not([type=file]),textarea'))attrs.value=n.value;
    return [n.localName,attrs,...[...n.childNodes].filter(x=>x.nodeType===1||x.nodeType===3).map(encode)];
  }
  const locks = new WeakSet();
  let manual=false,pathHistory=[],lastAction=null,modelTime=0,cue=0,paused=false,startTime=0,frame=0;
  function morph(current,data,parent) {
    data=unpack(data);
    if(current?.nodeType===3&&typeof data==='string'){if(current.data!==data)current.data=data;return current}
    if(current?.nodeType===1&&Array.isArray(data)&&current.localName===data[0]&&part(current)===(data[1].p||'')) {
      const attrs={...data[1]};
      for(const a of current.attributes){const k=a.name==='data-part'?'p':a.name;if(a.name!=='class'&&!(k in attrs))attrs[k]=null}
      setAttributes(current,attrs);
      for(let i=2;i<data.length;i++)morph(current.childNodes[i-2],data[i],current);
      while(current.childNodes.length>data.length-2)current.lastChild.remove();
      return current;
    }
    const n=build(data,parent);
    if(current)current.replaceWith(n);else if(n.parentNode!==parent)parent.append(n);
    return n;
  }
  const motions=new Map();
  const numbers=/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
  function interpolate(node,key,from,to,duration) {
    if(quiet.matches||duration<32||!from||!to||from===to)return;
    if(from.replace(numbers,'#')!==to.replace(numbers,'#'))return;
    const a=(from.match(numbers)||[]).map(Number),b=to.match(numbers)||[];
    if(!a.length||a.length!==b.length||a.length>300)return;
    let byKey=motions.get(node);if(!byKey){byKey=new Map();motions.set(node,byKey)}
    byKey.set(key,{a,b,pattern:to,start:modelTime,duration});
  }
  function animateValues(){
    for(const [node,byKey] of motions){
      if(!node.isConnected||locks.has(node)){motions.delete(node);continue}
      for(const [key,m] of byKey){
        const ratio=Math.min(1,(modelTime-m.start)/m.duration);let i=0;
        const value=ratio>=1?m.pattern:m.pattern.replace(numbers,x=>{
          const start=m.a[i],goal=Number(m.b[i++]);return (start+(goal-start)*ratio).toFixed(x.includes('.')?Math.min(4,x.split('.')[1].length):0);
        });
        if(key==='#text')node.data=value;else node.setAttribute(key,value);
        if(ratio>=1)byKey.delete(key);
      }
      if(!byKey.size)motions.delete(node);
    }
  }
  function apply(operations,user=false,reverse=false,duration=0,transient=false) {
    function protect(node){if(reverse)locks.delete(node);else if(user&&!transient)locks.add(node)}
    const undo=[];
    for(const [path,kind,payload] of operations) {
      const node=at(path);
      if(!node||(!user&&locks.has(node)))continue;
      if(kind==='set') {
        if(user)undo.unshift([path,'set',encode(node)]);
        const prior=node.nodeType===3?node.data:null;
        const next=morph(node,payload,node.parentNode);if(user)protect(next);
        else if(next.nodeType===3)interpolate(next,'#text',prior,next.data,duration);
      } else if(kind==='attrs'&&node.nodeType===1) {
        const previous={};
        for(const k of Object.keys(payload)) previous[k]=node.getAttribute(k==='p'?'data-part':k);
        if(user)undo.unshift([path,'attrs',previous]);
        setAttributes(node,payload);if(user)protect(node);
        else for(const [key,value] of Object.entries(payload))if(/^(d|points|x|y|cx|cy|r|width|height|transform|opacity|stroke-dashoffset)$/.test(key))interpolate(node,key,previous[key],value,duration);
      } else if(kind==='splice'&&node.nodeType===1) {
        const [index,count,added]=payload;
        if(index>node.childNodes.length)continue;
        const removed=Array.from(node.childNodes).slice(index,index+count);
        if(user)undo.unshift([path,'splice',[index,added.length,removed.map(encode)]]);
        const next=node.childNodes[index+count]||null;
        // Reconcile matching children to preserve focus, typed values, and running animations.
        const shared=Math.min(removed.length,added.length);
        for(let i=0;i<shared;i++)morph(removed[i],added[i],node);
        removed.slice(shared).forEach(n=>n.remove());
        for(const val of added.slice(shared)){const n=build(val,node);node.insertBefore(n,next)}
        if(user)protect(node);
      }
    }
    return undo;
  }
  function choose(e,eventType='click') {
    if (!model.rules.length) return null;
    const p=part(e)||e.localName,n=label(e),siblings=[...stage.querySelectorAll(select)].filter(x=>(part(x)||x.localName)===p&&x.getClientRects().length);
    const index=siblings.indexOf(e),check=e.getAttribute('aria-expanded')??e.getAttribute('aria-pressed')??e.getAttribute('aria-checked')??'';
    let result=null,score=-Infinity;
    for(const rule of model.rules){
      if((rule.trigger.event||'click')!==eventType)continue;
      const t=rule.trigger;
      if(t.p!==p)continue;
      const exact=t.n===n,similar=normalized(t.n)===normalized(n);
      if(!exact&&!similar&&(t.i!==index||siblings.length>1&&t.n&&n))continue;
      let v=(exact?100:similar?70:10)+(t.i===index?8:0)+(t.check===check?12:-14);
      for(const [group,key,val] of t.ctx||[]){
        let parent=e;while(parent&&part(parent)!==group)parent=parent.parentElement;
        if(parent)v+=parent.getAttribute(key)===val?7:-18;
      }
      if(rule.guard){
        let matches=0,misses=0;
        for(const [path,key,expected] of rule.guard){
          const node=at(path);
          const actual=key==='text'?node?.textContent:key==='children'?node?.childNodes.length:node?.getAttribute?.(key==='p'?'data-part':key);
          if(actual===expected)matches++;else misses++;
        }
        v+=30*(matches-misses)/rule.guard.length;
      }
      const prior=rule.via||[];
      if(prior.length){v+=prior.every(x=>pathHistory.includes(x))?15:-12}
      if(v>score){result=rule;score=v}
    }
    return result;
  }
  function tick(now) {
    if(!paused&&startTime)modelTime+=Math.min(now-startTime,100);
    startTime=now;
    while(cue<model.events.length&&model.events[cue][0]<=modelTime){
      const [time,changes]=model.events[cue++];
      apply(changes,false,false,Math.min(200,(model.events[cue]?.[0]??time)-time));
    }
    if(model.loop&&!manual&&cue===model.events.length&&modelTime>=model.loop.end){
      apply(model.loop.rewind);motions.clear();modelTime=model.loop.start;cue=model.loop.first;
    }
    animateValues();
    if(cue<model.events.length||motions.size||model.loop&&!manual)frame=requestAnimationFrame(tick);
  }
  function pause(value=true,freezeMotion=false){paused=value;stage.toggleAttribute('data-paused',value&&freezeMotion)}
  const moveSelector='button,[role=row],[role=treeitem],[role=option],[data-item],[data-step]';
  function positions(){
    const map=new Map();
    for(const el of [...stage.querySelectorAll(moveSelector)].slice(0,140)){
      const rect=el.getBoundingClientRect();
      if(rect.width&&rect.height)map.set(part(el)+'|'+label(el),rect);
    }
    return map;
  }
  function moveFrom(old){
    for(const el of [...stage.querySelectorAll(moveSelector)].slice(0,140)){
      const from=old.get(part(el)+'|'+label(el)),current=el.getBoundingClientRect();
      if(!from||!current.width||!current.height)continue;
      const x=from.left-current.left,y=from.top-current.top;
      if(Math.abs(x)+Math.abs(y)>1&&Math.abs(y)<innerHeight)
        el.animate([{translate:x+'px '+y+'px'},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)',composite:'add'});
    }
  }
  function activate(e) {
    if(!stage.contains(e))return false;
    const rule=choose(e);
    if(!rule)return false;
    const name=label(e);
    if(!model.background)pause(true);
    const group=e.closest('[role=radiogroup]');
    if(group&&e.getAttribute('role')==='radio')for(const option of group.querySelectorAll('[role=radio]')){
      setAttributes(option,{'aria-checked':String(option===e)});locks.add(option);
    }
    if(/^(pause|stop)\b/i.test(name))pause(true,true);
    if(/^(resume|play|continue the run)\b/i.test(name))pause(false);
    if(/^(reset|replay|restart)( the (run|demo))?$/i.test(name)){mount();return true}
    const hadFocus=document.activeElement===e;
    if(!/^(pause|resume|play|continue the run)/i.test(name))manual=true;
    const key=rule.trigger.key;
    if(lastAction?.key===key&&e.getAttribute('aria-expanded')==='true'&&rule.trigger.check==='false'){
      apply(lastAction.undo,true,true);lastAction=null;return true;
    }
    const before=quiet.matches?null:positions();
    const undo=apply(rule.ops,true);
    if(before)moveFrom(before);
    pathHistory.push(key);if(pathHistory.length>18)pathHistory.shift();lastAction={key,undo,disclosure:e.hasAttribute('aria-haspopup')||e.hasAttribute('aria-expanded')||!!stage.querySelector('[role=dialog],[role=menu]')};
    if(hadFocus&&!e.isConnected)[...stage.querySelectorAll(select)].find(n=>part(n)===rule.trigger.p&&label(n)===name)?.focus({preventScroll:true});
    return true;
  }
  function mount() {
    cancelAnimationFrame(frame);motions.clear();manual=false;modelTime=0;startTime=0;cue=0;pause(false);pathHistory=[];lastAction=null;
    const tpl=document.getElementById((compact.matches?'mobile':'base')+'-'+theme);
    stage.replaceChildren(tpl.content.cloneNode(true));
    if(!compact.matches)morph(root(),model.initial,stage);
    if(model.events.length)frame=requestAnimationFrame(tick);
    controller.mounted?.();
  }
  const api={stage,model,part,label,root,time:()=>modelTime,activate,pause,reset:mount,quiet,render:data=>morph(root(),data,stage),setAttributes,replace:(node,data)=>morph(node,data,node.parentNode),insert:(data,parent)=>build(data,parent)};
  // Native components can consume an event before the declarative control bindings.
  const controller=model.native ? installNative(api) : installProControls(api);
  stage.addEventListener('click',event=>{
    if(event.defaultPrevented||controller.click?.(event))return;
    const e=event.target.closest(select);if(e)activate(e);
  });
  stage.addEventListener('input',e=>controller.input?.(e));
  stage.addEventListener('keydown',event=>{
    if(controller.keydown?.(event))return;
    const radio=event.target.closest('[role=radio]'),group=radio?.closest('[role=radiogroup]');
    if(group&&['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      const options=[...group.querySelectorAll('[role=radio]:not(:disabled)')],i=options.indexOf(radio);
      const next=event.key==='Home'?0:event.key==='End'?options.length-1:(i+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+options.length)%options.length;
      event.preventDefault();options[next]?.focus();options[next]?.click();return;
    }
    if(['approval-card','permission-request'].includes(model.slug)&&!event.target.matches('input,textarea')){
      const controls=[...stage.querySelectorAll('button')];
      const deny=event.key==='Escape',allow=event.key==='Enter'&&(model.slug==='permission-request'||event.metaKey||event.ctrlKey);
      const decision=(allow||deny)&&controls.find(b=>(deny?/^Deny/:/^(Approve|Allow once|Allow for|Always allow)/).test(label(b)));
      if(decision){event.preventDefault();decision.click();return}
    }
    if(event.key==='Escape'){
      const close=[...stage.querySelectorAll('button')].find(e=>/^(close|dismiss|cancel)$/i.test(label(e))&&e.getClientRects().length);
      if(close){event.preventDefault();close.click()}
      else if(lastAction?.disclosure){apply(lastAction.undo,true,true);lastAction=null}
    }
  });
  stage.addEventListener('pointerdown',e=>controller.pointerdown?.(e));
  let hovered=null,hoverUndo=[];
  const hoverParts = new Set(model.rules.filter(r=>r.trigger.event==='pointerover').map(r=>r.trigger.p));
  function hover(event){
    controller.pointerover?.(event);
    if(!hoverParts.size)return;
    let node=event.target;
    while(node&&node!==stage&&!hoverParts.has(part(node)||node.localName))node=node.parentElement;
    if(node===hovered)return;
    if(hoverUndo.length)apply(hoverUndo,true,true,0,true);
    hoverUndo=[];hovered=node;
    if(node&&node!==stage){const rule=choose(node,'pointerover');if(rule)hoverUndo=apply(rule.ops,true,false,0,true)}
  }
  stage.addEventListener('pointerover',hover);
  stage.addEventListener('focusin',hover);
  stage.addEventListener('pointerleave',()=>{if(hoverUndo.length)apply(hoverUndo,true,true,0,true);hoverUndo=[];hovered=null});
  stage.addEventListener('dblclick',event=>{
    const node=event.target.closest(select);if(!node)return;
    const rule=choose(node,'dblclick');if(rule){pause(true);apply(rule.ops,true);pathHistory.push(rule.trigger.key)}
  });
  let plotActive=null,indexActive=0,plotUndo=[];
  function plotData(e){
    const plot=e.target.closest('[tabindex][aria-label]');if(!plot)return null;
    const series=model.charts?.find(c=>c.part===part(plot)&&c.label===label(plot));
    return series?{plot,series}:null;
  }
  function inspectPlot(data,i) {
    const {plot,series}=data;
    if(plotUndo.length)apply(plotUndo,true,true,0,true);
    plotActive=plot;indexActive=Math.max(0,Math.min(series.frames.length-1,i));
    plotUndo=apply(series.frames[indexActive],true,false,0,true);
  }
  stage.addEventListener('keydown',event=>{
    const data=plotData(event);if(!data||!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();inspectPlot(data,event.key==='Home'?0:event.key==='End'?data.series.frames.length-1:(plotActive===data.plot?indexActive:0)+(event.key==='ArrowRight'?1:-1));
  });
  stage.addEventListener('pointermove',event=>{
    const data=plotData(event);if(!data)return;
    const box=data.plot.getBoundingClientRect(),i=Math.round((event.clientX-box.left)/box.width*(data.series.frames.length-1));
    if(plotActive!==data.plot||indexActive!==i)inspectPlot(data,i);
  });
  compact.addEventListener('change',()=>{
    // Keep edits, selections and elapsed run time when the device rotates.
    if(root()){restyle(root());for(const node of root().querySelectorAll('*'))restyle(node)}
    controller.resize?.();
  });
  document.addEventListener('visibilitychange',()=>{startTime=0});
  mount();
})();
