// A square pad: pitch from left to right, creature size from bottom (big)
// to top (small). Both axes are in octaves, so the middle is "unchanged".

import { h } from "./dom.js";

const clamp = (v) => Math.min(1, Math.max(-1, v));

export function pitchPad({ get, onInput, onDone }) {
  const dot = h("span", { class: "pad-dot", "aria-hidden": "true" });
  const pad = h("div", {
    class: "pad", id: "pitch-pad", tabindex: "0", role: "group",
    "aria-label": "Pitch and size pad. Arrow keys left and right change pitch, up and down change size.",
  },
    h("span", { class: "pad-label top", text: "Small" }), h("span", { class: "pad-label bottom", text: "Big" }),
    h("span", { class: "pad-label left", text: "Deep" }), h("span", { class: "pad-label right", text: "High" }), dot);
  const draw = () => {
    const { pitch, size } = get();
    dot.style.left = `${(clamp(Math.log2(pitch)) + 1) * 50}%`;
    dot.style.top = `${(1 - clamp(Math.log2(size))) * 50}%`;
  };
  const set = (x, y) => {
    onInput({ pitch: +(2 ** clamp(x)).toFixed(2), size: +(2 ** clamp(y)).toFixed(2) });
    draw();
  };
  const at = (e) => {
    const r = pad.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  let held = false;
  pad.addEventListener("pointerdown", (e) => {
    held = true;
    pad.setPointerCapture(e.pointerId);
    at(e);
  });
  pad.addEventListener("pointermove", (e) => held && at(e));
  const end = () => {
    if (held) onDone();
    held = false;
  };
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);
  const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  pad.addEventListener("keydown", (e) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const { pitch, size } = get();
    set(Math.log2(pitch) + step[0] * 0.05, Math.log2(size) + step[1] * 0.05);
  });
  pad.addEventListener("keyup", (e) => STEPS[e.key] && onDone());
  draw();
  return { el: pad, draw };
}
