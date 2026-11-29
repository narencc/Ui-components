function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-bcc'),tpl=api.model.native.templates;
  const dims=['Status','Priority','Team','Type'];
  let settings,hidden,openMenu,pinned;
  const data=()=>api.model.native.data[settings.join('/')];
  function close(){one('menu')?.remove();all('select-btn').forEach(b=>api.setAttributes(b,{'aria-expanded':'false'}));openMenu=-1;}
  function choices(i){return i===0?['Task count','Story points']:i===1?dims:['None',...dims.filter(s=>s!==settings[1])];}
  function showMenu(i){
    const was=openMenu;close();if(was===i)return;
    const btn=all('select-btn')[i],menu=api.insert(tpl.menu,btn.parentNode);
    openMenu=i;menu.replaceChildren();menu.setAttribute('aria-labelledby',btn.getAttribute('aria-labelledby'));
    api.setAttributes(btn,{'aria-expanded':'true'});
    choices(i).forEach(label=>{
      const opt=api.insert(label===settings[i]?tpl.selected:tpl.option,menu);
      const text=opt.querySelector('span');text.textContent=text.title=label;
    });
    enter(menu);
  }
  function choose(value){
    if(openMenu===1&&value===settings[2])settings[2]='None';
    settings[openMenu]=value;hidden.clear();pinned=-1;close();paint();
  }
  function visible(row){return row.slice(2).length?row.slice(2).reduce((sum,v,i)=>sum+(hidden.has(i)?0:Number(v)),0):Number(row[1]);}
  function tip(i){
    one('tooltip')?.remove();if(i<0)return;
    const d=data(),row=d.rows[i],cols=all('col'),node=api.insert(tpl.tip,one('plot'));
    one('tip-label',node).textContent=row[0];node.querySelector('strong').textContent=visible(row);
    const list=node.querySelector('ul');list.replaceChildren();
    row.slice(2).map((v,j)=>({v:Number(v),j})).filter(s=>!hidden.has(s.j)).sort((a,b)=>b.v-a.v).forEach(({v,j})=>{
      const li=document.createElement('li');list.append(li);const sw=api.insert(tpl.swatch,li);sw.style.background=d.colors[j];
      api.insert(['span',{p:'ui-bcc__tip-seg'},d.columns[j+2]],li);api.insert(['span',{p:'ui-bcc__tip-num'},String(v)],li);
    });
    node.style.left=Math.max(0,Math.min(one('plot').clientWidth-node.offsetWidth,cols[i].offsetLeft+cols[i].offsetWidth*.5))+'px';
    if(!row.slice(2).length)list.hidden=true;
  }
  function paint(){
    const d=data(),names=d.columns.slice(2),totals=d.rows.map(visible);
    const bars=one('bars'),labels=one('xaxis'),table=one('table'),head=table.tHead.rows[0],body=table.tBodies[0],foot=one('foot');
    all('select-btn').forEach((b,i)=>{b.title=b.querySelector('span').textContent=settings[i];});
    const unit=settings[0]==='Task count'?'tasks':'points';
    one('total').textContent=totals.reduce((n,v)=>n+v,0)+' '+unit;
    all('grid').forEach(n=>n.remove());const max=Number(d.ticks[0])||1;
    d.ticks.forEach(t=>{const grid=api.insert(tpl.grid,one('plot'));bars.before(grid);grid.style.bottom=100*Number(t)/max+'%';one('tick',grid).textContent=t;});
    for(const el of [bars,labels]){el.replaceChildren();el.style.gridTemplateColumns='repeat('+d.rows.length+',minmax(0,1fr))';}
    head.replaceChildren();body.replaceChildren();
    d.columns.forEach((label,i)=>{
      const th=api.insert(['th',{scope:'col'}],head);
      if(i<2)th.textContent=label;else{
        const span=api.insert(['span',{p:'ui-bcc__th-seg',title:label}],th);
        const sw=api.insert(tpl.swatch,span);sw.style.background=d.colors[i-2];span.append(label);
      }
    });
    d.rows.forEach((row,i)=>{
      const n=totals[i],col=api.insert(tpl.column,bars),bar=one('bar',col);
      col.ariaLabel=row[0]+': '+n+' '+unit;
      bar.replaceChildren();bar.style.height=100*n/max+'%';one('rest',col).style.bottom=100*n/max+'%';
      (names.length?row.slice(2):[n]).forEach((v,j)=>{
        if(hidden.has(j)||!Number(v))return;
        const seg=api.insert(tpl.seg,bar);seg.style.flexGrow=v;seg.style.background=d.colors[j]||'#0190fe';
      });
      if(!api.quiet.matches)bar.animate([{transform:'scaleY(.65)',transformOrigin:'bottom'},{transform:'scaleY(1)',transformOrigin:'bottom'}],{duration:270,easing:'ease-out'});
      const label=api.insert(tpl.label,labels);label.title=one('xtext',label).textContent=row[0];
      const tr=api.insert(['tr',{}],body),th=api.insert(['th',{scope:'row'}],tr);
      api.insert(['span',{p:'ui-bcc__row-label',title:row[0]},row[0]],th);
      [n,...row.slice(2)].forEach((v,j)=>{
        const td=api.insert(['td',j?{'data-num':'true'}:{'data-num':'true','data-total':'true'},String(v)],tr);
        if(j&&hidden.has(j-1))td.style.opacity='.4';
      });
    });
    one('morph').style.height='auto';foot.replaceChildren();
    if(!names.length)api.insert(tpl.hint,foot);else{
      const legend=api.insert(tpl.legend,foot);legend.replaceChildren();legend.ariaLabel=settings[2]+' – click to show or hide';
      names.forEach((name,i)=>{
        const chip=api.insert(tpl.chip,legend),on=!hidden.has(i);api.setAttributes(chip,{'aria-pressed':String(on)});
        chip.title=chip.lastElementChild.textContent=name;one('swatch',chip).style.background=d.colors[i];chip.style.opacity=on?'1':'.45';
      });
      if(hidden.size)api.insert(tpl.reset,foot);
    }
    tip(pinned);
  }
  function outside(e){if(openMenu>=0&&!all('select')[openMenu].contains(e.target))close();}
  return {
    mounted(){settings=['Task count','Status','Priority'];hidden=new Set();openMenu=pinned=-1;document.addEventListener('pointerdown',outside);one('bars').onpointerleave=()=>tip(pinned);},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(all('select-btn').includes(b))showMenu(all('select-btn').indexOf(b));
      else if(all('option').includes(b))choose(b.textContent.trim());
      else if(all('chip').includes(b)){const i=all('chip').indexOf(b);if(hidden.has(i))hidden.delete(i);else hidden.add(i);paint();}
      else if(b===one('reset')){hidden.clear();paint();}
      else if(all('col').includes(b)){const i=all('col').indexOf(b);pinned=pinned===i?-1:i;tip(pinned);}
      else return;return true;
    },
    pointerover(e){const i=all('col').findIndex(c=>c.contains(e.target));if(i>=0)tip(i);},
    keydown(e){
      if(e.key==='Escape'){close();pinned=-1;tip(-1);return true;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      const i=all('select-btn').indexOf(e.target);if(i>=0)showMenu(i);if(openMenu<0)return;
      e.preventDefault();const opts=all('option'),j=opts.indexOf(e.target);
      opts[e.key==='Home'?0:e.key==='End'?opts.length-1:(j+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length].focus();return true;
    }
  };
}
