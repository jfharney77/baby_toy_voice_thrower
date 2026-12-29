// Keeps a copy of the app on the phone so it opens with no connection.
// The version and file list are written by `npm run sw`; do not edit them.

// BEGIN GENERATED
const VERSION = "3322ebd3f092";
const FILES = [
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "index.html",
  "manifest.webmanifest",
  "src/app.js",
  "src/audio/babble.js",
  "src/audio/chain.js",
  "src/audio/delay-meter.js",
  "src/audio/devices.js",
  "src/audio/dsp/biquad.js",
  "src/audio/dsp/bit-crusher.js",
  "src/audio/dsp/calibration.js",
  "src/audio/dsp/click-delay.js",
  "src/audio/dsp/echo-guard.js",
  "src/audio/dsp/fft.js",
  "src/audio/dsp/granular-shifter.js",
  "src/audio/dsp/howl-detector.js",
  "src/audio/dsp/limiter.js",
  "src/audio/dsp/pitch-detector.js",
  "src/audio/dsp/psola-shifter.js",
  "src/audio/dsp/ring-buffer.js",
  "src/audio/dsp/ring-mod.js",
  "src/audio/dsp/vibrato.js",
  "src/audio/dsp/voice-chain.js",
  "src/audio/dsp/voice-gate.js",
  "src/audio/dsp/voice-shifter.js",
  "src/audio/dsp/whisper.js",
  "src/audio/engine.js",
  "src/audio/hands-free.js",
  "src/audio/mic-watch.js",
  "src/audio/output-watch.js",
  "src/audio/output.js",
  "src/audio/route-check.js",
  "src/audio/session.js",
  "src/audio/soundboard.js",
  "src/audio/sounds/animals.js",
  "src/audio/sounds/calm.js",
  "src/audio/sounds/melodies.js",
  "src/audio/sounds/reactions.js",
  "src/audio/sounds/things.js",
  "src/audio/synth/sequencer.js",
  "src/audio/synth/toolkit.js",
  "src/audio/test-sounds.js",
  "src/audio/voices.js",
  "src/audio/worklets/limiter-processor.js",
  "src/audio/worklets/voice-processor.js",
  "src/backup.js",
  "src/config.js",
  "src/early.js",
  "src/profiles.js",
  "src/pwa.js",
  "src/quiet-hours.js",
  "src/remote/link.js",
  "src/remote/qr.js",
  "src/remote/quality.js",
  "src/remote/talker.js",
  "src/settings.js",
  "src/speech/phrases.js",
  "src/speech/tts.js",
  "src/tabs.js",
  "src/ui/about.js",
  "src/ui/announce.js",
  "src/ui/child-lock.js",
  "src/ui/color.js",
  "src/ui/controls.js",
  "src/ui/designer.js",
  "src/ui/dom.js",
  "src/ui/keys.js",
  "src/ui/latch.js",
  "src/ui/link-parts.js",
  "src/ui/look.js",
  "src/ui/pad.js",
  "src/ui/pictures.js",
  "src/ui/remote.js",
  "src/ui/rove.js",
  "src/ui/safety.js",
  "src/ui/settings-data.js",
  "src/ui/settings-look.js",
  "src/ui/settings-safety.js",
  "src/ui/settings-speech.js",
  "src/ui/settings-talk.js",
  "src/ui/settings.js",
  "src/ui/share.js",
  "src/ui/soundboard.js",
  "src/ui/speaker.js",
  "src/ui/toast.js",
  "src/ui/toys.js",
  "src/ui/type-to-talk.js",
  "src/ui/voices.js",
  "src/ui/wave.js",
  "src/ui/welcome.js",
  "styles.css"
];
// END GENERATED

const PREFIX = "toy-voice-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
});

// The page asks for this once the person accepts an update.
self.addEventListener("message", (e) => {
  if (e.data === "update-now") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  const scope = new URL(self.registration.scope);
  if (e.request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  let path = url.pathname.slice(scope.pathname.length);
  if (path === "") path = "index.html";
  if (!FILES.includes(path)) return; // the pairing service and anything else goes to the network
  e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((hit) => hit || fetch(e.request)));
});
