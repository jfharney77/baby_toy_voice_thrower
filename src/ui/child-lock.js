// Child lock: everything but the Talk button stops responding until the
// padlock is held for two seconds. It stays on when the page is reloaded.

import { bindHold } from "./dom.js";
import { toast } from "./toast.js";

export const UNLOCK_MS = 2000;
// Not one of the settings: those go into backups, and a second tab saves its
// own copy of them.
export const LOCK_KEY = "vt.lock.v1";

export class ChildLock {
  constructor(button, parts, { storage = globalThis.localStorage, onUnlock = () => {} } = {}) {
    this.storage = storage;
    this.button = button;
    this.parts = parts;
    this.on = false;
    let timer = 0;
    let justLocked = false;
    bindHold(button, {
      onDown: () => {
        if (!this.on) {
          this.set(true);
          justLocked = true;
          toast("Locked. Only Talk works. Hold the padlock for two seconds to unlock.", { ms: 5000 });
          return;
        }
        justLocked = false;
        button.classList.add("unlocking");
        timer = setTimeout(() => {
          timer = 0;
          button.classList.remove("unlocking");
          this.set(false);
          toast("Unlocked.", { ms: 2000 });
          onUnlock();
        }, UNLOCK_MS);
      },
      onUp: () => {
        button.classList.remove("unlocking");
        if (timer) {
          clearTimeout(timer);
          timer = 0;
          if (!justLocked) toast("Hold the padlock for two seconds to unlock.");
        }
      },
    });
  }

  // Call once at the start. Returns true if the lock was left on.
  restore() {
    try {
      if (this.storage.getItem(LOCK_KEY)) this.set(true);
    } catch {}
    return this.on;
  }

  set(on) {
    this.on = on;
    try {
      if (on) this.storage.setItem(LOCK_KEY, "1");
      else this.storage.removeItem(LOCK_KEY);
    } catch {
      // Private mode or full storage: locked for this visit only.
    }
    for (const el of this.parts) el.inert = on;
    document.documentElement.toggleAttribute("data-locked", on);
    this.button.setAttribute("aria-pressed", String(on));
    this.button.setAttribute("aria-label", on ? "Child lock is on. Hold for two seconds to unlock" : "Child lock");
    this.button.firstElementChild.textContent = on ? "🔒" : "🔓";
  }
}
