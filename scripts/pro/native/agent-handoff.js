function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-ahc'),t=api.model.native.templates;
  const jobs=[['reply','Reply to churned team'],['launch','Launch post'],['pricing','Pricing page copy'],['changes','Changelog v2']];
  const owners=['Researcher','Writer','Reviewer'],activities=['Reading sources','Drafting','Checking claims'],base=[1.24,.57,.30];
  let job,stage,began,timer,popup,anchor,spent,dragged;
  function close(){popup?.remove();popup=null;if(anchor)anchor.setAttribute('aria-expanded','false');anchor=null;}
  function peek(card){
    const same=card===anchor;close();if(same)return;
    const i=all('agent').indexOf(card);if(i<0)return;
    const title=card.ariaLabel.split(' – ')[1];if(!title)return;
    popup=api.insert(t.peek,api.stage);anchor=card;card.setAttribute('aria-expanded','true');popup.ariaLabel=one('peek-title',popup).textContent=title;
    const state=i===stage?activities[i]:'Up next';one('peek-state',popup).textContent=state;
    if(title!=='Changelog v2'){one('peek-desc',popup).textContent=one('desc',card).textContent;all('tool-name',popup).forEach((el,j)=>el.textContent=[activities[i],'Read the brief','Check the sources'][j]);}
    const r=card.getBoundingClientRect();Object.assign(popup.style,{position:'fixed',zIndex:'10',left:Math.max(6,Math.min(innerWidth-popup.offsetWidth-6,r.left))+'px',top:Math.max(6,Math.min(innerHeight-popup.offsetHeight-6,r.bottom+5))+'px',opacity:'1',transform:'none'});enter(popup);
  }
  function expand(button,fold,on){
    api.setAttributes(button,{'aria-expanded':String(on)});api.setAttributes(fold,{'data-open':on?'':null,'inert':on?null:''});
    fold.style.gridTemplateRows=on?'1fr':'0fr';fold.style.opacity=on?'1':'0';fold.style.overflow='hidden';fold.style.transition=api.quiet.matches?'none':'grid-template-rows 200ms ease';
  }
  function restore(button){
    const wrap=button.closest('[data-part$="__item-wrap"]'),item=one('item',wrap),card=wrap.closest('[data-part~="ui-ahc__card"]');
    api.setAttributes(item,{'data-lost':null,'aria-expanded':null});one('why',wrap).remove();
    const labels=all('item',card).filter(el=>!el.hasAttribute('data-lost')).map(el=>el.textContent.trim());
    const summary=one('snippet',card)||one('card-main',card).children[1];summary.textContent=summary.title=labels.join(', ');
    if(!all('item',card).some(el=>el.hasAttribute('data-lost')))card.removeAttribute('data-lost');enter(item);
  }
  function addCard(lane){
    const col=all('col')[lane],list=one('cards',col),el=api.insert(t[jobs[job][0]+lane],list);list.prepend(el);
    one('lane-n',col).textContent=list.children.length;enter(el);el.draggable=true;
    timerAfter(()=>{if(!el.isConnected)return;api.setAttributes(el,{'data-status':'done'});one('card-word',el).textContent='Looks good';},850);
  }
  let delays=[];
  function timerAfter(fn,ms){delays.push(setTimeout(fn,ms));}
  function paint(){
    const now=performance.now(),elapsed=(now-began)/1000;
    all('agent').forEach((el,i)=>{
      const busy=i===stage,state=busy?'working':'idle';api.setAttributes(el,{'data-status':state});
      one('status-word',el).textContent=busy?'Working':'Idle';one('cost',el).textContent='$'+(base[i]+spent[i]+(busy?elapsed*.012:0)).toFixed(2);
      el.ariaLabel=owners[i]+(busy?' – '+jobs[job][1]:i===0?' – Changelog v2':'');
      const line=one('now',el);line.textContent=busy?jobs[job][1]+' · '+activities[i]:i===0?'Up next  Changelog v2'+(job<3?'  +'+(3-job):''):'Ready for a task';
      if(i===stage)line.style.opacity='1';
    });
  }
  function next(now){
    if(stage>=0)spent[stage]+=(now-began)*.000012;
    if(stage===0||stage===1)addCard(stage);
    if(stage===2){job++;stage=-1;if(job>=jobs.length){api.reset();return;}}else stage++;
    began=now;paint();
  }
  function tick(){
    const now=performance.now();if(now-began>({[-1]:1600,0:3700,1:4000,2:3000})[stage])next(now);else paint();
  }
  function outside(e){if(popup&&!popup.contains(e.target)&&!anchor.contains(e.target))close();}
  return {
    mounted(){
      clearInterval(timer);delays.forEach(clearTimeout);delays=[];close();job=0;stage=-1;spent=[0,0,0];began=performance.now();paint();timer=setInterval(tick,220);
      document.addEventListener('pointerdown',outside);
      all('card').forEach(c=>c.draggable=true);
      api.stage.ondragstart=e=>{dragged=e.target.closest('[data-part~="ui-ahc__card"]');};
      api.stage.ondragover=e=>{if(dragged&&e.target.closest('[data-part~="ui-ahc__cards"]'))e.preventDefault();};
      api.stage.ondrop=e=>{const dest=e.target.closest('[data-part~="ui-ahc__cards"]');if(!dest||!dragged)return;e.preventDefault();dest.prepend(dragged);all('col').forEach(c=>one('lane-n',c).textContent=one('cards',c).children.length);dragged=null;};
    },
    click(e){
      const b=e.target.closest('button,[role=button]');if(!b)return;
      if(b===one('peek-x'))close();
      else if(all('agent').includes(b))peek(b);
      else if(all('card-main').includes(b)){const fold=one('fold',b.parentElement);expand(b,fold,b.getAttribute('aria-expanded')!=='true');}
      else if(all('restore').includes(b))restore(b);
      else if(all('item').includes(b)&&b.hasAttribute('data-lost')){
        const old=one('why',b.parentElement);if(old)old.remove();else{const reason=api.insert(t.reason,b.parentElement);if(one('label',b).textContent!=='2 edge cases')reason.firstElementChild.textContent='Left out of the handoff summary.';enter(reason);}
        b.setAttribute('aria-expanded',String(!old));
      }else return;return true;
    },
    keydown(e){if(e.key==='Escape'&&popup){close();return true;}if(['Enter',' '].includes(e.key)&&all('agent').includes(e.target)){e.preventDefault();peek(e.target);return true;}}
  };
}
