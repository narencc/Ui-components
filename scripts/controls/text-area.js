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

})(document.querySelector(".component-demo"));
