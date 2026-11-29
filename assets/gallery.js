(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const references = window.REFERENCE_COMPONENTS;
  let current, theme = 'light', sourceRequest = 0;
  let noticeTimer;
  try { theme = localStorage.getItem('ui-components-theme') || 'light'; } catch {}
  const requestedTheme = new URLSearchParams(location.search).get('theme');
  if (['dark','light'].includes(requestedTheme)) theme = requestedTheme;
  function announce(message) { $('announcement').textContent = message; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => $('announcement').textContent = '', 2400); }
  function setTheme() {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    $('theme').setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
    $('theme').setAttribute('aria-pressed', String(theme === 'dark'));
    try { localStorage.setItem('ui-components-theme', theme); } catch {}
  }
  function navigation() {
    const query = $('search').value.trim().toLowerCase();
    const list = references.filter(item => `${item.title} ${item.aliases} ${item.group} ${item.description}`.toLowerCase().includes(query));
    const groups = new Map();
    for (const item of list) { if (!groups.has(item.group)) groups.set(item.group, []); groups.get(item.group).push(item); }
    $('navigation').replaceChildren();
    const order = ['Primitives','Inputs & forms','Overlays & menus','Navigation & layout','Data display','Feedback & loading','AI & agents','Marketing & illustration'];
    for (const [name, items] of [...groups].sort((a,b) => order.indexOf(a[0])-order.indexOf(b[0]))) {
      const heading = document.createElement('h2'); heading.textContent = name; $('navigation').append(heading);
      for (const item of items.sort((a,b) => a.title.localeCompare(b.title))) {
        const link = document.createElement('a'); link.href = '#' + item.slug; link.textContent = item.title;
        if (item.slug === current?.slug) link.setAttribute('aria-current', 'page');
        $('navigation').append(link);
      }
    }
    $('empty-search').hidden = list.length > 0;
  }
  function preview(replay = false) {
    const url = `previews/${current.slug}.html?theme=${theme}${replay ? '&play=1' : ''}`;
    $('preview').style.height = current.previewHeight ? current.previewHeight+'px' : '';
    $('preview').src = url; $('preview').title = `${current.title} live preview`;
    $('download').href = url; $('download').download = current.slug + '.html';
  }
  async function getSource(type) {
    const path = `previews/${current.slug}.${type}`;
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Cannot load ${path} (${response.status})`);
    let text = await response.text();
    if (type === 'html') text = text.replace('data-theme="light"', 'data-theme="'+theme+'"');
    return {text, path};
  }
  async function showSource() {
    const request = ++sourceRequest; $('source-code').textContent = 'Loading source…';
    try {
      const {text, path} = await getSource($('source-type').value);
      if (request !== sourceRequest) return;
      $('source-code').textContent = text.trim() || '// This component uses HTML and CSS only.';
      $('source-path').textContent = path;
    } catch (error) {
      if (request === sourceRequest) $('source-code').textContent = location.protocol === 'file:' ? 'To view and copy source, serve this folder:\n\npython3 -m http.server 8000\n\nThen open http://localhost:8000' : error.message;
    }
  }
  function setTab(code) {
    $('code-panel').hidden = !code; $('preview-panel').hidden = code;
    for (const [id, selected] of [['code-tab', code], ['preview-tab', !code]]) { $(id).setAttribute('aria-selected', String(selected)); $(id).tabIndex = selected ? 0 : -1; }
    if (code) showSource();
  }
  async function select() {
    const slug = decodeURIComponent(location.hash.slice(1));
    const item = references.find(item => item.slug === (slug === 'ad-tree' ? 'agent-crew' : slug)) || references.find(item => item.slug === 'agent-crew');
    current = item; navigation();
    $('title').textContent = item.title; document.title = `${item.title} · UI Components`;
    $('description').textContent = item.description; $('crumb').textContent = item.group;
    $('reference-link').href = 'https://www.affectui.com/components/'+item.slug;
    $('position').textContent = references.length+' components';
    $('sidebar').classList.remove('open'); $('menu').setAttribute('aria-expanded','false');
    setTab(false); preview();
    const instructions = {
      'agent-crew':'Select an agent to inspect its work or select the project name to switch crews.',
      'agent-finder':'Double-click a folder to open it. Select a file and press Space for Quick Look.',
      'agent-plan':'Add a step with Enter. Double-click a step to rename it, or use Alt and the arrow keys to move it.',
      'data-table':'Double-click a cell to edit it. Drag to select a range, then copy or paste tab-separated values.',
      'agent-queue':'Change the worker count or pause the queue to inspect waiting and running jobs.',
      'flow-builder':'Use a plus on a connector to insert a step, then choose Run test.',
      'petri-net':'Pause the run and select a transition. Fire becomes available when its inputs hold tokens.',
      'scheduled-runs':'Drag a movable run into a session. With the keyboard, pick it up with Space, move with the arrows and drop with Enter.'
    };
    $('notes').textContent = instructions[item.slug] || 'Reset demo restores the opening view.';
  }
  $('search').addEventListener('input', navigation);
  $('preview-tab').addEventListener('click', () => setTab(false)); $('code-tab').addEventListener('click', () => setTab(true));
  for (const id of ['preview-tab','code-tab']) $(id).addEventListener('keydown', event => {
    if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); const code = event.key === 'End' || (event.key !== 'Home' && id === 'preview-tab'); setTab(code); $(code ? 'code-tab' : 'preview-tab').focus(); }
  });
  $('source-type').addEventListener('change', showSource);
  $('replay').addEventListener('click', () => { preview(true); announce('Demo reset'); });
  $('theme').addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; setTheme(); preview(); if (!$('code-panel').hidden) showSource(); });
  document.querySelectorAll('[data-width]').forEach(button => button.addEventListener('click', () => {
    document.querySelector('.preview-stage').toggleAttribute('data-mobile', button.dataset.width === '390');
    document.querySelectorAll('[data-width]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    $('frame-size').textContent = button.dataset.width === '390' ? '390 px' : 'Responsive';
  }));
  $('copy').addEventListener('click', async () => {
    try {
      const {text} = await getSource($('code-panel').hidden ? 'html' : $('source-type').value);
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement('textarea'); field.value = text; field.style.cssText = 'position:fixed;opacity:0'; document.body.append(field); field.select();
        const copied = document.execCommand('copy'); field.remove(); if (!copied) throw new Error('Clipboard unavailable');
      }
      announce('Source copied');
    } catch { setTab(true); announce('Copy unavailable. Select the source text or download the HTML.'); }
  });
  $('download').addEventListener('click', async event => {
    if (location.protocol === 'file:') return;
    event.preventDefault();
    try {
      const {text} = await getSource('html'); const url = URL.createObjectURL(new Blob([text], {type:'text/html'}));
      const link = document.createElement('a'); link.href = url; link.download = `${current.slug}.html`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { announce('Download failed. Please try again.'); }
  });
  $('close-menu').addEventListener('click', () => { $('sidebar').classList.remove('open'); $('menu').setAttribute('aria-expanded','false'); $('menu').focus(); });
  $('menu').addEventListener('click', () => { const open = $('sidebar').classList.toggle('open'); $('menu').setAttribute('aria-expanded', String(open)); });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) && !event.target.isContentEditable) {
      event.preventDefault(); if (matchMedia('(max-width:760px)').matches) { $('sidebar').classList.add('open'); $('menu').setAttribute('aria-expanded','true'); } $('search').focus();
    }
    if (event.key === 'Escape') { $('sidebar').classList.remove('open'); $('menu').setAttribute('aria-expanded','false'); }
  });
  window.addEventListener('hashchange', select);
  setTheme(); select();
})();
