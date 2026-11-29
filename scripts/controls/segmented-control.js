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

})(document.querySelector(".component-demo"));
