function installNative(api) {
  const {one,enter}=componentParts(api,'ui-wac');
  const templates=api.model.native.templates, replies=api.model.native.data;
  const reminder='Write a friendly reminder that the report is due this Friday.';
  let speech,reply,dictating,turn;
  const field=()=>api.stage.querySelector('textarea');
  function updateSend() {
    if (!field().value.trim()) { one('send')?.remove(); return; }
    if (!one('send')) api.insert(['button',{type:'submit',p:'ui-wac__send','aria-label':'Send'},'↑'],one('row'));
  }
  api.stage.addEventListener('submit',event=>{event.preventDefault();submit(field().value);});
  function microphone(on) {
    dictating=on;const button=one('mic');clearInterval(speech);
    api.setAttributes(button,{'aria-pressed':String(on),'aria-label':on?'Stop dictation':'Dictate'});
    if(!on)return;
    const previous=field().value.trim(),words=reminder.split(' ');let length=0;
    speech=setInterval(()=>{
      field().value=[previous,...words.slice(0,++length)].filter(Boolean).join(' ');
      if(length===words.length){microphone(false);submit(field().value,true);}
    },170);
  }
  function submit(text,fromVoice=false) {
    text=text.trim();if(!text)return;
    microphone(false);
    const content=one('content'), host=content.closest('[data-part="ui-wac"]');
    let list=one('messages');
    if(!list){
      content.replaceChildren();api.setAttributes(host,{'data-chat':''});
      list=api.insert(templates.list,content);list.replaceChildren();list.setAttribute('role','log');
      const newChat=one('new');newChat.tabIndex=0;Object.assign(newChat.style,{opacity:'1',visibility:'visible',pointerEvents:'auto',zIndex:1});
    }
    // Finish the previous response before a new prompt starts.
    if(turn){turn.row.textContent=turn.answer;turn=null;}
    cancelAnimationFrame(reply);
    const user=api.insert(templates.user,list);user.textContent=text;enter(user);
    const typing=api.insert(templates.typing,list),answer=replies[text] || (fromVoice?replies.default:api.model.native.fallback);
    field().value='';updateSend();field().focus();const start=performance.now();turn={row:typing,answer};
    let row=null;
    function tick(now) {
      if(!list.isConnected)return;
      if(!row && now-start>=380){
        row=api.insert(templates.assistant,list);row.textContent='';typing.replaceWith(row);turn.row=row;
      }
      if(row){const length=api.quiet.matches?answer.length:Math.max(0,Math.floor((now-start-380)/10));row.textContent=answer.slice(0,length);if(length>=answer.length){turn=null;return;}}
      list.scrollTop=list.scrollHeight;reply=requestAnimationFrame(tick);
    }
    reply=requestAnimationFrame(tick);
  }
  return {
    mounted(){clearInterval(speech);cancelAnimationFrame(reply);turn=null;dictating=false;},
    input(e){if(e.target===field())updateSend();},
    click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b===one('new'))api.reset();
      else if(b===one('mic'))microphone(!dictating);
      else if(b.matches('[data-part$="__chip"]'))submit(b.textContent);
      return true;
    },
    keydown(e){if(e.target===field()&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit(e.target.value);return true;}}
  };
}
