function installNative(api) {
  const {one,all,selector,radio,enter}=componentParts(api,'ui-afgc');
  const blocks=api.model.native.data,t=api.model.native.templates,byKey=new Map(blocks.map(b=>[b.key,b]));
  let mode,zoom,query,hovered,timer,began;
  const keys=new Map(),duration=seconds=>seconds>=60?Math.floor(seconds/60)+'m '+Math.floor(seconds%60)+'s':seconds>=1?seconds.toFixed(1)+'s':Math.round(seconds*1000)+'ms';
  function ancestry(b){const parents=[];while(b){parents.unshift(b);b=byKey.get(b.parent);}return parents;}
  function tip(node,block) {
    if(hovered===block.key&&one('tip'))return;
    clearTip();hovered=block.key;
    const el=api.insert(t.tip,one('chart').parentElement),parts=block.tip;
    Object.assign(el.style,{display:'block',position:'fixed',zIndex:10,pointerEvents:'none',width:'max-content',maxWidth:'min(290px,95vw)'});
    el.removeAttribute('id');one('tip-name',el).textContent=block.name;one('tip-kind',el).textContent=parts[0];
    const stats=one('tip-stats',el);
    [...stats.children].forEach((pair,i)=>{const [label,val]=(parts[i+1]||'').split('\n');pair.firstElementChild.textContent=label;pair.lastElementChild.textContent=val||'–';});
    if(parts[5])api.insert(t.detail,el).textContent=parts[5];
    const r=node.getBoundingClientRect();el.style.left=Math.max(6,Math.min(innerWidth-el.offsetWidth-6,r.x+r.width/2-el.offsetWidth/2))+'px';el.style.top=Math.max(6,Math.min(innerHeight-el.offsetHeight-6,r.bottom+4))+'px';
  }
  function clearTip(){one('tip')?.remove();hovered=null;}
  function search() {
    const matched=[];
    for(const block of blocks){
      const node=keys.get(block.key),matches=block.name.toLowerCase().includes(query);
      if(query&&matches)matched.push(block);
      node.toggleAttribute('data-match',!!query&&matches);node.style.opacity=query&&!matches?'.25':'';
    }
    const units={Time:'time',Tokens:'tokens',Cost:'cost'};
    const shares=matched.filter(b=>!ancestry(b).slice(0,-1).some(p=>matched.includes(p))).reduce((sum,b)=>sum+b.metrics[mode][1],0);
    one('count').textContent=query?matched.length+' match'+(matched.length===1?'':'es')+(matched.length?' · '+Math.round(shares*100)+'% of '+units[mode]:''):'';
  }
  function layout() {
    const selected=byKey.get(zoom),path=selected?ancestry(selected):[],[start,width]=selected?selected.metrics[mode]:[0,1];
    const layer=one('layer');let maxLevel=1;
    for(const block of blocks){
      const node=keys.get(block.key),parent=path.includes(block),child=!selected||ancestry(block).includes(selected);
      node.hidden=!parent&&!child;node.style.display=node.hidden?'none':'';
      if(node.hidden)continue;
      const [x,w]=block.metrics[mode];
      const left=parent?0:(x-start)/width, size=parent?1:w/width;
      Object.assign(node.style,{position:'absolute',transform:'none',left:(100*left)+'%',top:((block.level-1)*22)+'px',width:'calc('+Math.max(.15,100*size)+'% - 1px)',height:'20px',transition:api.quiet.matches?'none':'left .2s ease, width .2s ease'});
      node.tabIndex=block===selected||(!selected&&block.level===1)?0:-1;
      node.setAttribute('aria-selected',String(block===selected));node.toggleAttribute('data-ctx',parent);
      const inside=one('in',node);if(inside){inside.style.overflow='hidden';inside.style.whiteSpace='nowrap';}
      const value=one('val',node);if(value){value.textContent=block.tip[{Time:1,Tokens:3,Cost:4}[mode]].split('\n')[1];}
      maxLevel=Math.max(maxLevel,block.level);
    }
    layer.style.height=(22*maxLevel)+'px';
    layer.ariaLabel='Ship v2.4 – '+(selected?.name||'Run');
    const crumbs=one('crumbs');[...crumbs.children].slice(1).forEach(el=>el.remove());
    for(const b of path.filter(b=>b.level>1||b===selected)){
      const wrapper=api.insert(t.crumb,crumbs),button=one('crumb',wrapper);
      one('crumb-text',button).textContent=b.name;button.dataset.zoom=b.key;
    }
    if(!selected)api.insert(t.hint,crumbs);
    const grid=one('grid');grid.replaceChildren();
    const total=mode==='Time'?92:mode==='Tokens'?136400:2.5;
    for(let i=0;i<=5;i++){
      const tick=api.insert(t.tick,grid),amount=total*width*i/5;
      tick.style.transform='none';tick.style.left=20*i+'%';
      tick.textContent=mode==='Cost'?'$'+amount.toFixed(2):mode==='Tokens'?Math.round(amount/1000)+'K':amount===0?'0':duration(amount);
    }
    search();
  }
  function choose(key){clearTip();zoom=zoom===key?byKey.get(key)?.parent||null:key;layout();}
  function tick(){
    const secs=Math.min(16,(performance.now()-began)/1000);
    one('total').textContent=duration(92+secs)+' · '+(136.4+secs*.48).toFixed(1)+'K tokens · $'+(2.5+secs*.002).toFixed(2);
    const live=one('badge');if(secs===16){live.textContent='Done';clearInterval(timer);}
  }
  api.stage.addEventListener('pointerleave',clearTip);
  return {
    mounted(){clearInterval(timer);mode='Time';zoom=null;query='';hovered=null;began=performance.now();const layer=one('layer');layer.replaceChildren();keys.clear();
      for(const b of blocks){const node=api.insert(t[b.key],layer);keys.set(b.key,node);node.removeAttribute('aria-hidden');}
      layout();tick();timer=setInterval(tick,350);
    },
    input(e){if(e.target.type==='search'){query=e.target.value.trim().toLowerCase();search();}},
    pointerover(e){const node=e.target.closest(selector('block'));if(node)tip(node,byKey.get(node.dataset.afgcKey));else clearTip();},
    click(e){
      const node=e.target.closest(selector('block')),opt=e.target.closest(selector('opt')),crumb=e.target.closest(selector('crumb'));
      if(node)choose(node.dataset.afgcKey);
      else if(crumb){zoom=crumb.dataset.zoom||null;clearTip();layout();}
      else if(opt){mode=opt.textContent.trim();radio(all('opt'),opt);const thumb=one('thumb');if(thumb)thumb.style.transform='translateX('+100*all('opt').indexOf(opt)+'%)';layout();}
      else return;return true;
    },
    keydown(e){
      const node=e.target.closest(selector('block'));
      if(e.key==='Escape'){if(e.target.type==='search'){e.target.value='';query='';search();}else{clearTip();if(zoom){zoom=byKey.get(zoom).parent;layout();}}}
      else if(node&&['Enter',' '].includes(e.key))choose(node.dataset.afgcKey);
      else if(node&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
        const b=byKey.get(node.dataset.afgcKey),visible=blocks.filter(b=>!keys.get(b.key).hidden),idx=visible.indexOf(b);
        const dest=e.key==='Home'?visible[0]:e.key==='End'?visible.at(-1):e.key==='ArrowUp'?byKey.get(b.parent):e.key==='ArrowDown'?visible.find(c=>c.parent===b.key):visible[idx+(e.key==='ArrowLeft'?-1:1)];
        if(dest)keys.get(dest.key).focus();
      }else return;e.preventDefault();return true;
    }
  };
}
