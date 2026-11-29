function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-agfc'),teams=api.model.native.data,t=api.model.native.templates;
  const decisions=new Map();
  let team,active,started,timer,box,unposition;
  const defs=name=>teams[team][name][0].split('\n');
  const status=name=>decisions.get(name)?.status||defs(name)[2];
  function clear(){unposition?.();unposition=null;if(box)box.remove();box=null;active=null;all('sub').forEach(card=>card.ariaExpanded='false');}
  function summarize(){
    const sum=one('sum'),wait=!decisions.has('Writer');
    const needs=sum.querySelector('[data-kind="waiting"],[data-kind="needs"]');if(needs){needs.textContent=wait?'1 needs you':'';needs.hidden=!wait;}
    const secs=(performance.now()-started)/1000;const price=one('sum-cost');if(price)price.textContent='$'+(3.77+Math.min(secs,120)*.003).toFixed(2);
    all('main').forEach(card=>{const name=one('name',card).textContent,say=one('say-text',card);
      if(name==='Launch lead'&&decisions.has('Writer')&&say)say.textContent='2 running';
      if(name==='Release manager'&&decisions.has('iOS build')&&say)say.textContent='1 running';
    });
    if(!team)return;
    all('sub').forEach(card=>{const name=card.dataset.person;if(!name||status(name)!=='Running')return;const part=one('time',card);if(!part)return;
      const match=defs(name)[4].match(/(\d+)m\s*(\d+)s/);if(match){const seconds=Number(match[1])*60+Number(match[2])+Math.floor(secs);part.textContent=Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s';}
    });
  }
  function selectTeam(name){
    clear();all('branch').forEach(el=>el.remove());team=name;
    const heads=all('main');heads.forEach(el=>{const selected=one('name',el).textContent===name;api.setAttributes(el,{'aria-expanded':String(selected),'data-open':selected?'':null});});
    if(!name)return;
    const head=heads.find(el=>one('name',el).textContent===name),holder=one('side')||one('list');
    const branch=api.insert(t.branch,holder);if(!one('side'))head.after(branch);branch.ariaLabel='Sub-agents of '+name;
    const content=one('branch-in',branch);content.replaceChildren();
    branch.id='fleet-branch';head.setAttribute('aria-controls',branch.id);
    Object.assign(content.style,{display:'grid',gap:'8px',height:'auto',position:'relative'});branch.style.marginTop='0';
    Object.entries(teams[name]).forEach(([person,value])=>{
      const card=api.insert(t[person]??t.sub,content),spec=value[0].split('\n'),state=status(person);
      card.dataset.person=person;card.tabIndex=0;card.setAttribute('aria-haspopup','dialog');card.setAttribute('aria-expanded','false');api.setAttributes(card,{'data-status':state==='Needs you'?'waiting':state.toLowerCase()});
      Object.assign(card.style,{position:'relative',top:'auto',left:'auto',transform:'none',marginLeft:name==='Launch lead'&&person==='Tester'?'20px':'0'});
      one('name',card).textContent=person;one('model',card).textContent=spec[1];one('status',card).textContent=state;one('task-text',card).textContent=spec[3];
      const cost=one('cost',card);if(cost)cost.textContent=spec[4];
      one('review',card)?.remove();let count=one('count',card);if(!count){count=document.createElement('span');one('meta',card).append(count);}
      count.textContent=spec[5]||'Tasks';
      if(['Needs you','Failed'].includes(state)&&!decisions.has(person)){count.textContent='';const button=api.insert(t.review,count);button.textContent=state==='Failed'?'Resolve':'Answer';button.removeAttribute('aria-hidden');button.tabIndex=0;}
      enter(card);
    });
    if(holder===one('side')){
      holder.style.alignSelf='stretch';holder.style.height='auto';
      const list=one('list'),limit=Math.max(0,list.offsetHeight-branch.offsetHeight);
      branch.style.marginTop=Math.max(0,Math.min(limit,head.offsetTop-list.offsetTop+(head.offsetHeight-branch.offsetHeight)/2))+'px';
    }
    summarize();
  }
  function details(name){
    const was=active;clear();if(was===name)return;
    active=name;const card=all('sub').find(el=>el.dataset.person===name),source=teams[team][name][1][0]||'Tasks\n0/0 done';card.ariaExpanded='true';
    box=api.insert(t.pop,card);box.ariaLabel='Tasks of '+name;
    box.style.width=(one('side')?312:card.offsetWidth)+'px';
    const lines=(source.split('Tasks\n').at(-1)||'').split('\n'),summary=lines.shift();
    const heading=one('pop-head',box);
    heading.firstElementChild.textContent='Tasks';heading.lastElementChild.textContent=summary;
    const steps=one('steps',box);steps.replaceChildren();
    for(let i=0;i<lines.length;){
      const name=lines[i++],state=lines[i++]||'',duration=state.endsWith(',')?lines[i++]:'';
      const item=api.insert(t.step,steps);one('step-title',item).textContent=name;const end=one('step-end',item),sr=one('sr',item);sr.textContent=state;end.replaceChildren(sr,document.createTextNode(duration||state));item.dataset.status=state.replace(',','').toLowerCase();
    }
    const state=status(name);
    if(!decisions.has(name)&&(state==='Needs you'||state==='Failed')){
      const ask=api.insert(state==='Failed'?t.failed:t.ask,box);box.prepend(ask);
    }
    unposition=anchorPreviewPanel(box,card,{gap:6});
    enter(box);
  }
  function act(name,answer){
    decisions.set(name,{status:answer==='Approve'?'Done':answer==='Retry'?'Running':'Failed'});
    selectTeam(team);
  }
  return {
    mounted(){clearInterval(timer);decisions.clear();clear();started=performance.now();selectTeam('Launch lead');timer=setInterval(summarize,650);},
    click(e){const el=e.target.closest('button'),sub=e.target.closest(selector('sub'));
      if(el&&all('btn').includes(el)){act(active,el.textContent.trim());return true;}
      if(el&&all('main').includes(el)){const name=one('name',el).textContent;selectTeam(team===name?null:name);return true;}
      if(box?.contains(e.target))return true;
      if(sub){details(sub.dataset.person);return true;}
      if(!e.target.closest(selector('pop')))clear();
    },
    keydown(e){if(e.key==='Escape'&&box){clear();return true;}const sub=e.target.closest(selector('sub'));if(sub===e.target&&['Enter',' '].includes(e.key)){details(sub.dataset.person);e.preventDefault();return true;}}
  };
}
