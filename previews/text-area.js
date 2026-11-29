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
    prepareInputs(stage,"text-area");
(function(root){

// Hugeicons Free (MIT)
const EXPAND = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3h4.5v4.5M21 3l-6 6M7.5 21H3v-4.5M3 21l6-6"/></svg>';
const COLLAPSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5v4.5H19M14.5 9.5 20 4M9.5 19v-4.5H5M9.5 14.5 4 20"/></svg>';

function init(el) {
  const area = el.querySelector(".ui-ta__input");
  if (!area) return;
  const num = (name, fallback) => {
    const n = Number(el.getAttribute(name));
    return el.hasAttribute(name) && Number.isFinite(n) ? n : fallback;
  };
  const minRows = num("data-min-rows", 3);
  const maxRows = num("data-max-rows", 10);
  const expandedRows = num("data-expanded-rows", 16);
  const expandBtn = el.querySelector(".ui-ta__expand");
  const count = el.querySelector(".ui-ta__count");
  let expanded = el.hasAttribute("data-expanded");
  let glideTimer = 0;

  // Without a label, the placeholder names the field for screen readers
  if (!el.querySelector(".ui-ta__label") && !area.hasAttribute("aria-label") && !area.hasAttribute("aria-labelledby") && area.placeholder) {
    area.setAttribute("aria-label", area.placeholder);
  }

  // Fits the height to the text: at least minRows (expandedRows while expanded), at most maxRows, then it scrolls
  const fit = () => {
    const cs = getComputedStyle(area);
    const line = parseFloat(cs.lineHeight) || 20;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const min = (expanded ? Math.max(expandedRows, minRows) : minRows) * line + pad;
    const max = (expanded ? Math.max(expandedRows, maxRows) : Math.max(maxRows, minRows)) * line + pad;
    const before = area.style.height;
    area.style.height = "auto";
    const needed = area.scrollHeight;
    const next = Math.min(Math.max(needed, min), max);
    // Back to the old height and a read, so a glide starts from there and not from "auto"
    area.style.height = before;
    void area.offsetHeight;
    area.style.height = `${next}px`;
    area.style.overflowY = needed > max + 1 ? "auto" : "hidden";
  };

  const sync = () => {
    if (count) {
      const len = area.value.length;
      const max = area.maxLength;
      count.textContent = `${len.toLocaleString()}/${max.toLocaleString()}`;
      count.toggleAttribute("data-full", len === max);
      count.toggleAttribute("data-over", len > max);
    }
    fit();
  };

  area.addEventListener("input", sync);
  area.addEventListener("keydown", (e) => {
    if (el.hasAttribute("data-submit-shortcut") && e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.isComposing) {
      e.preventDefault();
      el.dispatchEvent(new CustomEvent("submitshortcut", { bubbles: true, detail: { value: area.value } }));
    }
  });

  // The height glides only when the room changes on purpose – never while typing
  expandBtn?.addEventListener("click", () => {
    expanded = !expanded;
    el.toggleAttribute("data-expanded", expanded);
    area.setAttribute("data-gliding", "");
    clearTimeout(glideTimer);
    glideTimer = setTimeout(() => area.removeAttribute("data-gliding"), 320);
    expandBtn.setAttribute("aria-pressed", String(expanded));
    expandBtn.setAttribute("aria-label", expanded ? "Less room" : "More room");
    const span = document.createElement("span");
    span.className = "ui-ta__swap";
    span.innerHTML = expanded ? COLLAPSE : EXPAND;
    expandBtn.querySelector(".ui-ta__swap").replaceWith(span);
    fit();
    el.dispatchEvent(new CustomEvent("expandedchange", { bubbles: true, detail: { expanded } }));
  });

  // A narrower or wider field wraps differently – measure again
  let width = area.clientWidth;
  const ro = new ResizeObserver(() => {
    if (!area.isConnected) return ro.disconnect();
    if (area.clientWidth === width) return;
    width = area.clientWidth;
    fit();
  });
  ro.observe(area);
  // A new text size (a touch screen, a zoom) changes the line height too
  const coarse = matchMedia("(pointer: coarse)");
  const onCoarse = () => (area.isConnected ? fit() : coarse.removeEventListener("change", onCoarse));
  coarse.addEventListener("change", onCoarse);

  // form.reset() puts the old text back – the count and the height follow it
  area.form?.addEventListener("reset", () => setTimeout(sync));
  sync();
}

root.querySelectorAll(".ui-ta").forEach(init);

// Demo: what ⌘/Ctrl+Enter would send
root.addEventListener("submitshortcut", (e) => {
  const area = e.target.querySelector(".ui-ta__input");
  const msg = e.target.querySelector(".ui-ta__message");
  if (!e.detail.value.trim()) return;
  if (msg) msg.textContent = `Sent: “${e.detail.value.trim().slice(0, 40)}”`;
  area.value = "";
  area.dispatchEvent(new Event("input", { bubbles: true }));
});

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
