function installPetri({stage,model,render,setAttributes,pause,quiet}) {
  const transitions=[
    [[0],3],[[1],4],[[2],5],[[3,4],6],[[5],7],[[6,7],8]
  ];
  const names=['API to build','UI to build','Docs to write','API ready','UI ready','Docs drafted','Tests pass','Docs approved','Shipped'];
  const q=(part,scope=stage)=>scope.querySelector('[data-part~="ui-pnc__'+part+'"]');
  const all=part=>[...stage.querySelectorAll('[data-part~="ui-pnc__'+part+'"]')];
  let tokens,done,playing,active,elapsed,delay,last,frame,dialog,dot;
  const ready=i=>!done.has(i)&&active!==i&&transitions[i][0].every(p=>tokens[p]>0);
  function update(){
    const count=tokens.reduce((sum,n)=>sum+n,0);
    all('p').forEach((place,i)=>{
      const n=tokens[i],shape=q('shape',place);let dots=q('dots',place);
      place.toggleAttribute('data-full',n>0);place.title=names[i]+' – '+n+(n===1?' token':' tokens');
      if(n&&!dots&&dot){dots=dot.cloneNode(true);shape.append(dots)}if(!n)dots?.remove();
    });
    all('t').forEach((button,i)=>{
      const inputs=transitions[i][0],filled=inputs.filter(p=>tokens[p]>0).length;
      const state=done.has(i)?'done':i===active?'firing':ready(i)?'ready':'blocked';
      setAttributes(button,{'data-state':state});const badge=q('state',button);
      if(badge){setAttributes(badge,{'data-state':state});badge.textContent={done:'Done',firing:'Starting',ready:'Ready',blocked:'Waiting'}[state]}
      const ins=q('ins',button);if(ins)ins.textContent=filled+'/'+inputs.length+(inputs.length===1?' input':' inputs');
      button.ariaLabel=q('title',button).textContent+', '+q('by',button).textContent+' – '+({done:'fired',firing:'firing',ready:'can fire',blocked:'needs inputs'}[state]);
    });
    all('stat').forEach((stat,i)=>{const value=stat.querySelector('b,strong')||q('num',stat);if(value)value.textContent=i===0?count:done.size+'/6';stat.title=i===0?count+' tokens in play':done.size+' of 6 steps fired'});
    const play=stage.querySelector('button[aria-label="Pause"],button[aria-label="Play"]');if(play){play.ariaLabel=playing?'Pause':'Play';play.title=play.ariaLabel;}
  }
  function fire(i){if(!ready(i)||active!==null)return;active=i;elapsed=0;update()}
  function tick(now){
    const dt=last&&!document.hidden?Math.min(80,now-last):0;last=now;
    if(active!==null&&(playing||!delay)){
      elapsed+=dt;const arc=q('progress-arc',all('t')[active]);
      if(arc)arc.style.strokeDashoffset=String(28.3*(1-Math.min(1,elapsed/850)));
      if(elapsed>=850){
        const [ins,out]=transitions[active];ins.forEach(p=>tokens[p]--);tokens[out]++;done.add(active);
        const sr=q('sr');if(sr)sr.textContent=q('title',all('t')[active]).textContent+' fired';active=null;delay=760;update();
        if(done.size===transitions.length){playing=false;update()}
      }
    } else if(playing){delay-=dt;if(delay<=0){const i=transitions.findIndex((_,i)=>ready(i));if(i>=0)fire(i)}}
    frame=requestAnimationFrame(tick);
  }
  function close(){dialog?.remove();dialog=null}
  function inspect(button,i){
    close();const box=document.createElement('div');box.setAttribute('role','dialog');box.dataset.proInspector='';box.ariaLabel=q('title',button).textContent;
    const heading=document.createElement('strong');heading.textContent=box.ariaLabel;
    const text=document.createElement('p');text.textContent=transitions[i][0].map(n=>names[n]).join(' + ')+' → '+names[transitions[i][1]];
    const control=document.createElement('button');control.textContent='Fire';control.disabled=!ready(i)||active!==null;control.onclick=()=>{delay=0;fire(i);close();button.focus()};
    const dismiss=document.createElement('button');dismiss.textContent='Close';dismiss.onclick=()=>{close();button.focus()};
    box.append(heading,text,control,dismiss);stage.append(box);dialog=box;const rect=button.getBoundingClientRect();
    box.style.left=Math.max(4,Math.min(rect.left,innerWidth-box.offsetWidth-4))+'px';box.style.top=Math.max(4,Math.min(rect.bottom+5,innerHeight-box.offsetHeight-4))+'px';dismiss.focus();
  }
  const scale = new ResizeObserver(() => requestAnimationFrame(() => {
    const frame = q('frame'), graph = q('stage');
    if (graph && frame.clientWidth) graph.style.zoom = Math.max(.62, Math.min(1,(frame.clientWidth - 2) / graph.offsetWidth));
  }));
  function start(){cancelAnimationFrame(frame);close();pause();render(model.initial);scale.disconnect();scale.observe(q('frame'));dot=q('dots')?.cloneNode(true);tokens=[1,1,1,0,0,0,0,0,0];done=new Set();playing=true;active=null;last=0;delay=1000;update();frame=requestAnimationFrame(tick)}
  return {mounted:start,click(e){
    if(dialog?.contains(e.target))return true;
    const b=e.target.closest('button');if(!b){close();return true}
    if(/reset/i.test(b.ariaLabel||b.title)){start();return true}
    if(/^pause$|^play$/i.test(b.ariaLabel||b.title)){playing=!playing;if(!playing&&active!==null)delay=1;update();return true}
    const i=all('t').indexOf(b);if(i>=0){inspect(b,i);return true}
  },keydown(e){if(e.key==='Escape'&&dialog){close();return true}}};
}
