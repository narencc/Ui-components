function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-agtc'),agents=api.model.native.data,t=api.model.native.templates;
  const seen=new Map(),folds=new Set();
  let began,timer,decision,retry,dismissed,active;
  const status=s=>({waiting:'Needs you',running:'Running',failed:'Failed',done:'Done'})[s];
  const clock=n=>n<60?Math.floor(n)+'s':Math.floor(n/60)+'m '+Math.floor(n%60)+'s';
  function close(){one('pop')?.remove();active=null;all('sum-btn').forEach(b=>b.ariaExpanded='false');}
  function open(kind){if(active===kind){close();return;}close();active=kind;
    const el=api.insert(t[kind==='waiting'?'wait':'failed'],one('bar'));el.style.zIndex=4;enter(el);const b=all('sum-btn').find(n=>n.dataset.kind===kind);if(b)b.ariaExpanded='true';
  }
  function draw(){
    const sec=(performance.now()-began)/1000,tree=one('tree'),width=tree.clientWidth||720;
    const wide=width>=620,cardWidth=wide?Math.min(216,(width-64)/3):Math.min(260,width-65);
    const nodes=[],states=[];let running=0,total=0,fees=0;
    for(const [i,a] of agents.entries()){
      const start=i===7?(dismissed?Infinity:retry??7):a.start,end=i===7?start+3.3:a.end;
      if(sec<start)continue;
      const gated=a.name==='Writer'&&sec>=5.1&&!decision&&sec<8.4;
      const state=gated?'waiting':a.name==='Writer'&&decision==='reject'?'failed':sec>=end?a.status:'running';
      states[i]=state;running+=state==='running';total++;
      const fraction=Math.max(0,Math.min(1,(sec-start)/(end-start))),fee=a.fee*fraction;
      if(!a.parent||a.parent==='Orchestrator')fees+=fee;
      if(folds.has('Orchestrator')&&i||a.parent&&folds.has(a.parent)){seen.get(i)?.remove();seen.delete(i);continue;}
      let node=seen.get(i);
      if(!node){
        node=api.insert(t[a.name],tree);seen.set(i,node);node.dataset.agent=String(i);node.setAttribute('role','treeitem');one('name',node).textContent=a.name;
        const task=one('task',node);if(one('tools',task))task.replaceChildren(one('tools',task),document.createTextNode(a.task));else task.textContent=a.task;
        Object.assign(node.style,{position:'absolute',width:cardWidth+'px',minWidth:'0',maxWidth:'none',height:wide?'112px':'124px',minHeight:'0',right:'auto',bottom:'auto',gridTemplateRows:wide?'30px 32px 20px':'30px 32px 32px',margin:0});enter(node);
      }
      const targets=agents.filter((b,j)=>b.parent===a.name&&states[j]!==undefined||b.parent===a.name&&sec>=(j===7?retry??7:b.start));
      let fold=one('fold',node);
      if(targets.length){if(!fold)fold=api.insert(t.fold,one('meta',node));fold.hidden=false;fold.style.display='';fold.ariaExpanded=String(!folds.has(a.name));fold.ariaLabel=(folds.has(a.name)?'Show '+targets.length+' sub-agents of ':'Fold the sub-agents of ')+a.name;const label=(folds.has(a.name)?'+':'')+targets.length;
        if(fold.firstChild?.nodeType===Node.TEXT_NODE)fold.firstChild.nodeValue=label;else fold.prepend(label);}
      else if(fold){fold.hidden=true;fold.style.display='none';}
      api.setAttributes(node,{'aria-expanded':targets.length?String(!folds.has(a.name)):null,'data-status':state,'aria-label':a.name+': '+status(state)});
      one('status',node).textContent=status(state);one('cost',node).textContent=(fee<.01?'<$0.01':'$'+fee.toFixed(2))+' · '+clock(fraction*(end-start)*8.7);
      let x,y;
      if(wide){const col=a.parent==='Researcher'||a.name==='Researcher'?0:a.parent==='Coder'||a.name==='Coder'?2:1;
        x=(width-cardWidth-32)*col/2+(a.parent&&a.parent!=='Orchestrator'?32:0);
        y=!a.parent?0:a.parent==='Orchestrator'?152:a.name==='Analyst'||i===7?400:276;
      }else{x=!a.parent?0:a.parent==='Orchestrator'?20:40;y=nodes.length*133;}
      node.style.left=x+'px';node.style.top=y+'px';nodes.push({i,x,y,node});
    }
    const height=Math.max(...nodes.map(p=>p.y+p.node.offsetHeight),112);tree.style.height=height+'px';
    const svg=tree.querySelector('svg[data-wires]');svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.replaceChildren();
    for(const p of nodes){
      const a=agents[p.i],parent=nodes.find(q=>agents[q.i].name===a.parent);if(!parent)continue;
      const line=document.createElementNS(svg.namespaceURI,'path'),x1=wide?parent.x+cardWidth/2:parent.x+8,x2=wide?p.x+cardWidth/2:p.x+8,y1=parent.y+parent.node.offsetHeight;
      const d=wide?'M '+x1+' '+y1+' V '+(y1+12)+' H '+x2+' V '+p.y:'M '+x1+' '+y1+' V '+(p.y+10)+' H '+x2;
      line.setAttribute('d',d);line.setAttribute('stroke','currentColor');line.setAttribute('fill','none');svg.append(line);
    }
    const sum=one('sum');sum.firstElementChild.textContent=total+' agent'+(total===1?'':'s');one('sum-run',sum).textContent=running+' running';one('sum-cost',sum).textContent='$'+fees.toFixed(2);
    for(const kind of ['waiting','failed']){
      const n=states.filter((s,i)=>s===kind&&!(kind==='failed'&&i===6&&(dismissed||retry!=null))).length;
      let b=all('sum-btn',sum).find(el=>el.dataset.kind===kind);
      if(n&&!b){b=api.insert(t.alert,sum);one('sum-cost',sum).before(b);b.dataset.kind=kind;b.ariaExpanded='false';}
      if(!n){b?.remove();if(active===kind)close();}else b.textContent=n+(kind==='waiting'?' needs you':' failed');
    }
    if(sec>18&&!active&&!folds.size)api.reset();
  }
  return {
    mounted(){clearInterval(timer);began=performance.now();seen.clear();folds.clear();decision=retry=active=null;dismissed=false;const tree=one('tree');tree.replaceChildren();tree.style.position='relative';tree.style.display='block';tree.style.width='100%';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.dataset.wires='';svg.setAttribute('aria-hidden','true');Object.assign(svg.style,{position:'absolute',inset:0,width:'100%',height:'100%',opacity:.35,pointerEvents:'none'});tree.append(svg);draw();timer=setInterval(draw,160);},
    click(e){const b=e.target.closest('button');if(!b)return;
      if(all('fold').includes(b)){const name=agents[+b.closest('[data-agent]').dataset.agent].name;if(folds.has(name))folds.delete(name);else folds.add(name);}
      else if(all('sum-btn').includes(b)){open(b.dataset.kind);return true;}
      else if(all('btn').includes(b)){if(active==='waiting')decision=b.textContent.trim()==='Approve'?'approve':'reject';else if(b.textContent.trim()==='Dismiss')dismissed=true;else retry=(performance.now()-began)/1000;close();}
      else return;draw();return true;},
    keydown(e){if(e.key==='Escape'&&active){close();return true;}}
  };
}
