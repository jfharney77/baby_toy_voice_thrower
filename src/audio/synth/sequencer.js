// Plays melodies with a soft music box, flute or marimba. Notes are queued a little
// ahead of time on the audio clock so timing stays steady.

import { MIN_ATTACK } from "./toolkit.js";

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToHz(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note name: ${name}`);
  const semis = SEMITONES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * Math.pow(2, (semis - 69) / 12);
}

// Flattens a tune into timed events: [{ t, dur, hz }], seconds from the start.
export function tuneToEvents(tune, speed = 1) {
  const beat = 60 / (tune.tempo * speed);
  const events = [];
  let t = 0;
  for (const [name, beats] of tune.notes) {
    if (name !== "R") events.push({ t, dur: beats * beat, hz: noteToHz(name) });
    t += beats * beat;
  }
  return { events, duration: t };
}

// partials: [multiple of the pitch, level]. `hold` instruments sustain for
// the note's length; the others ring and die away.
export const INSTRUMENTS = {
  box: { name: "Music box", partials: [[1, 1], [2, 0.22], [3, 0.06]], ring: (dur) => Math.min(1.6, dur * 1.6 + 0.3) },
  flute: { name: "Flute", partials: [[1, 1], [2, 0.14], [3, 0.05]], hold: true, attack: 0.07, trim: 0.75 },
  marimba: { name: "Marimba", partials: [[1, 1], [3.9, 0.18]], ring: () => 0.55, trim: 1.1 },
};

// One note, always with a soft attack.
export function playNote(ctx, dest, when, hz, dur, instrument = "box", level = 0.3) {
  const voice = INSTRUMENTS[instrument] || INSTRUMENTS.box;
  const amp = new GainNode(ctx, { gain: 0 });
  const attack = Math.max(MIN_ATTACK, voice.attack || 0);
  const top = level * (voice.trim || 1);
  let ring;
  amp.gain.setValueAtTime(0, when);
  amp.gain.linearRampToValueAtTime(top, when + attack);
  if (voice.hold) {
    const off = Math.max(attack, dur * 0.9 - 0.05);
    amp.gain.setValueAtTime(top, when + off);
    amp.gain.setTargetAtTime(0, when + off, 0.05);
    ring = off + 0.4;
  } else {
    ring = voice.ring(dur);
    amp.gain.setTargetAtTime(0, when + attack, ring / 4);
  }
  amp.connect(dest);
  const sources = [];
  for (const [mult, g] of voice.partials) {
    const osc = new OscillatorNode(ctx, { type: "sine", frequency: hz * mult });
    const og = new GainNode(ctx, { gain: g });
    osc.connect(og).connect(amp);
    osc.start(when);
    osc.stop(when + ring + 0.05);
    sources.push(osc);
  }
  sources[0].onended = () => amp.disconnect();
  return sources;
}

// Schedules a whole tune at once. Used for offline rendering in tests.
export function scheduleTune(ctx, dest, tune, when, instrument = "box") {
  const { events, duration } = tuneToEvents(tune);
  for (const e of events) playNote(ctx, dest, when + e.t, e.hz, e.dur, instrument);
  return duration;
}

export class Sequencer {
  constructor(ctx, dest, { onStart = null, onEnd = null } = {}) {
    this.ctx = ctx;
    this.out = new GainNode(ctx, { gain: 1 });
    this.out.connect(dest);
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.current = null;
    this.scheduled = []; // { hz, t } for tests and UI
  }

  get playingId() {
    return this.current ? this.current.tune.id : null;
  }

  // How far through the current tune, 0 to 1.
  get progress() {
    const c = this.current;
    return c ? Math.min(1, Math.max(0, (this.ctx.currentTime - c.start) / c.duration)) : 0;
  }

  // onDone(finished): finished is false if the tune was cut short.
  play(tune, onDone = null, { speed = 1, instrument = "box" } = {}) {
    this.stop(0.03);
    const { events, duration } = tuneToEvents(tune, speed);
    const start = this.ctx.currentTime + 0.06;
    const state = { tune, events, duration, next: 0, start, sources: [], timer: 0, onDone };
    this.current = state;
    this.scheduled = [];
    this.out.gain.cancelScheduledValues(start);
    this.out.gain.setValueAtTime(1, this.ctx.currentTime);
    const pump = () => {
      if (this.current !== state) return;
      const horizon = this.ctx.currentTime + 0.15;
      while (state.next < events.length && start + events[state.next].t < horizon) {
        const e = events[state.next++];
        const srcs = playNote(this.ctx, this.out, start + e.t, e.hz, e.dur, instrument);
        this.scheduled.push({ hz: e.hz, t: e.t });
        for (const s of srcs) {
          if (this.onStart) this.onStart();
          s.addEventListener("ended", () => this.onEnd && this.onEnd());
          state.sources.push(s);
        }
      }
      if (this.ctx.currentTime > start + duration + 0.3) {
        clearInterval(state.timer);
        this.current = null;
        if (onDone) onDone(true);
      }
    };
    state.timer = setInterval(pump, 25);
    pump();
  }

  stop(fade = 0.08) {
    const state = this.current;
    if (!state) return;
    this.current = null;
    clearInterval(state.timer);
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + fade);
    for (const s of state.sources) {
      try {
        s.stop(t + fade + 0.01);
      } catch {}
    }
    // Restore the level for the next tune once the fade is over.
    this.out.gain.setValueAtTime(1, t + fade + 0.02);
    if (state.onDone) state.onDone(false);
  }
}
