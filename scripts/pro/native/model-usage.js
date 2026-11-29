function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-muc');
  const metrics=api.model.native.data, t=api.model.native.templates;
  let measure,active;
  function numeric(text){return parseFloat(text.replace(/[^\d.]/g,''))*({k:1000,m:1e6}[text.at(-1).toLowerCase()]||1);}
  function tasks(values,title){
    one('tasks-title').textContent=title;one('tasks').ariaLabel=title;
    const total=values.reduce((sum,v)=>sum+numeric(v.split(': ')[1]),0);
    all('task').forEach((task,i)=>{
      const [name,value]=values[i].split(': '), pct=numeric(value)/total*100;task.title=values[i];
      one('task-name',task).textContent=name;one('task-pct',task).textContent=Math.round(pct)+'%';one('sr',task).textContent=value;
      one('task-bar',task).firstElementChild.style.width=pct+'%';
    });
  }
  function inspect(i){
    active=i;const entries=metrics[measure].companies,tip=one('tip'),cols=all('col');
    cols.forEach((b,j)=>{
      api.setAttributes(b,{'data-on':j===i?'':null,'data-dim':i>=0&&j!==i?'':null,tabindex:j===Math.max(0,i)?'0':'-1'});
      b.style.opacity=i<0||j===i?'1':'.45';
    });
    tip.replaceChildren();tip.style.visibility=i<0?'hidden':'visible';tip.style.opacity=i<0?'0':'1';
    if(i<0){tasks(metrics[measure].tasks,'Tasks across all models');return;}
    const company=entries[i],position=100*(i+.5)/cols.length;
    tip.dataset.side=i<cols.length/2?'right':'left';tip.setAttribute('data-open','');tip.style.setProperty('--ui-muc-x',position+'%');
    tip.style.left=position+'%';tip.style.transform=tip.dataset.side==='left'?'translateX(calc(-100% - 5px))':'translateX(5px)';
    const head=api.insert(t.heading,tip);head.lastElementChild.textContent=company.company;
    const logo=one('tip-logo',head);logo.replaceChildren(...[...all('axis-logo')[i].childNodes].map(n=>n.cloneNode(true)));
    const list=document.createElement('ul');tip.append(list);api.setAttributes(list,{});
    for(const [name,share,value] of company.models){
      const row=api.insert(t.row,list),parts=row.children;parts[1].textContent=name;parts[2].textContent=share;parts[3].textContent=value;
    }
    const foot=api.insert(t.total,tip);foot.lastElementChild.textContent=company.total;
    tasks(company.tasks,'Tasks '+company.company);
  }
  function switchTo(name){
    measure=name;const metric=metrics[name];all('tab').forEach(b=>api.setAttributes(b,{'aria-pressed':String(b.textContent===name)}));
    const total=one('total');total.querySelector('b').textContent=metric.total;
    one('change').textContent=metric.change+' since last week';one('cols').ariaLabel=name+' per company';
    [...one('grid').children].forEach((el,i)=>el.textContent=metric.grid[i]);
    const max=numeric(metric.grid[0]);
    all('col').forEach((col,i)=>{
      const c=metric.companies[i];col.ariaLabel=c.company+': '+c.total;one('value',col).textContent=c.total;
      const height=100*numeric(c.total)/max+'%';col.style.setProperty('--ui-muc-h',height);one('stack',col).style.height=height;
      [...one('stack',col).children].forEach((seg,k)=>{if(c.models[k])seg.style.flexBasis=c.models[k][1];});
      enter(one('stack',col));
    });inspect(-1);
  }
  return {
    mounted(){measure='Tokens';active=-1;all('col').forEach((col,i)=>{
      col.addEventListener('pointerenter',()=>inspect(i));col.addEventListener('focus',()=>inspect(i));col.addEventListener('blur',()=>inspect(-1));
    });one('cols').addEventListener('pointerleave',()=>inspect(-1));},
    click(e){const b=e.target.closest('button');if(!b)return;
      if(all('tab').includes(b))switchTo(b.textContent);else if(all('col').includes(b))inspect(all('col').indexOf(b));return true;},
    keydown(e){if(!all('col').includes(e.target))return;
      if(e.key==='Escape'){inspect(-1);return true;}
      const n=all('col').length,index={ArrowLeft:Math.max(0,active-1),ArrowRight:Math.min(n-1,active+1),Home:0,End:n-1}[e.key];
      if(index!==undefined){e.preventDefault();all('col')[index].focus();inspect(index);return true;}
    }
  };
}
