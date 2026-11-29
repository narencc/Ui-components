function installNative(api) {
  const {one,all,enter}=componentParts(api,'ui-bsc');
  const templates=api.model.native.templates;
  const products=['Set-up fee','Platform licence','Premium support','Extra seats (10)','Onboarding workshop'];
  const cycles={Once:0,Monthly:1,Quarterly:3,Yearly:12};
  const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
  const short=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  let duration=0,start,view,menu,trigger,kind,empty,unposition;
  const rows=()=>all('row').filter(r=>r.dataset.kind);
  const body=()=>one('rows-outer').firstElementChild;
  function total(){
    let first=0,phase=0,discount=0,minimum=0;
    for(const row of rows()){
      const val=Math.max(0,Number(row.querySelector('input').value.replaceAll(',',''))||0);
      if(row.dataset.kind==='discount')discount=Math.min(100,val);
      else if(row.dataset.kind==='minimum')minimum=val;
      else{
        const [repeat,billed]=all('inline',row);
        const period=cycles[repeat.textContent.trim()]||0;
        phase+=val*(period?Math.max(1,Math.ceil(duration/period)):1);
        if(!billed.textContent.includes('arrears'))first+=val;
      }
    }
    const factor=1-discount/100,totals=all('total');
    totals[0].querySelector('b').textContent=money(first*factor);
    totals[1].querySelector('b').textContent=money(Math.max(minimum,phase*factor));
    const label=one('total-label',totals[1]);label.textContent='';
    if(minimum>phase*factor){const em=document.createElement('em');em.textContent='Minimum applies';label.append(em,' ');}
    label.append('Phase total');
    one('date').textContent=one('input-value').textContent=short(start);
    const until=new Date(start.getFullYear(),start.getMonth()+duration,start.getDate()-1);
    one('end').textContent=duration?short(until):'Milestone';
    one('select-label',one('select')).textContent=duration?duration+(duration===1?' month':' months'):'Milestone';
    for(const b of all('btn')){
      if(b.textContent.startsWith('Add discount'))b.disabled=rows().some(r=>r.dataset.kind==='discount');
      if(b.textContent.startsWith('Add minimum'))b.disabled=rows().some(r=>r.dataset.kind==='minimum');
    }
  }
  function resize(){
    const outer=one('rows-outer');outer.style.height=body().scrollHeight+'px';
  }
  function close(focus=false){
    if(!menu)return;unposition?.();menu.remove();menu=null;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();
  }
  function calendar(){
    const y=view.getFullYear(),m=view.getMonth(),base=new Date(y,m,1),offset=(base.getDay()+6)%7;
    const label=base.toLocaleDateString('en-GB',{month:'long',year:'numeric'}),grid=one('cal-grid',menu);
    one('cal-head',menu).firstElementChild.textContent=label;grid.ariaLabel=label;
    all('cal-day',menu).forEach((b,i)=>{
      const date=new Date(y,m,1+i-offset),picked=+date===+start;b.dataset.date=+date;b.textContent=date.getDate();
      api.setAttributes(b,{'aria-label':date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),
        'data-out':date.getMonth()===m?null:'true','data-selected':picked?'true':null,tabindex:picked?'0':'-1'});
      b.style.opacity=date.getMonth()===m?'1':'.45';
    });
  }
  function show(button,type){
    const again=trigger===button&&menu;close();if(again)return;
    trigger=button;kind=type;menu=api.insert(templates[type],button.parentElement);
    menu.dataset.menu=type;
    button.setAttribute('aria-expanded','true');Object.assign(menu.style,{visibility:'visible',opacity:'1',pointerEvents:'auto',zIndex:'10'});
    if(type==='calendar'){view=new Date(start);calendar();}
    else for(const option of menu.querySelectorAll('[role=option]')){
      api.setAttributes(option,{'aria-selected':String(type!=='products'&&option.textContent.trim()===button.textContent.trim())});
    }
    unposition=anchorPreviewPanel(menu,button,{align:menu.dataset.align || 'start'});
    enter(menu);
  }
  function add(template){
    empty?.remove();empty=null;const row=api.insert(templates[template],body());
    // Keep discounts and minimum commitments after all product lines.
    const later=template.startsWith('product') && rows().find(r=>r!==row&&r.dataset.kind!=='product');
    if(later)later.before(row);enter(row);total();resize();
  }
  function option(b){
    const text=b.textContent.trim(), row=trigger.closest('[data-kind]'),field=trigger;const current=kind;
    const idx=[...menu.querySelectorAll('[role=option]')].indexOf(b);close(true);
    if(current==='products'){add('product'+idx);return;}
    if(current==='duration')duration=parseInt(text)||0;
    if(current==='repeat'||current==='timing'){
      const label=one('select-label',field)||field.querySelector('span');label.textContent=text;
      const name=one('name-text',row).textContent;
      field.ariaLabel=name+(current==='repeat'?' repeats: '+text:' billed: '+text.replace('Billed ',''));
      if(current==='repeat')one('muted',row).textContent='/ '+({Once:'once',Monthly:'month',Quarterly:'quarter',Yearly:'year'}[text]);
    }
    total();
  }
  return {
    mounted(){
      start=new Date(2026,0,1);duration=0;
      document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)&&!trigger.contains(e.target))close();});
      api.stage.addEventListener('focusout',e=>{
        const input=e.target;if(input.matches('input')&&input.closest('[data-kind]')){
          const row=input.closest('[data-kind]'),percent=row.dataset.kind==='discount', n=Number(input.value.replaceAll(',',''))||0;
          input.value=percent?String(Math.max(0,Math.min(100,n))):money(Math.max(0,n)).slice(1);total();
        }
      });
    },
    input(e){if(e.target.closest('[data-kind]'))total();},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(menu?.contains(b)){
        if(kind!=='calendar')option(b);
        else if(b.dataset.date){start=new Date(Number(b.dataset.date));close(true);total();}
        else{view=new Date(view.getFullYear(),view.getMonth()+(b.ariaLabel==='Next month'?1:-1),1);calendar();}
      }else if(b===one('input'))show(b,'calendar');
      else if(b===one('select'))show(b,'duration');
      else if(b.textContent.trim()==='Add product')show(b,'products');
      else if(b.textContent.trim()==='Add discount'){close();add('discount');}
      else if(b.textContent.trim()==='Add minimum'){close();add('minimum');}
      else if(all('inline').includes(b))show(b,b.closest('[data-part~="ui-bsc__timing"]')?'timing':'repeat');
      else if(all('remove').includes(b)){
        close();b.closest('[data-kind]').remove();if(!rows().length)empty=api.insert(templates.empty,body());total();resize();
      }
      return true;
    },
    keydown(e){
      if(!menu)return;
      if(e.key==='Escape'){e.preventDefault();close(true);return true;}
      const options=[...menu.querySelectorAll(kind==='calendar'?'[data-date]':'[role=option]')];
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:kind==='calendar'?-7:-1,ArrowDown:kind==='calendar'?7:1}[e.key];
      if(delta){e.preventDefault();options[(options.indexOf(e.target)+delta+options.length)%options.length]?.focus();return true;}
    }
  };
}
