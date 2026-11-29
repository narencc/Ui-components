document.documentElement.classList.toggle('dark',(new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme)==='dark');
const projects = JSON.parse(document.querySelector('#crew-data').textContent);
const root = document.querySelector('.crew');
const tree = root.querySelector('.tree');
const dialog = root.querySelector('dialog');
let projectIndex = 0;
let focused = 0;
let replayTimer;
const quiet=matchMedia('(prefers-reduced-motion:reduce)');
let generation=0;
const cards=[];
const edges=new Map();
const interventions=new Set();
let selected=null, panelStatus, projectStarted=performance.now();
let panelTimer;

function stopPlayback(){
  clearTimeout(replayTimer);
  generation++;
}
function replayProject(){
  stopPlayback();
  const run=generation, project=projects[projectIndex];
  if(dialog.open)dialog.close();
  selected=null;interventions.clear();projectStarted=performance.now();
  project.agents.forEach(a=>{Object.assign(a,a.opening);a.startedAt=a.status==='Working'?projectStarted-a.initialSeconds*1000:null;a.endedAt=null;});
  buildTree();
  const start=performance.now();
  function next(index){
    const event=project.events[index];
    replayTimer=setTimeout(()=>{
      if(run!==generation)return;
      if(!event){if(!interventions.size)replayProject();return;}
      for(const agent of project.agents){
        const update=event.updates[agent.name];if(!update||interventions.has(agent.name))continue;
        if(update.status==='Working'&&agent.startedAt==null)agent.startedAt=performance.now();
        if(update.status==='Done'||update.status==='Failed')agent.endedAt=performance.now();
        Object.assign(agent,update);
      }
      render();
      if(event.handoff)sendHandoff(...event.handoff);
      next(index+1);
    },Math.max(0,start+(event?event.at:project.period)-performance.now()));
  }
  next(0);
}
const $ = selector => root.querySelector(selector);
function button(text, action) {
  const control = document.createElement('button');
  control.type = 'button'; control.textContent = text; control.onclick = action;
  return control;
}
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,parent){
  const el=document.createElementNS(svgNS,tag);parent.append(el);return el;
}
function drawLinks(){
  const agents=projects[projectIndex].agents, treeBox=tree.getBoundingClientRect();
  const rect=el=>{
    // Entrance transforms belong to the card. The static slot gives the connector its final endpoints.
    const r=el.parentElement.getBoundingClientRect();
    return {x:r.left-treeBox.left,y:r.top-treeBox.top,w:el.offsetWidth,h:el.offsetHeight};
  };
  const narrow=tree.clientWidth<724;
  agents.slice(1).forEach((agent,j)=>{
    const i=j+1, parent=rect(cards[agent.parent]), child=rect(cards[i]), side=narrow||agent.parent>0;
    const x=parent.x+(side?21:parent.w/2),y=parent.y+parent.h;
    const tx=child.x+(side?0:child.w/2),ty=child.y+(side?21:0),mid=(y+ty)/2;
    const turn=side?Math.min(4,Math.abs(tx-x)/2):8, sign=Math.sign(tx-x);
    const path=side?`M${x} ${y}V${ty-turn}Q${x} ${ty} ${x+turn} ${ty}H${tx}`:
      !sign?`M${x} ${y}V${ty}`:`M${x} ${y}V${mid-turn}Q${x} ${mid} ${x+sign*turn} ${mid}H${tx-sign*turn}Q${tx} ${mid} ${tx} ${mid+turn}V${ty}`;
    const edge=edges.get(i);
    edge.path.setAttribute('d',path);edge.pin.setAttribute('cx',x);edge.pin.setAttribute('cy',y);
  });
}
function sendHandoff(from,to,message){
  const agents=projects[projectIndex].agents,src=agents.findIndex(a=>a.name===from),dst=agents.findIndex(a=>a.name===to);
  $('.sr').textContent=from+' handed to '+to+': '+message;
  if(quiet.matches||src<0||dst<0||src===dst)return;
  function chain(i){const list=[i];while(i){i=agents[i].parent;list.push(i);}return list;}
  const a=chain(src),b=chain(dst),common=a.find(i=>b.includes(i));
  const route=[...a.slice(0,a.indexOf(common)).map(i=>[i,true]),...b.slice(0,b.indexOf(common)).reverse().map(i=>[i,false])];
  let delay=0;const current=generation;
  route.forEach(([id,reverse],index)=>{
    const path=edges.get(id).path,len=path.getTotalLength(),duration=Math.min(728,Math.max(380,len*3.25));
    const pulse=svg('g',$('.links'));
    pulse.setAttribute('fill','none');pulse.setAttribute('stroke',path.getAttribute('stroke'));
    pulse.setAttribute('stroke-width','1.5');pulse.setAttribute('stroke-linecap','round');
    // Nested translucent dashes make the signal brightest at its center.
    for(let layer=0;layer<8;layer++){
      const trail=svg('path',pulse),inset=layer*2.75;
      trail.setAttribute('d',path.getAttribute('d'));trail.setAttribute('stroke-opacity','.2');
      trail.setAttribute('stroke-dasharray',(44-2*inset)+' '+(len+88));trail.style.opacity='0';
      const offsets=reverse?[-len-inset,44-inset]:[44-inset,-len-inset];
      const move=trail.animate(offsets.map(n=>({strokeDashoffset:String(n),opacity:1})),{
        duration,delay,easing:'cubic-bezier(.45,0,.3,1)'
      });
      if(layer===7)move.onfinish=()=>pulse.remove();
    }
    if(index===route.length-1)setTimeout(()=>{
      if(current!==generation)return;
      const glow=document.createElement('span');glow.className='arrival'+(reverse?' reverse':'');cards[dst].append(glow);
      glow.addEventListener('animationend',()=>glow.remove(),{once:true});
    },delay+duration*.84);
    delay+=Math.min(300,duration*.45);
  });
}
function buildTree(){
  const agents=projects[projectIndex].agents;
  $('.lead').replaceChildren();$('.branches').replaceChildren();$('.links').replaceChildren();$('.pins').replaceChildren();edges.clear();cards.length=0;
  const branches=new Map();
  agents.forEach((agent,i)=>{
    const small=agent.parent>0,card=document.createElement('button'),slot=document.createElement('div');
    slot.className='slot'+(small?' subslot':'');card.className='card'+(small?' sub':'');card.type='button';
    card.setAttribute('role','treeitem');card.setAttribute('aria-level',!i?'1':small?'3':'2');card.setAttribute('aria-haspopup','dialog');card.style.setProperty('--accent',agent.color);
    const dots=[...agent.pattern].map((on,j)=>'<i data-on="'+on+'" style="animation-delay:'+((j%3+Math.floor(j/3))*120)+'ms"></i>').join('');
    card.innerHTML='<span class="top"><span class="pixel">'+dots+'</span><span class="who"><strong></strong><small></small></span><span class="badge"></span></span><span class="act"></span><span class="ctx"><span class="meter"><i></i></span><small></small></span>';
    card.querySelector('strong').textContent=agent.name;card.querySelector('.who small').textContent=agent.model||'';
    if(!small){const foot=document.createElement('span');foot.className='foot';foot.innerHTML='<span class="tools">'+(agent.tools||'')+'</span><span class="handoff"></span>';card.append(foot);}
    slot.append(card);
    if(!i)$('.lead').append(slot);
    else if(!small){const branch=document.createElement('div');branch.className='branch';branch.append(slot);$('.branches').append(branch);branches.set(i,branch);}
    else branches.get(agent.parent).append(slot);
    cards.push(card);
    if(i){
      const path=svg('path',$('.links')),pin=svg('circle',$('.pins')),color=agents[agent.parent].color;
      path.setAttribute('class','edge');path.setAttribute('pathLength','1');path.setAttribute('stroke',color);
      pin.setAttribute('r','3');pin.setAttribute('stroke',color);edges.set(i,{path,pin});
    }
    card.onfocus=()=>{focused=i;cards.forEach(el=>el.tabIndex=el===card?0:-1);};
    card.onclick=()=>details(i,card);
  });
  render();drawLinks();
}
const symbols={Working:'<path d="M6 1.5A4.5 4.5 0 1 1 1.5 6"/>',Done:'<path d="m2 6 2.5 2.5L10 3"/>','Needs you':'<circle cx="6" cy="6" r="4.7"/><path d="M6 3.2v3l1.6 1"/>',Idle:'<path d="M3 6h6"/>',Paused:'<path d="M4 3v6M8 3v6"/>',Failed:'<path d="m3 3 6 6m0-6-6 6"/>'};
function render(){
  const project=projects[projectIndex],agents=project.agents;
  $('.project span').textContent=project.name;
  const working=agents.filter(a=>a.status==='Working').length,waiting=agents.filter(a=>a.status==='Needs you').length;
  const summary=$('.summary');summary.replaceChildren();
  for(const [text,style] of [[working?working+' working':'','working'],[waiting?waiting+' needs you':'','needs'],[agents.length+' agents','']]){
    if(text){const item=document.createElement('span');item.className=style;item.textContent=text;summary.append(item);}
  }
  agents.forEach((a,i)=>{
    const card=cards[i],active=a.status==='Working',badge=card.querySelector('.badge');
    card.tabIndex=i===focused?0:-1;card.classList.toggle('waiting',a.status==='Needs you');
    if(card.dataset.status!==a.status){
      card.dataset.status=a.status;badge.innerHTML='<svg viewBox="0 0 12 12" aria-hidden="true">'+(symbols[a.status]||symbols.Idle)+'</svg>';
      if(!card.classList.contains('sub'))badge.append(a.status);
    }
    const [value,limit]=a.num.split('/').map(s=>parseFloat(s)*(/k/i.test(s)?1000:1)),pct=100*value/limit;
    card.querySelector('.act').textContent=a.act;card.querySelector('.ctx small').textContent=a.num;
    card.querySelector('.meter i').style.width=pct+'%';card.querySelector('.ctx').classList.toggle('hot',pct>=80);
    card.setAttribute('aria-label',a.name+': '+a.status+', '+a.act+', context '+Math.round(pct)+'%');
    const foot=card.querySelector('.handoff');if(foot&&foot.dataset.value!==a.handoff){foot.dataset.value=a.handoff;foot.replaceChildren();if(a.handoff){const [name,...info]=a.handoff.split(/\s{2,}/);const source=document.createElement('b');source.textContent=name;foot.append('↳  ',source,'  '+info.join(' '));}}
    if(i)edges.get(i).path.classList.toggle('rest',!active);
  });
  if(dialog.open)updatePanel();
}
function positionPanel(){
  if(!dialog.open||selected===null)return;
  const card=cards[selected].getBoundingClientRect(),container=root.getBoundingClientRect();
  dialog.style.width=Math.min(card.width,innerWidth-12)+'px';
  const min=Math.max(6,container.left),max=Math.min(innerWidth-6,container.right)-dialog.offsetWidth;
  const below=card.bottom+6,above=card.top-dialog.offsetHeight-6,up=below+dialog.offsetHeight>Math.min(innerHeight,container.bottom)&&above>=6;
  dialog.style.left=Math.max(6,Math.min(max,Math.max(min,card.left)))+'px';
  dialog.style.top=Math.max(6,Math.min(innerHeight-dialog.offsetHeight-6,up?above:below))+'px';
  dialog.dataset.side=up?'above':'below';
}
function closeDetails(focus=false){
  const el=cards[selected];if(dialog.open)dialog.close();
  if(focus)el?.focus({preventScroll:true});
}
function updatePanel(){
  if(selected===null)return;
  const a=projects[projectIndex].agents[selected],panel=$('.detail'),used=a.num.split(' / ')[0];
  const time=a.startedAt!=null?Math.max(0,Math.round(((a.endedAt??performance.now())-a.startedAt)/1000)):a.initialSeconds;
  const units=parseFloat(used)*(/k/i.test(used)?1000:1);
  const rate=a.model?.includes('Opus') ? 0.015 : a.model?.includes('Sonnet') ? 0.003 : 0.001;
  const cost=a.num===a.opening.num&&a.initialCost?a.initialCost:units*rate/1000<.01?'<$0.01':'$'+(units*rate/1000).toFixed(2);
  const stats=panel.querySelector('.detail-stats');
  stats.replaceChildren();
  for(const [label,value] of [[time?(a.status==='Working'?'Running':'Time'):'',time+'s'],['Cost',cost],['Tokens',used]]){
    if(!label)continue;
    const item=document.createElement('span'),v=document.createElement('b');v.textContent=value;item.append(label,v);stats.append(item);
  }
  const last=panel.querySelector('.detail-handoff');last.textContent=a.handoff||'';last.hidden=!a.handoff;
  if(panelStatus!==a.status){
    panelStatus=a.status;
    const actions=panel.querySelector('.details-actions'),form=panel.querySelector('form');
    actions.replaceChildren(button('Message',()=>{form.hidden=false;form.querySelector('input').focus();positionPanel();}));
    const allowed={Working:['Pause','Stop'],Paused:['Resume'],Failed:['Retry'],'Needs you':['Decline','Approve']};
    for(const action of allowed[a.status]||[])actions.append(button(action,()=>{
      const next={Pause:['Paused','Paused by you'],Stop:['Idle','Stopped by you'],Resume:['Working','Resuming work'],Retry:['Working','Retrying'],Decline:['Paused','Declined by you'],Approve:['Done',projectIndex===0?'Merged PR #482':projectIndex===1?'Published the post':'Switched production']}[action];
      interventions.add(a.name);a.status=next[0];a.act=next[1];a.endedAt=a.status==='Working'?null:performance.now();render();$('.sr').textContent=a.act;
    }));
  }
  positionPanel();
}
function details(index,anchor){
  if(dialog.open&&selected===index){closeDetails(true);return;}
  cards.forEach(c=>c.setAttribute('aria-expanded',String(c===anchor)));
  selected=index;panelStatus=null;
  const a=projects[projectIndex].agents[index],panel=$('.detail');panel.replaceChildren();
  const title=document.createElement('h3');title.textContent=a.name;const close=button('×',()=>closeDetails(true));close.setAttribute('aria-label','Close details');title.append(close);
  const task=document.createElement('p');task.textContent=a.task||a.act;
  function chips(list){
    const row=document.createElement('div');row.className='detail-chips';row.hidden=!list.length;
    for(const entry of list){const chip=document.createElement('span');chip.innerHTML=entry.logo||'';chip.append(entry.name);row.append(chip);}
    return row;
  }
  const model=a.chips?.[0]?.name===a.model?a.chips.slice(0,1):[],tools=(a.chips||[]).slice(model.length);
  const stats=document.createElement('div');stats.className='detail-stats';
  const last=document.createElement('p');last.className='detail-handoff';
  const actions=document.createElement('div');actions.className='details-actions';
  const form=document.createElement('form');form.hidden=true;const input=document.createElement('input');input.placeholder='Message '+a.name;input.ariaLabel=input.placeholder;
  const send=document.createElement('button');send.textContent='Send';form.append(input,send);
  form.onsubmit=e=>{e.preventDefault();if(!input.value.trim())return;a.handoff='You  '+input.value.trim();$('.sr').textContent=a.handoff;form.hidden=true;input.value='';render();};
  panel.append(title,task,chips(model),stats,chips(tools),last,actions,form);dialog.ariaLabel=a.name+' – details';
  if(!dialog.open)dialog.show();
  clearInterval(panelTimer);panelTimer=setInterval(updatePanel,1000);updatePanel();
}
dialog.addEventListener('close',()=>{clearInterval(panelTimer);if(!dialog.open){cards.forEach(c=>c.setAttribute('aria-expanded','false'));selected=null;}});
document.addEventListener('pointerdown',e=>{if(dialog.open&&!dialog.contains(e.target)&&!e.target.closest('.card'))closeDetails();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog.open){const form=dialog.querySelector('form');if(form&&!form.hidden){form.hidden=true;dialog.querySelector('.details-actions button').focus();positionPanel();}else closeDetails(true);e.preventDefault();}});
window.addEventListener('resize',positionPanel);window.addEventListener('scroll',positionPanel,true);
tree.onkeydown=e=>{const cards=[...tree.querySelectorAll('.card')], delta={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1};if(e.key in delta||['Home','End'].includes(e.key)){e.preventDefault();cards[e.key==='Home'?0:e.key==='End'?cards.length-1:Math.max(0,Math.min(cards.length-1,focused+delta[e.key]))].focus()}};
const menu=$('.projects'),trigger=$('.project');
function hideMenu(){menu.hidden=true;trigger.setAttribute('aria-expanded','false')}
projects.forEach((p,i)=>{const option=button(p.name,()=>{stopPlayback();projectIndex=i;focused=0;hideMenu();replayProject();trigger.focus()});option.setAttribute('role','option');menu.append(option)});
trigger.onclick=()=>{menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));if(!menu.hidden){[...menu.children].forEach((o,i)=>o.setAttribute('aria-selected',String(i===projectIndex)));menu.children[projectIndex].focus()}};
menu.onkeydown=e=>{if(e.key==='Escape'){hideMenu();trigger.focus()}else if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const options=[...menu.children];options[(options.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus()}};
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!trigger.contains(e.target))hideMenu()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
if(quiet.matches)buildTree();else replayProject();
new ResizeObserver(drawLinks).observe(tree);
