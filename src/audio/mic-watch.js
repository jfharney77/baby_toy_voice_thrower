// Notices when the microphone is being shouted into or hears nothing. Fed
// with the largest raw sample since the last call; no Web Audio in here.

const CLIP = 0.97;
const CLIPS_NEEDED = 3;
const LOUD_HOLD_MS = 3000;
const SILENCE = 0.004;
const SILENT_AFTER_MS = 2000;

export class MicWatch {
  constructor() {
    this.state = "ok"; // ok, loud, silent
    this._reset();
    this._loudUntil = 0;
  }

  _reset() {
    this._since = null;
    this._clips = 0;
    this._heard = false;
  }

  // Returns the state: "loud" lingers for a few seconds so it can be read.
  update(peak, talking, now) {
    if (!talking) this._reset();
    else {
      if (this._since === null) this._since = now;
      if (peak > SILENCE) this._heard = true;
      if (peak >= CLIP) this._clips++;
      if (this._clips >= CLIPS_NEEDED) {
        this._loudUntil = now + LOUD_HOLD_MS;
        this._clips = 0;
      }
    }
    if (now < this._loudUntil) this.state = "loud";
    else if (talking && !this._heard && now - this._since >= SILENT_AFTER_MS) this.state = "silent";
    else this.state = "ok";
    return this.state;
  }
}
