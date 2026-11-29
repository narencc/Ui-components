(function(root){

// Hugeicons Free (MIT) – the icons the buttons swap between
const ICONS = {
  clear: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm3.53 12.22a.75.75 0 1 1-1.06 1.06L12 13.06l-2.47 2.47a.75.75 0 0 1-1.06-1.06L10.94 12 8.47 9.53a.75.75 0 0 1 1.06-1.06L12 10.94l2.47-2.47a.75.75 0 1 1 1.06 1.06L13.06 12l2.47 2.47Z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.544 11.045C21.848 11.471 22 11.685 22 12c0 .316-.152.529-.456.955C20.178 14.871 16.689 19 12 19c-4.69 0-8.178-4.13-9.544-6.045C2.152 12.529 2 12.315 2 12c0-.316.152-.529.456-.955C3.822 9.129 7.311 5 12 5c4.69 0 8.178 4.13 9.544 6.045Z"/><path d="M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.439 15.439c.996-.91 1.719-1.82 2.105-2.36.304-.426.456-.64.456-.955 0-.316-.152-.529-.456-.955C20.178 9.253 16.689 5.124 12 5.124c-.908 0-1.77.155-2.582.418M6.74 6.869c-2.09 1.267-3.6 3.083-4.284 4.04-.304.426-.456.64-.456.955 0 .316.152.529.456.955C3.822 14.735 7.311 18.864 12 18.864c2.008 0 3.786-.757 5.26-1.746"/><path d="M9.858 10a2.98 2.98 0 0 0-.858 2.124 3 3 0 0 0 5.124 2.12M3 3l18 18"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 15c0-2.828 0-4.243.879-5.121C10.757 9 12.172 9 15 9h1c2.828 0 4.243 0 5.121.879C22 10.757 22 12.172 22 15v1c0 2.828 0 4.243-.879 5.121C20.243 22 18.828 22 16 22h-1c-2.828 0-4.243 0-5.121-.879C9 20.243 9 18.828 9 16v-1Z"/><path d="M17 9c-.003-2.957-.047-4.489-.908-5.538a4 4 0 0 0-.554-.554C14.43 2 12.788 2 9.5 2c-3.287 0-4.931 0-6.038.908a4 4 0 0 0-.554.554C2 4.57 2 6.212 2 9.5c0 3.287 0 4.931.908 6.038a4 4 0 0 0 .554.554c1.05.86 2.58.906 5.538.908"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ui-tf__check" d="M5 12.5 9.5 17 19 7" pathLength="1"/></svg>',
};

// A fresh .ui-tf__swap restarts its little blur-in, like a new React key
function swap(button, svg) {
  const span = document.createElement("span");
  span.className = "ui-tf__swap";
  span.innerHTML = svg;
  const old = button.querySelector(".ui-tf__swap");
  if (old) old.replaceWith(span);
  else button.append(span);
}

function init(el) {
  const input = el.querySelector(".ui-tf__input");
  const box = el.querySelector(".ui-tf__box");
  if (!input || !box) return;
  const clearable = el.hasAttribute("data-clearable");
  const count = el.querySelector(".ui-tf__count");
  const reveal = el.querySelector('[data-action="reveal"]');
  const copyBtn = el.querySelector('[data-action="copy"]');
  const status = el.querySelector(".ui-tf__sr");
  let clearBtn = el.querySelector('.ui-tf__action:not([data-action])');
  let copyTimer = 0;

  if (clearable && !clearBtn) {
    clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "ui-tf__action";
    clearBtn.tabIndex = -1;
    clearBtn.setAttribute("aria-label", "Clear");
    clearBtn.innerHTML = ICONS.clear;
  }
  // Without a label, the placeholder names the field for screen readers
  if (!el.querySelector(".ui-tf__label") && !input.hasAttribute("aria-label") && !input.hasAttribute("aria-labelledby") && input.placeholder) {
    input.setAttribute("aria-label", input.placeholder);
  }

  const canClear = () => clearable && !input.disabled && !input.readOnly && input.value.length > 0;

  // The × exists only while there is something to clear; it sits before reveal / copy
  const sync = () => {
    const text = input.value;
    if (clearBtn) {
      if (canClear() && !clearBtn.isConnected) box.insertBefore(clearBtn, box.querySelector(".ui-tf__action[data-action], .ui-tf__sr"));
      else if (!canClear() && clearBtn.isConnected) clearBtn.remove();
    }
    if (count) {
      const max = input.maxLength;
      count.textContent = `${text.length}/${max}`;
      count.toggleAttribute("data-full", text.length === max);
      count.toggleAttribute("data-over", text.length > max);
    }
    if (copyBtn) copyBtn.disabled = input.disabled || !text;
  };

  const clear = () => {
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    el.dispatchEvent(new CustomEvent("clear", { bubbles: true }));
  };

  // A click anywhere on the box – the prefix, the padding – puts the caret in the input
  box.addEventListener("pointerdown", (e) => {
    if (e.target === input || e.target.closest("button")) return;
    e.preventDefault();
    input.focus();
  });
  input.addEventListener("input", sync);
  input.addEventListener("keydown", (e) => {
    // Esc empties a clearable field, like a search field on macOS and iOS
    if (e.key === "Escape" && canClear()) {
      e.preventDefault();
      clear();
    }
  });
  clearBtn?.addEventListener("click", clear);

  reveal?.addEventListener("click", () => {
    const revealed = input.getAttribute("data-revealed") !== "true";
    input.type = revealed ? "text" : "password";
    input.setAttribute("data-revealed", String(revealed));
    reveal.setAttribute("aria-pressed", String(revealed));
    reveal.setAttribute("aria-label", revealed ? "Hide password" : "Show password");
    swap(reveal, revealed ? ICONS.eyeOff : ICONS.eye);
  });

  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(input.value);
    } catch {
      // No clipboard (an insecure page or a denied permission): select the text, so ⌘C works
      input.select();
      return;
    }
    const wasCopied = copyBtn.hasAttribute("data-copied");
    copyBtn.setAttribute("data-copied", "");
    copyBtn.setAttribute("aria-label", "Copied");
    if (status) status.textContent = "Copied";
    if (!wasCopied) swap(copyBtn, ICONS.check);
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.removeAttribute("data-copied");
      copyBtn.setAttribute("aria-label", "Copy");
      if (status) status.textContent = "";
      swap(copyBtn, ICONS.copy);
    }, 1600);
  });

  // form.reset() puts the old text back – the count and the × follow it
  input.form?.addEventListener("reset", () => setTimeout(sync));
  sync();
}

  const clear = root.querySelector('[aria-label="Clear"]');
  clear.closest('.ui-tf').dataset.clearable = '';
  root.querySelector('[aria-label="Show password"]').dataset.action = 'reveal';
  root.querySelector('[aria-label="Copy"]').dataset.action = 'copy';
  const fields = root.querySelectorAll('.ui-tf__input');
  function validate(field, invalid, text) {
    const group = field.closest('.ui-tf');
    group.toggleAttribute('data-invalid', invalid);
    if (invalid) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
    group.querySelector('.ui-tf__message').textContent = text;
  }
  const slug = fields[1], email = fields[2];
  slug.addEventListener('input', () => {
    const invalid = Boolean(slug.value) && !/^[a-z0-9-]+$/.test(slug.value);
    validate(slug, invalid, invalid ? 'Only lowercase letters, numbers and dashes.' : 'Lowercase letters, numbers and dashes.');
  });
  email.addEventListener('input', () => {
    const invalid = Boolean(email.value) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value);
    validate(email, invalid, invalid ? 'Enter a full email, like maya@acme.com' : 'Invoices go here.');
  });

root.querySelectorAll(".ui-tf").forEach(init);

})(document.querySelector(".component-demo"));
