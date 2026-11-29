/* Vanilla control portions from the public Affect UI components.


Copyright (c) 2026 Florian Höller (adfects)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Icons marked "Hugeicons" are from Hugeicons Free (MIT, © Hugeicons, hugeicons.com).
*/
// Connect controls from the rendered examples to the kit's vanilla implementations.
function prepareInputs(stage, component) {
  for (const element of stage.querySelectorAll('[data-part]')) {
    for (const name of element.dataset.part.split(/\s+/)) {
      if (name.startsWith('ui-')) {
        element.classList.add(name.replace(/^(ui-[a-z]+)c(?=__|--|$)/, '$1'));
      }
    }
  }

  if (component === 'checkbox') {
    const all = stage.querySelector('input[data-indeterminate]');
    if (all) {
      const group = all.closest('.ui-chk').parentElement;
      const siblings = [...group.querySelectorAll('input[type=checkbox]')]
        .filter(input => input !== all && !input.disabled);
      const sync = () => {
        const checked = siblings.filter(input => input.checked).length;
        all.indeterminate = checked > 0 && checked < siblings.length;
        all.checked = checked === siblings.length;
        all.toggleAttribute('data-indeterminate', all.indeterminate);
      };
      if (siblings.length) {
        all.addEventListener('change', () => {
          siblings.forEach(input => { input.checked = all.checked; });
          sync();
        });
        siblings.forEach(input => input.addEventListener('change', sync));
        sync();
      } else {
        all.indeterminate = true;
      }
    }
  }

  if (component === 'number-input') {
    for (const group of stage.querySelectorAll('.ui-nmi')) {
      const field = group.querySelector('input[role=spinbutton]');
      if (!field) continue;
      for (const [attr, key] of [['aria-valuenow','value'], ['aria-valuemin','min'], ['aria-valuemax','max']]) {
        if (field.hasAttribute(attr)) group.dataset[key] = field.getAttribute(attr);
      }
      const label = field.getAttribute('aria-valuetext') || '';
      if (label.includes('tokens')) group.dataset.step = '1000';
      else if (label.includes('$')) {
        group.dataset.step = '5';
        group.dataset.format = JSON.stringify({minimumFractionDigits:2, maximumFractionDigits:2});
      } else if (field.inputMode === 'decimal') group.dataset.step = '0.1';
    }
  }

  if (component === 'toggle-group') {
    for (const group of stage.querySelectorAll('.ui-tgl')) {
      group.dataset.type = group.getAttribute('aria-labelledby')?.endsWith('-group') ? 'single' : 'multiple';
    }
  }

  if (component === 'resizable') {
    for (const group of stage.querySelectorAll('.ui-rsz')) {
      const panels = group.querySelectorAll(':scope > .ui-rsz__panel');
      const handle = group.querySelector(':scope > .ui-rsz__handle');
      if (!handle || panels.length !== 2) continue;
      const first = Number(handle.getAttribute('aria-valuenow'));
      const lo = Number(handle.getAttribute('aria-valuemin'));
      const hi = Number(handle.getAttribute('aria-valuemax'));
      Object.assign(panels[0].dataset, {minSize:lo, maxSize:hi, defaultSize:first});
      Object.assign(panels[1].dataset, {minSize:100-hi, maxSize:100-lo, defaultSize:100-first});
    }
  }

  if (component === 'otp-input') {
    const field = stage.querySelector('.ui-otp');
    if (field) field.dataset.resendIn = '30';
  }

  if (component === 'dropzone') {
    const input = stage.querySelector('input[type=file]');
    const area = stage.querySelector('.ui-dz__area');
    const list = stage.querySelector('.ui-dz__list');
    const title = stage.querySelector('.ui-dz__title');
    const footer = stage.querySelector('.ui-dz__foot-idle');
    if (input && area && list && title && footer) {
      const allowed = input.accept.split(',');
      const add = files => {
        let rejected = 0;
        for (const file of files) {
          if (file.size > 25 * 1024 * 1024 || !allowed.some(ext => file.name.toLowerCase().endsWith(ext))) {
            rejected++;
            continue;
          }
          const row = document.createElement('li');
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.textContent = '×';
          remove.setAttribute('aria-label', 'Remove ' + file.name);
          remove.onclick = () => { row.remove(); count(); };
          row.append(file.name, remove);
          list.append(row);
        }
        count();
        if (rejected) stage.querySelector('.ui-dz__live').textContent = 'Unsupported file type or file larger than 25 MB.';
        title.textContent = 'Drop files or browse';
        area.removeAttribute('data-dragging');
      };
      const count = () => {
        const n = list.children.length;
        footer.textContent = n ? n + (n === 1 ? ' file' : ' files') : 'No files yet';
      };
      area.onclick = () => input.click();
      input.onchange = () => { add(input.files); input.value = ''; };
      area.ondragover = event => {
        event.preventDefault();
        area.setAttribute('data-dragging', 'true');
        title.textContent = 'Release to upload';
      };
      area.ondragleave = () => { area.removeAttribute('data-dragging'); title.textContent = 'Drop files or browse'; };
      area.ondrop = event => { event.preventDefault(); add(event.dataTransfer.files); };
    }
  }

  if (component === 'button') {
    for (const control of stage.querySelectorAll('.ui-button')) {
      const label = control.textContent.trim();
      if (label === 'Save changes') control.dataset.demo = 'save';
      if (label === 'Upload file') control.dataset.feedback = 'upload';
      if (label === 'Copy link' || control.getAttribute('aria-label') === 'Copy') control.dataset.feedback = 'copy';
    }
  }
}

// The exported document contains only the local markup, styles, and preview states.
(() => {
  const settings = JSON.parse(document.getElementById('preview-settings').textContent);
  const stage = document.querySelector('main');
  const compact = matchMedia('(max-width:560px)');
  const theme = new URLSearchParams(location.search).get('theme') || document.documentElement.dataset.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  let state = 'base';
  let running = true;
  const controls = 'button:not(:disabled),[role=button],[role=treeitem],[role=tab],[role=radio],[role=option],summary,[role=switch],[role=checkbox],input[type=checkbox],input[type=radio]';
  function show(next) {
    const prefix = next === 'base' && compact.matches ? 'mobile' : next;
    const template = document.getElementById(prefix+'-'+theme) || document.getElementById(next+'-'+theme);
    if (!template) return;
    stage.replaceChildren(template.content.cloneNode(true));
    state = next;
    prepareInputs(stage,"resizable");
(function(root){

const EPS = 0.01;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, fallback) => (v == null || v === "" || isNaN(+v) ? fallback : +v);

/**
 * Moves the handle after pane `at` by `delta` % (positive: toward the end). The pane on the side it moves away from
 * grows up to its max; the panes on the other side give way in turn, each down to its min – the one next to the
 * handle snaps shut when it is collapsible and pushed past half its min. A folded pane opens straight to its min once
 * it is pulled past half of it (by the keyboard at once).
 */
function shift(start, cfg, at, delta, keyboard = false) {
  const next = start.slice();
  if (Math.abs(delta) < EPS) return next;
  const grow = delta > 0 ? at : at + 1;
  const order = [];
  if (delta > 0) for (let i = at + 1; i < start.length; i++) order.push(i);
  else for (let i = at; i >= 0; i--) order.push(i);
  const g = cfg[grow];
  let want = Math.abs(delta);
  const opening = g.collapsible && start[grow] <= g.collapsed + EPS && g.min > g.collapsed;
  if (opening) {
    if (!keyboard && want < (g.min - g.collapsed) / 2) return next;
    want = Math.max(want, g.min - g.collapsed);
  }
  want = Math.min(want, g.max - start[grow]);
  if (want <= EPS) return next;
  let taken = 0;
  for (const i of order) {
    const c = cfg[i];
    const need = want - taken;
    if (need <= EPS) break;
    const room = Math.max(0, start[i] - c.min);
    const open = !(c.collapsible && start[i] <= c.collapsed + EPS);
    // Next to the handle and pushed well past its min: it folds and hands over all of its room at once
    if (i === order[0] && c.collapsible && open && need > room + (c.min - c.collapsed) / 2 && start[grow] + (start[i] - c.collapsed) <= g.max + EPS) {
      taken += start[i] - c.collapsed;
      next[i] = c.collapsed;
      break;
    }
    if (!open) continue;
    const take = Math.min(room, need);
    next[i] = start[i] - take;
    taken += take;
  }
  // A folded pane opens to at least its min, or not at all
  if (opening && taken < g.min - g.collapsed - EPS) return start.slice();
  next[grow] = start[grow] + taken;
  return next;
}

function init(group) {
  const horizontal = group.dataset.direction !== "vertical";
  const step = num(group.dataset.keyboardStep, 5);
  // Only the group's own panes and handles, not those of a group inside
  const panes = [...group.children].filter((c) => c.classList.contains("ui-rsz__panel"));
  const handles = [...group.children].filter((c) => c.classList.contains("ui-rsz__handle"));
  const cfg = panes.map((p) => {
    const min = clamp(num(p.dataset.minSize, 0), 0, 100);
    return {
      min,
      max: clamp(num(p.dataset.maxSize, 100), min, 100),
      collapsible: p.hasAttribute("data-collapsible"),
      collapsed: clamp(num(p.dataset.collapsedSize, 0), 0, min),
      initial: p.dataset.defaultSize != null ? num(p.dataset.defaultSize, undefined) : undefined,
    };
  });

  // Every pane gets a size: its data-default-size, or a share of what is left; then all of them add up to 100
  const given = cfg.reduce((s, c) => s + (c.initial ?? 0), 0);
  const unknown = cfg.filter((c) => c.initial == null).length;
  const share = unknown ? Math.max(0, 100 - given) / unknown : 0;
  let sizes = cfg.map((c) => c.initial ?? share);
  const total = sizes.reduce((a, b) => a + b, 0) || 1;
  sizes = sizes.map((s) => (s * 100) / total);

  let snapTimer = 0;
  const paneIndexBefore = (handle) => {
    let n = handle.previousElementSibling;
    while (n && !panes.includes(n)) n = n.previousElementSibling;
    return panes.indexOf(n);
  };

  function apply() {
    panes.forEach((p, i) => {
      const c = cfg[i];
      const folded = c.collapsible && sizes[i] <= c.collapsed + EPS;
      p.style.flex = `${sizes[i]} 1 0px`;
      p.toggleAttribute("data-collapsed", folded);
      // Folded all the way: out of the Tab order and away from screen readers too
      p.inert = folded && sizes[i] <= EPS;
    });
    handles.forEach((h) => {
      const at = paneIndexBefore(h);
      if (at < 0) return;
      const c = cfg[at];
      h.setAttribute("aria-controls", panes[at].id);
      h.setAttribute("aria-valuenow", String(Math.round(sizes[at])));
      h.setAttribute("aria-valuemin", String(Math.round(c.collapsible ? c.collapsed : c.min)));
      h.setAttribute("aria-valuemax", String(Math.round(c.max)));
    });
  }

  /** Changes the sizes around a handle – keys, Enter and double-click glide; a drag follows the pointer exactly */
  function resize(handle, change, animate) {
    const at = paneIndexBefore(handle);
    if (at < 0 || at >= panes.length - 1) return;
    const next = change(sizes.slice(), cfg, at);
    if (!next || next.every((s, i) => Math.abs(s - sizes[i]) < EPS)) return;
    if (animate) {
      group.setAttribute("data-snap", "");
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => group.removeAttribute("data-snap"), 240);
    }
    sizes = next;
    apply();
    group.dispatchEvent(new CustomEvent("layout", { bubbles: true, detail: { sizes: sizes.map((s) => Math.round(s * 100) / 100) } }));
  }

  handles.forEach((handle) => {
    let start = null;
    const restore = {}; // sizes to come back to after Enter folded a pane, by pane index
    const rtl = () => horizontal && getComputedStyle(handle).direction === "rtl";

    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.focus({ preventScroll: true });
      // The panes' own pixels (without the handles), corrected for a zoomed or scaled card
      const rect = group.getBoundingClientRect();
      const scale = horizontal ? rect.width / (group.offsetWidth || 1) : rect.height / (group.offsetHeight || 1);
      const px = panes.reduce((s, p) => s + (horizontal ? p.offsetWidth : p.offsetHeight), 0) * (scale || 1);
      start = { pos: horizontal ? e.clientX : e.clientY, px: Math.max(1, px), sizes: sizes.slice(), sign: rtl() ? -1 : 1 };
      handle.setPointerCapture(e.pointerId);
      handle.setAttribute("data-dragging", "");
      group.setAttribute("data-resizing", "");
    });
    handle.addEventListener("pointermove", (e) => {
      if (!start) return;
      const delta = (((horizontal ? e.clientX : e.clientY) - start.pos) / start.px) * 100 * start.sign;
      resize(handle, (_, c, at) => shift(start.sizes, c, at, delta));
    });
    const up = () => {
      if (!start) return;
      start = null;
      handle.removeAttribute("data-dragging");
      group.removeAttribute("data-resizing");
    };
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
    handle.addEventListener("lostpointercapture", up);

    /** Folds the collapsible pane next to it, or brings it back to where it was */
    const toggle = () =>
      resize(
        handle,
        (s, c, at) => {
          // The pane before the handle first, else the one after it
          const side = c[at].collapsible ? at : c[at + 1].collapsible ? at + 1 : -1;
          if (side < 0) return null;
          const p = c[side];
          const sign = side === at ? 1 : -1;
          if (s[side] <= p.collapsed + EPS) {
            const back = clamp(restore[side] ?? p.initial ?? p.min, p.min, p.max);
            return shift(s, c, at, (back - s[side]) * sign, true);
          }
          restore[side] = s[side];
          return shift(s, c, at, (p.collapsed - s[side]) * sign);
        },
        true,
      );

    handle.addEventListener("keydown", (e) => {
      const by = step * (e.shiftKey ? 2 : 1);
      const back = horizontal ? (rtl() ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
      const fwd = horizontal ? (rtl() ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
      if (e.key === back || e.key === fwd) {
        e.preventDefault();
        resize(handle, (s, c, at) => shift(s, c, at, e.key === fwd ? by : -by, true), true);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        resize(handle, (s, c, at) => shift(s, c, at, (e.key === "Home" ? c[at].min : c[at].max) - s[at], true), true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        toggle();
      }
    });

    // Back to where it started: the pane before it at its default size
    handle.addEventListener("dblclick", () =>
      resize(handle, (s, c, at) => (c[at].initial == null ? null : shift(s, c, at, c[at].initial - s[at], true)), true),
    );
  });

  apply();
}

root.querySelectorAll(".ui-rsz").forEach(init);

})(stage.firstElementChild);

  }
  function label(control) {
    return (control.getAttribute('aria-label') || control.title || control.innerText || '').trim().slice(0,160);
  }
  function activate(event) {
    const target=event.target.closest(controls);
    if (!target) return;
    running=false;
    const key=label(target),index=[...stage.querySelectorAll(controls)].indexOf(target);
    const match=settings.actions.find(a=>a.label===key&&a.index===index)||settings.actions.find(a=>a.label===key);
    if(match && match.view!==state)show(match.view);
    else if(state!=='base')show('base');
    else return;
    const replacement=[...stage.querySelectorAll(controls)].find(n=>label(n)===key);
    replacement?.focus({preventScroll:true});
  }
  
  if (settings.actions.some(action => action.hover)) {
    const selector = '[data-part~="hvc-demo__link"]';
    const cardSelector = '[data-part="ui-hvcc"]';
    let closeTimer;
    function closeCard() {
      const card = stage.querySelector(cardSelector);
      if (card) card.style.display = 'none';
    }
    function hover(event) {
      const link = event.target.closest(selector);
      clearTimeout(closeTimer);
      if (!link) {
        if (!event.target.closest(cardSelector)) closeTimer = setTimeout(closeCard, 120);
        return;
      }
      const index = [...stage.querySelectorAll(selector)].indexOf(link);
      const target = settings.actions.find(action => action.hover && action.index === index);
      if (!target) return;
      running = false;
      if (state !== target.view) show(target.view);
      const anchor = stage.querySelectorAll(selector)[index];
      const card = stage.querySelector(cardSelector);
      if (!card || !anchor) return;
      card.style.display = 'block';
      const rect = anchor.getBoundingClientRect();
      Object.assign(card.style, {
        position:'fixed', zIndex:'3', margin:'0', right:'auto', bottom:'auto',
        top: (rect.bottom + 8 + card.offsetHeight <= innerHeight ? rect.bottom + 8 : Math.max(4, rect.top - card.offsetHeight - 8)) + 'px',
        left: Math.max(4, Math.min(rect.left, innerWidth - card.offsetWidth - 4)) + 'px'
      });
      if (event.type === 'focusin' && document.activeElement !== anchor) anchor.focus();
    }
    stage.addEventListener('pointerover', hover);
    stage.addEventListener('focusin', hover);
    stage.addEventListener('pointerleave', closeCard);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') requestAnimationFrame(closeCard);
    });
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state!=='base')show('base')});
  stage.addEventListener('input',()=>running=false);
  compact.addEventListener('change',()=>show('base'));
  show('base');
  if(settings.phases && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    let phase=0;setInterval(()=>{if(running&&!document.hidden){phase=(phase+1)%(settings.phases+1);show(phase?'phase'+phase:'base')}},3200);
  }
})();
