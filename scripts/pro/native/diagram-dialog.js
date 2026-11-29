function diagramDialog(api,parts,sideAnchor=false){
  let anchor,element;
  function position(){
    if(!anchor||!element)return;
    const r=anchor.getBoundingClientRect();
    if(sideAnchor&&innerWidth>=560){
      const bounds=anchor.closest('[data-part$="__stage"]').getBoundingClientRect();
      const left=r.left+r.width/2>=(bounds.left+bounds.right)/2;
      const x=left?r.left-element.offsetWidth-16:r.right+16;
      const y=Math.max(bounds.top+6,Math.min(bounds.bottom-element.offsetHeight-6,r.top+(r.height-element.offsetHeight)/2));
      Object.assign(element.style,{left:Math.max(6,Math.min(innerWidth-element.offsetWidth-6,x))+'px',top:y+'px',transform:'none',margin:'0'});
      element.dataset.side=left?'left':'right';return;
    }
    const x=Math.min(innerWidth-element.offsetWidth-6,Math.max(6,r.left+(r.width-element.offsetWidth)/2));
    const up=r.bottom+element.offsetHeight+6>innerHeight&&r.top>element.offsetHeight+6;
    const y=up?r.top-element.offsetHeight-6:r.bottom+6;
    Object.assign(element.style,{left:x+'px',top:Math.max(4,y)+'px',transform:'none',margin:'0'});
    element.dataset.side=up?'above':'below';
  }
  function close(returnFocus=false){
    if(!element)return;
    api.setAttributes(anchor,{'aria-expanded':'false'});
    element.remove();element=null;
    if(returnFocus)anchor.focus({preventScroll:true});
    anchor=null;
  }
  function open(button,template){
    if(button===anchor){close();return;}
    close();anchor=button;
    api.setAttributes(anchor,{'aria-expanded':'true'});
    element=api.insert(template,api.stage);
    Object.assign(element.style,{position:'fixed',zIndex:'20',right:'auto',bottom:'auto',height:'fit-content',visibility:'visible'});
    if(getComputedStyle(element).display==='none')element.style.display='block';
    element.addEventListener('click',e=>{if(e.target.closest('[data-part$="__card-close"]'))close(true);});
    position();parts.enter(element);return element;
  }
  document.addEventListener('pointerdown',e=>{if(element&&!anchor.contains(e.target)&&!element.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&element){e.preventDefault();close(true);}});
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  return {open,close,position,get element(){return element;},get anchor(){return anchor;}};
}
