// Tiny DOM helpers. Text always goes in as text, never as HTML.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in el && k !== "list" && typeof v !== "string") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// A bottom sheet built on <dialog>. Returns { dialog, body, close }.
export function openSheet(title, content, { onClose = null, id = null } = {}) {
  const body = h("div", { class: "sheet-body" }, content);
  const closeBtn = h("button", { class: "icon-btn", type: "button", "aria-label": "Close", text: "✕" });
  const handle = h("div", { class: "sheet-handle", "aria-hidden": "true" });
  const dialog = h("dialog", { class: "sheet", id }, handle,
    h("header", { class: "sheet-head" }, h("h2", { text: title }), closeBtn),
    body
  );
  const close = () => dialog.open && dialog.close();
  closeBtn.addEventListener("click", close);
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) close(); // tap on the backdrop
  });
  dragToClose(handle, dialog, close);
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (onClose) onClose();
  });
  document.dispatchEvent(new Event("sheetopen"));
  // The browser reports a close a moment after it happens, so a sheet that has
  // just closed can still be on the page. Take it off now, or two sheets could
  // share an id. Its close event, and so onClose, still follows.
  for (const old of document.querySelectorAll("dialog.sheet:not([open])")) old.remove();
  document.body.append(dialog);
  dialog.showModal();
  document.dispatchEvent(new Event("sheetopened"));
  return { dialog, body, close };
}

// Pull the handle down far enough and the sheet closes; let go early and it
// springs back.
function dragToClose(handle, dialog, close) {
  let from = null, by = 0;
  handle.addEventListener("pointerdown", (e) => {
    from = e.clientY;
    by = 0;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (from === null) return;
    by = Math.max(0, e.clientY - from);
    dialog.style.translate = `0 ${by}px`;
  });
  const end = (e) => {
    if (from === null) return;
    from = null;
    dialog.style.translate = "";
    if (by > 90 && e.type === "pointerup") close();
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}

// Fills the track of a range input up to its current value.
export function fillRange(input) {
  const { min, max, value } = input;
  input.style.setProperty("--fill", `${((value - min) / (max - min || 1)) * 100}%`);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Hold-to-talk behaviour for any button. Fails closed: anything unusual
// releases the microphone.
export function bindHold(button, { onDown, onUp, onMove = null }) {
  let held = false;
  let from = null;
  const down = (e) => {
    if (held) return;
    if (e.button !== undefined && e.button !== 0) return;
    held = true;
    from = e.clientY === undefined ? null : [e.clientX, e.clientY];
    if (e.pointerId !== undefined) {
      try {
        button.setPointerCapture(e.pointerId);
      } catch {}
    }
    e.preventDefault();
    onDown();
  };
  const up = () => {
    if (!held) return;
    held = false;
    onUp();
  };
  button.addEventListener("pointerdown", down);
  if (onMove) button.addEventListener("pointermove", (e) => held && from && onMove(e.clientX - from[0], e.clientY - from[1]));
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("lostpointercapture", up);
  button.addEventListener("contextmenu", (e) => e.preventDefault());
  button.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) down(e);
  });
  button.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") up();
  });
  button.addEventListener("blur", up);
  window.addEventListener("blur", up);
  document.addEventListener("visibilitychange", () => document.hidden && up());
  return { press: () => down({ preventDefault() {} }), release: up, get held() { return held; } };
}
