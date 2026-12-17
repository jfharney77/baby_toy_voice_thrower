// Slide-up-to-lock for the Talk button, with a time limit so a forgotten
// lock cannot leave the microphone open.

export const LATCH_MS = 60000;
const SLIDE_PX = 70;

export class Latch {
  constructor(engine, onChange) {
    this.engine = engine;
    this.onChange = onChange;
    this.limitMs = LATCH_MS;
    this.on = false;
    this._timer = 0;
    this._ends = 0;
    const drop = () => this.release();
    window.addEventListener("blur", drop);
    document.addEventListener("sheetopen", drop);
    document.addEventListener("visibilitychange", () => document.hidden && drop());
    engine.addEventListener("talk", (e) => {
      if (!e.detail) this._clear();
    });
  }

  // Finger movement since the press, in pixels.
  moved(dx, dy) {
    if (this.on || !this.engine.talking || dy > -SLIDE_PX || Math.abs(dx) > Math.abs(dy)) return;
    this.on = true;
    this._ends = performance.now() + this.limitMs;
    this._timer = setInterval(() => (performance.now() >= this._ends ? this.release() : this.onChange()), 250);
    this.onChange();
  }

  release() {
    if (this.on) this.engine.setTalk(false);
  }

  get secondsLeft() {
    return Math.max(0, Math.ceil((this._ends - performance.now()) / 1000));
  }

  get label() {
    return this.secondsLeft <= 10 ? `Stopping in ${this.secondsLeft}` : "Locked on. Tap to stop";
  }

  _clear() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this._timer);
    this.onChange();
  }
}
