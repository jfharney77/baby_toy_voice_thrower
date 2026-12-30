// Plays soundboard sounds into the output bus (before the volume control
// and limiter), and keeps count of what is still sounding.

import { Kit } from "./synth/toolkit.js";
import { Sequencer } from "./synth/sequencer.js";
import { ANIMALS } from "./sounds/animals.js";
import { REACTIONS } from "./sounds/reactions.js";
import { THINGS } from "./sounds/things.js";
import { CALM, calmLoop } from "./sounds/calm.js";
import { MELODIES } from "./sounds/melodies.js";

export const GROUPS = [
  { id: "animals", name: "Animals", sounds: ANIMALS },
  { id: "reactions", name: "Reactions", sounds: REACTIONS },
  { id: "things", name: "Things", sounds: THINGS },
  { id: "songs", name: "Songs", sounds: MELODIES },
  { id: "calm", name: "Calm", sounds: CALM },
];

export function findSound(id) {
  for (const group of GROUPS) {
    const sound = group.sounds.find((s) => s.id === id);
    if (sound) return { ...sound, group: group.id, sound };
  }
  return null;
}

export const ALL_SOUNDS = [...ANIMALS, ...REACTIONS, ...THINGS];

// Level every sound is trimmed to stay under, before the volume control.
// A normal speaking voice into the mic peaks around here too.
export const SOUND_PEAK_MAX = 0.5;
// Overall trim applied on top of each sound's own `gain`.
export const SOUND_TRIM = 0.4;

const SLEEP_FADE = 20; // seconds

// Renders one sound into any context (live or offline). Returns its Kit.
export function renderSound(ctx, dest, sound, when, opts = {}) {
  const trim = new GainNode(ctx, { gain: sound.gain * SOUND_TRIM });
  trim.connect(dest);
  const kit = new Kit(ctx, trim, when, opts);
  sound.play(kit);
  kit.trim = trim;
  return kit;
}

// Fires "change" whenever something starts or stops.
export class Soundboard extends EventTarget {
  constructor(ctx, dest) {
    super();
    this.ctx = ctx;
    // out (talk fades it) and calmOut -> fade (sleep timer) -> level (the
    // sounds slider) -> bus
    this.out = new GainNode(ctx, { gain: 1 });
    this.level = new GainNode(ctx, { gain: 1 });
    this.calmOut = new GainNode(ctx, { gain: 1 });
    this.fade = new GainNode(ctx, { gain: 1 });
    this.out.connect(this.fade);
    this.calmOut.connect(this.fade);
    this.fade.connect(this.level).connect(dest);
    this.calm = null; // { sound, source, gain }
    this.sleep = null; // { minutes, ends, fading, timer }
    this.options = { repeat: false, speed: 1, instrument: "box", sleep: 0 };
    this.playAll = false;
    this.talking = false;
    this.song = null; // { tune, timer }: also set during the pause before a repeat
    this.active = 0; // sources currently alive
    this.playing = new Map(); // sound id -> kit
    const track = { onStart: () => this.active++, onEnd: () => this.active-- };
    this.track = track;
    this.sequencer = new Sequencer(ctx, this.out, track);
  }

  isPlaying(id) {
    return this.playing.has(id) || (!!this.song && this.song.tune.id === id) || (!!this.calm && this.calm.sound.id === id);
  }

  // How far through a playing sound is, 0 to 1.
  progressOf(id) {
    if (this.sequencer.playingId === id) return this.sequencer.progress;
    if (this.calm && this.calm.sound.id === id) return 1;
    const kit = this.playing.get(id);
    return kit ? Math.min(1, Math.max(0, (this.ctx.currentTime - kit.when) / kit.end)) : 0;
  }

  play(sound) {
    this._unduck();
    const when = this.ctx.currentTime + 0.02;
    const kit = renderSound(this.ctx, this.out, sound, when, this.track);
    this.playing.set(sound.id, kit);
    this._changed();
    setTimeout(() => {
      if (this.playing.get(sound.id) === kit) {
        this.playing.delete(sound.id);
        this._changed();
      }
      kit.trim.disconnect();
    }, (kit.end + 0.15) * 1000);
  }

  get anyPlaying() {
    return this.playing.size > 0 || !!this.song || !!this.calm;
  }

  setLevel(v) {
    this.level.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), this.ctx.currentTime, 0.02);
  }

  // Start or stop anything on the board by its id.
  tap(id) {
    const found = findSound(id);
    if (!found) return;
    if (found.group === "songs") this.toggleMelody(found.sound);
    else if (found.group === "calm") this.toggleCalm(found.sound);
    else this.play(found.sound);
  }

  // Endless sounds: one at a time, fading in over a second.
  toggleCalm(sound) {
    const same = this.calm && this.calm.sound.id === sound.id;
    if (!same) this._startSleep();
    this.stopCalm();
    if (!same) {
      const { ctx } = this;
      const data = ((this._loops ||= {})[sound.id] ||= calmLoop(sound.id, ctx.sampleRate));
      const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.copyToChannel(data, 0);
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      const gain = new GainNode(ctx, { gain: 0 });
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + 1);
      source.connect(gain).connect(this.calmOut);
      source.start();
      this.calm = { sound, source, gain };
    }
    this._changed();
  }

  stopCalm(fade = 0.15) {
    if (!this.calm) return;
    const { source, gain } = this.calm;
    this.calm = null;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + fade);
    source.stop(t + fade + 0.02);
    source.onended = () => gain.disconnect();
  }

  // Stops songs and calm sounds after a while, fading over the last seconds.
  // Zero switches the timer off.
  setSleep(minutes) {
    if (this.sleep) clearInterval(this.sleep.timer);
    this.sleep = null;
    const t = this.ctx.currentTime;
    this.fade.gain.cancelScheduledValues(t);
    this.fade.gain.setTargetAtTime(1, t, 0.05);
    if (minutes > 0) this.sleep = { minutes, ends: Date.now() + minutes * 60000, fading: false, timer: setInterval(() => this._sleepTick(), 500) };
    this._changed();
  }

  // The remembered timer starts with the first song or calm sound, in full.
  // Going from one to another lets it run on.
  _startSleep() {
    if (!this.current.length && this.options.sleep) this.setSleep(this.options.sleep);
  }

  get sleepLeftMs() {
    return this.sleep ? Math.max(0, this.sleep.ends - Date.now()) : 0;
  }

  // While the page is hidden its timers may stop, so the fade goes on the audio
  // clock: whatever still plays goes quiet on time.
  sleepOnClock() {
    if (!this.sleep) return;
    const t = this.ctx.currentTime, end = t + this.sleepLeftMs / 1000, g = this.fade.gain, now = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(now, t);
    g.setValueAtTime(now, Math.max(t, end - SLEEP_FADE));
    g.linearRampToValueAtTime(0, end);
    this.sleep.fading = true;
  }

  // Back on screen. A timer that ran out meanwhile stops the sound at once.
  sleepOffClock() {
    if (!this.sleep) return;
    this.sleep.fading = false;
    if (this.sleepLeftMs > SLEEP_FADE * 1000) {
      const t = this.ctx.currentTime;
      this.fade.gain.cancelScheduledValues(t);
      this.fade.gain.setTargetAtTime(1, t, 0.05);
    } else this._sleepTick();
  }

  _sleepTick() {
    const left = this.sleepLeftMs / 1000;
    const t = this.ctx.currentTime;
    if (left <= 0) {
      this.stopSong(0.01);
      this.stopCalm(0.01);
      clearInterval(this.sleep.timer);
      this.sleep = null;
      this.fade.gain.cancelScheduledValues(t);
      this.fade.gain.setValueAtTime(0, t);
      this.fade.gain.setValueAtTime(1, t + 0.2);
    } else if (left <= SLEEP_FADE && !this.sleep.fading) {
      this.sleep.fading = true;
      this.fade.gain.cancelScheduledValues(t);
      this.fade.gain.setValueAtTime(this.fade.gain.value, t);
      this.fade.gain.linearRampToValueAtTime(0, t + left);
    }
    this._changed();
  }

  // Tapping a tune that is playing stops it.
  toggleMelody(tune) {
    this.playAll = false;
    const same = this.song && this.song.tune.id === tune.id;
    if (!same) this._startSleep();
    this.stopSong();
    if (!same) this._playSong(tune);
    this._changed();
  }

  _playSong(tune) {
    this._unduck();
    const song = { tune, timer: 0 };
    this.song = song;
    this.sequencer.play(tune, (finished) => {
      if (this.song !== song) return;
      const next = finished ? this._nextSong(tune) : null;
      if (next) song.timer = setTimeout(() => this.song === song && this._playSong(next), (60 / tune.tempo) * 4000);
      else this.song = null;
      this._changed();
    }, this.options);
    this._changed();
  }

  // Runs through the songs in order.
  startAll() {
    this._startSleep();
    this.stopSong();
    this.playAll = true;
    this._playSong(MELODIES[0]);
  }

  _nextSong(tune) {
    if (!this.playAll) return this.options.repeat ? tune : null;
    const i = MELODIES.indexOf(tune) + 1;
    return MELODIES[i] || (this.options.repeat ? MELODIES[0] : null);
  }

  // Songs and calm sounds that are playing, for the main screen.
  get current() {
    return [this.song && this.song.tune, this.calm && this.calm.sound].filter(Boolean);
  }

  // Calm sounds carry on quietly under the voice.
  setTalking(on) {
    this.talking = on;
    const t = this.ctx.currentTime;
    this.calmOut.gain.cancelScheduledValues(t);
    this.calmOut.gain.setValueAtTime(this.calmOut.gain.value, t);
    this.calmOut.gain.linearRampToValueAtTime(on ? 0.1 : 1, t + (on ? 0.08 : 1));
  }

  stopSong(fade = 0.08) {
    if (!this.song) return;
    clearTimeout(this.song.timer);
    this.song = null;
    this.sequencer.stop(fade);
  }

  // Talk takes priority: fade everything out quickly.
  duck() {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + 0.05);
    this.stopSong(0.05);
    for (const kit of this.playing.values()) kit.stop(t + 0.06);
    this.playing.clear();
    this._changed();
  }

  stopAll() {
    this.stopCalm();
    this.duck();
  }

  _unduck() {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(1, t);
  }

  _changed() {
    this.dispatchEvent(new Event("change"));
  }
}
