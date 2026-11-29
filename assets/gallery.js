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
  const bundle = JSON.parse($('gallery-data').textContent);
  $('gallery-data').remove();
  function documentUrl(text, type) {
    return URL.createObjectURL(new Blob([text], {type}));
  }
  for (const [path, text] of [['README.md', bundle.guide], ['LICENSE-components.txt', bundle.licenses]]) {
    const link = document.querySelector('a[href="' + path + '"]');
    link.href = documentUrl(text, 'text/plain;charset=utf-8');
    link.target = '_blank';
    link.rel = 'noopener';
  }
  let cachedSlug, cachedDocument, previewRequest = 0, downloadUrl;
  function loadDocument(slug) {
    if (slug !== cachedSlug) {
      cachedSlug = slug;
      const bytes = Uint8Array.from(atob(bundle.components[slug].data), char => char.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      cachedDocument = new Response(stream).text().then(html => html.replaceAll(bundle.fontMarker, () => bundle.font));
    }
    return cachedDocument;
  }
  async function getSource(type) {
    const slug = current.slug;
    const selectedTheme = theme;
    const html = await loadDocument(slug);
    const text = type === 'html'
      ? html.replace('data-theme="light"', 'data-theme="' + selectedTheme + '"')
      : html.slice(...bundle.components[slug][type]);
    return {text, path: 'previews/' + slug + '.' + type};
  }
  let previewObserver;
  const frame = $('preview');
  frame.addEventListener('load', () => {
    previewObserver?.disconnect();
    const doc = frame.contentDocument;
    const main = doc?.querySelector('main');
    if (!main) return;
    const floor = current.previewHeight || parseFloat(getComputedStyle(frame).height);
    // A stage with a 100vh minimum would otherwise keep its expanded height after folding.
    const stage = main.firstElementChild;
    main.style.minHeight = floor + 'px';
    if (stage && Math.abs(parseFloat(doc.defaultView.getComputedStyle(stage).minHeight) - frame.clientHeight) < 1) {
      const style = doc.createElement('style');
      style.textContent = 'main > [data-part~="stage__look"] { min-height: ' + floor + 'px; }';
      doc.head.append(style);
    }
    function fit() {
      if (!frame.clientWidth || frame.contentDocument !== doc) return;
      const height = Math.ceil(Math.max(floor, main.getBoundingClientRect().height, main.scrollHeight));
      if (frame.clientHeight !== height) frame.style.height = height + 'px';
    }
    previewObserver = new ResizeObserver(() => requestAnimationFrame(fit));
    previewObserver.observe(main);
    fit();
  });
  async function preview() {
    const request = ++previewRequest;
    const item = current;
    $('download').removeAttribute('href');
    try {
      const {text} = await getSource('html');
      if (request !== previewRequest) return;
      const frame = $('preview');
      frame.style.height = item.previewHeight ? item.previewHeight + 'px' : '';
      frame.title = item.title + ' live preview';
      frame.srcdoc = text;
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = documentUrl(text, 'text/html;charset=utf-8');
      $('download').href = downloadUrl;
      $('download').download = item.slug + '.html';
    } catch (error) {
      if (request === previewRequest) announce('Could not open ' + item.title + '. ' + error.message);
    }
  }
  async function showSource() {
    const request = ++sourceRequest; $('source-code').textContent = 'Loading source…';
    try {
      const {text, path} = await getSource($('source-type').value);
      if (request !== sourceRequest) return;
      $('source-code').textContent = text.trim() || '// This component uses HTML and CSS only.';
      $('source-path').textContent = path;
    } catch (error) {
      if (request === sourceRequest) $('source-code').textContent = error.message;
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
  $('replay').addEventListener('click', () => { preview(); announce('Demo reset'); });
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
