function installNative(api) {
  const {one, all, radio} = componentParts(api,'ui-cbc');
  const periods=api.model.native.data, money = n=>'$'+Math.round(n).toLocaleString('en-US');
  let frame, timer, rows, index, displayed;
  function select(i, animate) {
    cancelAnimationFrame(frame); index=i;
    const {rows:values,delta}=periods[i], total=values.reduce((sum,row)=>sum+row[1],0);
    const buttons=all('option'), b=buttons[i], pill=one('pill');
    radio(buttons,b); pill.style.width=b.offsetWidth+'px'; pill.style.transform='translateX('+b.offsetLeft+'px)';
    one('delta').lastChild.textContent=delta;
    one('sr').textContent='Total revenue: '+money(total)+', up '+delta+' against the previous period';
    one('foot-in').querySelector('b').textContent=values[0][0];
    const before={...displayed}, start=performance.now();
    values.forEach(([name,val])=>{
      const row=rows.get(name); one('list').append(row);
      one('share',row).textContent=Math.round(val*100/total)+'%';
    });
    function render(now) {
      const t=animate&&!api.quiet.matches ? Math.min(1,(now-start)/520) : 1;
      let sum=0;
      for (const [name,val] of values) {
        displayed[name]=val+((before[name]||0)-val)*(1-t)**3;
        sum+=displayed[name]; one('value',rows.get(name)).textContent=money(displayed[name]);
      }
      one('big').textContent=money(sum);
      const segments=all('seg');
      [...rows.keys()].forEach((name,k)=>segments[k].style.flexGrow=String(displayed[name]/(sum||1)*100));
      if(t<1) frame=requestAnimationFrame(render);
    }
    render(start);
  }
  return {
    mounted() {
      clearInterval(timer); rows=new Map(all('row').map(r=>[one('label',r).textContent,r])); displayed={};
      select(0,true);
      if(!api.quiet.matches) timer=setInterval(()=>select((index+1)%periods.length,true),3400);
    },
    click(e) {
      const i=all('option').indexOf(e.target.closest('button'));
      if(i<0)return;
      clearInterval(timer); select(i,true); return true;
    }
  };
}
