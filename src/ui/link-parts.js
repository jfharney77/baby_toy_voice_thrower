// Pieces shared by both ends of the remote speaker: the connection steps and
// the QR code.

import { h } from "./dom.js";
import { STEPS, stepsDone } from "../remote/quality.js";
import { qrSvg } from "../remote/qr.js";

export function linkSteps() {
  const el = h("ol", { class: "steps", "aria-hidden": "true" }, STEPS.map((text) => h("li", { text })));
  return {
    el,
    draw(state) {
      const done = stepsDone(state);
      [...el.children].forEach((li, i) => {
        li.dataset.step = i < done ? "done" : i === done && state !== "off" && state !== "replaced" ? "now" : "later";
      });
    },
  };
}

// Always dark on white, so cameras can read it in dark mode too.
export function qrCode(text) {
  const { size, path } = qrSvg(text);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${size} ${size}`, class: "qr", role: "img", "aria-label": "QR code with the speaker link", "shape-rendering": "crispEdges" })) svg.setAttribute(k, v);
  const bg = document.createElementNS(ns, "rect");
  for (const [k, v] of Object.entries({ width: size, height: size, fill: "#fff" })) bg.setAttribute(k, v);
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", path);
  p.setAttribute("fill", "#000");
  svg.append(bg, p);
  return svg;
}
