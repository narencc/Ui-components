function installNative(api) {
  const {one, all, enter} = componentParts(api, 'ui-plic');
  const prompts = api.model.native.data;
  let selected, drafts, feedbackTimer;
  const timers=new Set();
  function stopDemo(){for(const timer of timers)clearTimeout(timer);timers.clear();}
  function later(at,action){timers.add(setTimeout(action,at));}
  function typeField(key,word,start){
    Array.from(word).forEach((_,i)=>later(start+i*80,()=>{
      const input=one('panel').querySelector('input[data-var="'+key+'"]');
      if(!input)return;
      input.value=word.slice(0,i+1);update(input);
    }));
  }
  function update(input){
    const index=all('input').indexOf(input);
    if(index<0)return;
    drafts[selected][index]=input.value;
    const token=input.parentElement;
    one('sizer',token).textContent=input.value||input.placeholder;
    api.setAttributes(token,{'data-filled':input.value.trim()?'':null});
    renderPreview();
  }
  function play(){
    if(api.quiet.matches)return;
    const scenes=[
      [1,650,9600,[['product','Relay',3110],['version','2.4',3980],['audience','existing customers',4640]]],
      [2,10600,19600,[['language','TypeScript',11100],['error','Cannot read properties of undefined',12400],['framework','Next.js',15500]]],
      [0,20600,27700,[['audience','the design team',21100],['topic','the onboarding flow',22600]]]
    ];
    for(const [index,start,finish,fields] of scenes){
      later(start,()=>select(index));
      for(const [key,word,time] of fields)typeField(key,word,time);
      later(finish,()=>{drafts[index]=prompts[index].fields.map(field=>field[1]);select(index);});
    }
    later(27950,()=>{stopDemo();play();});
  }
  const part = name => ({p:'ui-plic__'+name});
  function renderPreview() {
    const prompt = prompts[selected], values = drafts[selected];
    const preview = one('preview'), bars = one('bars');
    preview.replaceChildren();
    bars.replaceChildren();
    let index = 0;
    for (const phrase of prompt.preview) {
      if (typeof phrase === 'string') { preview.append(phrase); continue; }
      const [key,initial] = prompt.fields[index], value = values[index++];
      const suffix = phrase.value.slice((initial || '{'+key+'}').length);
      const glue = api.insert(['span',part('glue')],preview);
      api.insert(['span',part(value.trim() ? 'fill':'hole'),value.trim() || '{'+key+'}'],glue);
      glue.append(suffix);
      api.insert(['span',{...part('bar'), 'data-on':value.trim() ? '' : null}],bars);
    }
    const count = values.filter(v=>v.trim()).length;
    one('count').replaceChildren(bars, count+' of '+values.length+' filled');
    const complete = count === values.length;
    api.setAttributes(one('use'),{'aria-disabled':String(!complete)});
    one('swap-item').textContent = '~'+Math.ceil(preview.textContent.length/4)+' tokens';
  }
  function select(index) {
    clearTimeout(feedbackTimer);
    selected = index;
    const prompt = prompts[index], options = all('option'), current = options[index];
    options.forEach((node,i)=>api.setAttributes(node,{'aria-selected':String(i===index),tabindex:i===index?'0':'-1'}));
    one('glide').style.transform = 'translateY('+(current.offsetTop-options[0].offsetTop)+'px)';
    one('panel-title').textContent = prompt.name;
    const panel = one('panel'), tag = one('tag',panel);
    tag.textContent = prompt.tag;
    api.setAttributes(tag,{'data-tone':one('tag',current).dataset.tone});
    const body = one('body');
    body.replaceChildren();
    let field = 0;
    for (const phrase of prompt.preview) {
      if (typeof phrase === 'string') {body.append(phrase); continue;}
      const [key,initial,label] = prompt.fields[field], value = drafts[index][field++];
      const glue = api.insert(['span',part('glue')],body);
      const token = api.insert(['span',{...part('token'),'data-filled':value.trim()?'':null}],glue);
      api.insert(['span',{...part('sizer'),'aria-hidden':'true'},value || key],token);
      api.insert(['input',{...part('input'),'data-var':key,size:'1',spellcheck:'false',autocomplete:'off',placeholder:key,'aria-label':label,value}],token);
      glue.append(phrase.value.slice((initial || '{'+key+'}').length));
    }
    one('sr').textContent='';
    one('copy-text').textContent='Copy';
    one('caption').querySelector('[data-feedback]')?.remove();
    renderPreview();
    enter(panel);
  }
  function filter(query) {
    const options=all('option'), text=query.trim().toLowerCase();
    for (const option of options) option.style.display=option.textContent.toLowerCase().includes(text)?'':'none';
    const empty=one('list').querySelector('[data-empty-result]');
    if(empty) empty.remove();
    if(options.every(option=>option.style.display==='none')){
      const message=api.insert(['span',part('empty'),'No templates match'],one('list'));
      message.dataset.emptyResult='';
    }
    one('glide').style.visibility=options[selected].style.display==='none'?'hidden':'';
  }
  function feedback(copy) {
    clearTimeout(feedbackTimer);
    const caption=one('caption');
    caption.querySelector('[data-feedback]')?.remove();
    if(copy) {
      navigator.clipboard?.writeText(one('preview').textContent).catch(()=>{});
      one('copy-text').textContent='Copied';
    } else {
      const message=api.insert(['span',part('swap-item'),'Prompt sent'],caption);
      message.dataset.feedback='';
      enter(message);
    }
    one('sr').textContent=copy?'Prompt copied':prompts[selected].name+' used';
    feedbackTimer=setTimeout(()=>{caption.querySelector('[data-feedback]')?.remove();one('copy-text').textContent='Copy';},1600);
  }
  return {
    mounted(){
      clearTimeout(feedbackTimer);
      stopDemo();drafts=prompts.map(p=>p.fields.map(f=>f[1]));selected=0;select(0);play();
    },
    input(e){
      stopDemo();
      if(e.target.type==='search'){filter(e.target.value);return true;}
      update(e.target);return true;
    },
    click(e){
      const opt=e.target.closest('[role=option]');
      if(opt){stopDemo();select(all('option').indexOf(opt));return true;}
      if(e.target.matches('input'))stopDemo();
      const button=e.target.closest('button');
      if(button)stopDemo();
      if(button===one('copy')){feedback(true);return true;}
      if(button===one('use')){if(button.getAttribute('aria-disabled')==='false')feedback(false);return true;}
    },
    keydown(e){
      stopDemo();
      const from=e.target.closest('[role=option]'), visible=all('option').filter(o=>o.style.display!=='none');
      if(!(from || e.target.type==='search') || !visible.length)return;
      if(!['Home','End','ArrowDown','ArrowUp','Enter',' '].includes(e.key))return;
      if(e.target.type==='search' && ['Home','End',' '].includes(e.key))return;
      const i=visible.indexOf(from);
      const next=visible[e.key==='End'?visible.length-1:e.key==='Home'?0:e.key==='ArrowDown'?(i+1)%visible.length:e.key==='ArrowUp'?(i-1+visible.length)%visible.length:Math.max(i,0)];
      e.preventDefault(); select(all('option').indexOf(next)); next.focus();return true;
    }
  };
}
