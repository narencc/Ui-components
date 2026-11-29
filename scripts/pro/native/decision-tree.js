function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-dctc'),t=api.model.native.templates;
  let index,selected,done,visited,pending,timers,manual;
  function soon(fn,ms){timers.push(setTimeout(fn,ms));}
  function count(){
    const n=pending.length;one('count').textContent=n+' waiting for you';
    one('of').textContent=(pending.indexOf(index)+1)+' of '+n;
    [...one('dots').children].forEach((dot,i)=>{dot.toggleAttribute('data-on',i===index);dot.style.opacity=i===index?'1':'.35';});
  }
  function topic(next){
    if(!pending.length){
      one('body').replaceChildren();api.insert(t.empty,one('body'));one('count').textContent='All decided';one('pager').style.visibility='hidden';return;
    }
    index=next;selected=-1;done=false;count();
    const tree=one('tree');api.replace(one('root'),t[['incident','sales','infra'][index]]);
    api.replace(one('branches'),t['options'+index]);one('out')?.remove();
    const hint=one('hint')||api.insert(t.hint,one('body'));hint.style.display='';hint.textContent='Pick a branch  1–4'+(pending.length>1?' · next →':'');
    tree.dataset.phase='picking';all('row').forEach(r=>{r.removeAttribute('data-dim');r.style.opacity='1';});
    all('opt').forEach(b=>{if(b.tagName==='BUTTON'){b.disabled=false;b.tabIndex=0;}});
    all('sopt').forEach(b=>{b.disabled=false;b.tabIndex=0;});enter(one('root'));
  }
  function advance(){
    const remaining=pending.filter(n=>n!==index);if(done)pending=remaining;
    topic(remaining.find(n=>n>index)??remaining[0]??index);
  }
  function resolve(label,custom=false){
    if(done)return;done=true;visited.add(index);const owner=one('agent').textContent;
    const out=api.insert(t.out,one('tree'));enter(out);
    if(custom){
      one('out-head',out).textContent='Sent to '+owner;api.insert(t.typing,out);
      soon(()=>{if(out.isConnected){one('typing',out)?.remove();const reply=api.insert(t.reply,out);reply.textContent=/snapshot/i.test(label)&&index===2?reply.textContent:'On it – I’ll follow your instruction.';}},750);
    }
    one('hint').style.display='none';one('sr').textContent=label+' – picked. '+owner+' goes ahead.';
    const at=index;soon(()=>{if(index===at&&done)advance();},custom?3000:2000);
  }
  function pick(i,sub=null){
    if(done||i<0||i>3)return;
    const rows=all('row'),row=rows[i];selected=i;
    rows.forEach((r,j)=>{
      api.setAttributes(r,{'data-dim':i===j?null:''});r.style.opacity=i===j?'1':'.4';
      const opt=one('opt',r);api.setAttributes(opt,{'data-hot':i===j?'':null});
    });
    all('link').forEach(line=>{const branch=line.style.getPropertyValue('--i').trim();if(branch)line.style.opacity=Number(branch)===i?'1':'.25';});
    if(i===3){
      if(!one('input')){const input=one('input',api.insert(t.other,row));input.value='';input.ariaLabel='Your own instruction for the '+one('agent').textContent.toLowerCase()+' – Enter sends, Shift+Enter for a new line';input.focus();}
      return;
    }
    for (const branch of rows) one('sub',branch)?.toggleAttribute('data-live',branch===row);
    const children=all('sopt',row);
    if(!children.length||sub!==null){
      const b=children[sub]||one('opt',row);
      api.setAttributes(b,{'data-pressed':''});resolve(one('label-text',b)?.textContent||b.ariaLabel||b.textContent.trim());return;
    }
    const label=one('label-text',one('opt',row)).textContent;
    one('hint').textContent='Then  1–'+children.length;
    one('sr').textContent=label+' – picked. Next: '+one('subq',row).firstChild.textContent;
  }
  function automated(){
    if(manual||!one('tree'))return;
    if(index===0){pick(0);soon(()=>{if(!manual&&index===0)pick(0,0);},1250);}
    else if(index===1)pick(2);
    else{pick(3);const val='Stop it, keep a snapshot, restart tonight';one('input').value=val;resolve(val,true);}
  }
  return {
    mounted(){
      (timers||[]).forEach(clearTimeout);timers=[];pending=[0,1,2];visited=new Set();manual=false;topic(0);
      [3100,8000,13000].forEach(ms=>soon(automated,ms));soon(()=>{if(!manual)api.reset();},20700);
    },
    click(e){
      const b=e.target.closest('button');if(!b)return;
      const row=all('row').find(r=>r.contains(b));if(!row)return;
      manual=true;const j=all('sopt',row).indexOf(b);pick(all('row').indexOf(row),j<0?null:j);return true;
    },
    keydown(e){
      if(!one('tree'))return;
      if(e.target===one('input')){
        if(e.key==='Enter'&&!e.shiftKey&&e.target.value.trim()){e.preventDefault();manual=true;resolve(e.target.value.trim(),true);return true;}
        if(e.key==='Escape'){manual=true;topic(index);return true;}return;
      }
      if(e.key==='ArrowRight'&&pending.length>1){manual=true;advance();return true;}
      if(e.key==='Escape'&&!done){manual=true;topic(index);return true;}
      if(!/^[1-4]$/.test(e.key))return;
      manual=true;e.preventDefault();const n=Number(e.key)-1,opts=selected>=0?all('sopt',all('row')[selected]):[];
      if(opts[n])pick(selected,n);else pick(n);return true;
    }
  };
}
