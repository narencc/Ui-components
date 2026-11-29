function installNative(api) {
  const {one, all} = componentParts(api,'ui-kpic');
  let active, series;
  const dates = Array.from({length:7}, (_,i) => new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(Date.UTC(2025,2,3+i)));
  function show(index) {
    active = Math.min(dates.length-1, Math.max(0,index));
    const x = 100*active/(dates.length-1)+'%', tip = one('tooltip'), dots = all('dot'), values = all('num');
    one('date').textContent = dates[active];
    for (const [i,points] of series.entries()) {
      const y=points[active], amount=Math.round((100-y)*60);
      values[i].textContent = '$'+(amount>=1000 ? (amount/1000)+'k' : amount);
      dots[i].style.left=x; dots[i].style.top=y+'%';
    }
    one('guide').style.left=x; tip.style.left=x;
    const right=active<(dates.length-1)/2;
    api.setAttributes(tip,{'data-side':right?'right':'left','data-open':'true'});
    tip.style.transform='translateX('+(right?'8px':'calc(-100% - 8px)')+')';
    one('marker').setAttribute('data-open','true');
    for (const el of [tip,one('marker')]) el.style.opacity='1';
  }
  function hide() {
    active=-1;
    for (const el of [one('tooltip'),one('marker')]) { el.style.opacity='0'; el.removeAttribute('data-open'); }
  }
  return {
    mounted() {
      const plot=one('plot');
      series=[...one('lines').querySelectorAll('path')].map(path=>[...path.getAttribute('d').matchAll(/[ML][\d.]+,([\d.]+)/g)].map(match=>Number(match[1])));
      hide();
      plot.addEventListener('pointermove', e=>{const b=plot.getBoundingClientRect();show(Math.round((e.clientX-b.left)/b.width*(dates.length-1)));});
      plot.addEventListener('pointerleave',hide);
      plot.addEventListener('blur',hide);
    },
    keydown(e) {
      if (e.target!==one('plot')) return;
      const next={Home:0,End:dates.length-1,ArrowLeft:active<0?dates.length-1:active-1,ArrowRight:active+1};
      if (e.key in next) { e.preventDefault(); show(next[e.key]); return true; }
      if (e.key==='Escape') {hide(); return true;}
    }
  };
}
