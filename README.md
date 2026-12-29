# Toy Voice

Talk into your phone and a toy with a small Bluetooth speaker inside speaks in a character voice. The idea and safety notes are in `voice-thrower-brief.md`; the feature specs are in `specs/`.

It is a static web page: no accounts, nothing recorded. Audio goes from the microphone to the speaker and nowhere else, unless you turn on the remote speaker, which sends the changed voice directly to a second device of yours.

## Run it

```
npm start            # http://localhost:8080
```

`localhost` counts as secure, so the microphone works on the same computer. To use it on a phone, put these files on any static HTTPS host (the app has no build step and no runtime dependencies) and open the address in Safari or Chrome. Pair the Bluetooth speaker in the phone's own settings first.

## What is in it

- Hold-to-talk with 25 voices, slide up to lock, and a limiter that caps output at a fixed level whatever the input.
- A voice designer: a pitch and size pad, robot buzz, wobble, crunch, whisper, tone, echo, with undo and a Listen button that needs no microphone. Custom voices are saved on the phone and shared by link or code.
- A soundboard of 36 synthesised sounds, 10 songs and 5 endless calm sounds with a sleep timer. No audio files. It works with the microphone off. Calm sounds carry on with the screen off where the phone allows it; iPhones often stop them.
- Toys: each remembers its own voice, volume, starred sounds and loudness check.
- Sound safety: a highest volume, quiet hours, a loudness setup for each toy that is asked for again on a new phone, a child lock and safety notes.
- Light, dark, high contrast and bedtime-dim looks, five colours and three text sizes.
- Installs to the home screen and works offline.
- Type to talk: type a line or tap a quick phrase, and the phone's own speech says it in a pitch and speed that suit the voice in use. Only voices that run on the phone are used, so no text leaves it. This speech cannot pass through the limiter, so it is held to at most 60% of the phone's speech volume and follows the volume caps. It plays on this device only, not on a remote speaker.
- A remote speaker: talk on one device and have the voice play on another (see below).
- Checks: a setup check with microphone picker, a delay meter, a microphone test, and hands-free mode with its calibration.

`improvements/` holds the specs for the changes made after the first version, with a build log.

## Remote speaker

Talk on one device (a laptop, say) while a second device beside the toy plays the voice through the toy's Bluetooth speaker. The second device never turns on its microphone, which avoids the iPhone problem of dropping the Bluetooth speaker when a page uses the mic.

1. On the talking device: Settings → Remote speaker → Turn on. It shows a QR code, a letter code and a link.
2. On the device beside the toy: connect it to the toy's speaker, scan the QR code or open the link, tap Start.

The sound travels directly between the two devices over WebRTC, encrypted. The devices find each other through a small pairing service in `server/signal.js`, which `npm start` runs alongside the app's files; it relays a few short connection messages and never receives audio. Once two devices are linked, a restart of the pairing service does not interrupt the sound. A plain static host cannot run it, so either serve the app with `npm start` on a host such as Railway, or set `REMOTE_SERVER` in `src/config.js` to a server that does. Public STUN servers (Google, Cloudflare) are used to find a route between networks; there is no relay, so some mobile and corporate networks will fail to connect.

## Test it

```
npm test             # 140 DSP, logic and pairing-service tests in Node, about 10 s
npm run bench        # time per audio block for every voice
npm run calibrate    # level trim each built-in voice needs to match Normal
npm run sw           # update sw.js after changing any served file
npm run test:e2e     # 130 browser tests in headless Chrome with a fake microphone
```

The browser tests use the Chrome already installed on the machine (`channel: "chrome"` in `playwright.config.js`). GitHub Actions runs both suites on every push and pull request (`.github/workflows/test.yml`), using the Chrome that comes with GitHub's Ubuntu runners. On `main` it then publishes the site to GitHub Pages, once Settings → Pages → Source is set to GitHub Actions.

## What has not been tested

Nothing here has run on a real phone with a real Bluetooth speaker. The automated tests cannot cover:

- whether an iPhone switches the speaker to phone-call quality when the microphone opens (Settings → Check setup is built to find out);
- the real mic-to-toy delay (Settings → Measure the delay reports it);
- how the voices and sounds actually sound through a small speaker inside stuffing;
- the remote speaker between two real devices: the delay it adds, whether an iPhone in speaker mode keeps playing through Bluetooth, and whether it keeps playing with the screen locked;
- calm sounds with the screen off, above all on an iPhone, in Safari and from the home screen;
- type to talk on a real phone: which voices it offers, whether they follow the pitch, how loud 60% is through the toy, and whether an iPhone keeps the Bluetooth speaker for it;
- hands-free mode in a real room. Treat it as experimental until tried with the toy in place.

Both checks have a Copy details button so the numbers can be pasted into a note.

## Layout

```
index.html, styles.css
src/app.js               main screen wiring
src/audio/dsp/           pure DSP classes, no Web Audio, tested in Node
src/audio/worklets/      thin AudioWorklet wrappers around the DSP
src/audio/engine.js      AudioContext and graph: mic → voice → volume → limiter → speaker
src/audio/output.js      the only connection to the speaker
src/audio/voices.js      voice presets, validation, storage
src/audio/sounds/, synth/  soundboard sounds and the synthesis kit
src/ui/                  sheets: voices, designer, sounds, settings, type to talk
src/speech/              type to talk: speech, pitch for each voice, quick phrases
src/profiles.js          toys; src/backup.js, src/pwa.js, src/quiet-hours.js, src/tabs.js
sw.js                    offline copy; its file list is written by `npm run sw`
improvements/            specs and log for the improvements
tests/dsp/, tests/ui/, tests/server/, tests/e2e/   Node tests and browser tests
```
