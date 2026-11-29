function installDemo(root) {
  for(const field of root.querySelectorAll('[data-part~="ui-tagc"]')) {
    const get=name=>field.querySelector('[data-part~="ui-tagc__'+name+'"]');
    const input=get('input'), box=get('box'), message=get('message'), hint=message.textContent;
    const sample=get('chip').cloneNode(true), count=get('count'), people=Boolean(count);
    const chips=()=>[...box.querySelectorAll('[data-part~="ui-tagc__chip"]')];
    const separator=people?/[\s,;]+/:/[,;\n]+/;
    let armed=false;
    function update(error='') {
      const size=chips().length;
      if(count)count.textContent=size+'/10';
      input.disabled=people&&size>=10;input.placeholder=input.disabled?'':size?'Add more…':people?'Add an email…':'Add a label…';
      input.setAttribute('aria-invalid',String(Boolean(error)));field.toggleAttribute('data-invalid',!!error);message.textContent=error||hint;
    }
    function commit(raw) {
      const remaining=[];let error='';
      for(let value of raw.split(separator).map(s=>s.trim()).filter(Boolean)){
        if(people)value=value.toLowerCase();
        if(people&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){
          remaining.push(value);error||='“'+value+'” doesn\'t look like an email address.';continue;
        }
        if(chips().some(chip=>chip.title===value))continue;
        if(people&&chips().length>=10){remaining.push(value);error||='Up to 10 at a time.';continue}
        const chip=sample.cloneNode(true);chip.title=value;chip.removeAttribute('data-armed');
        chip.querySelector('[data-part~="ui-tagc__text"]').textContent=value;
        const avatar=chip.querySelector('[data-part~="ui-tagc__avatar"]');if(avatar)avatar.textContent=value[0].toUpperCase();
        chip.querySelector('button').ariaLabel='Remove '+value;input.before(chip);get('sr').textContent=value+' added';
      }
      input.value=remaining.join(people?' ':', ');update(error);
    }
    function remove(chip,next=input){get('sr').textContent=chip.title+' removed';chip.remove();armed=false;update();next.focus()}
    box.onclick=e=>{const chip=e.target.closest('[data-part~="ui-tagc__chip"]');if(chip&&e.target.closest('button'))remove(chip);else if(!chip)input.focus()};
    input.oninput=()=>{armed=false;chips().at(-1)?.removeAttribute('data-armed');update()};
    input.onpaste=e=>{const text=e.clipboardData.getData('text');if(separator.test(text.trim())){e.preventDefault();commit(input.value+(input.value?',':'')+text)}};
    box.onkeydown=e=>{
      if(e.isComposing)return;
      const list=chips(),chip=e.target.closest('[data-part~="ui-tagc__chip"]'),i=list.indexOf(chip);
      if(i>=0){
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();(e.key==='ArrowLeft'?list[Math.max(0,i-1)]:(list[i+1]||input)).focus()}
        else if(['Delete','Backspace'].includes(e.key)){e.preventDefault();remove(chip,list[i+1]||input)}
      }else if(e.target===input){
        if(['Enter','Tab',',',';'].includes(e.key)||(people&&e.key===' ')){if(input.value.trim()||e.key!=='Tab'){e.preventDefault();commit(input.value)}}
        else if(e.key==='Escape'){input.value='';update()}
        else if(e.key==='ArrowLeft'&&input.selectionStart===0&&list.length){e.preventDefault();list.at(-1).focus()}
        else if(e.key==='Backspace'&&!input.value&&list.length){e.preventDefault();if(armed)remove(list.at(-1));else{armed=true;list.at(-1).dataset.armed=''}}
      }
    };
  }
}

// Mount the matching example when the preview opens or crosses its compact breakpoint.
(() => {
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const theme = new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  let cleanup;
  function mount() {
    cleanup?.();
    const template = document.getElementById((compact.matches ? 'mobile-' : 'base-') + theme);
    stage.replaceChildren(template.content.cloneNode(true));
    cleanup = installDemo(stage.firstElementChild);
  }
  compact.addEventListener('change', mount);
  mount();
})();
