function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rpmc'),{jobs,stats}=api.model.native.data,t=api.model.native.templates;
  let files,agents,timer,round,filter,active,pinned;
  function fileStatus(file){
    const edits=file.work.filter(w=>w.action==='editing');
    return edits.length>1?'conflict':edits.length?'editing':file.authors.size?'changed':file.work.length?'reading':'idle';
  }
  function workers(file){return [...new Set([...file.authors,...file.work.map(w=>w.agent)])];}
  function tip(file){
    one('tip')?.remove();if(!file)return;
    const area=one('area'),node=api.insert(t.tip,area),path=one('tip-path',node),end=file.path.lastIndexOf('/')+1;
    const dir=one('tip-dir',path);dir.textContent=file.path.slice(0,end);path.replaceChildren(dir,file.path.slice(end));
    one('tip-meta',node).textContent=file.lines+' lines';
    for(const i of workers(file)){
      const row=api.insert(t.tipRow,node);row.style.setProperty('--ui-rpmc-c',agents[i].color);
      one('tip-who',row).textContent=agents[i].name;
      const job=file.work.find(w=>w.agent===i);
      const quantities=file.authors.size>1 && file.path==='src/lib/session.ts'?(i===0?[41,9]:[8,3]):stats[file.path];
      one('tip-what',row).textContent=job?job.action==='reading'?'Reading':'Editing':quantities?'+'+quantities[0]+' −'+quantities[1]:'Changed';
    }
    const target=file.el;
    node.style.left=Math.max(4,Math.min(area.clientWidth-node.offsetWidth-4,target.offsetLeft+(target.offsetWidth-node.offsetWidth)/2))+'px';
    node.style.top=Math.max(0,target.offsetTop>node.offsetHeight?target.offsetTop-node.offsetHeight-4:target.offsetTop+target.offsetHeight+4)+'px';
  }
  function paint(){
    let changed=0,conflicts=0;const counts=agents.map(()=>0);
    for(const file of files.values()){
      const {el,path,lines}=file,status=fileStatus(file), owners=workers(file);
      const changes=stats[path], names=owners.map(i=>agents[i].name);
      const editing=file.work.filter(w=>w.action==='editing').map(w=>agents[w.agent].name);
      const suffix=status==='conflict'?'conflict, '+editing.join(' and ')+' editing':status==='editing'?editing.join(' and ')+' editing':status==='reading'?names.join(' and ')+' reading':status==='changed'?'changed by '+[...file.authors].map(i=>agents[i].name).join(', ')+(changes?', +'+changes[0]+' −'+changes[1]:''):'';
      const contributing=[...new Set([...file.authors,...file.work.filter(w=>w.action==='editing').map(w=>w.agent)])];
      if(contributing.length)changed++;if(status==='conflict')conflicts++;
      contributing.forEach(i=>counts[i]++);
      const dim=filter>=0 && !owners.includes(filter);
      api.setAttributes(el,{'data-state':status,'aria-label':path+', '+lines+' lines'+(suffix?', '+suffix:''),'data-dim':dim?'':null});
      el.style.opacity=dim?'.35':'1';el.style.setProperty('--ui-rpmc-c',agents[contributing[0]??owners[0]]?.color||'transparent');
      if(contributing.length&&!one('fill',el)){const fill=api.insert(t.fill,el);el.prepend(fill);}
      if(!contributing.length)one('fill',el)?.remove();
      if(editing.length&&!one('sheen',el))el.prepend(api.insert(t.sheen,el));
      if(!editing.length)one('sheen',el)?.remove();
      const label=one('lines',el);
      if(label)label.textContent=file.authors.size&&changes?'+'+changes[0]+' −'+changes[1]:lines+' lines';
    }
    const summary=one('sum');summary.textContent=changed+' of '+files.size+' files changed';
    if(conflicts)summary.prepend(api.insert(t.warn,summary));
    agents.forEach((agent,i)=>{
      const b=all('agent')[i];api.setAttributes(b,{'aria-pressed':String(filter===i)});one('agent-n',b).textContent=counts[i];
      const [path,action]=jobs[round][i],file=files.get(path),n=all('pin')[i];if(!file||!n)return;
      api.setAttributes(n,{'data-action':action==='editing'?'edit':'read'});n.title=agent.name+' – '+action+' '+path;
      n.style.transform='translate('+(file.el.offsetLeft+8+i*3)+'px,'+(file.el.offsetTop+5)+'px)';
      n.style.transition=api.quiet.matches?'none':'transform 420ms ease';
    });
    if(active)tip(active);
  }
  function assign(){
    for(const file of files.values())file.work=[];
    jobs[round].forEach(([path,action],agent)=>{files.get(path)?.work.push({agent,action});});
  }
  function complete(){
    for(const f of files.values())for(const w of f.work)if(w.action==='editing')f.authors.add(w.agent);
  }
  function advance(){
    complete();round=(round+1)%jobs.length;
    if(!round)for(const f of files.values())f.authors.clear();
    assign();paint();timer=setTimeout(advance,round===7?3600:1500);
  }
  return {
    mounted(){
      clearTimeout(timer);files=new Map();filter=-1;active=pinned=null;
      agents=all('agent').map(b=>({name:one('agent-name',b).textContent,color:b.style.getPropertyValue('--ui-rpmc-c')}));
      for(const el of all('tile')){
        const box=getComputedStyle(el);
        if(box.getPropertyValue('--x'))Object.assign(el.style,{
          transform:'none',left:'calc(var(--x) + 1.5px)',top:'calc(var(--y) + 1.5px)',
          width:'calc(var(--w) - 3px)',height:'calc(var(--h) - 3px)'
        });
        const [path,amount]=el.ariaLabel.split(', '),file={el,path,lines:parseInt(amount),work:[],authors:new Set()};files.set(path,file);
        el.addEventListener('pointerenter',()=>{active=file;tip(file);});
        el.addEventListener('focus',()=>{active=file;tip(file);});
        el.addEventListener('blur',()=>{active=pinned;tip(active);});
      }
      one('area').addEventListener('pointerleave',()=>{active=pinned;tip(active);});
      round=0;assign();complete();round=1;assign();paint();timer=setTimeout(advance,1500);
    },
    click(e){
      const b=e.target.closest('button'),i=all('agent').indexOf(b);
      if(i>=0){filter=filter===i?-1:i;paint();return true;}
      const tile=e.target.closest('[role=img]');if(tile){
        const file=[...files.values()].find(f=>f.el===tile);pinned=pinned===file?null:file;active=file;tip(file);return true;
      }
    },
    keydown(e){
      if(e.key==='Escape'){active=pinned=null;tip(null);return true;}
      const tile=e.target.closest('[role=img]');if(!tile)return;
      const tiles=all('tile'),i=tiles.indexOf(tile),step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
      if(step){e.preventDefault();const next=tiles[(i+step+tiles.length)%tiles.length];tile.tabIndex=-1;next.tabIndex=0;next.focus();return true;}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();tile.click();return true;}
    }
  };
}
