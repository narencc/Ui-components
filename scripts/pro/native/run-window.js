function installNative(api) {
  const {one,all}=componentParts(api,'ui-rwnc');
  const min=510,max=690,step=5;
  const percent=n=>100*(n-min)/(max-min)+'%';
  const clock=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
  const duration=n=>n<60?n+'m':Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m';
  let start,end,origin,timer;
  function drawClock() {
    const now=min+((10+(performance.now()-origin)/200)%(max-min));
    const el=one('now'), phase=now<start?'ahead':now<end?'running':'past';
    el.style.left=percent(now);el.style.setProperty('--x',percent(now));
    const host=api.stage.querySelector('[data-part="ui-rwnc"]');
    if(host.dataset.state!==phase)api.setAttributes(host,{'data-state':phase});
    one('block').style.setProperty('--cut',Math.max(0,Math.min(100,(now-start)/(end-start)*100))+'%');
    one('status').textContent=phase==='ahead'?'Starts in '+duration(Math.ceil(start-now)):phase==='running'?'Running · '+duration(Math.ceil(end-now))+' left':'Window ended';
  }
  function draw() {
    const block=one('block'), [left,right]=all('grip'), times=all('time');
    block.style.left=percent(start); block.style.width=100*(end-start)/(max-min)+'%';
    for(const [el,value,lo,hi] of [[block,start,min,max-(end-start)],[left,start,min,end-10],[right,end,start+10,max]]) {
      el.setAttribute('aria-valuenow',value);el.setAttribute('aria-valuemin',lo);el.setAttribute('aria-valuemax',hi);
      el.setAttribute('aria-valuetext',el===block?clock(start)+' to '+clock(end):clock(value));
    }
    block.ariaLabel='Move the window, '+clock(start)+' to '+clock(end);
    times[1].textContent=clock(start);times[2].textContent=clock(end);
    times[1].style.left=percent(start);times[2].style.left=percent(end);
    one('len').textContent=duration(end-start); drawClock();
  }
  function move(slider,delta) {
    if(slider.dataset.side==='start')start=Math.max(min,Math.min(end-10,start+delta));
    else if(slider.dataset.side==='end')end=Math.max(start+10,Math.min(max,end+delta));
    else {delta=Math.max(min-start,Math.min(max-end,delta));start+=delta;end+=delta;}
    draw();
  }
  return {
    mounted(){clearInterval(timer);start=540;end=600;origin=performance.now();draw();timer=setInterval(drawClock,120);},
    keydown(e) {
      const slider=e.target.closest('[role=slider]');if(!slider)return;
      const delta={ArrowLeft:-step,ArrowRight:step,Home:min-max,End:max-min}[e.key];
      if(delta){e.preventDefault();move(slider,delta);return true;}
    },
    pointerdown(e) {
      const slider=e.target.closest('[role=slider]');if(!slider||e.button!==0)return;
      e.preventDefault();slider.focus();slider.setPointerCapture(e.pointerId);
      const x=e.clientX, width=one('track').clientWidth; let previous=0;
      function drag(ev){const target=Math.round((ev.clientX-x)/width*(max-min)/step)*step;move(slider,target-previous);previous=target;}
      function done(){slider.removeEventListener('pointermove',drag);}
      slider.addEventListener('pointermove',drag);slider.addEventListener('lostpointercapture',done,{once:true});
    }
  };
}
