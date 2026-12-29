// Main screen wiring. One page, no accounts, nothing recorded. Sound stays on
// this device unless the remote speaker is switched on.

import { Engine } from "./audio/engine.js";
import { VoiceLibrary } from "./audio/voices.js";
import { Soundboard } from "./audio/soundboard.js";
import { HandsFreeController, TRIP_TEXT } from "./audio/hands-free.js";
import { listMics, micErrorMessage, micSupported } from "./audio/devices.js";
import { pickPreferredMic, looksBluetooth, assessRoute } from "./audio/route-check.js";
import { loadSettings, movedSettings, saveSettings } from "./settings.js";
import { $, bindHold, fillRange } from "./ui/dom.js";
import { renderVoiceStrip, openVoices } from "./ui/voices.js";
import { openSoundboard, renderQuickSounds, renderNowPlaying } from "./ui/soundboard.js";
import { openSettings, openSetupCheck, openHandsFreeSetup, openLoudness } from "./ui/settings.js";
import { openSpeakerView } from "./ui/speaker.js";
import { RemoteTalker } from "./remote/talker.js";
import { applyLook, watchLook, tintTalk } from "./ui/look.js";
import { Wave } from "./ui/wave.js";
import { Latch } from "./ui/latch.js";
import { bindKeys } from "./ui/keys.js";
import { openVoiceFromAddress } from "./ui/share.js";
import { toast } from "./ui/toast.js";
import { ToyBox } from "./profiles.js";
import { renderToys } from "./ui/toys.js";
import { apple, Awake, registerWorker } from "./pwa.js";
import { setAudioSession, showPlaying } from "./audio/session.js";
import { MicWatch } from "./audio/mic-watch.js";
import { ChildLock } from "./ui/child-lock.js";
import { volumeCap, inQuietHours, quietStartsIn } from "./quiet-hours.js";
import { announce } from "./ui/announce.js";
import { linkTabs } from "./tabs.js";
import { watchOutputs } from "./audio/output-watch.js";
import { openWelcome } from "./ui/welcome.js";
import { STATE_TEXT, cleanCode, validCode, remoteAvailable } from "./remote/link.js";
import { Speech, speechFor, speechVolume, fillName } from "./speech/tts.js";
import { Phrases } from "./speech/phrases.js";
import { openTypeToTalk } from "./ui/type-to-talk.js";

const params = new URLSearchParams(location.search);
const TEST = params.has("test");

const settings = loadSettings();
const library = new VoiceLibrary(localStorage);
const toys = new ToyBox(localStorage, { voiceId: library.get(settings.voiceId) ? settings.voiceId : "normal", volume: settings.volume }, movedSettings());
const engine = new Engine({ loopDelayMs: TEST ? Number(params.get("loop") || 0) : 0 });
const speech = new Speech();
const phrases = new Phrases(localStorage);

const els = {
  talk: $("#talk"), talkLabel: $("#talk-label"), talkEmoji: $("#talk-emoji"), hint: $("#hint"),
  strip: $("#voice-strip"), volume: $("#volume"), volumeOut: $("#volume-out"), handsfree: $("#handsfree"),
  banner: $("#banner"), bannerText: $("#banner-text"), bannerAction: $("#banner-action"), bannerClose: $("#banner-close"),
  wake: $("#wake"), quick: $("#quick-sounds"), now: $("#now-playing"), toys: $("#toys"), volumeNote: $("#volume-note"), dim: $("#dim-btn"), mic: $("#mic-pill"), micText: $("#mic-text"),
};

const app = {
  engine, library, settings, toys, speech, phrases, soundboard: null, handsFree: null, test: TEST,
  save: () => saveSettings(settings),
  preset: () => library.get(settings.voiceId) || library.get("normal"),
  banner, clearBanner, askLoudness, ensureEngine, ensureMic, selectVoice, refresh, setMicWanted, openSpeaker,
  setMicGain: (v) => {
    settings.micGain = v;
    app.save();
    engine.setMicGain(v);
    if (app.handsFree.revalidate()) toast("Hands-free was switched off. Set it up again at this sensitivity.", { ms: 6000 });
    refresh();
  },
  now: () => new Date(),
  volumeCap: () => volumeCap(settings, app.now()),
  // Sends the volume to the engine, held to the cap, and redraws the slider.
  applyVolume: ({ ramp = 0.03 } = {}) => {
    engine.setVolume(settings.volume, { cap: app.volumeCap(), ramp });
    // A line already being spoken cannot be turned down, so it stops instead.
    if (speech.speaking && speechVolume(settings.volume, app.volumeCap()) < app.sayVolume) speech.cancel();
    showVolume();
    if (app.handsFree.revalidate()) {
      banner("Hands-free was switched off because the volume went up. Set it up again at this volume.", { label: "Set up", run: () => openHandsFreeSetup(app) });
      refresh();
    }
  },
  selectToy: (id) => {
    const toy = toys.select(id);
    if (!toy) return;
    checkHandsFreeToy();
    settings.volume = toy.volume;
    app.applyVolume({ ramp: 0.4 });
    selectVoice(library.get(toy.voiceId) ? toy.voiceId : "normal");
    askLoudness();
  },
  restore: ({ settings: next, samePhone, voices, stars, sounds, toys: box, phrases: lines }) => {
    app.handsFree.forget(); // a toy in the backup can have the id of one here
    if (box) toys.replace(box.list, box.active);
    else if (sounds) for (const t of toys.toys) toys.update(t.id, { sounds }); // a backup from before there were toys
    if (!samePhone) toys.askUnchecked();
    library.replace(voices, stars);
    if (lines) phrases.replace(lines);
    Object.assign(settings, next);
    if (!library.get(settings.voiceId)) settings.voiceId = "normal";
    app.save();
    engine.setPreset(app.preset());
    app.applyVolume();
    app.applySounds();
    engine.setMicGain(settings.micGain);
    app.look();
    askLoudness();
  },
  applySounds: () => {
    if (!app.soundboard) return;
    app.soundboard.setLevel(settings.soundLevel);
    app.soundboard.options = { repeat: settings.songRepeat, speed: { slow: 0.75, normal: 1, fast: 1.3 }[settings.songSpeed], instrument: settings.songInstrument, sleep: settings.sleepMinutes };
  },
  // With the microphone on, an iPhone plays through its own speaker instead of
  // the Bluetooth toy, so let go of it before a sound. Talk turns it back on.
  freeSpeaker: () => {
    if (apple() && !app.remote.on && !app.handsFree.enabled && !engine.talking) engine.stopMic();
  },
  playSound: async (id) => {
    try {
      await ensureEngine();
      app.freeSpeaker();
      app.soundboard.tap(id);
    } catch (err) {
      banner(err.message);
    }
  },
  // Hear the voice in use without the microphone.
  listen: async () => {
    if (app.handsFree.enabled) return toast("Turn hands-free off to listen to voices.");
    try {
      await ensureEngine();
      if (app.soundboard) app.soundboard.duck();
      await engine.preview();
    } catch (err) {
      banner(err.message);
    }
  },
  look: () => {
    applyLook(settings);
    refresh();
  },
  // Says a typed line with the phone's own speech. Returns why it could not,
  // or null. Call it from a tap: iPhones only speak in response to one.
  sayVolume: 0,
  say: (text) => {
    if (!speech.available) return "Typed speech is not available on this device.";
    if (app.remote.on) return "Typed speech plays on this device, not on the remote speaker. Turn the remote speaker off to use it.";
    if (app.handsFree.enabled) return "Turn hands-free off first. The toy would hear itself and keep talking.";
    if (engine.talking) return "Let go of Talk first.";
    const line = fillName(text, phrases.name);
    if (!line.trim()) return "Type something for the toy to say.";
    const volume = speechVolume(settings.volume, app.volumeCap());
    if (!volume) return "The toy volume is at zero. Turn it up to hear the toy.";
    app.freeSpeaker();
    if (app.soundboard) app.soundboard.duck();
    app.sayVolume = volume;
    app.lastUse = Date.now();
    speech.say(line, { voiceURI: phrases.voiceURI, volume, ...speechFor(app.preset()) });
    return null;
  },
};

app.remote = new RemoteTalker({ engine, settings, save: app.save, iceServers: TEST ? [] : undefined });
app.remote.addEventListener("change", refresh);

app.handsFree = new HandsFreeController(engine, () => ({
  volume: Math.min(settings.volume, app.volumeCap()), // as heard, so a cap that lifts asks for a new setup
  micId: engine.mic ? engine.mic.facts.micId : null,
  micGain: settings.micGain,
  presetBuiltIn: !!app.preset().builtIn,
  toyId: toys.activeId,
}));

function checkHandsFreeToy() {
  if (app.handsFree.checkToy()) {
    banner(`Hands-free was switched off because the toy changed. Set it up again with ${toys.active.name}.`, { label: "Set up", run: () => openHandsFreeSetup(app) });
  }
}

// --- Banner ------------------------------------------------------------------

let bannerAction = null;
let bannerClosed = null;
// `onClose` runs when the reader closes the message, not when it is replaced.
function banner(text, action = null, onClose = null) {
  els.bannerText.textContent = text;
  bannerAction = action;
  bannerClosed = onClose;
  els.bannerAction.hidden = !action;
  if (action) els.bannerAction.textContent = action.label;
  els.banner.hidden = false;
}
function clearBanner() {
  els.banner.hidden = true;
  bannerAction = null;
  bannerClosed = null;
}
els.bannerClose.addEventListener("click", () => {
  const closed = bannerClosed;
  clearBanner();
  if (closed) closed();
});
els.bannerAction.addEventListener("click", () => {
  const a = bannerAction;
  clearBanner();
  if (a) a.run();
});

// --- Engine and microphone ---------------------------------------------------

async function ensureEngine() {
  const first = !engine.ready;
  await engine.start();
  if (first) {
    app.applyVolume();
    engine.setPreset(app.preset());
    engine.setMicGain(settings.micGain);
    app.soundboard = new Soundboard(engine.ctx, engine.output.bus);
    app.applySounds();
    app.soundboard.addEventListener("change", () => {
      renderQuickSounds(app, els.quick);
      renderNowPlaying(app, els.now);
      awake.update();
      carryCalm();
    });
    if (settings.remoteOn && remoteAvailable() && !app.remote.on) app.remote.start();
  }
  refresh();
}

let micStarting = null;
async function ensureMic({ deviceId = settings.micId } = {}) {
  if (engine.micOn && deviceId === settings.micId) return true;
  if (micStarting) return micStarting;
  micStarting = (async () => {
    try {
      if (!micSupported() && !engine.loopDelayMs) {
        banner("This page cannot use the microphone here. Open it over HTTPS in Safari or Chrome.");
        return false;
      }
      await ensureEngine();
      let facts = await engine.startMic(deviceId);
      // If the phone picked the toy's own microphone, switch to a better one.
      if (!deviceId && looksBluetooth(facts.micLabel)) {
        const better = pickPreferredMic(await listMics(), null);
        if (better && better !== facts.micId) facts = await engine.startMic(better);
      }
      clearBanner();
      app.lastUse = Date.now();
      tabs.micOn();
      watchSpeakers();
      const route = assessRoute({ ...engine.facts() });
      if (route.callModeSuspected || route.bluetoothMic) {
        banner(route.warnings[0].text, { label: "Check setup", run: () => openSetupCheck(app) });
      }
      refresh();
      return true;
    } catch (err) {
      banner(err && err.name ? micErrorMessage(err) : err.message || "The microphone could not be started.");
      refresh();
      return false;
    } finally {
      micStarting = null;
    }
  })();
  return micStarting;
}

function setMicWanted(on) {
  settings.micWanted = on;
  app.save();
  if (!on) {
    app.handsFree.disable();
    engine.stopMic();
  }
  refresh();
}

engine.addEventListener("micended", () => {
  app.handsFree.disable();
  banner("The microphone stopped. It may have been unplugged or taken by another app.", { label: "Turn on", run: () => ensureMic() });
  refresh();
});
engine.addEventListener("fault", () => banner("The sound engine hit a glitch and muted itself for a moment."));
engine.addEventListener("trip", () => {
  banner(TRIP_TEXT, { label: "Set up again", run: () => openHandsFreeSetup(app) });
  refresh();
});
engine.addEventListener("state", () => {
  refresh();
  carryCalm();
});

// Shows the message asking for the loudness check if the toy in use needs it,
// and takes it down if not. Other messages may cover it, so it comes back after
// each talk until the check is done or the message is closed.
let asking = null;
function askLoudness() {
  const toy = toys.active;
  const text = toys.toys.length > 1
    ? `${toy.name} sits close to your child's ear. Take a moment to set a safe loudness for this toy.`
    : "The toy sits close to your child's ear. Take a moment to set a safe loudness.";
  const shown = !els.banner.hidden && els.bannerText.textContent === asking;
  if (shown && toy.askIn === 0 && text === asking) return;
  if (shown) clearBanner();
  if (toy.askIn !== 0 || !els.banner.hidden) return;
  asking = text;
  banner(text, { label: "Set loudness", run: () => openLoudness(app) }, () => toys.update(toys.activeId, { askIn: null }));
}

const awake = new Awake(() => settings.wakeLock && (engine.micOn || (!!app.soundboard && app.soundboard.anyPlaying)));
const latch = new Latch(engine, refresh);
app.latch = latch;
engine.addEventListener("talk", (e) => {
  if (e.detail) speech.cancel(); // Talk comes first
  if (settings.vibrate && navigator.vibrate) navigator.vibrate(e.detail ? 18 : [18, 60, 18]);
  app.lastUse = Date.now();
  if (!e.detail) {
    toys.countTalk();
    askLoudness();
  }
  refresh();
});

// --- Microphone left open, shouted into, or hearing nothing ---

app.lastUse = Date.now();
app.checkIdle = () => {
  if (!settings.idleMinutes || !engine.micOn || engine.talking || app.handsFree.enabled || document.querySelector("dialog[open]")) return;
  if (Date.now() - app.lastUse < settings.idleMinutes * 60000) return;
  engine.stopMic();
  refresh();
  toast("The microphone was turned off because it was not in use.", { ms: 8000 });
};
setInterval(app.checkIdle, 10000);

const watch = new MicWatch();
let watchSkip = 0;
let micState = "ok";
function watchMic() {
  if (++watchSkip < 3) return;
  watchSkip = 0;
  // A test loop has no raw microphone to look at.
  const talking = engine.talking && !engine.loopDelayMs;
  const next = watch.update(talking ? engine.rawPeak() : 0, talking, performance.now());
  if (next === micState) return;
  if (micState === "silent" && els.bannerText.textContent === NOT_HEARD) clearBanner();
  micState = next;
  if (next === "silent") banner(NOT_HEARD, { label: "Check it", run: () => openSetupCheck(app) });
  refresh();
}
const NOT_HEARD = "The microphone is not picking anything up. It may be covered or muted.";
const MIC_HINTS = { loud: "That's very loud. Hold the phone further away.", silent: "I cannot hear you." };

let levelShown = 0;
engine.addEventListener("status", () => {
  watchMic();
  const live = engine.talking || (app.handsFree.enabled && engine.gateOpen);
  const target = live ? Math.min(1, Math.sqrt(engine.level) * 2.2) : 0;
  levelShown += (target - levelShown) * 0.6;
  if (levelShown < 0.005) levelShown = 0;
  els.talk.classList.toggle("hot", levelShown > 0.85);
  els.talk.style.setProperty("--level", levelShown.toFixed(3));
  const open = app.handsFree.enabled && engine.gateOpen;
  // Calm sounds step back for the voice, however it was started or stopped.
  if (app.soundboard && (engine.talking || open) !== app.soundboard.talking) app.soundboard.setTalking(engine.talking || open);
  if (open !== els.talk.classList.contains("live")) refresh();
});

// --- Talk button -------------------------------------------------------------

const hold = bindHold(els.talk, {
  onDown: async () => {
    speech.cancel();
    if (latch.on) {
      latch.release();
      return;
    }
    if (app.handsFree.enabled) {
      app.handsFree.setMuted(!app.handsFree.muted);
      refresh();
      return;
    }
    if (!engine.micOn || !engine.running) {
      // First press turns the microphone on; the next one talks.
      settings.micWanted = true;
      app.save();
      const wasFirstRun = !settings.setupDone;
      const ok = await ensureMic();
      if (ok && wasFirstRun && !TEST && !lock.on) openSetupCheck(app);
      return;
    }
    if (app.soundboard) app.soundboard.duck();
    engine.setTalk(true);
  },
  onMove: (dx, dy) => latch.moved(dx, dy),
  onUp: () => {
    if (!latch.on) engine.setTalk(false);
  },
});

function refresh() {
  const hf = app.handsFree.enabled;
  const micOn = engine.micOn && engine.running;
  const t = els.talk;
  t.classList.toggle("off", !micOn);
  t.classList.toggle("muted", hf && app.handsFree.muted);
  t.classList.toggle("live", hf && !app.handsFree.muted && engine.gateOpen);
  t.setAttribute("aria-pressed", String(hf ? !app.handsFree.muted : engine.talking));
  let label = "Hold to talk";
  let emoji = app.preset().emoji;
  if (!micOn) {
    label = "Turn on microphone";
    emoji = "🎤";
  } else if (hf) {
    label = app.handsFree.muted ? "Muted. Tap to listen" : engine.gateOpen ? "Speaking" : "Listening. Tap to mute";
  } else if (latch.on) label = latch.label;
  else if (engine.talking) label = "Talking";
  t.classList.toggle("talking", engine.talking);

  const mic = !micOn ? "off" : engine.talking || (hf && !app.handsFree.muted) ? "live" : "ready";
  if ((els.mic.dataset.state === "off") !== (mic === "off")) announce(mic === "off" ? "Microphone off" : "Microphone on");
  if (latch.on !== t.classList.contains("latched")) announce(latch.on ? "Locked on. Press Talk to stop." : "Talking stopped");
  t.classList.toggle("latched", latch.on);
  els.mic.dataset.state = mic;
  els.micText.textContent = `Mic ${mic}`;
  tintTalk(t, app.preset(), settings, micOn && !hf);
  els.dim.setAttribute("aria-pressed", String(settings.dim));
  els.talkLabel.textContent = label;
  els.talkEmoji.textContent = emoji;
  const remote = app.remote.on;
  els.hint.dataset.warn = String(micState !== "ok");
  els.hint.textContent = MIC_HINTS[micState] || (remote && app.remote.state !== "connected"
    ? `Remote speaker: ${STATE_TEXT.talker[app.remote.state]}`
    : !micOn
      ? remote
        ? "Remote speaker connected. Turn on the microphone to talk."
        : "The toy speaks through whichever Bluetooth speaker your phone is connected to."
      : hf
        ? "Speak close to the phone. The toy talks when you do."
        : `Hold the button and speak. ${app.preset().name} voice${remote ? ", playing on your remote speaker" : ""}.`);
  els.hint.dataset.remote = remote ? app.remote.state : "";
  els.handsfree.setAttribute("aria-checked", String(hf));
  els.wake.hidden = !(engine.ready && !engine.running && !document.hidden);
  awake.update();
  renderToys(app, els.toys);
  renderQuickSounds(app, els.quick);
  renderVoiceStrip(app, els.strip, () => openVoices(app));
}

function selectVoice(id) {
  if (!library.get(id)) return;
  if (id !== settings.voiceId) announce(`${library.get(id).name} voice`);
  settings.voiceId = id;
  settings.recents = [id, ...settings.recents.filter((r) => r !== id && library.get(r))].slice(0, 4);
  app.save();
  toys.update(toys.activeId, { voiceId: id, volume: settings.volume });
  engine.setPreset(app.preset());
  if (app.handsFree.revalidate()) banner("Hands-free was switched off because the voice changed. Set it up again to use it with this voice.");
  refresh();
}

// --- Volume, hands-free, sheets ---------------------------------------------

function showVolume() {
  const shown = Math.min(settings.volume, app.volumeCap());
  els.volume.max = String(settings.maxVolume);
  els.volume.value = String(shown);
  els.volumeOut.textContent = `${Math.round(shown * 100)}%`;
  fillRange(els.volume);
  const loud = shown > 0.75;
  els.volume.closest(".volume").classList.toggle("loud", loud);
  // A few minutes' warning before quiet hours turn the toy down.
  const soon = quietStartsIn(settings, app.now());
  const note = loud ? "Loud. Check it with the toy at your own ear."
    : inQuietHours(settings, app.now()) ? `Quiet hours until ${settings.quietTo}: up to ${Math.round(app.volumeCap() * 100)}%.`
    : soon !== null && soon <= 15 && settings.quietMax < shown ? `Quiet hours start at ${settings.quietFrom}: the volume will drop to ${Math.round(settings.quietMax * 100)}%.`
    : "";
  if (els.volumeNote.textContent !== note) els.volumeNote.textContent = note;
}
// Quiet hours begin and end while the app is open.
app.checkQuiet = () => {
  if (engine.output && engine.output.cap !== app.volumeCap()) app.applyVolume({ ramp: 1 });
  else showVolume();
};
setInterval(app.checkQuiet, 20000);
showVolume();
els.volume.addEventListener("input", () => {
  settings.volume = Math.min(Number(els.volume.value), app.volumeCap());
  app.applyVolume();
  app.save();
  toys.update(toys.activeId, { volume: settings.volume });
});

els.handsfree.addEventListener("click", async () => {
  if (app.handsFree.enabled) {
    app.handsFree.disable();
    refresh();
    return;
  }
  if (app.remote.on) {
    banner("Hands-free does not work with a remote speaker. Hold the button to talk.");
    return;
  }
  if (!(await ensureMic())) return;
  if (app.handsFree.valid) {
    speech.cancel();
    app.handsFree.enable();
    refresh();
  } else openHandsFreeSetup(app);
});

$("#sounds-btn").addEventListener("click", async () => {
  try {
    await ensureEngine();
    openSoundboard(app);
  } catch (err) {
    banner(err.message);
  }
});
$("#settings-btn").addEventListener("click", () => openSettings(app));
const typeBtn = $("#type-btn");
typeBtn.addEventListener("click", () => openTypeToTalk(app));
// Shown once the phone has a voice of its own; the list arrives late on some.
const showType = () => (typeBtn.hidden = !speech.available);
speech.addEventListener("voices", showType);
showType();
const lock = new ChildLock($("#lock-btn"), [$(".top"), $("#type-btn"), els.dim, els.mic, els.toys, els.banner, $(".voices"), els.quick, $(".controls")], { onUnlock: () => openLink() });
app.lock = lock;
if (lock.restore() && !settings.speakerCode && !params.has("speaker")) toast("The child lock is still on. Hold the padlock for two seconds to unlock.", { ms: 5000 });
// A voice link would open over the lock, so it waits.
const openLink = () => lock.on || openVoiceFromAddress(app);
bindKeys({
  active: () => !$("#app").hidden && !lock.on,
  press: () => hold.press(),
  release: () => hold.release(),
  pickVoice: (i) => {
    const btn = els.strip.querySelectorAll("[data-voice]")[i];
    if (btn) selectVoice(btn.dataset.voice);
  },
  openSounds: () => $("#sounds-btn").click(),
});

// --- Sleeping and waking -----------------------------------------------------

// Gets a calm sound ready to carry on with the screen off, and stops the audio
// clock when it ends there.
function carryCalm() {
  const board = app.soundboard;
  if (!board) return;
  const { calm } = board;
  setAudioSession(calm && !engine.micOn ? "playback" : "auto");
  showPlaying(calm ? calm.sound.name : null, () => board.stopAll());
  if (!calm) engine.output.disarm();
  else if (!document.hidden && !app.remote.on) engine.output.arm();
  if (!calm && document.hidden && engine.running) setTimeout(() => document.hidden && !board.calm && engine.sleep(), 400);
}

let micBeforeSleep = false;
document.addEventListener("visibilitychange", async () => {
  if (!engine.ready) return;
  if (document.hidden) {
    speech.cancel();
    hold.release();
    app.handsFree.disable();
    const board = app.soundboard;
    if (board) board.duck();
    const keepPlaying = !!board && !!board.calm;
    if (keepPlaying) {
      board.sleepOnClock();
      const now = app.now(), quietIn = quietStartsIn(settings, now);
      if (quietIn !== null) engine.output.lowerAt(settings.quietMax, quietIn * 60 - now.getSeconds());
      engine.output.setBackground(true);
    }
    micBeforeSleep = (await engine.sleep({ keepPlaying })) || micBeforeSleep;
  } else {
    if (app.soundboard) app.soundboard.sleepOffClock();
    engine.output.setBackground(false);
    app.applyVolume();
    try {
      await engine.start();
      if (micBeforeSleep && settings.micWanted) await ensureMic();
      micBeforeSleep = false;
    } catch {
      // Needs a tap; the wake overlay handles it.
    }
  }
  refresh();
});

els.wake.addEventListener("click", async () => {
  try {
    await engine.start();
    if (settings.micWanted && micBeforeSleep) await ensureMic();
    micBeforeSleep = false;
  } catch (err) {
    banner(err.message);
  }
  refresh();
});

// --- Speaker mode ------------------------------------------------------------

function openSpeaker(code) {
  if (app.remote.on) app.remote.stop();
  app.handsFree.disable();
  engine.stopMic();
  settings.speakerCode = code;
  app.save();
  $("#app").hidden = true;
  openSpeakerView(app, code, {
    onExit: () => {
      settings.speakerCode = "";
      app.save();
      if (params.has("speaker")) {
        params.delete("speaker");
        history.replaceState(null, "", location.pathname + (params.size ? `?${params}` : ""));
      }
      $("#app").hidden = false;
      refresh();
    },
  });
}

els.dim.addEventListener("click", () => {
  settings.dim = !settings.dim;
  app.save();
  app.look();
});
new Wave($("#wave"), engine);
watchLook(settings);
app.look();

const bootSpeaker = cleanCode(params.get("speaker")) || settings.speakerCode;
if (validCode(bootSpeaker) && remoteAvailable()) openSpeaker(bootSpeaker);

// --- Other tabs, lost speakers, old browsers and surprises ---

const tabs = linkTabs({
  settings, library, toys, phrases,
  onMicElsewhere: () => {
    if (!engine.micOn || engine.loopDelayMs) return;
    app.handsFree.disable();
    engine.stopMic();
    banner("The microphone moved to another tab with this app open.", { label: "Use it here", run: () => ensureMic() });
    refresh();
  },
  onChange: () => {
    checkHandsFreeToy();
    engine.setPreset(app.preset());
    engine.setMicGain(settings.micGain);
    app.applyVolume();
    app.applySounds();
    app.look();
    askLoudness();
  },
});

// Device names are hidden until the microphone has been allowed.
let watchingSpeakers = false;
function watchSpeakers() {
  if (watchingSpeakers) return;
  watchingSpeakers = true;
  watchOutputs((name) => {
    if (app.remote.on) return;
    if (app.soundboard) app.soundboard.stopAll();
    banner(`${name} disconnected. Sound may now come from this device.`);
  });
}

if (!window.AudioContext || !window.AudioWorkletNode) banner("This browser cannot run the voice changer. Try a current version of Safari or Chrome.");
else if (!micSupported() && !engine.loopDelayMs) banner("The microphone does not work here because the page is not secure, or the browser blocks it. Sounds still work. To talk, open the app over HTTPS.");

askLoudness();

let surprised = false;
function surprise(e) {
  const text = String((e.reason && e.reason.message) || e.message || "");
  if (surprised || text.startsWith("ResizeObserver loop")) return; // harmless browser notice
  surprised = true;
  banner("Something went wrong. If the app misbehaves, reload it. Your voices are safe.", { label: "Reload", run: () => location.reload() });
}
window.addEventListener("error", surprise);
window.addEventListener("unhandledrejection", surprise);

if (!settings.welcomed && !settings.setupDone && !$("#app").hidden && !location.hash && !lock.on) openWelcome(app);

if (TEST) window.__vt = app;
registerWorker(app);
openLink();
window.addEventListener("hashchange", openLink);
