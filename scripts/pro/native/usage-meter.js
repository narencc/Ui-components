function installNative(api){
  const {one,all,radio,enter}=componentParts(api,'ui-umc'),periods=api.model.native.data;
  let month,category,day,animation,demo,rows,segments,dayTemplate;
  const num=s=>Number(s.replaceAll(',','')),fmt=n=>Math.round(n).toLocaleString('en-US');
  function readDay(i){
    day=i;const data=periods[month],days=all('day');
    one('daily-read').textContent=i<0?data.average:data.days[i][2];
    days.forEach((d,j)=>api.setAttributes(d,{'data-active':i===j?'true':null}));
  }
  function readCategory(i){
    category=i;
    const tip=one('tip'),cats=periods[month].categories;
    api.setAttributes(one('bar'),{'data-active':i>=0?'':null});
    all('seg').forEach((s,j)=>api.setAttributes(s,{'data-active':i===j?'true':null}));
    if(i<0){tip.replaceChildren();tip.style.opacity='0';return;}
    const [name,value,share]=cats[i];
    tip.textContent=name+' · '+value+' credits · '+share;
    const before=cats.slice(0,i).reduce((a,c)=>a+num(c[1]),0);tip.style.left=(before+num(value)/2)/100+'%';tip.style.opacity='1';
  }
  function select(key,animate=true){
    const previous=num(one('big').textContent)||0;month=key;const data=periods[key],total=num(data.total),pct=Math.round(total/100);
    const opts=all('option'),chosen=opts.find(o=>o.textContent===key);radio(opts,chosen);one('pill').style.cssText+=';left:'+chosen.offsetLeft+'px;width:'+chosen.offsetWidth+'px;transform:none';
    const track=one('track'),legend=one('legend'),spark=one('spark');track.replaceChildren();legend.replaceChildren();spark.replaceChildren();
    for(const [name,val,share] of data.categories){
      const row=rows.get(name).cloneNode(true),seg=segments.get(name).cloneNode(true);
      legend.append(row);track.append(seg);one('value',row).textContent=val;one('share',row).textContent=share;seg.style.width=num(val)/100+'%';
      const i=data.categories.findIndex(c=>c[0]===name);
      row.addEventListener('pointerenter',()=>readCategory(i));seg.addEventListener('pointerenter',()=>readCategory(i));
    }
    for(const [i,[height,future]] of data.days.entries()){
      const d=dayTemplate.cloneNode(true);spark.append(d);d.style.setProperty('--i',i);
      api.setAttributes(d,{'data-future':future||null});d.firstElementChild.style.height=height||'0%';d.style.flex='1';
      d.addEventListener('pointerenter',()=>readDay(i));
    }
    spark.ariaLabel=data.aria;one('bar').ariaLabel=data.total+' of 10,000 credits used – arrow keys read each category';
    api.setAttributes(track,{'aria-valuenow':String(total),'aria-valuetext':data.total+' of 10,000 credits'});
    one('action-text').textContent=data.action;one('status').textContent=data.status;
    all('limit-value').forEach((el,i)=>{
      el.textContent=data.limits[i];const thin=all('thin')[i],n=parseFloat(data.limits[i]);
      if(thin){thin.setAttribute('aria-valuenow',String(n));if(thin.firstElementChild&&data.ratio[i])thin.firstElementChild.style.width=data.ratio[i];}
    });
    readDay(-1);readCategory(-1);cancelAnimationFrame(animation);const started=performance.now();
    function paint(now){
      const f=animate&&!api.quiet.matches?Math.min(1,(now-started)/550):1;
      const v=previous+(total-previous)*(1-(1-f)**3);one('big').textContent=fmt(v);one('pct').textContent=Math.round(v/100)+'%';
      if(f<1)animation=requestAnimationFrame(paint);
    }
    paint(started);one('live').textContent='Acme AI: '+data.total+' of 10,000 credits used';
  }
  function stop(){clearTimeout(demo);}
  return {
    mounted(){
      stop();cancelAnimationFrame(animation);
      const labels=all('label');rows=new Map(all('row').map(row=>[one('label',row).textContent,row.cloneNode(true)]));
      segments=new Map(all('seg').map((seg,i)=>[labels[i]?.textContent,seg.cloneNode(true)]));
      dayTemplate=one('day').cloneNode(true);
      const bar=one('bar'),spark=one('spark');
      bar.addEventListener('focus',()=>{stop();readCategory(0);});bar.addEventListener('blur',()=>readCategory(-1));bar.addEventListener('pointerleave',()=>readCategory(-1));
      spark.addEventListener('focus',()=>{stop();readDay(-1);});spark.addEventListener('blur',()=>readDay(-1));spark.addEventListener('pointerleave',()=>readDay(-1));
      one('legend').addEventListener('pointerleave',()=>readCategory(-1));
      select('This month');let i=0;const next=()=>{select(['Last month','7 days','This month'][i++]);if(i<3)demo=setTimeout(next,3200);};demo=setTimeout(next,3600);
    },
    pointerdown(){stop();},
    click(e){const opt=e.target.closest('[role=radio]');if(opt){stop();select(opt.textContent);return true;}},
    keydown(e){
      const opts=all('option'),isOption=opts.includes(e.target),isBar=e.target===one('bar'),isDay=e.target===one('spark');if(!isBar&&!isDay&&!isOption)return;
      stop();const n=isOption?opts.length:isDay?periods[month].days.length:periods[month].categories.length;
      const i=isOption?opts.indexOf(e.target):isDay?day:category,val={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:n-1}[e.key];
      if(val!==undefined){e.preventDefault();const k=Math.max(0,Math.min(n-1,val));if(isOption){select(opts[k].textContent);opts[k].focus();}else if(isDay)readDay(k);else readCategory(k);return true;}
      if(e.key==='Escape'){if(isDay)readDay(-1);if(isBar)readCategory(-1);return true;}
    }
  };
}
