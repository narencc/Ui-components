function installNative(api){
  const {one,all,selector,enter}=componentParts(api,'ui-crsc'),t=api.model.native.templates;
  const names=['Orchestrator','Researcher','Writer','Coder'];
  const feed=[
    [0,'msg0'],[0,'system1'],[0,'system2'],[0,'msg1'],[.3,'msg2'],[1.8,'msg3'],[3.1,'msg4'],[4.2,'system3'],[5.3,'msg5'],[7.1,'msg6'],[8.2,'msg7'],[10.7,'msg8']
  ];
  let timer,start,next,channel,to,option,records,serial,replies,unread;
  function clearUnread(){
    unread=0;one('new')?.remove();
  }
  function noteUnread(){
    const scroll=one('scroll');
    let button=one('new');
    if(!button){button=api.insert(['button',{type:'button',p:'ui-crsc__new'}],scroll.parentElement);}
    button.textContent=(++unread)+' new ↓';
  }
  api.stage.addEventListener('scroll',event=>{
    const scroll=one('scroll');
    if(event.target===scroll && scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<12)clearUnread();
  },true);
  function tabs(){return all('tab');}
  function tab(label){let b=tabs().find(el=>el.textContent.trim()===label);if(!b){b=api.insert(t.tab,one('tabs'));one('tab-name',b).textContent=label;b.title=label;}return b;}
  function applyFilter(){
    tabs().forEach(b=>api.setAttributes(b,{'aria-pressed':String(b.textContent.trim()===channel),tabindex:b.textContent.trim()===channel?'0':'-1'}));
    records.forEach(({node,from,recipient})=>{node.style.display=channel==='Everyone'||channel===from||channel===recipient?'':'none';});
  }
  function append(template,from,recipient,custom){
    const scroll=one('scroll'),follow=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<32;
    const log=one('stream'),node=api.insert(template,log);node.dataset.id=++serial;
    const label=node.getAttribute('aria-label')||'';
    const match=/^(.+?) to (.+?),/.exec(label);const system=label.split(' started ');
    from=from||match?.[1]||system[0];recipient=recipient||match?.[2]||system[1]?.split(':')[0]||'Everyone';
    if(custom){
      one('from',node).textContent=from;one('text',node).textContent=custom;
      one('quote',node).textContent='to '+recipient;const now=new Date(),stamp=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');one('at',node).textContent=stamp;
      node.ariaLabel=from+' to '+recipient+', '+stamp+': '+custom;
    }
    records.push({node,from,recipient});if(recipient==='Coder'||from==='Coder')tab('Coder');
    applyFilter();enter(node);
    if(follow||from==='You'){scroll.scrollTop=scroll.scrollHeight;clearUnread();}
    else if(node.style.display!=='none')noteUnread();
    return node;
  }
  function closeMenu(){one('menu')?.remove();one('field').setAttribute('aria-expanded','false');one('at-btn').setAttribute('aria-expanded','false');}
  function openMenu(){
    closeMenu();const menu=api.insert(t.menu,one('write'));one('write').prepend(menu);
    const value=one('field').value.match(/@([\w-]*)$/)?.[1]?.toLowerCase()||'';
    all('option',menu).forEach((el,i)=>{el.hidden=!names[i].toLowerCase().startsWith(value);el.style.display=el.hidden?'none':'';});
    one('field').setAttribute('aria-expanded','true');one('at-btn').setAttribute('aria-expanded','true');option=0;one('field').focus();
  }
  function pick(name){to=name;one('for').textContent='to '+name;const field=one('field');field.value=field.value.replace(/@[\w-]*$/,'');closeMenu();field.focus();}
  function send(){
    const field=one('field'),message=field.value.trim();if(!message)return;
    const recipient=to||'Everyone';field.value='';one('send').disabled=true;closeMenu();
    append(t.user,'You',recipient,message);const answer=recipient==='Everyone'?'Orchestrator':recipient;
    replies.push(setTimeout(()=>append(t.response,answer,'You',answer==='Orchestrator'?"Got it – I'll pass that on and keep everyone on it.":'Got it – I’ll take that into account.'),750));
    to=null;one('for').textContent='to everyone';field.focus();
  }
  function preview(button){
    one('preview')?.remove();const label=one('file-name',button)?.textContent||button.textContent.trim(),table=label.includes('.csv');
    const wrap=api.insert(table?t.sheet:t.search,one('panel'));const modal=one('window',wrap);modal.ariaLabel=label;one('window-name',wrap).textContent=label;
    if(!table&&!label.includes('web_search')){const msg=button.closest(selector('msg'));one('doc',wrap).textContent=one('text',msg)?.textContent||label;}
    one('preview-close',wrap).focus();enter(wrap);
  }
  function tick(){const now=(performance.now()-start)/1000;while(next<feed.length&&feed[next][0]<=now){append(t[feed[next][1]]);next++;}if(next>=feed.length){clearInterval(timer);}}
  return {
    mounted(){clearInterval(timer);(replies||[]).forEach(clearTimeout);replies=[];records=[];clearUnread();serial=next=0;start=performance.now();channel='Everyone';to=null;one('stream').replaceChildren();tick();timer=setInterval(tick,120);},
    input(e){if(e.target!==one('field'))return;one('send').disabled=!e.target.value.trim();if(/@[\w-]*$/.test(e.target.value))openMenu();else closeMenu();},
    click(e){const opt=e.target.closest(selector('option'));if(opt){pick(names[all('option').indexOf(opt)]);return true;}
      const b=e.target.closest('button');if(!b)return;
      if(b===one('new')){const scroll=one('scroll');scroll.scrollTop=scroll.scrollHeight;clearUnread();}
      else if(tabs().includes(b)){channel=b.textContent.trim();applyFilter();clearUnread();}
      else if(b===one('preview-close'))one('preview').remove();
      else if(b===one('at-btn')){if(one('menu'))closeMenu();else openMenu();}
      else if(b===one('send'))send();
      else if(all('file').includes(b))preview(b);
      else if(all('reply').includes(b)){const msg=b.closest(selector('msg'));pick(one('from',msg).textContent);}
      else if(all('quote').includes(b)){const target=records.find(r=>r.from===one('quote-name',b)?.textContent);target?.node.scrollIntoView({block:'nearest'});enter(target?.node);}
      else if(all('more').includes(b)){const msg=b.closest(selector('msg'));let card=one('card',msg);if(!card)card=api.insert(t.activity,one('body',msg));else card.hidden=!card.hidden;card.style.display=card.hidden?'none':'';b.ariaExpanded=String(!card.hidden);}
      else return;return true;},
    keydown(e){if(e.key==='Escape'){if(one('preview'))one('preview').remove();else if(one('menu'))closeMenu();else return;}
      else if(one('menu')&&['ArrowUp','ArrowDown','Enter'].includes(e.key)){const opts=all('option').filter(o=>!o.hidden);if(!opts.length)return;if(e.key==='Enter')pick(names[all('option').indexOf(opts[option])]);else{option=(option+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;opts.forEach((o,i)=>o.ariaSelected=String(i===option));}}
      else if(e.target===one('field')&&e.key==='Enter'&&!e.shiftKey)send();
      else return;e.preventDefault();return true;}
  };
}
