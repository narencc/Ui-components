(function(root){

/** What can be typed: digits, separators, a minus, a percent sign – letters never show up */
const ALLOWED = /[^\d.,'’\s  \-−%]/g;

/** The locale's group and decimal marks, and whether the format always shows decimals */
function separators(fmt) {
  const parts = fmt.formatToParts(-12345.6789);
  return {
    group: parts.find((p) => p.type === "group")?.value ?? "",
    decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    decimals: (fmt.resolvedOptions().minimumFractionDigits ?? 0) > 0,
  };
}

/** Rounds away float noise (0.1 + 0.2) to the step's own decimals, at least 10 */
function round(v, step) {
  const places = Math.max(10, (String(step).split(".")[1] ?? "").length);
  return Number(v.toFixed(Math.min(places, 15)));
}

/** The one motion: the new value rolls in from the direction it moved */
function roll(el, dir) {
  if (typeof el.animate !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [
      { transform: `translateY(${dir * 5}px)`, opacity: 0.35, filter: "blur(1.5px)" },
      { transform: "none", opacity: 1, filter: "none" },
    ],
    { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
}

function init(el) {
  const input = el.querySelector(".ui-nmi__input");
  const box = el.querySelector(".ui-nmi__box");
  if (!input || !box) return;
  const [minus, plus] = el.querySelectorAll(".ui-nmi__step");
  const hidden = el.querySelector('input[type="hidden"]');
  const attr = (name) => (el.hasAttribute(name) && el.getAttribute(name) !== "" ? Number(el.getAttribute(name)) : NaN);

  const lo = Number.isFinite(attr("data-min")) ? attr("data-min") : -Infinity;
  const hi = Number.isFinite(attr("data-max")) ? attr("data-max") : Infinity;
  const stepSize = attr("data-step") > 0 ? attr("data-step") : 1;
  const bigStep = attr("data-large-step") > 0 ? attr("data-large-step") : stepSize * 10;
  let formatOptions = {};
  try {
    formatOptions = JSON.parse(el.getAttribute("data-format") || "{}");
  } catch {}
  let fmt;
  try {
    fmt = new Intl.NumberFormat(el.getAttribute("data-locale") || undefined, formatOptions);
  } catch {
    fmt = new Intl.NumberFormat(undefined, formatOptions);
  }
  const percent = formatOptions.style === "percent";
  const marks = separators(fmt);
  const prefixText = el.querySelector('.ui-nmi__affix[data-side="start"]')?.textContent.trim() ?? "";
  const unitText = el.querySelector('.ui-nmi__affix[data-side="end"]')?.textContent.trim() ?? "";
  const disabled = () => input.disabled;
  const readOnly = () => input.readOnly;

  // The number (null is an empty field) and what's typed while editing (null shows the formatted number)
  let num = Number.isFinite(attr("data-value")) ? attr("data-value") : null;
  let draft = null;

  input.inputMode = lo < 0 ? "text" : !Number.isInteger(stepSize) || marks.decimals || percent ? "decimal" : "numeric";
  if (!el.querySelector(".ui-nmi__label") && !input.hasAttribute("aria-label") && input.placeholder) input.setAttribute("aria-label", input.placeholder);

  const clamp = (v) => Math.min(hi, Math.max(lo, v));
  const block = (button, off) => {
    if (!button) return;
    if (off) button.setAttribute("aria-disabled", "true");
    else button.removeAttribute("aria-disabled");
  };
  // The running hold-to-repeat of − or +, if any
  let hold = null;

  const render = () => {
    const shown = draft ?? (num === null ? "" : fmt.format(num));
    if (input.value !== shown) input.value = shown;
    // The value hugs its text, so the unit sits right after it
    input.style.width = `calc(${Math.max(2, (shown || input.placeholder || "").length)}ch + 2px)`;
    if (num === null) {
      input.removeAttribute("aria-valuenow");
      input.removeAttribute("aria-valuetext");
    } else {
      input.setAttribute("aria-valuenow", String(num));
      input.setAttribute("aria-valuetext", `${prefixText}${fmt.format(num)}${unitText ? ` ${unitText}` : ""}`);
    }
    if (Number.isFinite(lo)) input.setAttribute("aria-valuemin", String(lo));
    if (Number.isFinite(hi)) input.setAttribute("aria-valuemax", String(hi));
    const atMin = num !== null && num <= lo;
    const atMax = num !== null && num >= hi;
    block(minus, disabled() || readOnly() || atMin);
    block(plus, disabled() || readOnly() || atMax);
    // The plain number goes with the form, not the formatted text
    if (hidden) hidden.value = num ?? "";
    // A held button stops at the limit instead of firing at nothing
    if (hold && ((hold.dir > 0 && atMax) || (hold.dir < 0 && atMin))) stop();
  };

  const set = (next) => {
    const changed = next !== num;
    num = next;
    render();
    if (changed) el.dispatchEvent(new CustomEvent("valuechange", { bubbles: true, detail: { value: next } }));
  };

  /** Reads what's typed: the locale's separators, a minus, a percent – null when empty, NaN when it's no number */
  const read = (text) => {
    let t = text.replace(/[\s  ]/g, "");
    if (t === "") return null;
    if (marks.group) t = t.split(marks.group).join("");
    if (marks.decimal !== ".") t = t.split(marks.decimal).join(".");
    const negative = /^[-−]|[-−]$|^\(.*\)$/.test(t);
    t = t.replace(/[^\d.]/g, "");
    if (t === "" || t === "." || (t.match(/\./g)?.length ?? 0) > 1) return NaN;
    const n = Number(t) * (negative ? -1 : 1);
    return percent ? n / 100 : n;
  };

  /** Takes what's typed: clamped, formatted; something unreadable goes back to the last value */
  const commit = () => {
    if (draft === null) return;
    const parsed = read(draft);
    draft = null;
    if (parsed === null) return set(null);
    if (!Number.isFinite(parsed)) return render();
    set(clamp(round(parsed, stepSize)));
  };

  /** One step up or down from the current (or typed) value, onto the step grid */
  const nudge = (dir, by = stepSize) => {
    if (disabled() || readOnly()) return;
    const typed = draft !== null ? read(draft) : num;
    const base = typed !== null && Number.isFinite(typed) ? typed : null;
    // An empty field starts at min (or 0) – the first press doesn't skip a step
    const origin = Number.isFinite(lo) ? lo : 0;
    let next;
    if (base === null) next = clamp(Number.isFinite(lo) ? lo : 0);
    else if (by !== stepSize) next = clamp(round(origin + Math.round((base + dir * by - origin) / stepSize) * stepSize, stepSize));
    else {
      const k = (base - origin) / by;
      // Off the grid: the first step lands on it instead of jumping past
      const snapped = dir > 0 ? Math.floor(k + 1e-9) + 1 : Math.ceil(k - 1e-9) - 1;
      next = clamp(round(origin + snapped * by, by));
    }
    const hadDraft = draft !== null;
    draft = null;
    // Already at the limit: nothing moves
    if (next === base) {
      if (hadDraft) set(next);
      else render();
      return;
    }
    set(next);
    roll(input, dir);
  };

  // Hold − or + to keep stepping: a pause, then faster
  const stop = () => {
    if (hold) clearTimeout(hold.timer);
    hold = null;
  };
  const press = (dir) => {
    stop();
    nudge(dir);
    const tick = (delay) => {
      hold = {
        dir,
        timer: setTimeout(() => {
          if (!el.isConnected) return stop();
          nudge(dir);
          // After the first pause it repeats quickly and speeds up a little
          if (hold) tick(delay >= 400 ? 120 : Math.max(40, delay * 0.9));
        }, delay),
      };
    };
    tick(400);
  };

  [[minus, -1], [plus, 1]].forEach(([button, dir]) => {
    if (!button) return;
    // Keeps the caret in the field while you click, and starts the hold-to-repeat
    button.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (!button.hasAttribute("aria-disabled")) press(dir);
    });
    button.addEventListener("pointerup", stop);
    button.addEventListener("pointerleave", stop);
    button.addEventListener("pointercancel", stop);
    button.addEventListener("contextmenu", (e) => e.preventDefault());
    // Enter or Space on a focused button (pointer clicks are handled above)
    button.addEventListener("click", (e) => {
      if (e.detail === 0 && !button.hasAttribute("aria-disabled")) nudge(dir);
    });
  });

  // A click anywhere on the box – the unit, the padding – puts the caret in the input
  box.addEventListener("pointerdown", (e) => {
    if (e.target === input || e.target.closest("button")) return;
    e.preventDefault();
    input.focus();
  });

  input.addEventListener("input", () => {
    const clean = input.value.replace(ALLOWED, "");
    if (clean !== input.value) {
      const caret = Math.max(0, (input.selectionStart ?? clean.length) - (input.value.length - clean.length));
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    draft = clean;
    input.style.width = `calc(${Math.max(2, (clean || input.placeholder || "").length)}ch + 2px)`;
  });
  input.addEventListener("blur", commit);
  input.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing) return;
    const keys = {
      ArrowUp: () => nudge(1),
      ArrowDown: () => nudge(-1),
      PageUp: () => nudge(1, bigStep),
      PageDown: () => nudge(-1, bigStep),
      Enter: () => commit(),
      Escape: () => ((draft = null), render()),
    };
    if (Number.isFinite(lo)) keys.Home = () => ((draft = null), set(lo), roll(input, -1));
    if (Number.isFinite(hi)) keys.End = () => ((draft = null), set(hi), roll(input, 1));
    const run = keys[e.key];
    if (!run || readOnly()) return;
    // Enter still submits the form; Escape only counts while something was typed
    if (e.key === "Escape" && draft === null) return;
    if (e.key !== "Enter") e.preventDefault();
    run();
  });

  render();
}

root.querySelectorAll(".ui-nmi").forEach(init);

})(document.querySelector(".component-demo"));
