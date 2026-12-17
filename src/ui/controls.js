// Small form controls shared by the sheets.

import { h } from "./dom.js";

// A row of buttons where one is chosen. options: [[value, label], ...]
export function choice(label, options, value, onPick, { id = null } = {}) {
  const row = h("div", { class: "choice", role: "group", "aria-label": label, id });
  const draw = () => {
    for (const b of row.children) b.setAttribute("aria-pressed", String(b.dataset.value === String(value)));
  };
  row.append(...options.map(([v, text]) => h("button", {
    type: "button", text, dataset: { value: String(v) },
    onclick: () => {
      value = v;
      draw();
      onPick(v);
    },
  })));
  draw();
  return h("div", { class: "field" }, h("span", { text: label }), row);
}

export function switchRow(label, on, onChange, { id = null, note = null } = {}) {
  const btn = h("button", {
    class: "toggle flat", type: "button", role: "switch", "aria-checked": String(on), id,
    onclick: () => {
      on = !on;
      btn.setAttribute("aria-checked", String(on));
      onChange(on);
    },
  }, h("span", { class: "toggle-knob", "aria-hidden": "true" }), h("span", { text: label }));
  return note ? h("div", {}, btn, h("p", { class: "muted", text: note })) : btn;
}

export function slider(label, { min, max, step, value, format, id = null }, onInput) {
  const out = h("output", { text: format(value) });
  const input = h("input", {
    type: "range", min: String(min), max: String(max), step: String(step), value: String(value), "aria-label": label, id,
    oninput: () => {
      out.textContent = format(Number(input.value));
      onInput(Number(input.value));
    },
  });
  return h("label", { class: "field" }, h("span", {}, label, out), input);
}

// Round filter buttons where one is on.
export function chips(label, options, value, onPick) {
  const row = h("div", { class: "chips", role: "group", "aria-label": label });
  const draw = () => {
    for (const b of row.children) b.setAttribute("aria-pressed", String(b.dataset.value === String(value)));
  };
  row.append(...options.map(([v, text]) => h("button", { class: "chip", type: "button", text, dataset: { value: String(v) }, onclick: () => {
    value = v;
    draw();
    onPick(v);
  } })));
  draw();
  return row;
}
