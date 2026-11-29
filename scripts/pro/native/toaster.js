function installNative(api) {
  const {one,all,enter}=componentParts(api,'ui-tsc');
  const templates=api.model.native.templates;
  let stack,expanded,counter,auto;
  function layout() {
    let y=0;
    stack.forEach((item,index)=>{
      const el=item.el;
      el.style.zIndex=String(stack.length-index);
      el.style.transform='translateY('+y+'px) scale('+(expanded?1:Math.max(.88,1-index*.035))+')';
      el.style.opacity=index<3||expanded?'1':'0';el.style.pointerEvents=index===0||expanded?'auto':'none';
      y+=expanded?el.offsetHeight+8:5;
    });
    one('list').style.height=stack.length?(expanded?y:stack[0].el.offsetHeight+Math.min(2,stack.length-1)*5)+'px':'0px';
  }
  function remove(item) {
    clearTimeout(item.end);clearTimeout(item.work);item.el.remove();stack=stack.filter(x=>x!==item);layout();
  }
  function dismissAfter(item,ms) {
    item.left=ms;item.start=performance.now();clearTimeout(item.end);
    if(!expanded)item.end=setTimeout(()=>remove(item),ms);
  }
  function show(kind) {
    const list=one('list'), el=api.insert(templates[kind],list), item={el,left:0};
    el.dataset.toastId='local-'+(++counter);list.prepend(el);stack.unshift(item);
    if(kind==='upload'||kind==='sync'){
      item.work=setTimeout(()=>{
        const success=kind==='upload';api.setAttributes(el,{'data-type':success?'success':'error'});
        one('title',el).textContent=success?'Report uploaded':"Couldn't sync";
        let desc=one('desc',el);
        if(!desc){desc=document.createElement('span');desc.dataset.part='ui-tsc__desc';one('copy',el).append(desc);api.setAttributes(desc,{});}
        desc.textContent=success?'Shared with 4 people in Finance':"Google Drive didn't respond. Try again in a minute.";
        one('sr').textContent=one('copy',el).textContent;enter(one('status',el));dismissAfter(item,4800);
      },kind==='upload'?1600:1400);
    }else dismissAfter(item,4800);
    layout();enter(el);one('sr').textContent=one('copy',el).textContent;
  }
  function expand(next) {
    if(next===expanded)return;
    expanded=next;
    for(const item of stack)if(item.left){
      if(next){clearTimeout(item.end);item.left=Math.max(1,item.left-performance.now()+item.start);}
      else dismissAfter(item,item.left);
    }
    layout();
  }
  return {
    mounted(){
      clearTimeout(auto);for(const item of stack||[]){clearTimeout(item.end);clearTimeout(item.work);}
      stack=[];counter=0;expanded=false;const list=one('list');list.replaceChildren();
      list.addEventListener('pointerenter',()=>expand(true));list.addEventListener('pointerleave',()=>expand(false));
      list.addEventListener('focusin',()=>expand(true));list.addEventListener('focusout',e=>{if(!list.contains(e.relatedTarget))expand(false);});
      show('save');auto=setTimeout(()=>show('upload'),3600);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      clearTimeout(auto);
      const kind={'Save draft':'save','Delete file':'trash','Upload report':'upload','Sync':'sync'}[b.textContent.trim()];
      if(kind){show(kind);return true;}
      const item=stack.find(x=>x.el.contains(b));if(!item)return;
      if(b===one('action',item.el)){remove(item);show('restore');}
      else if(b===one('close',item.el))remove(item);
      return true;
    },
    keydown(e){if(e.key==='F8'){e.preventDefault();stack[0]?.el.focus();return true;}if(e.key==='Escape'){const item=stack.find(x=>x.el.contains(e.target));if(item){remove(item);return true;}}},
    pointerdown(e){
      const item=stack.find(x=>x.el.contains(e.target));if(!item||e.target.closest('button'))return;
      const x=e.clientX;item.el.setPointerCapture(e.pointerId);
      const move=ev=>{one('swipe',item.el).style.translate=(ev.clientX-x)+'px 0';};
      const finish=ev=>{item.el.removeEventListener('pointermove',move);one('swipe',item.el).style.translate='';if(Math.abs(ev.clientX-x)>60)remove(item);};
      item.el.addEventListener('pointermove',move);item.el.addEventListener('pointerup',finish,{once:true});
    }
  };
}
