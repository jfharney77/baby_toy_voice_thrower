// Says short things to screen readers without showing them.

import { $ } from "./dom.js";

let timer = 0;
export function announce(text) {
  const el = $("#live");
  // Emptying first makes the same words count as new.
  el.textContent = "";
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = text), 60);
}
