function installDemo(root) {
  const part = name => '[data-part~="ui-ctc__'+name+'"]';
  const find = (name,node=root) => node.querySelector(part(name));
  const list = find('scroll'), wrap = find('morph'), form = find('composer');
  const input = find('input'), submit = find('send'), details = find('details'), toggle = find('status-btn');
  const sample = find('msg').cloneNode(true);
  let waiting = false, replyTimer;
  function append(author, text) {
    const message = sample.cloneNode(true);
    const name = find('name',message), stamp = find('time',message);
    name.textContent = name.title = author;
    stamp.textContent = 'just now'; stamp.dateTime = new Date().toISOString();
    const avatar = find('avatar',message);
    if (author==='Atlas') avatar.replaceWith(find('avatar',list.children[1]).cloneNode(true));
    else {
      const initials = document.createElement('span');
      initials.dataset.part='ui-ctc__avatar'; initials.className=avatar.className;
      initials.setAttribute('aria-hidden','true'); initials.textContent='SM'; avatar.replaceWith(initials);
    }
    find('text',message).textContent=text;
    list.append(message);
    find('count').textContent = list.querySelectorAll(part('msg')).length+' messages';
    list.scrollTop = list.scrollHeight;
  }
  function sync() { submit.disabled=waiting || !input.value.trim(); }
  input.addEventListener('input',sync);
  toggle.addEventListener('click',()=>{
    const open=toggle.getAttribute('aria-expanded')!=='true';
    toggle.setAttribute('aria-expanded',String(open)); details.inert=!open;
    list.style.height=''; wrap.style.height='auto';
  });
  form.addEventListener('submit', event=>{
    event.preventDefault();
    const text=input.value.trim(); if(!text || waiting) return;
    list.style.height=list.clientHeight+'px'; wrap.style.height='auto';
    input.value=''; append('Sofia Marin',text);
    if (/@atlas\b/i.test(text)) {
      waiting=true;
      const thinking=document.createElement('p');
      thinking.textContent='Thinking…'; thinking.setAttribute('role','status'); list.append(thinking);
      list.scrollTop=list.scrollHeight;
      replyTimer=setTimeout(()=>{
        thinking.remove(); append('Atlas','Done – I also updated the meta description.'); waiting=false; sync();
      },1200);
    }
    sync();
  });
  sync();
  return ()=>clearTimeout(replyTimer);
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
