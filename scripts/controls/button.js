(function(root){

const SPINNER =
  '<svg class="ui-button__spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
  '<circle cx="12" cy="12" r="8.5" opacity="0.2" /><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" /></svg>';
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function init(btn) {
  // Clicks are swallowed while loading
  btn.addEventListener("click", (e) => {
    if (btn.hasAttribute("data-loading")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  // A label cut short shows its full text on hover
  btn.addEventListener("pointerenter", () => {
    const label = btn.querySelector(".ui-button__label");
    if (label && !btn.title) label.title = label.scrollWidth > label.clientWidth + 1 ? label.dataset.text || "" : "";
  });

  // Morph: run a DOM change, then glide the width from old to new. Parts you replace (new elements) blur in.
  const morph = (change) => {
    const from = btn.getBoundingClientRect().width;
    change();
    const to = btn.getBoundingClientRect().width;
    if (!from || Math.abs(from - to) < 0.5 || reduced()) return;
    btn.animate([{ width: from + "px" }, { width: to + "px" }], { duration: 480, easing: "cubic-bezier(0.25, 1, 0.5, 1)" });
  };

  const setLabel = (text) => morph(() => {
    const old = btn.querySelector(".ui-button__label");
    const label = document.createElement("span");
    label.className = "ui-button__label";
    label.dir = "auto";
    label.dataset.text = text;
    label.textContent = text;
    old ? old.replaceWith(label) : btn.append(label);
  });

  // Replaces the first (left) icon slot's svg markup
  const setIcon = (svg) => morph(() => {
    const old = btn.querySelector(".ui-button__icon");
    if (!old) return;
    const icon = document.createElement("span");
    icon.className = "ui-button__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = svg;
    old.replaceWith(icon);
  });

  let savedIcon = null;
  const setLoading = (on) => {
    if (on === btn.hasAttribute("data-loading")) return;
    btn.toggleAttribute("data-loading", on);
    on ? btn.setAttribute("aria-busy", "true") : btn.removeAttribute("aria-busy");
    on ? btn.setAttribute("aria-disabled", "true") : btn.removeAttribute("aria-disabled");
    const icon = btn.querySelector(".ui-button__icon");
    if (!icon) return; // the spinner takes the left icon's place – no icon, no spinner
    if (on) {
      savedIcon = icon.innerHTML;
      setIcon(SPINNER);
    } else if (savedIcon != null) {
      setIcon(savedIcon);
    }
  };

  btn.uiButton = { morph, setLabel, setIcon, setLoading };
  // Content changes animate from now on (labels and icons blur in when replaced)
  requestAnimationFrame(() => btn.setAttribute("data-ready", ""));
}

root.querySelectorAll(".ui-button").forEach(init);

// Demo: save → loading → "Saved" with a check → back
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>';
root.querySelectorAll('[data-demo="save"]').forEach((btn) => {
  const icon = btn.querySelector(".ui-button__icon")?.innerHTML || "";
  let timer = 0;
  btn.addEventListener("click", () => {
    const ui = btn.uiButton;
    ui.setLoading(true);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!btn.isConnected) return;
      ui.setLoading(false);
      ui.setIcon(CHECK);
      ui.setLabel("Saved");
      timer = setTimeout(() => {
        if (!btn.isConnected) return;
        ui.setIcon(icon);
        ui.setLabel("Save changes");
      }, 1800);
    }, 1600);
  });
});

root.querySelectorAll('[data-feedback]').forEach(button => {
  button.addEventListener('click', async () => {
    const label = button.querySelector('.ui-button__label')?.textContent;
    const icon = button.querySelector('.ui-button__icon')?.innerHTML;
    if (button.dataset.feedback === 'copy') {
      try { await navigator.clipboard.writeText('https://example.com/shared-project'); }
      catch { if (label) button.uiButton.setLabel('Copy unavailable'); return; }
      if (label) button.uiButton.setLabel('Copied');
      button.uiButton.setIcon(CHECK);
    } else {
      button.uiButton.setLoading(true);
      await new Promise(resolve => setTimeout(resolve, 1600));
      button.uiButton.setLoading(false); button.uiButton.setIcon(CHECK); button.uiButton.setLabel('Uploaded');
    }
    setTimeout(() => { if (label) button.uiButton.setLabel(label); if (icon) button.uiButton.setIcon(icon); }, 1800);
  });
});

})(document.querySelector(".component-demo"));
