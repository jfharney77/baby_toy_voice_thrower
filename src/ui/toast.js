// Short messages near the bottom of the screen that clear themselves.

import { h } from "./dom.js";

let current = null;

export function toast(text, { action = null, ms = 4000 } = {}) {
  if (current) current.close();
  const el = h("div", { class: "toast", role: "status" }, h("span", { text }),
    action ? h("button", { type: "button", text: action.label, onclick: () => {
      me.close();
      action.run();
    } }) : null);
  // Everything behind an open sheet is out of reach, so sit inside the top one.
  const place = () => ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(el);
  const onSheetClose = () => setTimeout(() => current === me && place(), 0);
  const me = {
    close() {
      clearTimeout(timer);
      document.removeEventListener("close", onSheetClose, true);
      document.removeEventListener("sheetopened", place);
      el.remove();
      if (current === me) current = null;
    },
  };
  document.addEventListener("close", onSheetClose, true);
  document.addEventListener("sheetopened", place);
  const timer = setTimeout(() => me.close(), ms);
  current = me;
  place();
  return me;
}
