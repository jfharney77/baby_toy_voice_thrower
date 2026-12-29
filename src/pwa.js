// Installing, working offline, updating, and keeping the screen awake.

let prompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  prompt = e;
});
window.addEventListener("appinstalled", () => (prompt = null));

const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
export const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// "prompt": the browser can install it now. "apple": explain how. null: nothing to offer.
export function installState() {
  if (installed()) return null;
  return prompt ? "prompt" : apple() ? "apple" : null;
}

export async function install() {
  if (!prompt) return;
  const p = prompt;
  prompt = null;
  await p.prompt();
}

// Cached copies would hide edits while developing, so localhost skips this
// unless the address asks for it.
export async function registerWorker(app) {
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!("serviceWorker" in navigator) || (local && !new URLSearchParams(location.search).has("sw"))) return;
  try {
    const reg = await navigator.serviceWorker.register("sw.js");
    const offer = (worker) => {
      app.banner("A new version is ready.", { label: "Reload", run: () => {
        // Only a reload the person asked for; never one out of the blue.
        navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
        worker.postMessage("update-now");
      } });
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
      });
    });
  } catch {
    // No offline copy; the app works as before.
  }
}

export async function removeWorker() {
  if (!("serviceWorker" in navigator)) return;
  const base = new URL("./", document.baseURI).href;
  for (const reg of await navigator.serviceWorker.getRegistrations()) if (reg.scope === base) await reg.unregister();
  for (const key of await caches.keys()) if (key.startsWith("toy-voice-")) await caches.delete(key);
}

// Holds a screen wake lock while `wanted()` is true.
export class Awake {
  constructor(wanted) {
    this.wanted = wanted;
    this.lock = null;
    this._asking = false;
    document.addEventListener("visibilitychange", () => this.update());
  }

  async update() {
    const want = !document.hidden && this.wanted();
    if (!want && this.lock) {
      const lock = this.lock;
      this.lock = null;
      lock.release().catch(() => {});
    } else if (want && !this.lock && !this._asking && navigator.wakeLock) {
      this._asking = true;
      try {
        const lock = await navigator.wakeLock.request("screen");
        this.lock = lock;
        lock.addEventListener("release", () => {
          if (this.lock === lock) this.lock = null;
        });
      } catch {
        // Refused, for example on low battery. Carry on without it.
        this._asking = false;
        return;
      }
      this._asking = false;
      this.update(); // things may have changed while asking
    }
  }
}
