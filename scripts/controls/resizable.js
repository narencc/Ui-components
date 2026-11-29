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

})(document.querySelector(".component-demo"));
