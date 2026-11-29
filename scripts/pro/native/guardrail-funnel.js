function installNative(api){
  const {one,all,enter,radio}=componentParts(api,'ui-gdfc'),t=api.model.native.templates;
  const base={'1h':[806,71,128,39,22],'24h':[18240,1604,2931,912,488],'7d':[121480,10212,19804,6118,3301]};
  const fmt=n=>n.toLocaleString('en-US'),rows=()=>api.model.native.data[period];
  let period,selected,allowed,activity,timer;
  function draw(){
    const [total,b,red,d,r]=base[period],received=total+activity,through=[received,received-b,received-b,received-b-d,received-b-d-r,received-b-d-r];
    const pct=i=>(100*through[i]/received).toFixed(1).replace(/\.0$/,'')+'%';
    const meta=['Came in',fmt(b)+' blocked',fmt(red+Math.floor(activity*.16))+' redacted',fmt(d)+' denied',fmt(r)+' rejected','Reached the user'];
    const cores=all('core'),clips=all('clip'),stages=all('stage'),svg=one('svg'),width=svg.viewBox.baseVal.width;
    radio(all('range'),all('range').find(b=>b.textContent===period));
    all('row').forEach((row,i)=>{
      api.setAttributes(row,{'aria-selected':String(selected===i),tabindex:selected===i?'0':'-1','data-picked':selected===i?'':null});
      const data=rows()[i],count=one('count',row);
      row.ariaLabel=data.aria.replace(/[\d,]+ through/,fmt(through[i])+' through');
      count.textContent=fmt(through[i]);one('pct',row).textContent=pct(i);one('meta',row).textContent=meta[i];
      const w=width*through[i]/received,x=(width-w)/2;
      for(const rect of [cores[i],clips[i]])if(rect){rect.style.width=w+'px';rect.style.x=x+'px';}
      const sheen=stages[i]&&one('sheen',stages[i]);if(sheen&&!api.quiet.matches&&!sheen.getAnimations().length)sheen.animate([{translate:'0 0'},{translate:(w*1.45)+'px 0'}],{duration:2300+i*55,iterations:Infinity,easing:'ease-in-out'});
    });
  }
  function show(){
    const row=rows()[selected],panel=one('panel'),list=one('examples');
    one('panel-title').textContent=one('panel-title').title=row.title;one('panel-hint').textContent=row.hint;
    panel.ariaLabel='Caught at '+row.title;list.replaceChildren();list.style.height='auto';
    row.parts.forEach(([name,note,value,pct])=>{
      const item=api.insert(t.part,list);one('part-label',item).textContent=name;one('part-note',item).textContent=note;
      one('part-value',item).textContent=value;one('part-pct',item).textContent=pct;one('part-fill',item).style.width=pct;
    });
    row.examples.forEach((ex,i)=>{
      const li=api.insert(t.example,list),content=one('ex-text',li);content.title=ex.text;content.replaceChildren();
      const pos=ex.hit?ex.text.indexOf(ex.hit):-1;
      if(pos>=0){content.append(ex.text.slice(0,pos));api.insert(t.hit,content).textContent=ex.hit;content.append(ex.text.slice(pos+ex.hit.length));}else content.textContent=ex.text;
      one('rule',li).textContent=ex.rule;one('at',li).textContent=ex.at;
      if(!ex.act)return;
      const key=selected+'/'+i;
      if(allowed.has(key)){
        const done=api.insert(t.done,li);done.lastElementChild.textContent=ex.act==='Override'?'Overridden':'Allowed by you';
      }else{
        const b=api.insert(t.action,li);b.textContent=b.title=ex.act;b.dataset.key=key;
      }
    });
    enter(list);draw();
  }
  function select(button){
    if(all('range').includes(button)){period=button.textContent;activity=0;}
    else selected=all('row').indexOf(button);
    show();
  }
  return {
    mounted(){
      clearInterval(timer);period='24h';selected=3;activity=0;allowed=new Set();show();
      timer=setInterval(()=>{activity+=1+Math.floor(Math.random()*4);draw();},1900);
    },
    click(e){
      const action=e.target.closest('[data-key]');if(action){allowed.add(action.dataset.key);show();return true;}
      const el=e.target.closest('[data-part~="ui-gdfc__row"],[data-part~="ui-gdfc__range"]');
      if(el){select(el);return true;}
    },
    keydown(e){
      const ranges=all('range'),rows=all('row'),group=ranges.includes(e.target)?ranges:rows;
      if(!group.includes(e.target)||!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(e.key))return;
      e.preventDefault();let i=group.indexOf(e.target);
      if(e.key==='Home')i=0;else if(e.key==='End')i=group.length-1;
      else if(e.key.startsWith('Arrow'))i=(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+group.length)%group.length;
      select(group[i]);group[i].focus();return true;
    }
  };
}
