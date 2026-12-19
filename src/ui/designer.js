// The voice designer: sliders for every stage of a voice, heard live.

import { h, openSheet, bindHold, copyText } from "./dom.js";
import { pictureButton } from "./pictures.js";
import { pitchPad } from "./pad.js";
import { toast } from "./toast.js";
import { shareLink, voiceLink } from "./share.js";
import { RANGES, exportPreset, validatePreset } from "../audio/voices.js";

const STAGES = [
  { key: "shifter", title: "Voice", always: true, fields: [
    ["pitchRatio", "Pitch", 0.01, (v) => `${v.toFixed(2)}×`],
    ["formantRatio", "Size of the creature", 0.01, (v) => (v < 0.97 ? "bigger" : v > 1.03 ? "smaller" : "same") + ` (${v.toFixed(2)})`],
  ], defaults: { pitchRatio: 1, formantRatio: 1, mode: "psola" } },
  { key: "ring", title: "Robot buzz", fields: [["hz", "Buzz speed", 1, (v) => `${v} Hz`], ["mix", "Amount", 0.01, pct]], defaults: { hz: 60, mix: 0.6 } },
  { key: "vibrato", title: "Wobble", fields: [["rateHz", "Speed", 0.1, (v) => `${v.toFixed(1)} Hz`], ["depthMs", "Depth", 0.1, (v) => `${v.toFixed(1)} ms`]], defaults: { rateHz: 5, depthMs: 1 } },
  { key: "crush", title: "Crunch", fields: [["rateHz", "Clarity", 100, (v) => `${(v / 1000).toFixed(1)} kHz`], ["bits", "Smoothness", 1, (v) => `${v} bits`], ["mix", "Amount", 0.01, pct]], defaults: { rateHz: 8000, bits: 8, mix: 1 } },
  { key: "whisper", title: "Whisper", fields: [["mix", "Amount", 0.01, pct]], defaults: { mix: 0.5 } },
  { key: "tone", title: "Tone", fields: [["lowShelfDb", "Bass", 0.5, dB], ["highShelfDb", "Treble", 0.5, dB], ["peakHz", "Middle at", 50, (v) => `${v} Hz`], ["peakDb", "Middle", 0.5, dB]], defaults: { lowShelfDb: 0, highShelfDb: 0, peakHz: 1000, peakDb: 0 } },
  { key: "space", title: "Echo", fields: [["delayMs", "Gap", 5, (v) => `${v} ms`], ["feedback", "Repeats", 0.01, pct], ["mix", "Amount", 0.01, pct]], defaults: { delayMs: 120, feedback: 0.3, mix: 0.2 } },
];
function pct(v) { return `${Math.round(v * 100)}%`; }
function dB(v) { return `${v > 0 ? "+" : ""}${v} dB`; }

const STAGE_KEYS = STAGES.map((s) => s.key);
const copyOf = (x) => JSON.parse(JSON.stringify(x));
const HISTORY = 50;

export function openDesigner(app, source, onDone = () => {}, { copy = false } = {}) {
  const editing = !source.builtIn && !copy;
  const draft = copyOf(source);
  draft.builtIn = false;
  if (!editing) {
    draft.id = app.library.newId();
    draft.name = (copy ? `${source.name.slice(0, 19)} copy` : `My ${source.name}`).slice(0, 24);
  }
  const original = app.preset();
  const apply = () => app.engine.setPreset(draft);
  const msg = h("p", { class: "muted" });

  // --- Undo and redo: each finished change is one step ---
  const snapshot = () => JSON.stringify([...STAGE_KEYS, "gainDb"].map((k) => draft[k]));
  const past = [snapshot()];
  let future = [];
  const load = (snap) => {
    const values = JSON.parse(snap);
    [...STAGE_KEYS, "gainDb"].forEach((k, i) => (draft[k] = values[i]));
    drawAll();
    apply();
  };
  const commit = () => {
    const now = snapshot();
    if (now !== past[past.length - 1]) {
      past.push(now);
      if (past.length > HISTORY + 1) past.shift();
      future = [];
    }
    drawHistory();
  };
  const undo = h("button", { class: "pill quiet", type: "button", id: "designer-undo", text: "Undo", onclick: () => {
    if (past.length < 2) return;
    future.push(past.pop());
    load(past[past.length - 1]);
  } });
  const redo = h("button", { class: "pill quiet", type: "button", id: "designer-redo", text: "Redo", onclick: () => {
    if (!future.length) return;
    past.push(future.pop());
    load(past[past.length - 1]);
  } });
  const drawHistory = () => {
    undo.disabled = past.length < 2;
    redo.disabled = !future.length;
  };

  // --- Sliders ---
  const field = (holder, key, range, step, label, fmt, title, dataField, after = () => {}) => {
    const out = h("output", { text: fmt(holder[key]) });
    const input = h("input", {
      type: "range", min: String(range[0]), max: String(range[1]), step: String(step), value: String(holder[key]),
      "aria-label": `${title}: ${label}`, dataset: { field: dataField },
      oninput: () => {
        holder[key] = Math.min(range[1], Math.max(range[0], Number(input.value)));
        out.textContent = fmt(holder[key]);
        after();
        apply();
      },
      onchange: commit,
    });
    return h("label", { class: "field" }, h("span", {}, label, out), input);
  };

  const pad = pitchPad({
    get: () => ({ pitch: draft.shifter.pitchRatio, size: draft.shifter.formantRatio }),
    onInput: ({ pitch, size }) => {
      // Size only works on its own with the natural method.
      Object.assign(draft.shifter, { pitchRatio: pitch, formantRatio: size, mode: "psola" });
      cards.get("shifter").draw();
      apply();
    },
    onDone: commit,
  });

  const cards = new Map(STAGES.map((stage) => {
    const fields = h("div", { class: "stack" });
    const el = h("div", { class: "card stage" });
    let folded = false;
    const toggle = stage.always ? null : h("input", {
      type: "checkbox", "aria-label": `${stage.title} on`, dataset: { stage: stage.key },
      onchange: () => {
        draft[stage.key] = toggle.checked ? { ...stage.defaults } : null;
        folded = false;
        draw();
        apply();
        commit();
      },
    });
    const fold = stage.always ? h("h3", { text: stage.title }) : h("button", {
      class: "fold", type: "button", dataset: { fold: stage.key },
      onclick: () => {
        folded = !folded;
        draw();
      },
    }, h("span", { class: "chevron", "aria-hidden": "true", text: "▸" }), stage.title);
    const draw = () => {
      const values = draft[stage.key];
      const open = !!values && !folded;
      el.classList.toggle("off", !values);
      if (toggle) {
        toggle.checked = !!values;
        fold.disabled = !values;
        fold.setAttribute("aria-expanded", String(open));
      }
      fields.hidden = !open;
      fields.replaceChildren(...(open ? stage.fields.map(([key, label, step, fmt]) =>
        field(values, key, RANGES[stage.key][key], step, label, fmt, stage.title, `${stage.key}.${key}`, stage.key === "shifter" ? pad.draw : undefined)) : []));
      if (stage.key === "shifter") {
        const select = h("select", { "aria-label": "Pitch method", onchange: () => {
          values.mode = select.value;
          apply();
          commit();
        } },
          h("option", { value: "psola", text: "Natural (keeps the creature's size separate)" }),
          h("option", { value: "granular", text: "Simple (size follows pitch)" }));
        select.value = values.mode;
        fields.append(h("label", { class: "field" }, h("span", { text: "Method" }), select));
      }
    };
    el.append(h("div", { class: "stage-head" }, fold, toggle ? h("label", { class: "check" }, toggle, "On") : null),
      ...(stage.key === "shifter" ? [pad.el] : []), fields);
    return [stage.key, { el, draw }];
  }));

  const loudness = h("div", {});
  const drawAll = () => {
    for (const c of cards.values()) c.draw();
    pad.draw();
    loudness.replaceChildren(field(draft, "gainDb", RANGES.gainDb, 0.5, "How loud this voice is", dB, "Loudness", "gainDb"));
    drawHistory();
  };
  drawAll();

  const name = h("input", { class: "text-input", type: "text", maxlength: "24", value: draft.name, "aria-label": "Voice name" });
  const emoji = pictureButton(draft.emoji);
  const named = () => ({ ...draft, name: name.value.trim() || "Voice", emoji: emoji.value });

  // --- Listening ---
  const talk = h("button", { class: "mini-talk", type: "button", "aria-pressed": "false", text: "Hold to try it" });
  bindHold(talk, {
    onDown: async () => {
      if (!(await app.ensureMic())) return;
      app.engine.setTalk(true);
      talk.setAttribute("aria-pressed", "true");
    },
    onUp: () => {
      app.engine.setTalk(false);
      talk.setAttribute("aria-pressed", "false");
    },
  });
  const compare = h("button", { class: "pill quiet hold", type: "button", id: "designer-compare", "aria-pressed": "false", text: "Hold for original" });
  bindHold(compare, {
    onDown: () => {
      app.engine.setPreset(source);
      compare.setAttribute("aria-pressed", "true");
    },
    onUp: () => {
      apply();
      compare.setAttribute("aria-pressed", "false");
    },
  });

  let saved = false;
  const trying = (fn) => () => {
    try {
      const r = fn();
      if (r && r.catch) r.catch((err) => (msg.textContent = err.message));
    } catch (err) {
      msg.textContent = err.message;
    }
  };
  const save = trying(() => {
    draft.name = name.value.trim();
    draft.emoji = emoji.value;
    const clean = app.library.put(validatePreset(draft));
    saved = true;
    app.selectVoice(clean.id);
    onDone();
    sheet.close();
  });
  const remove = () => {
    const gone = app.library.remove(draft.id);
    saved = true;
    app.selectVoice("normal");
    onDone();
    sheet.close();
    toast(`${gone.preset.name} was deleted.`, { ms: 6000, action: { label: "Undo", run: () => {
      app.library.restore(gone);
      app.selectVoice(gone.preset.id);
      onDone();
    } } });
  };

  const actions = h("div", { class: "row" },
    h("button", { class: "pill primary", type: "button", text: editing ? "Save" : "Save as new voice", onclick: save }),
    h("button", { class: "pill quiet", type: "button", text: "Reset", onclick: () => {
      for (const k of [...STAGE_KEYS, "gainDb"]) draft[k] = copyOf(source[k]);
      drawAll();
      apply();
      commit();
    } }),
    h("button", { class: "pill quiet", type: "button", id: "designer-share", text: "Share", onclick: trying(() => {
      const p = validatePreset(named());
      return shareLink(`${p.name} voice`, voiceLink(p), "Voice link copied. Open it on another phone to add the voice.");
    }) }),
    h("button", { class: "pill quiet", type: "button", text: "Copy code", onclick: trying(async () => {
      const code = exportPreset(named());
      msg.textContent = (await copyText(code)) ? "Voice code copied. Paste it on another phone under Voices, Add from a code or link." : code;
    }) }),
    editing ? h("button", { class: "pill quiet", type: "button", text: "Delete", onclick: remove }) : null
  );

  apply();
  const sheet = openSheet(editing ? "Edit voice" : "Make a voice", [
    h("div", { class: "row" }, h("div", { style: "flex:1" }, name), emoji.el),
    h("div", { class: "row" }, undo, redo, compare, h("button", { class: "pill quiet", type: "button", id: "designer-listen", text: "🔈 Listen", onclick: () => app.listen() })),
    ...[...cards.values()].map((c) => c.el), h("div", { class: "card" }, loudness), msg, actions, talk,
  ], {
    id: "designer-sheet",
    onClose: () => {
      app.engine.setTalk(false);
      if (!saved) app.engine.setPreset(original);
    },
  });
}
