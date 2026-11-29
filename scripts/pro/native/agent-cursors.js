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
