function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-dmnc'),requests=api.model.native.data,t=api.model.native.templates;
  const notes=['Large refunds need a manager','Small and recent','Loyal customers','Ask for a photo if damaged','Outside the 14-day window','Too late for a refund','Anything else'];
  const rules=[
    [n=>n>500], [n=>n<=50,null,null,n=>n<=30],
    [n=>n>=50&&n<=500,s=>['Gold','Platinum'].includes(s),null,n=>n<=60],
    [null,null,s=>['Lost','Damaged'].includes(s),n=>n<=30],
    [null,null,s=>s==='Changed mind',n=>n>14],[null,null,null,n=>n>60],[]
  ];
  let timer,request,current,match,inspected,manual;
  const rows=()=>[...api.stage.querySelectorAll('[data-row]')];
  function checks(i){
    const [price,tier,reason,days]=requests[request].values;
    return [Number(price.slice(1)),tier,reason,parseInt(days)].map((v,j)=>!rules[i][j]||rules[i][j](v));
  }
  function hide(){
    one('pop')?.remove();for(const row of rows())api.setAttributes(row,{'data-open':null,'aria-describedby':null});inspected=-1;
  }
  function inspect(i){
    hide();inspected=i;const row=rows()[i],cells=all('td',row),ok=checks(i),pop=api.insert(t.tooltip,one('frame'));
    one('pop-head',pop).querySelector('b').textContent='Rule '+(i+1);
    const tag=one('pop-tag',pop);tag.textContent=ok.every(Boolean)?'Matches':"Doesn't match";
    api.setAttributes(tag,{'data-state':ok.every(Boolean)?'hit':'miss'});
    one('pop-note',pop).textContent=notes[i];
    [...one('why',pop).children].forEach((item,j)=>{
      const test=one('why-test',item),actual=test.querySelector('b'),any=!rules[i][j];
      actual.textContent=requests[request].values[j];
      const expr=cells[j]?.textContent||'–';test.replaceChildren(actual,document.createTextNode(' '+(any?'any':expr)));
      api.setAttributes(item,{'data-res':ok[j]?'yes':'no','data-any':any?'':null});
      one('why-res',item).textContent=ok[j]?'✓':'×';
    });
    api.setAttributes(row,{'data-open':'','aria-describedby':pop.id});
    const box=row.getBoundingClientRect(),frame=one('frame').getBoundingClientRect();
    pop.style.left=Math.max(0,Math.min(frame.width-pop.offsetWidth,box.left-frame.left+38))+'px';
    pop.style.top=(box.bottom-frame.top)+'px';pop.style.pointerEvents='none';enter(pop);
  }
  function render(){
    const list=rows(),done=current>=match,picked=list[match];
    list.forEach((row,i)=>{
      const state=i<Math.min(current,match)?'miss':done&&i===match?'hit':i===current&&!done?'checking':done?'skip':'idle';
      api.setAttributes(row,{'data-state':state,'aria-label':'Rule '+(i+1)+(state==='miss'?', did not match':state==='hit'?', matched':'')});
    });
    const result=one('result');result.replaceChildren();
    if(done){
      const decision=api.insert(t.decided,result),out=all('td',picked).filter(c=>c.dataset.kind==='out');
      one('quiet',decision).textContent='Rule '+(match+1);
      [...decision.children].slice(2).forEach((el,i)=>{if(out[i])el.replaceChildren(...[...out[i].firstElementChild.childNodes].map(n=>n.cloneNode(true)));});
      api.insert(['span',{p:'ui-dmnc__sr'},'Rule '+(match+1)+' matched'],result);
    }else result.textContent='Checking rule '+(current+1)+' of 7…';
  }
  function step(){
    render();
    if(current<match){current++;timer=setTimeout(step,250);}
    else if(!manual)timer=setTimeout(()=>run((request+1)%requests.length,false),2600);
  }
  function run(i,interact){
    clearTimeout(timer);hide();request=i;current=0;manual=interact;match=rules.findIndex((_,j)=>checks(j).every(Boolean));
    const record=requests[i],who=one('who-text');
    who.querySelector('b').textContent=record.name;
    one('src',who).lastElementChild.textContent=record.source;
    one('src',who).nextElementSibling.textContent=record.order;
    all('val').forEach((cell,j)=>cell.lastElementChild.textContent=record.values[j]);
    const history=all('hist-btn');history.forEach((b,j)=>api.setAttributes(b,{'data-on':i===j?'':null}));
    const face=one('face',one('who'));if(face&&history[i])face.replaceChildren(...[...one('face',history[i]).childNodes].map(n=>n.cloneNode(true)));
    step();
  }
  return {
    mounted(){run(0,false);
      // Closing a row tooltip on blur may move the history before the synthesized click arrives.
      for (const [i,button] of all('hist-btn').entries()) {
        let start;
        button.addEventListener('touchstart',e=>{const t=e.touches[0];start=[t.clientX,t.clientY]},{passive:true});
        button.addEventListener('touchcancel',()=>{start=null});
        button.addEventListener('touchend',e=>{
          const t=e.changedTouches[0];
          if(start&&Math.hypot(t.clientX-start[0],t.clientY-start[1])<8){e.preventDefault();run(i,true);button.focus({preventScroll:true})}
          start=null;
        },{passive:false});
      }
      for(const [i,row] of rows().entries()){
      row.addEventListener('pointerenter',()=>inspect(i));row.addEventListener('pointerleave',hide);
      row.addEventListener('focus',()=>inspect(i));row.addEventListener('blur',hide);
    }},
    click(e){
      const b=e.target.closest('button'),row=e.target.closest('[data-row]');
      if(all('hist-btn').includes(b)){run(all('hist-btn').indexOf(b),true);return true;}
      if(row){inspect(rows().indexOf(row));return true;}
    },
    keydown(e){
      if(e.key==='Escape'){hide();return true;}
      const i=rows().indexOf(e.target);if(i<0)return;
      if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();rows()[Math.max(0,Math.min(6,i+(e.key==='ArrowDown'?1:-1)))].focus();return true;}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(i);return true;}
    }
  };
}
