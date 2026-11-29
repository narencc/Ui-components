  // Each field owns its selection and opens its list against its own box.
  const menus = previewPopups(stage, theme);
  const time = Boolean(stage.querySelector(menus.part('ui-tpkc__input')));
  const prefix = time ? 'ui-tpkc__' : 'ui-selc__';
  const part = name => menus.part(prefix + name);
  const fields = () => [...stage.querySelectorAll(part(time ? 'input' : 'trigger'))];
  let current;
  const searches = new WeakMap();
  function minutes(value) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  }
  function optionLabel(option) {
    return option.querySelector(part(time ? 'time' : 'option-label')).textContent;
  }
  function highlight(option) {
    if (!option) return;
    const list = menus.panel;
    list.querySelector('[data-active]')?.removeAttribute('data-active');
    option.dataset.active = 'true';
    current.setAttribute('aria-activedescendant', option.id);
    const glow = list.querySelector(part('glow'));
    if (glow) {
      glow.style.transform = 'translateY(' + option.offsetTop + 'px)';
      glow.style.height = option.offsetHeight + 'px';
    }
    const row = option.getBoundingClientRect(), box = list.getBoundingClientRect();
    if (row.top < box.top) list.scrollTop += row.top - box.top;
    else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom;
  }
  function openField(field) {
    current = field;
    const index = fields().indexOf(field);
    const anchor = time ? field.closest(part('box')) : field;
    const list = menus.sample('active' + (time ? 0 : index), part('list'));
    if (!list) return;
    if (time) {
      const sample = list.querySelector('[role=option]');
      list.replaceChildren();
      const step = index ? 30 : 15, start = index ? minutes(fields()[0].value) : 0;
      for (let m = start; m < 1440; m += step) {
        const row = sample.cloneNode(true);
        row.querySelector(part('time')).textContent = [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2,'0')).join(':');
        list.append(row);
      }
    }
    const value = time ? field.value : field.querySelector(part('value')).textContent;
    list.id = field.getAttribute('aria-controls');
    list.setAttribute('aria-labelledby', field.getAttribute('aria-labelledby') || field.id);
    for (const [i,row] of [...list.children].entries()) {
      if (!row.matches('[role=option]')) continue;
      row.id = list.id + '-option-' + i;
      row.dataset.index = i;
      row.removeAttribute('data-active');
      row.setAttribute('aria-selected', String(optionLabel(row) === value));
      const check = row.querySelector(part('check'));
      if (check) check.style.visibility = optionLabel(row) === value ? 'visible' : 'hidden';
    }
    list.style.width = anchor.getBoundingClientRect().width + 'px';
    menus.open(list, field, {measure:anchor, maxHeight:time ? 264 : 288});
    highlight(list.querySelector('[aria-selected=true]') || list.querySelector('[role=option]'));
  }
  function choose(row) {
    if (row.getAttribute('aria-disabled') === 'true') return;
    const label = optionLabel(row);
    if (time) current.value = label;
    else {
      const value = current.querySelector(part('value'));
      value.textContent = value.title = label;
      const icon = current.querySelector(part('icon')), next = row.querySelector(part('icon'));
      if (icon && next) icon.replaceChildren(...next.cloneNode(true).childNodes);
    }
    current.dispatchEvent(new Event('change', {bubbles:true}));
    menus.close(undefined, true);
    current.removeAttribute('aria-activedescendant');
  }
  stage.addEventListener('click', event => {
    const row = event.target.closest('[role=option]');
    if (row && menus.panel?.contains(row)) { choose(row); return; }
    const anchor = event.target.closest(part(time ? 'box' : 'trigger'));
    if (!anchor) return;
    const field = time ? anchor.querySelector('input') : anchor;
    if (menus.anchor === field) menus.close(); else openField(field);
  });
  function typeahead(field, key) {
    const now = performance.now(), previous = searches.get(field);
    const text = previous && now - previous.at < 700 ? previous.text + key : key;
    searches.set(field, {text, at:now});
    const list = menus.panel || menus.sample('active' + fields().indexOf(field), part('list'));
    const rows = [...list.querySelectorAll('[role=option]')];
    const from = menus.panel ? rows.findIndex(row => row.hasAttribute('data-active')) :
      rows.findIndex(row => optionLabel(row) === field.querySelector(part('value')).textContent);
    const start = Math.max(0, from + (text.length === 1 ? 1 : 0));
    const match = rows.slice(start).concat(rows.slice(0,start)).find(row =>
      row.getAttribute('aria-disabled') !== 'true' && optionLabel(row).toLowerCase().startsWith(text.toLowerCase()));
    if (!match) return;
    if (menus.panel) highlight(match);
    else {current = field; choose(match);}
  }
  stage.addEventListener('pointermove', event => {
    if (time || event.pointerType !== 'mouse') return;
    const row = event.target.closest('[role=option]');
    if (row && menus.panel?.contains(row) && row.getAttribute('aria-disabled') !== 'true') highlight(row);
  });
  stage.addEventListener('keydown', event => {
    if (!fields().includes(event.target)) return;
    if (event.key === 'Tab') { menus.close(); return; }
    if (!time && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.length === 1) {
      const recent = searches.get(event.target);
      if (event.key !== ' ' || (menus.panel && recent && performance.now() - recent.at < 700)) {
        event.preventDefault(); typeahead(event.target,event.key); return;
      }
    }
    const key = time ? event.key : ({' ':'Enter', PageUp:'Home', PageDown:'End'}[event.key] || event.key);
    if (!['ArrowDown','ArrowUp','Enter','Home','End'].includes(key)) return;
    if (!time && !menus.panel && (key === 'Home' || key === 'End')) return;
    event.preventDefault();
    if (!menus.panel) { openField(event.target); return; }
    const rows = [...menus.panel.querySelectorAll('[role=option]:not([aria-disabled=true])')];
    const index = rows.findIndex(row => row.hasAttribute('data-active'));
    if (key === 'Enter') { if (rows[index]) choose(rows[index]); return; }
    highlight(rows[key === 'Home' ? 0 : key === 'End' ? rows.length - 1 :
      Math.max(0, Math.min(rows.length - 1, index + (key === 'ArrowDown' ? 1 : -1)))]);
  });
