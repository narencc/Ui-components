function installNative(api){
  const {one,all}=componentParts(api,'ui-mtrc'),days=api.model.native.data;
  let selected,volume,timer,logos;
  function show(index){
    selected=Math.max(0,Math.min(days.length-1,index));
    const day=days[selected],tag=one('tag'),bars=all('bar'),plot=one('plot'),bar=bars[selected];
    const value=day.volume+(selected===days.length-1?volume:0);
    one('tag-head').querySelector('b').textContent=value.toLocaleString('en-US');one('tag-date').textContent=day.date;
    const rows=all('part');Object.entries(day.shares).forEach(([name,pct],i)=>{
      const label=one('part-label',rows[i]);label.textContent=label.title=name;
      const logo=one('part-logo',rows[i]);
      const source=logos.get(name);
      if(source)logo.replaceChildren(...[...source.childNodes].map(n=>n.cloneNode(true)));
      else logo.textContent=name[0];
      one('part-pct',rows[i]).textContent=pct;one('part-track',rows[i]).firstElementChild.style.width=pct;
    });
    const x=(selected+.5)*plot.clientWidth/days.length;
    tag.style.left=Math.max(4,Math.min(plot.clientWidth-tag.offsetWidth-4,x+(selected<days.length/2?10:-tag.offsetWidth-10)))+'px';
    tag.style.setProperty('--ui-mtrc-c',getComputedStyle(bar).backgroundColor);
    bars.forEach((b,i)=>{b.style.opacity=i===selected?'1':'.55';});
    tag.style.pointerEvents='none';tag.style.visibility='visible';
  }
  function clear(){
    selected=-1;one('tag').style.visibility='hidden';all('bar').forEach(b=>b.style.opacity='');
  }
  function increment(){
    volume+=Math.round(24+22*Math.random());
    const latest=all('bar').at(-1);latest.style.height=Math.min(100,(days.at(-1).volume+volume)/4500*100)+'%';
    const totals=all('total');
    ['$'+(51534+Math.round(volume*1.32)).toLocaleString('en-US'),Math.round((37000+volume)/1000)+'k'].forEach((v,i)=>{
      totals[i].querySelector('b').textContent=v;one('sr',totals[i]).textContent=v;
    });
    if(selected>=0)show(selected);
  }
  return {
    mounted(){
      clearInterval(timer);volume=0;selected=-1;logos=new Map(all('part').map(row=>[one('part-label',row).textContent,one('part-logo',row).cloneNode(true)]));
      const plot=one('plot');plot.addEventListener('focus',()=>show(0));plot.addEventListener('blur',clear);
      plot.addEventListener('pointermove',e=>{const r=plot.getBoundingClientRect();show(Math.floor((e.clientX-r.left)/r.width*days.length));});plot.addEventListener('pointerleave',clear);
      clear();timer=setInterval(increment,620);
    },
    keydown(e){
      if(e.target!==one('plot'))return;
      const i={Home:0,End:days.length-1,ArrowLeft:selected-1,ArrowRight:selected+1}[e.key];
      if(i!==undefined){e.preventDefault();show(i);return true;}
      if(e.key==='Escape'){clear();return true;}
    }
  };
}
