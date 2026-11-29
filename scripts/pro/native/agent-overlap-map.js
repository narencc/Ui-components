function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-aomc');
  const edges=api.model.native.data;
  let selected=-1,hovered=-1;
  const buttons=()=>[...all('agent'),...all('badge')];
  function paint(){
    const key=hovered<0?selected:hovered;
    const relevant=edges.filter(([agent,issue])=>agent===key||issue===key);
    const near=new Set(relevant.flatMap(e=>e.slice(0,2)));
    if(key>=0 && key<all('agent').length){
      for(const [agent,issue] of edges)if(relevant.some(e=>e[1]===issue))near.add(agent);
    }
    buttons().forEach((b,i)=>api.setAttributes(b,{'aria-expanded':String(i===selected),'data-lit':near.has(i)?'':null,'data-near':near.has(i)&&i<all('agent').length?'':null}));
    all('line').forEach((l,i)=>api.setAttributes(l,{'data-lit':relevant.some(e=>e[2]===i)?'':null}));
    api.setAttributes(one('map'),{'data-focus':key>=0?'':null});
  }
  function show(index){
    one('pop')?.remove();selected=index;hovered=-1;paint();
    if(index<0)return;
    const map=one('map'),anchor=buttons()[index],pop=api.insert(api.model.native.templates[index],map),width=Math.min(272,map.clientWidth);
    pop.style.width=width+'px';
    const left=Math.max(0,Math.min(map.clientWidth-width,anchor.offsetLeft+(anchor.offsetWidth-width)/2));
    const bottom=anchor.offsetTop+anchor.offsetHeight+6;
    const up=bottom+pop.offsetHeight>map.clientHeight && anchor.offsetTop>pop.offsetHeight;
    api.setAttributes(pop,{'data-up':up?'':null});
    pop.style.left=left+'px';pop.style.top=(up?anchor.offsetTop-6:bottom)+'px';enter(pop);
  }
  return {
    mounted(){
      selected=hovered=-1;
      const map=one('map');
      map.addEventListener('pointerleave',()=>{hovered=-1;paint();});
      map.addEventListener('focusout',e=>{if(!map.contains(e.relatedTarget)){hovered=-1;paint();}});
      document.addEventListener('pointerdown',function outside(e){
        if(!map.isConnected){document.removeEventListener('pointerdown',outside);return;}
        if(selected>=0&&!map.contains(e.target))show(-1);
      });
    },
    pointerover(e){const i=buttons().indexOf(e.target.closest('button'));if(i>=0){hovered=i;paint();}},
    click(e){const i=buttons().indexOf(e.target.closest('button'));if(i>=0){show(i===selected?-1:i);return true;}if(!e.target.closest('[data-part$="__pop"]'))show(-1);},
    keydown(e){if(e.key==='Escape'&&selected>=0){const trigger=buttons()[selected];show(-1);trigger.focus();return true;}},
    resize(){if(selected>=0)show(selected);}
  };
}
