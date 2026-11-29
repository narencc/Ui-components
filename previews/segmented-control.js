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
    prepareInputs(stage,"segmented-control");
(function(root){

function init(el) {
  const scroller = el.querySelector(".ui-seg__scroller");
  const track = el.querySelector(".ui-seg__track");
  const pill = el.querySelector(".ui-seg__pill");
  const isTabs = track.getAttribute("role") === "tablist";
  const underline = el.dataset.variant === "underline";
  const full = el.hasAttribute("data-full");
  const buttons = () => [...track.querySelectorAll(":scope > .ui-seg__opt")];
  const enabled = () => buttons().filter((b) => !b.disabled);
  let active = track.querySelector(":scope > .ui-seg__opt[data-active]");
  let gliding = false;
  let glideTimer = 0;
  let press = null;

  /** Marks the active option; pointers, keys and clicks all land here */
  function select(btn) {
    if (!btn || btn.disabled || el.hasAttribute("data-disabled") || btn === active) return;
    buttons().forEach((b) => {
      const on = b === btn;
      b.toggleAttribute("data-active", on);
      b.setAttribute(isTabs ? "aria-selected" : "aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    active = btn;
    // The pill glides there, focus follows if it was inside, and a scrolling control brings it into view
    gliding = true;
    clearTimeout(glideTimer);
    glideTimer = setTimeout(() => (gliding = false), 440);
    place(true);
    reveal(true);
    if (track.contains(document.activeElement)) btn.focus({ preventScroll: true });
    el.dispatchEvent(new CustomEvent("valuechange", { bubbles: true, detail: { value: btn.dataset.value } }));
  }

  /** Buttons get the width of their content, so a changed label or count makes them – and the control – glide to the new size */
  function measure() {
    const els = buttons();
    if (!els.length) return;
    const cs = getComputedStyle(els[0]);
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const widths = els.map((b) => b.firstElementChild.offsetWidth + pad);
    if (full) {
      track.style.setProperty("--ui-seg-min", `${Math.max(...widths)}px`);
      els.forEach((b) => (b.style.width = ""));
    } else els.forEach((b, i) => (b.style.width = `${widths[i]}px`));
  }

  /** Moves the pill (or line) under the active option. Without `animate` it follows at once – unless a glide is still running */
  function place(animate) {
    if (!active || !active.offsetWidth) {
      pill.style.opacity = "0";
      return;
    }
    let x = active.offsetLeft;
    let w = active.offsetWidth;
    // The line sits under the text only, not under the whole button
    if (underline) {
      const content = active.firstElementChild;
      x += content.offsetLeft;
      w = content.offsetWidth;
    }
    const instant = !pill.dataset.ready || (!animate && !gliding);
    const prev = parseFloat(pill.style.left) || 0;
    // The edge facing the target leads, the other one trails – the stretch
    if (!instant && x !== prev) pill.dataset.dir = x > prev ? "right" : "left";
    if (instant) pill.style.transition = "none";
    pill.style.opacity = "1";
    pill.style.left = `${x}px`;
    pill.style.right = `${track.clientWidth - x - w}px`;
    if (instant) {
      pill.dataset.ready = "1";
      void pill.offsetWidth;
      pill.style.transition = "";
    }
  }

  /** Soft edges only on the sides that can scroll */
  function fades() {
    const max = scroller.scrollWidth - scroller.clientWidth;
    el.toggleAttribute("data-overflow", max > 1);
    scroller.style.setProperty("--ui-seg-fade-l", scroller.scrollLeft > 1 ? "24px" : "0px");
    scroller.style.setProperty("--ui-seg-fade-r", scroller.scrollLeft < max - 1 ? "24px" : "0px");
  }

  /** Keeps the active option in view when the control scrolls */
  function reveal(smooth) {
    if (!active || scroller.scrollWidth <= scroller.clientWidth + 1) return;
    const left = track.offsetLeft + active.offsetLeft - (scroller.clientWidth - active.offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
  }

  // Sizes: measured now and whenever a label, the container or the font changes
  const sync = () => {
    measure();
    place(false);
    fades();
  };
  sync();
  reveal(false);
  // Width transitions only after the first measure, so nothing grows in on load
  requestAnimationFrame(() => el.setAttribute("data-ready", ""));
  // One frame later, so setting widths inside the observer never loops
  let frame = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(sync);
  });
  ro.observe(scroller);
  ro.observe(track);
  track.querySelectorAll(".ui-seg__opt, .ui-seg__content").forEach((n) => ro.observe(n));
  scroller.addEventListener("scroll", fades, { passive: true });

  /* ---------- Keyboard: arrows, Home and End move and select ---------- */
  track.addEventListener("keydown", (e) => {
    const list = enabled();
    if (!list.length || el.hasAttribute("data-disabled")) return;
    const prevKeys = isTabs ? ["ArrowLeft"] : ["ArrowLeft", "ArrowUp"];
    const nextKeys = isTabs ? ["ArrowRight"] : ["ArrowRight", "ArrowDown"];
    const at = list.indexOf(active);
    let target;
    if (prevKeys.includes(e.key)) target = list[(at - 1 + list.length) % list.length];
    else if (nextKeys.includes(e.key)) target = list[(at + 1) % list.length];
    else if (e.key === "Home") target = list[0];
    else if (e.key === "End") target = list[list.length - 1];
    if (!target) return;
    e.preventDefault();
    select(target);
    target.focus();
  });
  // Keyboard (Enter / Space) and screen readers – pointers are handled on the track
  buttons().forEach((b) => b.addEventListener("click", () => select(b)));

  /* ---------- Pointer: press feedback and dragging across options ---------- */
  /** The option under (or nearest to) a horizontal pointer position */
  const optionAt = (clientX) => {
    let best = null;
    let dist = Infinity;
    buttons().forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      if (d < dist) { dist = d; best = b; }
    });
    return best;
  };
  const endPress = () => {
    press = null;
    el.removeAttribute("data-pressed");
  };
  track.addEventListener("pointerdown", (e) => {
    if (el.hasAttribute("data-disabled") || e.button !== 0) return;
    const opt = optionAt(e.clientX);
    if (!opt || opt.disabled) return;
    const touch = e.pointerType === "touch";
    // Touch: picks on lift (so swiping to scroll doesn't pick), but the pill itself can be dragged right away
    const drag = !touch || opt === active;
    press = { id: e.pointerId, touch, drag, x: e.clientX, moved: false };
    if (drag) el.setAttribute("data-pressed", "");
    if (!touch) {
      select(opt);
      try { track.setPointerCapture(e.pointerId); } catch { /* capture is a nicety */ }
    }
  });
  track.addEventListener("pointermove", (e) => {
    if (!press || press.id !== e.pointerId) return;
    if (!press.moved && Math.abs(e.clientX - press.x) < (press.touch ? 8 : 3)) return;
    press.moved = true;
    if (!press.drag) return;
    const opt = optionAt(e.clientX);
    if (opt && !opt.disabled) select(opt);
  });
  track.addEventListener("pointerup", (e) => {
    if (!press || press.id !== e.pointerId) return;
    if (press.touch && !press.moved) select(optionAt(e.clientX));
    endPress();
  });
  track.addEventListener("pointercancel", endPress);
  track.addEventListener("lostpointercapture", endPress);
}

root.querySelectorAll(".ui-seg").forEach(init);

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
