(function(root){

const pad = (n) => String(n).padStart(2, "0");
/** "0:24", "1:05:00", "3d 1h" */
const clock = (s) => {
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
  if (s >= 3600) return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};
/** Full-width (１２３) and Arabic-Indic digits (٤٨٢) count as the digits they are */
const normalize = (text) =>
  text
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function init(el) {
  const slots = el.querySelector(".ui-otp__slots");
  const input = el.querySelector(".ui-otp__input");
  if (!slots || !input) return;
  const boxes = [...el.querySelectorAll(".ui-otp__box")];
  const length = boxes.length;
  const ring = el.querySelector(".ui-otp__ring");
  const caret = el.querySelector(".ui-otp__caret");
  const pill = el.querySelector(".ui-otp__pill");
  const pillInner = el.querySelector(".ui-otp__pill-inner");
  const msg = el.querySelector(".ui-otp__msg");
  const msgText = el.querySelector(".ui-otp__msg-text");
  const resendBox = el.querySelector(".ui-otp__resend");
  const live = el.querySelector(".ui-otp__live");
  const numeric = el.getAttribute("data-numeric") !== "false";
  const clearOnError = el.getAttribute("data-clear-on-error") !== "false";
  const resendIn = Math.max(0, Math.floor(Number(el.getAttribute("data-resend-in")) || 0));
  const successLabel = el.querySelector(".ui-otp__pill-text")?.textContent ?? "Verified";
  const disabled = el.hasAttribute("data-disabled");
  input.disabled = disabled;

  /** Keeps allowed characters only – spaces and dashes of a pasted "482 913" fall away */
  const clean = (text) => {
    let out = "";
    for (const ch of normalize(String(text ?? ""))) {
      const c = numeric ? (/[0-9]/.test(ch) ? ch : "") : /[a-z0-9]/i.test(ch) ? ch.toUpperCase() : "";
      if (c && out.length < length) out += c;
    }
    return out;
  };

  input.value = "";
  let code = "";
  let idx = Math.min(code.length, length - 1);
  let focused = false;
  let status = el.getAttribute("data-status") || "idle";
  let errorShown = false;
  let locked = false; // no typing between the shake and the clearing
  let left = resendIn;
  let countdown = 0;
  const timers = [];

  const busy = () => status === "verifying" || status === "success";
  const readOnly = () => busy() || locked || disabled;
  const active = () => Math.min(idx, code.length, length - 1);
  const announce = (text) => {
    if (live) live.textContent = text;
  };

  /* ---------- Drawing ---------- */

  // Every character pops in once when it arrives; pasted codes arrive one after another
  const drawChars = (before) => {
    const changed = boxes.map((_, i) => (code[i] ?? "") !== (before[i] ?? ""));
    const first = changed.findIndex((c, i) => c && code[i]);
    const bulk = changed.filter((c, i) => c && code[i]).length > 1;
    boxes.forEach((box, i) => {
      if (!changed[i]) return;
      box.querySelector(".ui-otp__char")?.remove();
      box.toggleAttribute("data-filled", !!code[i]);
      if (!code[i]) return;
      const ch = document.createElement("span");
      ch.className = "ui-otp__char";
      ch.style.animationDelay = `${bulk ? (i - first) * 45 : 0}ms`;
      ch.textContent = code[i];
      box.append(ch);
    });
  };

  // The ring glides to the active box; the pill is as wide as the boxes, or its label once verified
  const layout = () => {
    const box = boxes[active()];
    if (ring && box) {
      const first = !ring.dataset.ready;
      if (first) ring.style.transition = "none";
      ring.style.width = `${box.offsetWidth}px`;
      ring.style.height = `${box.offsetHeight}px`;
      ring.style.transform = `translate(${box.offsetLeft}px, ${box.offsetTop}px)`;
      if (first) {
        ring.dataset.ready = "1";
        void ring.offsetWidth;
        ring.style.transition = "";
      }
    }
    if (pill && pillInner) {
      const w = status === "success" ? pillInner.offsetWidth : slots.offsetWidth;
      pill.style.width = `${w}px`;
      // A label wider than the boxes slides back inside the field instead of hanging over its edge
      let shift = 0;
      if (w > slots.offsetWidth) {
        const bounds = el.getBoundingClientRect();
        const own = slots.getBoundingClientRect();
        const start = own.left + own.width / 2 - w / 2;
        shift = Math.min(Math.max(start, bounds.left), bounds.right - w) - start;
      }
      pill.style.marginLeft = shift ? `${shift}px` : "";
    }
  };

  // The real input selects the active character, so typing replaces it and Backspace removes it
  const syncSelection = () => {
    if (document.activeElement !== input) return;
    const i = active();
    if (i < code.length) input.setSelectionRange(i, i + 1);
    else input.setSelectionRange(i, i);
  };

  const render = () => {
    const showError = status === "error" && errorShown;
    // The ring shows where the next character goes: while focused, or mid-way through a code
    const showRing = !busy() && !disabled && (focused || (code.length > 0 && code.length < length));
    el.toggleAttribute("data-error", showError);
    ring?.toggleAttribute("data-show", showRing);
    caret?.toggleAttribute("data-show", focused && !code[active()] && !readOnly());
    msg?.toggleAttribute("data-show", showError);
    if (input.value !== code) input.value = code;
    input.readOnly = busy() || locked;
    if (showError) {
      input.setAttribute("aria-invalid", "true");
      if (msgText?.id) input.setAttribute("aria-describedby", msgText.id);
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    resendBox?.toggleAttribute("data-hidden", status === "success");
    const resendBtn = el.querySelector(".ui-otp__resend-btn");
    if (resendBtn) resendBtn.disabled = disabled || busy();
    layout();
    syncSelection();
  };

  const commit = (next, nextIdx, user = true) => {
    const before = code;
    code = next;
    idx = Math.max(0, Math.min(nextIdx, next.length, length - 1));
    if (next !== before) {
      drawChars(before);
      el.dispatchEvent(new CustomEvent("valuechange", { bubbles: true, detail: { code: next } }));
    }
    if (user && errorShown && next.length) errorShown = false;
    render();
    if (user && next.length === length && next !== before) el.dispatchEvent(new CustomEvent("complete", { bubbles: true, detail: { code: next } }));
  };

  /* ---------- Native input ---------- */

  input.addEventListener("input", () => {
    if (readOnly()) return render();
    const raw = input.value;
    const caretRaw = input.selectionStart ?? raw.length;
    const next = clean(raw);
    // The caret counts the kept characters in front of it
    const at = clean(raw.slice(0, caretRaw)).length;
    if (next === code) {
      input.value = code;
      return syncSelection();
    }
    commit(next, at);
  });

  input.addEventListener("paste", (e) => {
    e.preventDefault();
    if (readOnly()) return;
    const text = clean(e.clipboardData.getData("text"));
    if (!text) return;
    // A whole code replaces everything; a part is written from the active box on
    if (text.length >= length) return commit(text.slice(0, length), length - 1);
    const a = active();
    commit((code.slice(0, a) + text + code.slice(a + text.length)).slice(0, length), a + text.length);
  });

  input.addEventListener("keydown", (e) => {
    const a = active();
    const last = Math.min(code.length, length - 1);
    const moves = { ArrowLeft: a - 1, ArrowRight: a + 1, Home: 0, End: last, ArrowUp: 0, ArrowDown: last };
    if (e.key in moves && !e.shiftKey && !e.metaKey) {
      e.preventDefault();
      idx = Math.max(0, Math.min(moves[e.key], last));
      render();
    }
  });

  input.addEventListener("focus", () => {
    focused = true;
    render();
    requestAnimationFrame(syncSelection);
  });
  input.addEventListener("blur", () => {
    focused = false;
    render();
  });

  // A tap or click picks the box under the pointer – never beyond the first empty one
  input.addEventListener("pointerup", (e) => {
    let i = boxes.findIndex((b) => e.clientX < b.getBoundingClientRect().right + 4);
    if (i < 0) i = length - 1;
    idx = Math.min(i, code.length, length - 1);
    render();
    requestAnimationFrame(syncSelection);
  });

  // A native caret move (long press, mouse drag) snaps back to a single box
  input.addEventListener("select", () => {
    const a = active();
    const want = a < code.length ? [a, a + 1] : [a, a];
    if (input.selectionStart !== want[0] || input.selectionEnd !== want[1]) syncSelection();
  });

  /* ---------- Status: set data-status="idle|verifying|error|success" on .ui-otp ---------- */

  const onStatus = () => {
    const next = el.getAttribute("data-status") || "idle";
    if (next === status) return;
    status = next;
    if (status === "verifying") announce("Verifying code");
    if (status === "success") announce(successLabel);
    if (status !== "error") {
      errorShown = false;
      return render();
    }
    errorShown = true;
    announce(msgText?.textContent.trim() || "That code didn't work");
    render();
    // A calm shake, then the wrong code fades out so the next try starts fresh
    if (!reduced()) {
      slots.animate(
        [{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(2px)" }, { transform: "none" }],
        { duration: 420, easing: "ease-out" },
      );
    }
    if (!clearOnError) return;
    locked = true;
    render();
    timers.push(
      setTimeout(() => slots.setAttribute("data-clearing", ""), 700),
      setTimeout(() => {
        slots.removeAttribute("data-clearing");
        locked = false;
        commit("", 0, false);
      }, 980),
    );
  };
  const observer = new MutationObserver(() => {
    if (!el.isConnected) {
      observer.disconnect();
      timers.forEach(clearTimeout);
      return;
    }
    onStatus();
  });
  observer.observe(el, { attributes: true, attributeFilter: ["data-status"] });

  /* ---------- Resend countdown ---------- */

  const drawResend = () => {
    if (!resendBox) return;
    const old = resendBox.querySelector(".ui-otp__swap");
    const waiting = left > 0;
    if (old && old.classList.contains("ui-otp__wait") === waiting) {
      if (waiting) old.querySelector(".ui-otp__time").textContent = clock(left);
      return;
    }
    let node;
    if (waiting) {
      node = document.createElement("span");
      node.className = "ui-otp__swap ui-otp__wait";
      node.innerHTML = 'Resend in&nbsp;<span class="ui-otp__time"></span>';
      node.querySelector(".ui-otp__time").textContent = clock(left);
    } else {
      node = document.createElement("button");
      node.type = "button";
      node.className = "ui-otp__swap ui-otp__resend-btn";
      node.textContent = "Resend code";
      node.disabled = disabled || busy();
      node.addEventListener("click", resend);
    }
    if (old) old.replaceWith(node);
    else resendBox.append(node);
  };
  const tick = () => {
    clearTimeout(countdown);
    if (!el.isConnected) return;
    drawResend();
    if (left <= 0) {
      if (resendIn > 0) announce("You can resend the code now");
      return;
    }
    countdown = setTimeout(() => {
      left -= 1;
      tick();
    }, 1000);
  };
  function resend() {
    el.dispatchEvent(new CustomEvent("resend", { bubbles: true }));
    left = resendIn;
    tick();
    announce("A new code is on its way");
  }

  // Phones turning, containers resizing: ring and pill follow
  const ro = new ResizeObserver(() => (el.isConnected ? layout() : ro.disconnect()));
  ro.observe(slots);

  // The preview demonstrates one rejected code and one accepted code before yielding to manual input.
  const demoTimers = [];
  let demonstrating = true;
  let attempts = 3;
  function setAttempts(remaining) {
    attempts = remaining;
    const hint = remaining ? remaining + (remaining === 1 ? " try left." : " tries left.") : "Request a new code.";
    msgText.querySelector("span").textContent = "That code didn't work. " + hint;
  }
  function verify(digits) {
    el.dataset.status = "verifying";
    const timer = setTimeout(() => {
      if (!el.isConnected) return;
      if (digits === "424242") el.dataset.status = "success";
      else {
        setAttempts(Math.max(0, attempts - 1));
        el.dataset.status = "error";
      }
    }, 1000);
    if (demonstrating) demoTimers.push(timer);
  }
  function resetExample() {
    demonstrating = false;
    demoTimers.forEach(clearTimeout);
    timers.forEach(clearTimeout);
    slots.removeAttribute("data-clearing");
    locked = false;
    setAttempts(3);
    el.dataset.status = "idle";
    onStatus();
    commit("", 0, false);
  }
  function takeControl() {
    if (demonstrating) resetExample();
  }
  for (const event of ["pointerdown","focusin","keydown","beforeinput","paste"]) {
    el.addEventListener(event,takeControl,true);
  }
  el.addEventListener("complete", event => verify(event.detail.code));
  el.addEventListener("resend", () => {
    setAttempts(3);
    el.dataset.status = "idle";
    commit("",0,false);
  });
  el.addEventListener("valuechange", event => {
    if (el.dataset.status === "error" && event.detail.code.length) el.dataset.status = "idle";
  });
  function later(ms, action) {
    demoTimers.push(setTimeout(() => { if (el.isConnected && demonstrating) action(); }, ms));
  }
  for (const [digits, start] of [["481973",700],["424242",4450]]) {
    for (let i = 1; i <= digits.length; i++) {
      later(start + (i-1)*150, () => commit(digits.slice(0,i),i,false));
    }
    later(start + 1050, () => verify(digits));
  }
  later(9700, resetExample);

  if (el.hasAttribute("data-autofocus")) input.focus({ preventScroll: true });
  render();
  if (resendBox) tick();
}

root.querySelectorAll(".ui-otp").forEach(init);

root.querySelector("[data-otp-reset]")?.addEventListener("click", () => {
  const otp = root.querySelector(".ui-otp");
  otp.dataset.status = "idle";
  // After the status observer has unlocked the field: empty it the way typing would
  setTimeout(() => {
    const input = otp.querySelector(".ui-otp__input");
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  });
});

})(document.querySelector(".component-demo"));
