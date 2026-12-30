// Type to talk: type a line, or tap a quick phrase, and the toy says it with
// the phone's own speech, in a pitch and speed that suit the voice in use.

import { h, openSheet } from "./dom.js";
import { MAX_PHRASES, MAX_PHRASE } from "../speech/phrases.js";

const LONG_PRESS_MS = 550;

export function openTypeToTalk(app) {
  const { speech, phrases } = app;
  const field = h("input", {
    class: "text-input", id: "say-text", type: "text", maxlength: "1000", enterkeyhint: "send", autocomplete: "off",
    "aria-label": "What the toy says", placeholder: "Type what the toy says",
  });
  const note = h("p", { class: "notice", id: "say-note", role: "status", hidden: true });
  const speakBtn = h("button", { class: "pill primary", type: "button", id: "say-go", text: "Speak" });
  const stopBtn = h("button", { class: "pill", type: "button", id: "say-stop", text: "Stop" });
  const chips = h("div", { class: "chips", id: "phrase-chips", role: "group", "aria-label": "Quick phrases" });
  const editBtn = h("button", { class: "pill quiet", type: "button", id: "phrases-edit", "aria-pressed": "false", text: "Edit phrases" });
  const editor = h("div", { class: "stack", id: "phrase-editor", hidden: true });
  let editing = false;

  const tell = (text) => {
    note.textContent = text || "";
    note.hidden = !text;
  };
  const say = (text) => tell(app.say(text));

  const drawStop = () => {
    stopBtn.disabled = !speech.speaking;
  };

  // index is a phrase's place in the list, or -1 for a new one.
  const openEditor = (index, start = "") => {
    const was = phrases.list[index]; // the list may change in another tab meanwhile
    const input = h("input", {
      class: "text-input", id: "phrase-text", type: "text", maxlength: String(MAX_PHRASE), autocomplete: "off",
      "aria-label": index < 0 ? "New phrase" : "Phrase", value: index < 0 ? start : was,
    });
    const problem = h("p", { class: "notice", role: "status", hidden: true });
    const close = () => {
      editor.hidden = true;
      editor.replaceChildren();
    };
    const save = () => {
      const at = index < 0 ? -1 : phrases.list.indexOf(was);
      const ok = at < 0 ? phrases.add(input.value) : phrases.edit(at, input.value);
      if (!ok) {
        problem.textContent = !input.value.trim() ? "Type a phrase first."
          : at < 0 && phrases.list.length >= MAX_PHRASES ? `There is room for ${MAX_PHRASES} phrases. Delete one first.`
          : "That phrase is already in the list.";
        problem.hidden = false;
        return;
      }
      close();
      drawChips();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") save();
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
    editor.replaceChildren(
      h("h3", { text: index < 0 ? "Add a phrase" : "Change this phrase" }),
      input,
      problem,
      h("div", { class: "row" },
        h("button", { class: "pill primary", type: "button", id: "phrase-save", text: "Save", onclick: save }),
        index < 0 ? null : h("button", { class: "pill quiet", type: "button", id: "phrase-delete", text: "Delete", onclick: () => {
          phrases.remove(phrases.list.indexOf(was));
          close();
          drawChips();
        } }),
        h("button", { class: "pill quiet", type: "button", id: "phrase-cancel", text: "Cancel", onclick: close })));
    editor.hidden = false;
    input.focus();
  };

  const chip = (text, index) => {
    const btn = h("button", { class: "chip", type: "button", dataset: { phrase: String(index) }, text });
    let timer = null, long = false;
    btn.addEventListener("pointerdown", () => {
      long = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        long = true;
        openEditor(index);
      }, LONG_PRESS_MS);
    });
    for (const end of ["pointerup", "pointercancel", "pointerleave"]) btn.addEventListener(end, () => clearTimeout(timer));
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      clearTimeout(timer);
      if (!long) openEditor(index);
      long = true;
    });
    btn.addEventListener("click", () => {
      if (long) {
        long = false;
        return;
      }
      if (editing) openEditor(index);
      else say(text);
    });
    return btn;
  };

  function drawChips() {
    chips.replaceChildren(
      ...phrases.list.map(chip),
      h("button", { class: "chip", type: "button", id: "phrase-add", "aria-label": "Add a phrase", text: "+", onclick: () => openEditor(-1, field.value.trim()) }));
  }

  editBtn.addEventListener("click", () => {
    editing = !editing;
    editBtn.setAttribute("aria-pressed", String(editing));
    editBtn.textContent = editing ? "Done" : "Edit phrases";
    chips.classList.toggle("editing", editing);
  });
  speakBtn.addEventListener("click", () => say(field.value));
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      say(field.value);
    }
  });
  stopBtn.addEventListener("click", () => speech.cancel());
  speech.addEventListener("change", drawStop);
  phrases.addEventListener("change", drawChips);

  drawChips();
  drawStop();
  const sheet = openSheet("Type to talk", [
    h("p", { class: "muted", text: "Tap a phrase or type a line. The toy says it in a voice that suits the one in use. Press Talk or Stop to cut it off. Hold a phrase to change it." }),
    chips,
    h("div", { class: "row" }, editBtn),
    editor,
    field,
    note,
    h("div", { class: "row" }, speakBtn, stopBtn),
    h("p", { class: "muted", text: phrases.name
      ? `Write {name} in a phrase to say ${phrases.name}.`
      : "Write {name} in a phrase to say your child's name. Set the name in Settings, under Typed speech." }),
  ], { id: "type-sheet", onClose: () => {
    speech.removeEventListener("change", drawStop);
    phrases.removeEventListener("change", drawChips);
  } });
  field.focus();
  return sheet;
}
