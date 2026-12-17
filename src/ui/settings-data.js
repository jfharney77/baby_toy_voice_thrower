// Backup, restore and starting over.

import { h } from "./dom.js";
import { toast } from "./toast.js";
import { makeBackup, readBackup } from "../backup.js";

export function dataCard(app) {
  const save = h("button", { class: "pill", type: "button", id: "backup-save", text: "Save a backup", onclick: () => {
    const url = URL.createObjectURL(new Blob([makeBackup(app)], { type: "application/json" }));
    h("a", { href: url, download: "toy-voice-backup.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } });
  const file = h("input", { type: "file", accept: "application/json,.json", hidden: true, id: "backup-file", onchange: async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    try {
      if (f.size > 1e6) throw new Error("That file is too big to be a backup.");
      const data = readBackup(await f.text(), app.settings);
      if (!confirm("Replace the voices and settings on this phone with the ones in the backup?")) return;
      app.restore(data);
      toast("Backup restored.");
    } catch (err) {
      toast(err.message, { ms: 7000 });
    }
  } });
  return h("div", { class: "card", id: "data-card" },
    h("h3", { text: "Backup" }),
    h("p", { class: "muted", text: "Saves your voices, stars and settings to a file you can load on another phone." }),
    h("div", { class: "row" }, save, h("button", { class: "pill quiet", type: "button", text: "Load a backup", onclick: () => file.click() }), file));
}
