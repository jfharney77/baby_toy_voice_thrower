// Backup, restore and starting over.

import { h } from "./dom.js";
import { toast } from "./toast.js";
import { makeBackup, newPhoneId, readBackup, backupName, restoreQuestion } from "../backup.js";

export function dataCard(app, { checkLoudness, onRestored }) {
  const save = h("button", { class: "pill", type: "button", id: "backup-save", text: "Save a backup", onclick: () => {
    if (!app.settings.phoneId) {
      app.settings.phoneId = newPhoneId();
      app.save();
    }
    const url = URL.createObjectURL(new Blob([makeBackup(app)], { type: "application/json" }));
    h("a", { href: url, download: backupName(app.now()) }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } });
  const file = h("input", { type: "file", accept: "application/json,.json", hidden: true, id: "backup-file", onchange: async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    try {
      if (f.size > 1e6) throw new Error("That file is too big to be a backup.");
      const data = readBackup(await f.text(), app.settings);
      if (!confirm(restoreQuestion(data, app))) return;
      app.restore(data);
      onRestored();
      if (app.toys.active.askIn === 0) toast("Backup restored. Set a safe loudness again on this phone.", { ms: 10000, action: { label: "Set loudness", run: checkLoudness } });
      else toast("Backup restored.");
    } catch (err) {
      toast(err.message, { ms: 7000 });
    }
  } });
  return h("div", { class: "card", id: "data-card" },
    h("h3", { text: "Backup" }),
    h("p", { class: "muted", text: "Saves your voices, toys, stars, quick phrases and settings to a file you can load on another phone. If you have set your child's name, it is in the file too, so think about who you send it to. The other phone asks for the loudness check again." }),
    h("div", { class: "row" }, save, h("button", { class: "pill quiet", type: "button", text: "Load a backup", onclick: () => file.click() }), file));
}
