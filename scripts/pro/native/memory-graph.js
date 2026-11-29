function installNative(api){
  const parts=componentParts(api,'ui-mgc'),{one,all,selector,enter}=parts,dialog=diagramDialog(api,parts),t=api.model.native.templates;
  const disabled=new Set(),files=new Map(),tools={'Slack':'slackNode','Gmail':'gmailNode','Google Drive':'driveNode'};
  let current,expand,timer,tick;
  const nodeName=node=>node===one('agent')?'Assistant':one('tool-name',node)?.textContent||one('text',node)?.textContent;
  function summary(){
    const memories=all('mem'),apps=all('tool'),sum=one('sum');sum.textContent=memories.length+' memories   '+apps.length+' tools';
    const available=apps.filter(n=>!disabled.has(nodeName(n)));const active=available.length?available[tick%available.length]:null;
    const doing=active?'Using '+nodeName(active):memories.length+' memories';one('status').textContent=doing;
    one('agent').ariaLabel='Assistant, Personal assistant – '+doing+'. Add files or tools';
    const whens=['42m ago','3h ago','1d ago','5h ago','2d ago'];
    apps.forEach((n,i)=>{const off=disabled.has(nodeName(n));n.toggleAttribute('data-off',off);n.style.opacity=off?'.52':'1';one('tool-when',n).textContent=off?'Off':active===n?'In use':whens[i]||'Just connected';});
    one('sr').textContent='Assistant is '+doing.toLowerCase();
  }
  function layout(){
    const stage=one('stage'),agent=one('agent'),rect=stage.getBoundingClientRect();if(!stage.clientWidth)return;
    const narrow=stage.clientWidth<585;const x=stage.clientWidth;
    const colWidth=narrow?Math.max(110,(x-22)/2):Math.min(210,(x-180)/2);
    const n=Math.max(all('mem').length,all('tool').length);
    if(narrow||n>5){
      const base=narrow?94:48,height=base+96*n;stage.style.height=height+'px';
      Object.assign(agent.style,{left:((x-agent.offsetWidth)/2)+'px',top:(narrow?6:height/2-30)+'px'});
      all('list').forEach((list,col)=>[...list.children].forEach((li,i)=>{Object.assign(li.style,{position:'absolute',top:(base+i*96)+'px',left:(col?x-colWidth-3:3)+'px',width:colWidth+'px'});}));
    }
    const svg=one('lines',stage);if(!svg||!rect.width)return;
    const a=agent.getBoundingClientRect();
    const colors=['#a06bda','#3e9bb2','#62a987','#cb8c53'];svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+stage.clientWidth+' '+stage.clientHeight);svg.style.width='100%';svg.style.height='100%';
    [...all('mem'),...all('tool')].forEach((el,i)=>{const b=el.getBoundingClientRect(),left=b.x<a.x;
      const x1=(left?a.left:a.right)-rect.left,y1=a.top+a.height/2-rect.top,x2=(left?b.right:b.left)-rect.left,y2=b.top+b.height/2-rect.top;
      const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d','M '+x1+' '+y1+' C '+(x1+x2)/2+' '+y1+', '+(x1+x2)/2+' '+y2+', '+x2+' '+y2);line.setAttribute('fill','none');line.setAttribute('stroke',colors[i%4]);line.setAttribute('opacity',disabled.has(nodeName(el))?'.12':'.48');svg.append(line);
    });
  }
  function picker(){
    const card=dialog.element;if(!card||expand)return;expand=true;
    api.insert(t.drop,card);const choices=api.insert(t.connect,card);
    all('add-tool',choices).forEach(b=>{if(all('tool').some(n=>nodeName(n)===one('tool-name',b)?.textContent)||all('tool').some(n=>b.textContent.trim().startsWith(nodeName(n))))b.remove();});
    card.style.maxHeight='min(450px,72vh)';card.style.overflowY='auto';dialog.position();
  }
  function open(el){
    const name=nodeName(el);current=name;expand=false;
    const card=dialog.open(el,name==='Assistant'?t.assistant:t[name]??t['Product designer at Lumen']);if(!card)return;
    if(files.has(name)){one('card-text',card).textContent=name;one('card-fname',card).textContent=name;}
    const b=one('switch-row',card);if(b){b.setAttribute('aria-checked',String(!disabled.has(name)));one('switch',b).toggleAttribute('data-on',!disabled.has(name));}
    card.querySelectorAll('[id]').forEach(n=>{if(n.id&&document.getElementById(n.id)!==n)n.removeAttribute('id');});
  }
  function append(template,group){
    const list=all('list')[group],last=list.lastElementChild,li=document.createElement('li');if(last)li.className=last.className;list.append(li);return api.insert(template,li);
  }
  function addFiles(chosen){
    for(const file of chosen){
      if(files.has(file.name))continue;files.set(file.name,{bytes:file.size});const node=append(t.mem,0);one('text',node).textContent=file.name;one('fname',node).textContent=file.name;one('sub',node).textContent='From your file';node.ariaLabel=file.name+', from your file';node.tabIndex=0;enter(node);
    }
    dialog.close();summary();layout();
  }
  api.stage.addEventListener('change',e=>{if(e.target.type==='file')addFiles(e.target.files);});
  api.stage.addEventListener('dragover',e=>{if(e.target.closest(selector('drop')))e.preventDefault();});
  api.stage.addEventListener('drop',e=>{if(e.target.closest(selector('drop'))){e.preventDefault();addFiles(e.dataTransfer.files);}});
  window.addEventListener('resize',()=>{if(one('agent'))layout();});
  return {
    mounted(){clearInterval(timer);disabled.clear();files.clear();dialog.close();current=null;tick=1;summary();layout();timer=setInterval(()=>{tick++;summary();},4900);},
    click(e){const b=e.target.closest('button'),node=e.target.closest(selector('node'));
      if(node){open(node);return true;}
      if(!dialog.element||!b)return;
      if(b===one('add-btn'))picker();
      else if(b===one('drop-browse'))one('drop').querySelector('input').click();
      else if(all('add-tool').includes(b)){const name=Object.keys(tools).find(k=>b.textContent.trim().startsWith(k));if(!name)return;const node=append(t[tools[name]],1);node.tabIndex=0;dialog.close();summary();layout();enter(node);}
      else if(b===one('switch-row')){if(disabled.has(current))disabled.delete(current);else disabled.add(current);b.setAttribute('aria-checked',String(!disabled.has(current)));one('switch',b).toggleAttribute('data-on',!disabled.has(current));if(dialog.anchor)dialog.anchor.style.opacity=disabled.has(current)?'.52':'1';summary();layout();}
      else if(b===one('btn')&&b.textContent.trim()==='Forget'){const node=dialog.anchor;dialog.close();node.parentElement.remove();files.delete(current);disabled.delete(current);summary();layout();}
      else if(all('card-link').includes(b)||all('link').includes(b)){const link=[...all('mem'),...all('tool')].find(n=>b.textContent.includes(nodeName(n)));if(link){dialog.close();open(link);}}
      else return;return true;
    },
    pointerover(e){if(e.target.closest(selector('add-btn')))picker();},
    keydown(e){if(e.key==='ArrowDown'&&e.target===one('add-btn')){picker();return true;}const nodes=all('node'),i=nodes.indexOf(e.target);if(i<0||!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key))return;nodes[(i+(e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1)+nodes.length)%nodes.length].focus();e.preventDefault();return true;}
  };
}
