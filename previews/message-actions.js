function installDemo(root) {
  const part = name => root.querySelector('[data-part~="ui-mac__' + name + '"]');
  const buttons = ['copy','regenerate','up','down','speak'].map(name => part('btn--' + name));
  const [copy, regenerate, up, down, speak] = buttons;
  const [feedback, details] = root.querySelectorAll('[data-part~="ui-mac__fold"]');
  const chips = [...root.querySelectorAll('[data-part~="ui-mac__chip"]')];
  const [previous, next] = root.querySelectorAll('[data-part~="ui-mac__step"]');
  const answer = root.querySelector('[data-part~="mac-demo__answer"] [data-part~="ui-mac__swap-item"]');
  const messages = [answer.textContent, 'Shared workspaces arrive in 2.4, sync is twice as fast, and exports on Windows work again.',
    'In short: teams can now share a workspace, syncing takes half as long and Windows exports are fixed.'];
  const timers = new Map();
  let version = 0, count = 1, reason, sent = false;
  function later(name, delay, fn) {
    clearTimeout(timers.get(name));
    timers.set(name, setTimeout(fn, delay));
  }
  function reveal(el, on) {
    el.inert = !on;
    el.toggleAttribute('data-open', on);
  }
  function label(button, name, tip) {
    button.ariaLabel = name;
    const tooltip = button.parentElement.querySelector('[data-part~="ui-mac__tip"] [data-part~="ui-mac__swap-item"]');
    if (tooltip) tooltip.textContent = tip || name;
  }
  function setVersion(index) {
    version = index;
    answer.textContent = messages[index];
    const nums = part('count').querySelectorAll('[data-part~="ui-mac__swap-item"]');
    nums[0].textContent = index + 1;
    nums[1].textContent = count;
    part('count').ariaLabel = 'Version ' + (index + 1) + ' of ' + count;
    previous.disabled = index === 0;
    next.disabled = index === count - 1;
    reveal(part('versions'), count > 1);
  }
  function openFeedback(on) {
    reveal(feedback, on);
    down.ariaExpanded = String(on);
    if (on) {
      reason = null;
      sent = false;
      clearTimeout(timers.get('sent'));
      part('input').value = '';
      for (const chip of chips) {chip.disabled = false; chip.ariaPressed = 'false';}
      reveal(details, false);
      part('send').disabled = true;
      part('send').textContent = 'Send';
    }
  }
  label(copy,'Copy message','Copy');
  copy.removeAttribute('data-done');
  copy.onclick = async () => {
    try {await navigator.clipboard.writeText(answer.textContent);} catch {return;}
    label(copy,'Copied'); copy.dataset.done = '';
    later('copy',1600,()=>{label(copy,'Copy message','Copy'); copy.removeAttribute('data-done');});
  };
  regenerate.onclick = () => {
    regenerate.setAttribute('aria-busy','true');
    part('sr').textContent = 'Regenerating';
    later('generate',850,()=>{
      count = Math.min(count + 1,messages.length);
      setVersion(count - 1);
      regenerate.removeAttribute('aria-busy');
    });
  };
  previous.onclick = () => setVersion(version - 1);
  next.onclick = () => setVersion(version + 1);
  up.onclick = () => {up.ariaPressed = String(up.ariaPressed !== 'true'); down.ariaPressed = 'false'; openFeedback(false);};
  down.onclick = () => {down.ariaPressed = String(down.ariaPressed !== 'true'); up.ariaPressed = 'false'; openFeedback(down.ariaPressed === 'true');};
  part('close').onclick = () => {openFeedback(false); down.focus();};
  feedback.onkeydown = e => {if(e.key === 'Escape'){e.preventDefault(); part('close').click();}};
  for (const chip of chips) chip.onclick = () => {
    reason = chip.title;
    for (const item of chips) item.ariaPressed = String(item === chip);
    reveal(details, reason === 'Other');
    part('send').disabled = false;
    if(reason === 'Other') part('input').focus();
  };
  part('send').onclick = () => {
    if (!reason || sent) return;
    sent = true;
    for (const chip of chips) chip.disabled = true;
    reveal(details, false);
    part('send').textContent = 'Thanks!';
    part('send').disabled = true;
    part('sr').textContent = 'Thanks for the feedback';
    later('sent',1500,()=>openFeedback(false));
  };
  function speaking(on) {speak.ariaPressed = String(on); label(speak,on ? 'Stop reading' : 'Read aloud',on ? 'Stop' : 'Read aloud');}
  speak.onclick = () => {
    const on = speak.ariaPressed !== 'true';
    speaking(on);
    later('speak',Math.max(2600,answer.textContent.trim().split(/\s+/).length * 380),()=>speaking(false));
  };
  setVersion(0);
  openFeedback(false);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    later('demo',1700,()=>{down.click(); later('demo',3100,()=>down.click());});
    for (const event of ['pointerdown','keydown']) root.addEventListener(event,()=>clearTimeout(timers.get('demo')));
  }
  return () => timers.forEach(clearTimeout);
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
