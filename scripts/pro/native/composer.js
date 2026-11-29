function installChatComposer(api){
  const {one,all,enter}=componentParts(api,'ui-ccc');
  const dictated="Draft a short update for the team about this week's progress and the next steps.";
  let current=-1,active=0,voice,spoken,started,timer,triggers,menus;
  const field=()=>one('message'),announce=text=>one('sr-only').textContent=text;
  const options=()=>current<0?[]:all('option',menus[current]);
  function change(){
    const input=field();one('send').disabled=!input.value.trim();
    input.style.height='auto';input.style.height=Math.min(140,Math.max(26,input.scrollHeight))+'px';
  }
  function close(focus=false){
    if(current<0)return;
    const trigger=triggers[current],menu=menus[current];
    api.setAttributes(trigger,{'aria-expanded':'false'});api.setAttributes(menu,{'data-open':'false'});
    menu.inert=true;menu.style.display='none';current=-1;
    if(focus)trigger.focus();
  }
  function highlight(i){
    const opts=options();if(!opts.length)return;
    active=(i+opts.length)%opts.length;
    opts.forEach((opt,k)=>{api.setAttributes(opt,{'data-active':k===active?'true':null});opt.style.background=k===active?'color-mix(in srgb,currentColor 7%,transparent)':'';});
    const opt=opts[active];one('menu-panel',menus[current]).setAttribute('aria-activedescendant',opt.id);
    opt.scrollIntoView({block:'nearest'});
  }
  function open(i){
    const was=current;close();if(was===i||!menus[i])return;
    current=i;const trigger=triggers[i],menu=menus[i],body=one('body');
    api.setAttributes(trigger,{'aria-expanded':'true'});api.setAttributes(menu,{'data-open':'true'});
    menu.inert=false;
    const container=body.getBoundingClientRect(),button=trigger.getBoundingClientRect(),scale=container.width/body.offsetWidth||1;
    const width=Math.min(i===0?body.clientWidth:i===1?468:260,body.clientWidth);
    Object.assign(menu.style,{display:'block',visibility:'visible',opacity:'1',pointerEvents:'auto',transform:'none',width:width+'px',maxHeight:'min(50vh,350px)',overflowY:'auto',zIndex:20});
    const left=i===0?0:Math.max(0,Math.min(body.clientWidth-width,(button.left-container.left)/scale));
    const above=(button.top-6)/scale, below=(innerHeight-button.bottom-6)/scale;
    const opensAbove=menu.offsetHeight+6<=above || above>=below;
    const available=Math.max(48,(opensAbove?above:below)-6);
    menu.style.maxHeight=Math.min(350,available)+'px';
    const top=opensAbove?(button.top-container.top)/scale-menu.offsetHeight-6:(button.bottom-container.top)/scale+6;
    Object.assign(menu.style,{left:left+'px',top:top+'px'});
    const panel=one('menu-panel',menu);panel.focus({preventScroll:true});highlight(Math.max(0,options().findIndex(opt=>opt.getAttribute('aria-selected')==='true')));enter(menu);
  }
  function pick(opt){
    const group=current,label=one('option-name',opt)?.textContent||opt.textContent.trim();
    const check=opt.getAttribute('role')==='menuitemcheckbox';
    if(check){const checked=opt.getAttribute('aria-checked')!=='true';api.setAttributes(opt,{'aria-checked':String(checked),'data-checked':checked?'true':null});}
    if([1,2,3].includes(group)){
      options().forEach(o=>api.setAttributes(o,{'aria-selected':String(o===opt),'data-checked':o===opt?'true':null}));
      const text=one(['','approval-text','model-name','row-label'][group]);text.textContent=text.title=label;
      const logo=one('option-logo',opt)?.firstElementChild,holder=group===1?one('approval-icon'):group===2?one('model-face'):null;
      if(logo&&holder){const old=holder.querySelector('svg');old?.remove();const clone=logo.cloneNode(true);clone.removeAttribute('id');holder.prepend(clone);}
      announce(group===3?'Working in '+label+'.':label+' selected.');
    }
    if(group===4){
      all('logo',one('logos')).forEach((logo,i)=>{logo.style.opacity=options()[i]?.getAttribute('aria-checked')==='true'?'1':'.45';});
      announce(label+(opt.getAttribute('aria-checked')==='true'?' connected.':' disconnected.'));
    }
    close(true);
    if(group===0&&label==='Work in a folder'&&triggers[3])open(3);
    else if(group===0&&!check){field().focus();announce(label+' selected.');}
  }
  function recording(on,accept=false){
    clearInterval(timer);voice=on;api.setAttributes(one('body'),{'data-recording':String(on)});
    const normal=all('group').find(g=>g.contains(one('model'))),controls=one('group--voice');
    for(const [g,hidden] of [[normal,on],[controls,!on]]){g.inert=hidden;Object.assign(g.style,{opacity:hidden?'0':'1',visibility:hidden?'hidden':'visible',pointerEvents:hidden?'none':'auto',transform:'none'});}
    controls.querySelectorAll('button').forEach(button=>button.style.pointerEvents=on?'auto':'none');
    field().readOnly=on;
    if(on){
      spoken='';started=performance.now();announce('Recording. Press Escape to discard.');
      timer=setInterval(()=>{
        const n=Math.floor((performance.now()-started)/300);
        spoken=dictated.split(' ').slice(0,n).join(' ');one('heard').textContent=spoken;
        all('trace')[0]?.querySelectorAll('i').forEach((bar,i)=>{bar.style.transform='scaleY('+(.35+.65*Math.abs(Math.sin(n+i)))+')';});
      },100);
    }else{
      if(accept&&spoken)field().value=[field().value,spoken].filter(Boolean).join(' ');
      one('heard').textContent='';announce(accept?'Recording added to your message.':'Recording discarded.');change();field().focus();
    }
    one('draft').style.opacity=on?'1':'0';
  }
  function send(){
    const text=field().value.trim();if(!text)return;
    field().value='';change();announce('Message sent.');field().focus();
  }
  return {
    mounted(){
      clearInterval(timer);voice=false;current=-1;
      triggers=[one('icon-btn'),one('approval'),one('model'),one('row--folder'),one('row--apps')];menus=all('menu');
      field().oninput=change;
      document.addEventListener('pointerdown',outside);
    },
    click(e){
      const opt=e.target.closest('[role=option],[role^=menuitem]');if(opt&&current>=0){pick(opt);return true;}
      const b=e.target.closest('button');if(!b)return;
      if(triggers.includes(b)){open(triggers.indexOf(b));return true;}
      if(b.ariaLabel==='Voice input')recording(true);
      else if(b.ariaLabel==='Discard recording'||b.ariaLabel==='Use recording')recording(false,b.ariaLabel==='Use recording');
      else if(b.ariaLabel==='Send message')send();else return;
      return true;
    },
    keydown(e){
      if(e.key==='Escape'){if(current>=0)close(true);else if(voice)recording(false);else return;}
      else if(current>=0){
        if(e.key==='ArrowDown'||e.key==='ArrowUp')highlight(active+(e.key==='ArrowDown'?1:-1));
        else if(e.key==='Home'||e.key==='End')highlight(e.key==='Home'?0:options().length-1);
        else if(e.key==='Enter'||e.key===' ')pick(options()[active]);else if(e.key==='Tab'){close();return;}else return;
      } else if(e.target===field()&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing)send();
      else if(triggers.includes(e.target)&&e.key==='ArrowDown')open(triggers.indexOf(e.target));else return;
      e.preventDefault();return true;
    },
    pointerover(e){if(current>=0){const index=options().findIndex(o=>o.contains(e.target));if(index>=0&&active!==index)highlight(index);}}
  };
  function outside(e){
    if(current>=0&&!menus[current].contains(e.target)&&!triggers.some(t=>t?.contains(e.target)))close();
  }
}
