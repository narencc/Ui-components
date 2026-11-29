function installNative(api){
  const {one}=componentParts(api,'ui-rtrc');
  let frame;
  function mounted(){
    cancelAnimationFrame(frame);
    const root=api.stage.querySelector('[data-part="ui-rtrc"]'),bar=one('bar'),fill=one('fill'),head=one('head-mark'),pill=one('pill');
    const time=pill.querySelector('b'),started=performance.now();let previous=-1,lastDone;
    function update(now){
      const elapsed=(now-started)%17600, ratio=Math.min(elapsed/14000,1);
      const progress=ratio*(.8+.2*ratio),done=ratio===1;
      const seconds=Math.round(846*(1-progress)),pct=Math.round(progress*100);
      const duration=seconds>=60?Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s':seconds+'s';
      const changedStatus=lastDone!==done;
      if(changedStatus){
        api.setAttributes(root,{'data-status':done?'done':'running'});api.setAttributes(one('mark'),{'data-busy':done?null:''});
        pill.firstChild.textContent=done?'Done':'ETA';lastDone=done;
      }
      root.style.setProperty('--p',progress);
      fill.style.width='calc(22px + (100% - 22px) * '+progress+')';
      head.style.left='calc(100% - 22px)';head.style.right='auto';
      if(seconds!==previous||changedStatus){
        time.textContent=done?'14m 06s':duration;
        bar.setAttribute('aria-valuenow',pct);bar.ariaLabel='Migrator: Postgres to Supabase, '+(done?'done in 14m 06s':pct+'%, '+duration+' left');
        previous=seconds;
      }
      frame=requestAnimationFrame(update);
    }
    frame=requestAnimationFrame(update);
  }
  return {mounted};
}
