// Toy chips on the main screen and the sheet for editing toys.

import { h, openSheet } from "./dom.js";
import { pictureButton } from "./pictures.js";
import { toast } from "./toast.js";
import { MAX_TOYS } from "../profiles.js";
import { agoText } from "./about.js";

export function renderToys(app, el) {
  const { toys, activeId } = app.toys;
  el.hidden = toys.length < 2;
  const key = JSON.stringify([activeId, toys.map((t) => [t.id, t.name, t.emoji])]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(...toys.map((t) => h("button", {
    class: "chip", type: "button", text: `${t.emoji} ${t.name}`, "aria-pressed": String(t.id === activeId), dataset: { toy: t.id }, onclick: () => app.selectToy(t.id),
  })));
}

export function openToys(app) {
  const list = h("div", { class: "stack" });
  const draw = () => {
    list.replaceChildren(...app.toys.toys.map((t) => {
      const picture = pictureButton(t.emoji, `Picture for ${t.name}`, (emoji) => {
        app.toys.update(t.id, { emoji });
        app.refresh();
      });
      const name = h("input", { class: "text-input grow", type: "text", maxlength: "20", value: t.name, "aria-label": "Toy name", dataset: { toyName: t.id }, onchange: () => {
        if (name.value.trim()) app.toys.update(t.id, { name: name.value });
        draw();
        app.refresh();
      } });
      const voice = app.library.get(t.voiceId) || app.library.get("normal");
      const on = t.id === app.toys.activeId;
      return h("div", { class: "card" },
        h("div", { class: "row nowrap" }, picture.el, name),
        h("p", { class: "muted", text: `${voice.name} voice at ${Math.round(t.volume * 100)}%${on ? ". In use now." : ""}` }),
        h("p", { class: "muted", dataset: { toyCheck: t.id }, text: `Loudness check: ${agoText(t.loudnessAt).toLowerCase()}.` }),
        h("div", { class: "row" },
          on ? null : h("button", { class: "pill", type: "button", text: "Use", dataset: { useToy: t.id }, onclick: () => {
            app.selectToy(t.id);
            draw();
          } }),
          app.toys.toys.length > 1 ? h("button", { class: "pill quiet", type: "button", text: "Delete", dataset: { deleteToy: t.id }, onclick: () => {
            const wasOn = t.id === app.toys.activeId;
            const at = app.toys.toys.indexOf(t);
            const next = app.toys.remove(t.id);
            if (wasOn) app.selectToy(next.id);
            app.refresh();
            draw();
            toast(`${t.name} was removed.`, { ms: 6000, action: { label: "Undo", run: () => {
              if (!app.toys.restore(t, at)) return toast("There is no room to put it back.");
              if (wasOn) app.selectToy(t.id);
              app.refresh();
              if (list.isConnected) draw();
            } } });
          } }) : null));
    }));
    add.hidden = app.toys.toys.length >= MAX_TOYS;
  };
  const add = h("button", { class: "pill primary", type: "button", id: "toy-add", text: "Add a toy", onclick: () => {
    const toy = app.toys.add({ name: app.toys.nextName(), emoji: "🐰", voiceId: app.preset().id, volume: app.settings.volume, sounds: app.toys.active.sounds });
    app.selectToy(toy.id);
    draw();
    const input = list.querySelector(`[data-toy-name="${toy.id}"]`);
    input.focus();
    input.select();
  } });
  draw();
  openSheet("Toys", [
    h("p", { class: "muted", text: "Each toy remembers its own voice, volume, starred sounds and loudness check. Pick the toy, then set its voice and volume on the main screen." }),
    list, h("div", { class: "row" }, add),
    h("p", { class: "muted", text: "The app cannot choose the speaker. Connect the right toy's speaker in your phone's Bluetooth settings." }),
  ], { id: "toys-sheet" });
}
