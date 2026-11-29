function installNative(api) {
  const {one, enter} = componentParts(api, 'ui-apc');
  let timer, busy;
  function resolve(allow) {
    if (busy) return;
    busy = true;
    const pending = one('pending'), host = pending.parentElement, title = one('title').textContent;
    const always = allow && pending.querySelector('input').checked;
    const status = allow ? 'Approved' : 'Denied';
    pending.inert = true;
    const approve = one('approve');
    if (allow) {
      one('kbd', approve)?.remove();
      api.insert(api.model.native.templates.spinner, approve);
    }
    timer = setTimeout(() => {
      pending.remove();
      api.setAttributes(host, {'data-status':status.toLowerCase(), 'aria-describedby':null});
      const row = api.insert(api.model.native.templates[allow ? 'approved' : 'denied'], host);
      if (always) one('row-status').firstChild.textContent += ' · Always';
      host.setAttribute('aria-labelledby', one('row-title').id);
      one('sr').textContent = status+': '+title;
      const replay = document.createElement('button');
      replay.type = 'button'; replay.dataset.replay = ''; replay.textContent = 'Replay';
      replay.style.cssText='align-self:center;background:transparent;color:inherit;border:0;font:inherit;cursor:pointer;opacity:.65;font-size:12px';
      host.after(replay); enter(row); row.focus({preventScroll:true});
    }, allow ? 680 : 160);
  }
  return {
    mounted() { clearTimeout(timer); busy = false; },
    click(e) {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-replay')) api.reset();
      else if (b === one('approve') || b === one('deny')) resolve(b === one('approve'));
      return true;
    }
  };
}
