function installNative(api){
  const {one,all,selector}=componentParts(api,'ui-pvac'),steps=api.model.native.data,t=api.model.native.templates;
  const total=212,range=240,plan=175;
  let start,timer,focused,rows;
  const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const price=n=>n>0&&n<.005?'<$0.01':'$'+n.toFixed(2);
  function bar(el,x,length){el.style.left=(100*x/range)+'%';el.style.width=(100*Math.max(0,length)/range)+'%';el.style.setProperty('--s',x*1000);el.style.setProperty('--d',length*1000);el.hidden=length<=0;el.style.display=el.hidden?'none':'';}
  function draw(){
    const time=(performance.now()-start)/100,now=Math.min(total,time),ends=[];
    let spent=0;
    steps.forEach((s,i)=>{
      const {row,forecast,actual,over,tag,ghost}=rows[i];
      const passed=Math.max(0,Math.min(s.actual,now-s.start));
      const waiting=now<s.start,status=waiting?'waiting':passed===s.actual?'done':'running';
      const predicted=s.deps.length?Math.max(...s.deps.map(d=>ends[d])):0;
      const at=waiting?Math.max(now,predicted):s.start;
      ends[i]=status==='done'?s.start+s.actual:at+Math.max(s.plan,passed);
      bar(ghost,s.scheduled,s.plan);bar(actual,at,passed);bar(forecast,at+passed,status==='done'?0:s.plan-passed);bar(over,at+s.plan,passed-s.plan);
      api.setAttributes(actual,{'data-status':status});
      const cost=s.fee*passed/s.actual;spent+=cost;
      const amount=waiting?clock(s.plan):clock(passed),delta=Math.round(passed-s.plan);
      const difference=status==='done'||passed>s.plan?(delta>=0?'+':'−')+Math.abs(delta)+'s':'';
      tag.style.left=Math.min(89,100*ends[i]/range)+'%';
      one('took',tag).textContent=amount;one('diff',tag).textContent=difference;
      const fee=one('cost',tag);fee.textContent=price(cost);fee.style.display=focused===i&&!waiting?'':'none';
      const desc=status==='waiting'?'starts in about '+clock(Math.max(0,at-now)):status==='done'?'took '+clock(passed)+', planned '+clock(s.plan)+', '+price(cost):'running for '+clock(passed)+' of '+clock(s.plan)+' planned, '+price(cost);
      api.setAttributes(row,{'data-status':status,'aria-label':s.name+': '+desc,'data-focus':focused===i?'':null,'data-lit':focused===i||steps[focused]?.deps.includes(i)?'':null});
    });
    const eta=Math.max(...ends),delta=Math.round(eta-plan);
    all('live')[0].textContent=clock(now);all('live')[1].textContent=price(spent);
    const state=delta>1?'late':delta< -1?'early':'on',verdict=one('verdict');verdict.textContent=state==='on'?'On plan':Math.abs(delta)+'s '+(state==='late'?'behind':'ahead');api.setAttributes(verdict,{'data-state':state});
    const mark=all('finish').find(el=>el.dataset.kind==='eta');if(mark){mark.style.left=Math.min(99,100*eta/range)+'%';mark.textContent='ETA '+clock(eta);}
    const nowLine=one('now');if(nowLine)nowLine.style.left=(100*now/range)+'%';
    if(time>total+40&&focused==null)api.reset();
  }
  function select(i){if(focused!==i){focused=i;draw();}}
  api.stage.addEventListener('pointerleave',()=>select(null));
  api.stage.addEventListener('focusout',e=>{if(!e.relatedTarget?.closest(selector('row')))select(null);});
  return {
    mounted(){
      clearInterval(timer);focused=null;start=performance.now();
      rows=all('row').map(row=>{
        const track=one('track',row),tag=one('tag',row);all('bar',row).forEach(b=>b.remove());
        tag.replaceChildren();for(const key of ['took','diff','cost'])api.insert(t[key],tag);
        const actual=api.insert(t.actual,track),forecast=api.insert(t.forecast,track),over=api.insert(t.actual,track);
        over.dataset.kind='over';over.style.background='#e99556';track.append(tag);
        return {row,tag,actual,forecast,over,ghost:one('ghost',row)};
      });
      draw();timer=setInterval(draw,100);
    },
    pointerover(e){const row=e.target.closest(selector('row'));if(row)select(all('row').indexOf(row));else select(null);},
    keydown(e){if(!['ArrowDown','ArrowUp'].includes(e.key)||focused==null)return;e.preventDefault();rows[Math.max(0,Math.min(steps.length-1,focused+(e.key==='ArrowDown'?1:-1)))].row.focus();return true;}
  };
}
