function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-rpmc'),{jobs,stats}=api.model.native.data,t=api.model.native.templates;
  let files,agents,timer,round,filter,active,pinned;
  // Folder and file rectangles in the two preview layouts, as percentages of the map.
  const rectangles = {
    base: {
      "folder0": [0.4167, 0.8824, 46.2324, 49.6426],
      "folder1": [0.4167, 51.1132, 46.2324, 48.0044],
      "folder2": [46.9268, 0.8824, 28.245, 98.2353],
      "folder3": [75.4497, 0.8824, 24.1336, 56.6253],
      "folder4": [75.4497, 58.0959, 13.1485, 41.0218],
      "folder5": [88.876, 58.0959, 10.7074, 41.0218],
      "src/app/layout.tsx": [0.9028, 7.5, 17.4569, 15.7924],
      "src/app/page.tsx": [0.9028, 24.1747, 17.4569, 25.3207],
      "src/app/login/page.tsx": [18.7764, 7.5, 8.5201, 41.9956],
      "src/app/settings/page.tsx": [27.7131, 7.5, 18.4499, 28.4551],
      "src/app/api/auth/route.ts": [27.7131, 36.8374, 18.4499, 12.658],
      "src/components/LoginForm.tsx": [0.9028, 57.7309, 18.0593, 23.1742],
      "src/components/Header.tsx": [0.9028, 81.7874, 18.0593, 16.3009],
      "src/components/Sidebar.tsx": [19.3787, 57.7309, 9.3346, 40.3574],
      "src/components/Button.tsx": [29.13, 57.7309, 5.6236, 30.6541],
      "src/components/Dialog.tsx": [35.1703, 57.7309, 10.9927, 30.6541],
      "src/components/Toast.tsx": [29.13, 89.2671, 17.0329, 8.8211],
      "src/lib/auth.ts": [47.4129, 7.5, 15.4058, 45.265],
      "src/lib/session.ts": [63.2356, 7.5, 11.4503, 45.265],
      "src/lib/api.ts": [47.4129, 53.6474, 13.6798, 44.4409],
      "src/lib/db.ts": [61.5094, 53.6474, 13.1764, 25.9759],
      "src/lib/utils.ts": [61.5094, 80.5056, 13.1764, 17.5827],
      "tests/auth.test.ts": [75.9358, 7.5, 15.8736, 29.2965],
      "tests/session.test.ts": [75.9358, 37.6788, 15.8736, 18.7995],
      "tests/login.spec.ts": [92.2261, 7.5, 6.8711, 48.9782],
      "docs/auth.md": [75.9358, 64.7135, 12.1763, 19.3604],
      "docs/setup.md": [75.9358, 84.9565, 12.1763, 13.1319],
      "package.json": [89.3621, 64.7135, 9.7351, 12.4398],
      "README.md": [89.3621, 78.0359, 9.7351, 20.0525],
    },
    mobile: {
      "folder0": [0.8982, 0.7895, 60.6452, 37.4213],
      "folder1": [0.8982, 38.7371, 60.6452, 36.1839],
      "folder2": [62.1422, 0.7895, 36.9596, 74.1316],
      "folder3": [0.8982, 75.4474, 56.6027, 23.7631],
      "folder4": [58.0997, 75.4474, 22.2818, 23.7631],
      "folder5": [80.9802, 75.4474, 18.1216, 23.7631],
      "src/app/layout.tsx": [1.9461, 6.7105, 12.6713, 20.123],
      "src/app/page.tsx": [15.5157, 6.7105, 20.4254, 20.123],
      "src/app/login/page.tsx": [1.9461, 27.6229, 33.9949, 9.6668],
      "src/app/settings/page.tsx": [36.8392, 6.7105, 23.6562, 20.6733],
      "src/app/api/auth/route.ts": [36.8392, 28.1734, 23.6562, 9.1164],
      "src/components/LoginForm.tsx": [1.9461, 44.6582, 23.148, 16.7871],
      "src/components/Header.tsx": [1.9461, 62.2347, 23.148, 11.7652],
      "src/components/Sidebar.tsx": [25.9923, 44.6582, 11.7928, 29.3418],
      "src/components/Button.tsx": [38.6832, 44.6582, 21.8121, 7.1865],
      "src/components/Dialog.tsx": [38.6832, 52.6342, 21.8121, 14.2762],
      "src/components/Toast.tsx": [38.6832, 67.6997, 21.8121, 6.3002],
      "src/lib/auth.ts": [63.1901, 6.7105, 34.8638, 18.8369],
      "src/lib/session.ts": [63.1901, 26.3368, 34.8638, 13.9303],
      "src/lib/api.ts": [63.1901, 41.0566, 34.8638, 16.3836],
      "src/lib/db.ts": [63.1901, 58.2297, 20.2941, 15.7703],
      "src/lib/utils.ts": [84.3823, 58.2297, 13.6715, 15.7703],
      "tests/auth.test.ts": [1.9461, 81.3684, 22.2711, 16.921],
      "tests/session.test.ts": [25.1154, 81.3684, 14.2122, 16.921],
      "tests/login.spec.ts": [40.226, 81.3684, 16.227, 16.921],
      "docs/auth.md": [59.1476, 81.3684, 11.5606, 16.921],
      "docs/setup.md": [71.6063, 81.3684, 7.7271, 16.921],
      "package.json": [82.0281, 76.3684, 16.0258, 8.0424],
      "README.md": [82.0281, 85.2003, 16.0258, 13.0891],
    },
  };
  function layout() {
    const positions = rectangles[matchMedia('(max-width:560px)').matches ? 'mobile' : 'base'];
    function place(node, key) {
      const [left, top, width, height] = positions[key];
      Object.assign(node.style, {transform: 'none', left: left+'%', top: top+'%', width: width+'%', height: height+'%'});
    }
    all('folder').forEach((node, i) => place(node, 'folder'+i));
    for (const file of files.values()) place(file.el, file.path);
  }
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
        const [path,amount]=el.ariaLabel.split(', '),file={el,path,lines:parseInt(amount),work:[],authors:new Set()};files.set(path,file);
        el.addEventListener('pointerenter',()=>{active=file;tip(file);});
        el.addEventListener('focus',()=>{active=file;tip(file);});
        el.addEventListener('blur',()=>{active=pinned;tip(active);});
      }
      one('area').addEventListener('pointerleave',()=>{active=pinned;tip(active);});
      layout();round=0;assign();complete();round=1;assign();paint();timer=setTimeout(advance,1500);
    },
    resize(){layout();paint();},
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
