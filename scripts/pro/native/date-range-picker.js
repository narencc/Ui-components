function installNative(api) {
  const {one,all,radio}=componentParts(api,'ui-drpc');
  const fmt=(d,options)=>new Intl.DateTimeFormat('en-US',options).format(d);
  const make=(y,m,d=1)=>new Date(y,m,d);
  const shift=(d,days)=>make(d.getFullYear(),d.getMonth(),d.getDate()+days);
  const first=(d,months=0)=>make(d.getFullYear(),d.getMonth()+months);
  const dayCount=(a,b)=>Math.round((b-a)/86400000)+1;
  const today=shift(new Date(),0);
  const short=date=>fmt(date,{month:'short',day:'numeric'});
  function rangeText(start,end) {
    const withYear=d=>short(d)+', '+d.getFullYear();
    return +start===+end?withYear(end):(start.getFullYear()===end.getFullYear()?short(start):withYear(start))+' – '+withYear(end);
  }
  const defaults=()=>({start:shift(today,-29),end:today,preset:'Last 30 days',compare:'Off'});
  let applied,draft,view,picking,open,focusDay,week,blank,cell,comparison,selection;
  function heading() {
    const {start,end,compare}=draft, days=dayCount(start,end), summary=one('summary-range');
    summary.firstElementChild.textContent=picking?rangeText(start,start)+' – pick an end':rangeText(start,end);
    one('count').textContent=days+' '+(days===1?'day':'days');
    for(const b of all('preset').filter(b=>b.tagName==='BUTTON'))api.setAttributes(b,{'aria-selected':String(b.textContent.trim()===draft.preset)});
    radio(all('segment'),all('segment').find(b=>b.textContent===compare));
    if(compare==='Off'){comparison?.remove();comparison=null;}
    else if(!picking){
      const a=compare==='Previous period'?shift(start,-days):make(start.getFullYear()-1,start.getMonth(),start.getDate());
      const b=compare==='Previous period'?shift(start,-1):make(end.getFullYear()-1,end.getMonth(),end.getDate());
      if(!comparison)comparison=api.insert(api.model.native.templates.comparison,one('summary'));
      comparison.textContent='vs. '+rangeText(a,b);
    }
  }
  function calendar() {
    for(const [i,month] of all('month').entries()){
      const date=first(view,i),name=fmt(date,{month:'long',year:'numeric'}),grid=one('grid',month);
      one('month-name',month).textContent=name;grid.ariaLabel=name;
      for(const w of all('week',month))w.remove();
      const offset=(date.getDay()+6)%7,days=shift(first(date,1),-1).getDate();
      const rowCount=Math.ceil((offset+days)/7);
      for(let y=0;y<rowCount;y++){
        const row=week.cloneNode(false);grid.append(row);
        for(let x=0;x<7;x++){
          const day=1+7*y+x-offset;
          if(day<1||day>days){row.append(blank.cloneNode(false));continue;}
          const value=make(date.getFullYear(),date.getMonth(),day),node=cell.cloneNode(true),b=node.firstElementChild;
          row.append(node);b.textContent=day;b.dataset.day=String(+value);b.disabled=value>today;b.tabIndex=+value===+focusDay?0:-1;
          b.ariaLabel=fmt(value,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
          if(+value===+today)b.setAttribute('aria-current','date');else b.removeAttribute('aria-current');
          const inRange=value>=draft.start&&value<=draft.end;
          api.setAttributes(node,{'data-start':+value===+draft.start?'true':null,'data-end':+value===+draft.end?'true':null,
            'data-row-start':day===1||x===0?'true':null,'data-row-end':day===days||x===6?'true':null,
            'aria-selected':inRange?'true':null,'data-range':inRange?'true':null});
          const edge=inRange && (+value===+draft.start||+value===+draft.end);
          b.style.backgroundColor=edge?selection.background:'transparent';
          b.style.color=edge?selection.ink:'inherit';
          b.style.borderRadius='6px';
          node.style.backgroundColor=inRange?'color-mix(in srgb, currentColor 8%, transparent)':'transparent';
          if(b.disabled)b.style.opacity='.35';
        }
      }
    }
    const next=all('icon-btn').find(b=>b.ariaLabel==='Next month');
    if(next)next.disabled=+first(view,all('month').length-1)>=+first(today);
    heading();
  }
  function center(d){view=first(d,1-all('month').length);}
  function preset(name){
    const lengths={'Last 7 days':7,'Last 30 days':30,'Last 90 days':90};
    let a=today,b=today;
    if(lengths[name])a=shift(today,1-lengths[name]);
    if(name==='Yesterday')a=b=shift(today,-1);
    if(name==='This month')a=first(today);
    if(name==='Last month'){a=first(today,-1);b=shift(first(today),-1);}
    if(name==='This quarter')a=make(today.getFullYear(),Math.floor(today.getMonth()/3)*3);
    if(name==='Year to date')a=make(today.getFullYear(),0);
    Object.assign(draft,{start:a,end:b,preset:name});picking=false;focusDay=b;center(b);calendar();
  }
  function toggle(value){
    open=value;const panel=one('panel'),b=one('trigger');
    api.setAttributes(b,{'aria-expanded':String(open)});api.setAttributes(b.parentElement,{'data-open':open?'true':null});
    panel.style.display=open?'':'none';panel.inert=!open;
    if(open){draft={...applied};picking=false;focusDay=draft.end;center(draft.end);calendar();}
    else b.focus({preventScroll:true});
  }
  function select(d) {
    if(!picking){draft.start=draft.end=d;picking=true;}
    else{const a=draft.start;draft.start=a<d?a:d;draft.end=a<d?d:a;picking=false;}
    draft.preset='Custom';focusDay=d;calendar();one('panel').querySelector('button[data-day="'+(+d)+'"]')?.focus({preventScroll:true});
  }
  return {
    mounted(){
      const endpoint=getComputedStyle(api.stage.querySelector('[data-start] button'));
      selection={background:endpoint.backgroundColor,ink:endpoint.color};
      applied=defaults();draft={...applied};week=one('week');blank=one('day-empty');cell=all('day').find(e=>e.firstElementChild&&!e.hasAttribute('data-range'));
      one('trigger-range').textContent=rangeText(applied.start,applied.end);toggle(true);
      document.addEventListener('pointerdown',e=>{if(open&&!one('panel').contains(e.target)&&!one('trigger').contains(e.target))toggle(false);});
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b===one('trigger'))toggle(!open);
      else if(b.dataset.day)select(new Date(Number(b.dataset.day)));
      else if(all('icon-btn').includes(b)){view=first(view,b.ariaLabel.startsWith('Next')?1:-1);calendar();}
      else if(all('preset').includes(b))preset(b.textContent.trim());
      else if(all('segment').includes(b)){draft.compare=b.textContent;heading();}
      else if(b.textContent==='Apply'||b.textContent==='Cancel'){
        if(b.textContent==='Apply'){applied={...draft};one('trigger-range').textContent=rangeText(applied.start,applied.end);}
        toggle(false);
      }
      return true;
    },
    keydown(e){
      if(open&&e.key==='Escape'){e.preventDefault();toggle(false);return true;}
      const b=e.target.closest('[data-day]');if(!b)return;
      const d=new Date(Number(b.dataset.day)),weekday=(d.getDay()+6)%7;
      const diff={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-weekday,End:6-weekday}[e.key];
      if(diff===undefined)return;e.preventDefault();const target=shift(d,diff);focusDay=target>today?today:target;
      if(focusDay<view)view=first(focusDay);else if(focusDay>=first(view,all('month').length))center(focusDay);
      calendar();one('panel').querySelector('[data-day="'+(+focusDay)+'"]')?.focus();return true;
    }
  };
}
