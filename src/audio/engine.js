// Owns the AudioContext and the graph:
//   mic -> sensitivity -> voice path (worklet, tone, echo) -> bus -> volume -> limiter -> speaker
//   soundboard and test tones -> bus
// Audio never goes anywhere except the speaker. Nothing is recorded.

import { Output } from "./output.js";
import { VoicePath } from "./chain.js";
import { babble } from "./babble.js";
import { openMic } from "./devices.js";
import { setAudioSession } from "./session.js";

const moduleUrl = (name) => new URL(`./worklets/${name}`, import.meta.url).href;

export class Engine extends EventTarget {
  constructor({ loopDelayMs = 0 } = {}) {
    super();
    this.ctx = null;
    this.output = null;
    this.voice = null;
    this.mic = null; // { stream, track, source, facts }
    this.preset = null;
    this.talking = false;
    this.handsFree = false;
    this.latencySamples = 0;
    this.level = 0;
    this.gateOpen = false;
    // Test hook: use a delayed copy of the app's own output as the "mic".
    this.loopDelayMs = loopDelayMs;
    this._starting = null;
    this._preview = null;
    this.micGain = 1;
  }

  get ready() {
    return !!this.ctx;
  }

  get running() {
    return !!this.ctx && this.ctx.state === "running";
  }

  get micOn() {
    return !!this.mic;
  }

  // Call from a tap. Safe to call again.
  async start() {
    if (this.ctx) {
      if (this.ctx.state !== "running") await this.ctx.resume();
      return;
    }
    if (!this._starting) this._starting = this._build();
    await this._starting;
  }

  async _build() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || !window.AudioWorkletNode) throw new Error("This browser cannot run the voice changer. Try a current version of Safari or Chrome.");
    const ctx = new Ctx({ latencyHint: "interactive" });
    try {
      await ctx.audioWorklet.addModule(moduleUrl("voice-processor.js"));
      await ctx.audioWorklet.addModule(moduleUrl("limiter-processor.js"));
    } catch (err) {
      ctx.close();
      this._starting = null;
      throw new Error("The audio engine could not load. Check your connection and reload the page.");
    }
    this.output = new Output(ctx);
    this.output.onFault = () => this.dispatchEvent(new CustomEvent("fault"));
    this.voice = new VoicePath(ctx, this.output.bus);
    // Microphone sensitivity, and a look at the raw signal before it.
    this.micIn = new GainNode(ctx, { gain: this.micGain });
    this.micIn.connect(this.voice.input);
    this.micTap = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0 });
    this.voice.port.onmessage = (e) => this._onVoiceMessage(e.data);
    this.ctx = ctx;
    ctx.onstatechange = () => this.dispatchEvent(new CustomEvent("state"));
    if (this.preset) this.voice.applyPreset(this.preset);
    if (this.loopDelayMs > 0) {
      const loop = new DelayNode(ctx, { maxDelayTime: 1, delayTime: this.loopDelayMs / 1000 });
      this.output.limiter.connect(loop).connect(this.micIn);
      this.mic = { stream: null, track: null, source: loop, facts: { micLabel: "Test loop", micId: "loop", trackRate: ctx.sampleRate, granted: {} } };
    }
    if (ctx.state !== "running") await ctx.resume();
    this.dispatchEvent(new CustomEvent("state"));
  }

  _onVoiceMessage(m) {
    if (m.type === "status") {
      this.latencySamples = m.latencySamples;
      this.gateOpen = m.gateOpen;
      this.handsFree = m.handsFree;
      let peak = 0;
      for (const v of m.in) peak = Math.max(peak, v);
      this.level = peak;
      this.dispatchEvent(new CustomEvent("status", { detail: m }));
    } else if (m.type === "trip") {
      this.handsFree = false;
      this.dispatchEvent(new CustomEvent("trip", { detail: m.reason }));
    } else if (m.type === "capture") {
      if (this._captureResolve) this._captureResolve(m);
      this._captureResolve = null;
    }
  }

  async startMic(deviceId = null) {
    await this.start();
    if (this.loopDelayMs > 0) return this.mic.facts;
    this.stopMic();
    setAudioSession("auto"); // the microphone does not work in the music state
    const { stream, track, facts } = await openMic(deviceId);
    this.stopPreview();
    const source = new MediaStreamAudioSourceNode(this.ctx, { mediaStream: stream });
    source.connect(this.micIn);
    source.connect(this.micTap);
    track.addEventListener("ended", () => {
      if (this.mic && this.mic.track === track) {
        this.stopMic();
        this.dispatchEvent(new CustomEvent("micended"));
      }
    });
    this.mic = { stream, track, source, facts: { ...facts, contextRate: this.ctx.sampleRate } };
    this.dispatchEvent(new CustomEvent("state"));
    return this.mic.facts;
  }

  stopMic() {
    if (!this.mic || this.loopDelayMs > 0) return;
    this.setTalk(false);
    try {
      this.mic.source.disconnect();
    } catch {}
    for (const t of this.mic.stream.getTracks()) t.stop();
    this.mic = null;
    this.dispatchEvent(new CustomEvent("state"));
  }

  // Page hidden: let go of the mic and stop the clock, unless something is to
  // keep playing.
  async sleep({ keepPlaying = false } = {}) {
    this.stopPreview();
    this.setTalk(false);
    this.setHandsFree({ enabled: false });
    const hadMic = this.micOn && this.loopDelayMs === 0;
    this.stopMic();
    if (!keepPlaying && this.ctx && this.ctx.state === "running") await this.ctx.suspend();
    return hadMic;
  }

  setPreset(preset) {
    this.preset = preset;
    if (this.voice) this.voice.applyPreset(preset);
  }

  // Plays a made-up phrase through the voice in use. The microphone is
  // unplugged from the voice path meanwhile, so it is never heard.
  async preview() {
    await this.start();
    if (this.talking || this.handsFree) return false;
    this.stopPreview();
    const { ctx } = this;
    const data = babble(ctx.sampleRate);
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    const source = new AudioBufferSourceNode(ctx, { buffer });
    if (this.mic) this.mic.source.disconnect(this.micIn);
    source.connect(this.voice.input);
    this.voice.port.postMessage({ type: "talk", on: true });
    source.start(ctx.currentTime + 0.05);
    this._preview = { source, mic: this.mic };
    source.onended = () => {
      if (this._preview && this._preview.source === source) this.stopPreview();
    };
    this.dispatchEvent(new CustomEvent("preview", { detail: true }));
    return true;
  }

  stopPreview() {
    const p = this._preview;
    if (!p) return;
    this._preview = null;
    this.voice.port.postMessage({ type: "talk", on: false });
    p.source.disconnect();
    try {
      p.source.stop();
    } catch {}
    if (p.mic && p.mic === this.mic) this.mic.source.connect(this.micIn);
    this.dispatchEvent(new CustomEvent("preview", { detail: false }));
  }

  setTalk(on) {
    if (on) this.stopPreview();
    on = !!on && this.micOn && this.running;
    if (on === this.talking) return;
    this.talking = on;
    if (this.voice) this.voice.port.postMessage({ type: "talk", on });
    this.dispatchEvent(new CustomEvent("talk", { detail: on }));
  }

  setMicGain(v) {
    this.micGain = v;
    if (this.micIn) this.micIn.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  // Largest raw microphone sample over the last ~40 ms.
  rawPeak() {
    if (!this.micTap || !this.mic) return 0;
    const buf = (this._raw ||= new Float32Array(this.micTap.fftSize));
    this.micTap.getFloatTimeDomainData(buf);
    let p = 0;
    for (const v of buf) p = Math.max(p, Math.abs(v));
    return p;
  }

  // `cap` limits this and every later call that does not give its own.
  setVolume(v, { cap = null, ramp = 0.03 } = {}) {
    if (!this.output) return;
    if (cap !== null) this.output.cap = cap;
    this.output.setVolume(v, ramp);
  }

  setHandsFree(opts) {
    if (!this.voice) return;
    if (opts.enabled) this.stopPreview();
    if (opts.enabled !== undefined) this.handsFree = !!opts.enabled;
    this.voice.port.postMessage({ type: "handsfree", ...opts });
  }

  setCalibration(mode) {
    this.stopPreview();
    if (this.voice) this.voice.port.postMessage({ type: "calibration", mode });
  }

  // Raw mic samples for a short measurement. Resolves with { startFrame, samples }.
  captureMic(seconds) {
    return new Promise((resolve, reject) => {
      if (!this.voice || !this.micOn) return reject(new Error("The microphone is off."));
      this._captureResolve = resolve;
      this.voice.port.postMessage({ type: "capture", seconds });
      setTimeout(() => {
        if (this._captureResolve === resolve) {
          this._captureResolve = null;
          reject(new Error("The measurement timed out."));
        }
      }, (seconds + 3) * 1000);
    });
  }

  // Total processing delay inside the app, in milliseconds.
  get processingMs() {
    if (!this.ctx) return 0;
    const limiter = 0.003;
    return (this.latencySamples / this.ctx.sampleRate + limiter) * 1000;
  }

  facts() {
    const ctx = this.ctx;
    return {
      contextRate: ctx ? ctx.sampleRate : null,
      baseLatencyMs: ctx && ctx.baseLatency ? Math.round(ctx.baseLatency * 1000) : null,
      outputLatencyMs: ctx && ctx.outputLatency ? Math.round(ctx.outputLatency * 1000) : null,
      processingMs: Math.round(this.processingMs),
      ...(this.mic ? this.mic.facts : {}),
    };
  }
}
