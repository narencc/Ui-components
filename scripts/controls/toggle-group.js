(function(root){

function init(group) {
  const single = group.dataset.type === "single";
  const items = () => [...group.querySelectorAll(":scope > .ui-tgl__item")];
  const enabled = () => items().filter((b) => !b.disabled);
  const value = () => items().filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.value);

  // One tab stop: the item last focused, else the first one that's on, else the first one
  let focused = null;
  const updateStop = () => {
    const list = enabled();
    const stop =
      list.find((b) => b === focused) ||
      list.find((b) => b.getAttribute("aria-pressed") === "true") ||
      list[0];
    items().forEach((b) => (b.tabIndex = b === stop ? 0 : -1));
  };

  const toggle = (btn) => {
    if (btn.disabled || group.hasAttribute("data-disabled")) return;
    const pressed = btn.getAttribute("aria-pressed") === "true";
    if (single) items().forEach((b) => b.setAttribute("aria-pressed", String(b === btn && !pressed)));
    else btn.setAttribute("aria-pressed", String(!pressed));
    const v = value();
    // single: the value or null · multiple: the values in item order
    group.dispatchEvent(new CustomEvent("valuechange", { bubbles: true, detail: { value: single ? v[0] ?? null : v } }));
  };

  group.addEventListener("click", (e) => {
    const btn = e.target.closest(".ui-tgl__item");
    if (btn && btn.parentElement === group) toggle(btn);
  });
  group.addEventListener("focusin", (e) => {
    const btn = e.target.closest(".ui-tgl__item");
    if (btn && btn.parentElement === group) {
      focused = btn;
      updateStop();
    }
  });

  // Arrow keys move between items (mirrored in right-to-left), Home/End jump; Space/Enter flip natively
  group.addEventListener("keydown", (e) => {
    const list = enabled();
    if (!list.length || e.altKey || e.ctrlKey || e.metaKey) return;
    const at = list.indexOf(document.activeElement);
    if (at < 0) return;
    const rtl = getComputedStyle(group).direction === "rtl";
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let to = -1;
    if (e.key === fwd || e.key === "ArrowDown") to = (at + 1) % list.length;
    else if (e.key === back || e.key === "ArrowUp") to = (at - 1 + list.length) % list.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = list.length - 1;
    if (to < 0) return;
    e.preventDefault();
    list[to].focus();
  });

  updateStop();
}

root.querySelectorAll(".ui-tgl").forEach(init);

})(document.querySelector(".component-demo"));
