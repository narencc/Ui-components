function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-crc'),t=api.model.native.templates;
  const names=['Checkout','Stripe v2','Retries'];
  // File, author, inclusive line range and work interval, in seconds.
  const edits=[
    [1,0,12,30,.5,3.2],[3,1,1,120,1.1,5.4],[4,2,1,48,1.8,5.8],[5,1,18,18,2.7,3],
    [0,0,40,68,3.5,7.4],[0,1,52,80,5,10.4],[2,0,20,44,6.5,11.4],
    [0,2,44,58,7.6,13],[1,2,90,104,8.9,10.9],[2,2,30,52,10,13.5]
  ];
  let current,settled,manual,merged,timers,started;
  const rows=()=>all('row').filter(r=>!r.hasAttribute('data-head'));
  const overlap=(a,b)=>a!==b&&a[0]===b[0]&&a[2]<=b[3]&&b[2]<=a[3];
  function paint(){
    const sec=(performance.now()-started)/1000,active=edits.filter(e=>e[4]<=sec),files=rows(),conflicts=[];
    const totals=names.map(()=>({files:0,conflicts:0,kept:0}));
    files.forEach((row,i)=>{
      const changes=active.filter(e=>e[0]===i),overlaps=changes.filter(e=>changes.some(other=>overlap(e,other)));
      const conflict=overlaps.length>0,winner=settled.get(i);
      if(conflict)conflicts.push(i);
      const state=conflict?(winner!==undefined?'settled':'conflict'):'clean';
      api.setAttributes(row,{'data-state':state,'aria-pressed':conflict?String(current===i):null});
      one('dot',row).dataset.state=state;one('sr',row).textContent=conflict?(winner!==undefined?'Settled: ':'Conflict: '):'';
      const cells=one('cells',row);one('link',cells)?.remove();
      if(conflict){const line=api.insert(t.link,cells);cells.prepend(line);line.style.setProperty('--a',overlaps[0][1]);line.style.setProperty('--b',overlaps.at(-1)[1]);}
      all('cell',row).forEach((cell,a)=>{
        const edit=changes.find(e=>e[1]===a);if(!edit)return;
        const rivals=changes.filter(e=>overlap(edit,e)),writing=sec<edit[5],kept=winner===a;
        const role=rivals.length?(winner===undefined?'conflict':kept?'kept':'lost'):'edit';
        const status=winner!==undefined&&rivals.length?(kept?'Kept':'Left out'):writing?'Writing…':rivals.length?'Conflict':'Changed';
        totals[a].files++;if(rivals.length&&winner===undefined)totals[a].conflicts++;if(kept)totals[a].kept++;
        api.setAttributes(one('bar-s',cell),{'data-role':role,'data-active':writing?'true':null});
        const tip=one('tip',cell)||api.insert(t.tip,cell);api.setAttributes(tip,{'data-role':role});
        tip.querySelector('b').textContent=names[a];one('tipstate',tip).textContent=status;
        one('tipmeta',tip).textContent=(edit[2]===edit[3]?'Line '+edit[2]:'Lines '+edit[2]+'–'+edit[3])+(rivals.length&&winner===undefined?' · overlaps '+rivals.map(e=>names[e[1]]).join(', '):'');
      });
    });
    const unresolved=conflicts.filter(i=>!settled.has(i));
    if(current==null&&conflicts.length)current=unresolved[0]??conflicts[0];
    all('kpi').forEach((el,a)=>{
      Object.entries(totals[a]).forEach(([k,n])=>{const field=el.querySelector('[data-kpi="'+k+'"]');field.querySelector('b').textContent=n;field.dataset.zero=String(!n);});
      one('kpistate',el).textContent=totals[a].conflicts?'Conflict':sec>13.5?'Done':'Working';
    });
    const merge=one('merge');merge.disabled=!conflicts.length||unresolved.length>0||merged;
    merge.textContent=merged?'Merged':unresolved.length?unresolved.length+' conflict'+(unresolved.length===1?'':'s')+' to settle':conflicts.length?'Merge 3 branches':'Waiting for 3 agents';
    const pick=one('pick');pick.replaceChildren();
    if(current==null){api.insert(t.calm,pick);return;}
    const heading=api.insert(t.head,pick),choices=api.insert(t.ways,pick),changes=active.filter(e=>e[0]===current),winner=settled.get(current);
    const path=one('path',files[current]).title,range='lines '+Math.min(...changes.map(e=>e[2]))+'–'+Math.max(...changes.map(e=>e[3]));
    one('where',heading).title=path+' · '+range;one('where',heading).textContent=path.split('/').pop()+' · '+range;one('ptitle',heading).textContent=winner===undefined?'Pick a way':'Settled';
    choices.ariaLabel='Ways to settle '+path;choices.replaceChildren();
    changes.forEach(e=>{
      const a=e[1],key=current===2?(a===0?'testCheckout':'testRetry'):['checkout','stripe','retry'][a],button=api.insert(t[key],choices);
      const selected=winner===a;button.dataset.agent=a;
      api.setAttributes(button,{'aria-checked':String(selected),'data-lost':winner!==undefined&&!selected?'true':null});
      one('kept',button)?.remove();if(selected)api.insert(t.kept,one('wtop',button));
    });
  }
  function schedule(fn,ms){timers.push(setTimeout(fn,ms));}
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);timers=[];started=performance.now();current=null;settled=new Map();manual=merged=false;
      paint();
      [...new Set(edits.flatMap(e=>e.slice(4)))].forEach(s=>schedule(paint,s*1000+15));
      [[0,1,16600],[2,2,19500]].forEach(([file,author,ms])=>schedule(()=>{if(!manual){settled.set(file,author);current=file===0?2:file;paint();}},ms));
      schedule(()=>{if(!manual)api.reset();},26000);
    },
    click(e){
      const way=e.target.closest('[role=radio]'),row=e.target.closest('[role=row]');
      if(way){manual=true;settled.set(current,Number(way.dataset.agent));paint();enter(one('kept'));return true;}
      if(row&&['conflict','settled'].includes(row.dataset.state)){manual=true;current=rows().indexOf(row);paint();return true;}
      if(e.target.closest('button')===one('merge')){manual=true;merged=true;paint();return true;}
    }
  };
}
