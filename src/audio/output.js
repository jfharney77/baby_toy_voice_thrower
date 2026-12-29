// The output end of the graph: everything audible joins `bus`, passes the
// master volume, then the safety limiter. This module makes the only
// connections to the speaker in the whole app (directly, or through a media
// element while the page is in the background), and the only feed to a remote
// speaker. All of them come after the limiter.

import { DEFAULT_CEILING_DB } from "./dsp/limiter.js";

export const VOLUME_MIN_DB = -30;
export const DEFAULT_VOLUME = 0.35;
export const CEILING = Math.pow(10, DEFAULT_CEILING_DB / 20);

export const volumeToGain = (v) => Math.pow(10, (VOLUME_MIN_DB * (1 - Math.min(1, Math.max(0, v)))) / 20);

export class Output {
  constructor(ctx) {
    this.ctx = ctx;
    this.bus = new GainNode(ctx, { gain: 1 });
    this.master = new GainNode(ctx, { gain: volumeToGain(DEFAULT_VOLUME) });
    this.limiter = new AudioWorkletNode(ctx, "limiter-processor", {
      numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
      channelCount: 1, channelCountMode: "explicit", channelInterpretation: "speakers",
    });
    // Post-limiter tap for meters and tests. Nothing audible hangs off it.
    this.tap = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0 });
    this.bus.connect(this.master).connect(this.limiter);
    this.limiter.connect(this.tap);
    // `local` is the switch for this device's own speaker. It is closed
    // while the sound is being sent to a remote speaker instead.
    this.local = new GainNode(ctx, { gain: 1 });
    this.limiter.connect(this.local).connect(ctx.destination);
    this.localOn = true;
    this.background = false;
    this.carrier = null; // { gain, el }: see arm()
    this.remote = null;
    this.volume = DEFAULT_VOLUME;
    this.cap = 1; // highest volume anyone has allowed
    this.onFault = null;
    this.limiter.port.onmessage = (e) => {
      if (e.data.type === "fault" && this.onFault) this.onFault(e.data.count);
    };
  }

  setVolume(v, rampSec = 0.03) {
    this.volume = Math.min(this.cap, Math.max(0, v));
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(volumeToGain(this.volume), t, rampSec / 3);
  }

  setLocal(on) {
    this.localOn = on;
    this._route();
  }

  // Phones that stop a page's own sound in the background may let a media
  // element play on. Call from a tap: the element starts now, silent, because
  // it could not be started once the screen is off.
  arm() {
    if (!this.carrier) {
      const gain = new GainNode(this.ctx, { gain: 0 });
      const out = new MediaStreamAudioDestinationNode(this.ctx, { channelCount: 1 });
      this.limiter.connect(gain).connect(out);
      const el = new Audio();
      el.srcObject = out.stream;
      for (const e of ["playing", "pause"]) el.addEventListener(e, () => this._route());
      this.carrier = { gain, el };
    }
    if (this.carrier.el.paused) this.carrier.el.play().catch(() => {}); // refused: the direct way stays
  }

  disarm() {
    if (this.carrier) this.carrier.el.pause();
  }

  setBackground(on) {
    this.background = on;
    this._route();
  }

  // One way to this device's speaker at a time, and none while a remote
  // speaker is in use.
  _route() {
    const t = this.ctx.currentTime;
    const carried = this.background && this.localOn && !!this.carrier && !this.carrier.el.paused;
    this.local.gain.setTargetAtTime(this.localOn && !carried ? 1 : 0, t, 0.01);
    if (this.carrier) this.carrier.gain.gain.setTargetAtTime(carried ? 1 : 0, t, 0.01);
  }

  // Lowers the volume to at most `v` after `sec` seconds, on the audio clock,
  // so it happens even if the page's own timers have stopped. The next
  // setVolume replaces it.
  lowerAt(v, sec) {
    this.master.gain.setTargetAtTime(volumeToGain(Math.min(this.volume, v)), this.ctx.currentTime + Math.max(0, sec), 0.3);
  }

  // The limited output as a stream, for sending to a remote speaker.
  remoteStream() {
    if (!this.remote) {
      this.remote = new MediaStreamAudioDestinationNode(this.ctx, { channelCount: 1 });
      this.limiter.connect(this.remote);
    }
    return this.remote.stream;
  }

  // Input that skips the volume control: only for the loudness setup tone,
  // which has to show the loudest the app can ever be.
  get ceilingInput() {
    return this.limiter;
  }

  // Largest absolute sample at the speaker over the last ~40 ms.
  peak() {
    const buf = (this._buf ||= new Float32Array(this.tap.fftSize));
    this.tap.getFloatTimeDomainData(buf);
    let p = 0;
    for (let i = 0; i < buf.length; i++) p = Math.max(p, Math.abs(buf[i]));
    return p;
  }
}
