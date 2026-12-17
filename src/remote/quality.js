// How good the connection between the two devices is, and how far it has got.

export const STEPS = ["Pairing", "Other device", "Sound"];
export const stepsDone = (state) => ({ waiting: 1, connecting: 2, connected: 3 })[state] || 0;

export function rateLink({ rttMs = null, loss = 0 }) {
  const rtt = rttMs === null ? 0 : rttMs;
  const word = rtt < 150 && loss < 0.02 ? "Good" : rtt < 350 && loss < 0.08 ? "Fair" : "Poor";
  return { word, text: `${word} connection${rttMs === null ? "" : `, ${Math.round(rttMs)} ms there and back`}` };
}

// Picks what matters out of a WebRTC statistics report.
export function readStats(report, last = {}) {
  let rttMs = null, level = null, got = 0, lost = 0, fraction = null;
  report.forEach((s) => {
    if (s.type === "candidate-pair" && s.state === "succeeded" && s.nominated && s.currentRoundTripTime !== undefined) rttMs = s.currentRoundTripTime * 1000;
    if (s.type === "inbound-rtp" && s.kind === "audio") {
      got = s.packetsReceived || 0;
      lost = s.packetsLost || 0;
      level = s.audioLevel ?? null;
    }
    if (s.type === "remote-inbound-rtp" && s.fractionLost !== undefined) fraction = s.fractionLost;
  });
  // Loss since the last look, not since the beginning.
  const dGot = got - (last.got || 0), dLost = Math.max(0, lost - (last.lost || 0));
  const loss = fraction !== null ? fraction : dGot + dLost > 0 ? dLost / (dGot + dLost) : 0;
  return { rttMs, loss, level, got, lost };
}

// Reads a link's quality every two seconds while it is connected.
export class LinkMeter extends EventTarget {
  constructor(link, everyMs = 2000) {
    super();
    this.link = link;
    this.quality = null;
    this.everyMs = everyMs;
    this._timer = 0;
    this._last = {};
    link.addEventListener("state", () => this._sync());
    this._sync();
  }

  _sync() {
    const on = this.link.state === "connected";
    if (on && !this._timer) {
      this._last = {};
      this._timer = setInterval(() => this._read(), this.everyMs);
      setTimeout(() => this._read(), 300);
    } else if (!on && this._timer) {
      clearInterval(this._timer);
      this._timer = 0;
      this.quality = null;
      this.dispatchEvent(new Event("change"));
    }
  }

  async _read() {
    const pc = this.link.pc;
    if (!pc || !this._timer) return;
    try {
      this._last = readStats(await pc.getStats(), this._last);
    } catch {
      return;
    }
    if (!this._timer) return;
    this.quality = rateLink(this._last);
    this.dispatchEvent(new Event("change"));
  }
}
