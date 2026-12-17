// Child lock: everything but the Talk button stops responding until the
// padlock is held for two seconds.

import { bindHold } from "./dom.js";
import { toast } from "./toast.js";

export const UNLOCK_MS = 2000;

export class ChildLock {
  constructor(button, parts) {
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

  set(on) {
    this.on = on;
    for (const el of this.parts) el.inert = on;
    document.documentElement.toggleAttribute("data-locked", on);
    this.button.setAttribute("aria-pressed", String(on));
    this.button.setAttribute("aria-label", on ? "Child lock is on. Hold for two seconds to unlock" : "Child lock");
    this.button.firstElementChild.textContent = on ? "🔒" : "🔓";
  }
}
