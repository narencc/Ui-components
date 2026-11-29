function installDemo(root) {
  const part=k=>'[data-part~="ui-edc__'+k+'"]';
  const get=(k,within=root)=>within.querySelector(part(k));
  const theme=document.documentElement.classList.contains('dark')?'dark':'light';
  const sample=(n,k)=>get(k,document.getElementById('active'+n+'-'+theme).content).cloneNode(true);
  const draft=get('draft'), outer=draft.parentElement, paragraph=get('text'), recipient=get('recipient');
  const file=get('file'), attach=sample(1,'attach'), menu=sample(0,'menu'), badge=get('badge'), actions=get('buttons');
  const tones=[...get('tones').querySelectorAll('button')].filter(b=>b!==get('edit-btn'));
  const originals=tones.map((_,i)=>sample(i+2,'text').firstChild.textContent.trimEnd());
  const link=paragraph.querySelector('a').cloneNode(true);
  let person=get('name').textContent, tone=0, edited=null, editor, receipt, phase='draft', timer;
  function body(){
    return edited??originals[tone].replaceAll('Jonas Weber',person).replace(/\bJonas\b/g,person.split(' ')[0]);
  }
  function display(){
    paragraph.replaceChildren(document.createTextNode(body()+' '),link);
    tones.forEach((b,i)=>b.setAttribute('aria-pressed',String(edited===null&&i===tone)));
  }
  function closeMenu(){menu.remove();recipient.setAttribute('aria-expanded','false')}
  function endEdit(){
    if(!editor)return;
    const field=editor;editor=null;field.onblur=null;
    edited=field.value;field.replaceWith(paragraph);
    get('edit-btn').setAttribute('aria-pressed','false');display();
  }
  function edit(){
    if(editor||phase!=='draft')return;
    closeMenu();editor=document.createElement('textarea');editor.setAttribute('aria-label','Email text');
    editor.value=body();paragraph.replaceWith(editor);get('edit-btn').setAttribute('aria-pressed','true');
    function fit(){editor.style.height='auto';editor.style.height=editor.scrollHeight+'px'}
    editor.oninput=()=>{edited=editor.value;fit()};
    editor.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();endEdit();get('edit-btn').focus();return}if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}};
    editor.onblur=endEdit;editor.focus();fit();
  }
  function finish(sent){
    phase=sent?'sent':'discarded';badge.textContent=sent?'Sent':'Discarded';
    const attached=file.isConnected;draft.remove();receipt=document.createElement('div');receipt.dataset.emailReceipt='';
    receipt.append(sent?'Sent to '+person+(attached?' with '+get('file-name',file).textContent:''):'Draft discarded');
    const undo=document.createElement('button');undo.type='button';undo.textContent='Undo';receipt.append(undo);outer.append(receipt);
    actions.hidden=true;
    undo.onclick=()=>{phase='draft';receipt.replaceWith(draft);actions.hidden=false;get('primary').disabled=false;get('secondary').disabled=false;
      get('primary').textContent='Send email';badge.textContent='Ready for review';};
    undo.focus({preventScroll:true});
  }
  function send(){
    if(phase!=='draft')return;closeMenu();endEdit();phase='sending';get('primary').disabled=get('secondary').disabled=true;
    get('primary').textContent='Sending';timer=setTimeout(()=>finish(true),900);
  }
  function outside(e){if(!get('to')?.contains(e.target))closeMenu()}
  document.addEventListener('pointerdown',outside);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.isConnected){closeMenu();recipient.focus()}});
  recipient.onclick=()=>{
    if(menu.isConnected){closeMenu();return}
    get('to').append(menu);recipient.setAttribute('aria-expanded','true');
    menu.querySelectorAll('button').forEach(option=>option.setAttribute('aria-selected',String(get('menu-text',option).firstChild.textContent===person)));
  };
  menu.onclick=e=>{
    const option=e.target.closest('[role=option]');if(!option)return;
    const text=get('menu-text',option),name=text.firstChild.textContent,email=text.querySelector('small').textContent;
    if(edited!==null)edited=edited.replaceAll(person,name).replaceAll(person.split(' ')[0],name.split(' ')[0]);
    person=name;get('name',recipient).textContent=name;get('email',recipient).textContent=email;recipient.ariaLabel=name+' <'+email+'>';closeMenu();display();recipient.focus();
  };
  file.querySelector('button').onclick=()=>file.replaceWith(attach);attach.onclick=()=>attach.replaceWith(file);
  tones.forEach((b,i)=>b.onclick=()=>{endEdit();tone=i;edited=null;display()});
  paragraph.onclick=e=>{if(!e.target.closest('a'))edit()};get('edit-btn').onclick=edit;
  get('secondary').onclick=()=>{closeMenu();endEdit();finish(false)};get('primary').onclick=send;
  return ()=>{clearTimeout(timer);document.removeEventListener('pointerdown',outside)};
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
