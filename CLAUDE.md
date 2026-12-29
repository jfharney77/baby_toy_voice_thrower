# Toy Voice

A web app that changes a parent's voice and plays it through a Bluetooth speaker inside a toy. `README.md` covers what it does and how to run it; `voice-thrower-brief.md` is the original idea; `specs/README.md` lists the specs and which are built; `improvements/` has the later improvements, with `LOG.md`.

This repository is public. Do not commit personal details. Commits use the GitHub no-reply address set in the repository's local git config.

## Commands

```
npm start            # app + pairing service at http://localhost:8080
npm test             # Node tests: DSP, logic, pairing service
npm run sw           # rewrite the file list and version in sw.js
npm run test:e2e     # browser tests in installed Chrome with a fake microphone
```

After changing any served file, run `npm run sw`; otherwise installed copies never see the change, and a test fails. Run both test suites before pushing. Pushing to `main` publishes to GitHub Pages. While the repository's Pages source is a branch, GitHub does that at once, tested or not; with the source set to "GitHub Actions", `.github/workflows/test.yml` does it after both suites pass (spec 16).

## Rules of the codebase

- No build step and no runtime dependencies: plain ES modules. `@playwright/test` is the only dev dependency.
- DSP classes in `src/audio/dsp/` import nothing from Web Audio, so they run in Node tests. Worklets in `src/audio/worklets/` are thin wrappers around them.
- Everything audible joins `output.bus` and passes the master volume and the limiter. `src/audio/output.js` makes the only connections to the speaker (directly, or through a media element while a calm sound plays in the background) and the only feed to a remote speaker, all after the limiter. Keep it that way: the limiter is the hearing-safety guarantee. The one exception is type-to-talk, whose speech the browser plays outside Web Audio (see Open work).
- Nothing is recorded. Audio leaves the device only through the remote speaker, and never through the server.
- UI text goes in as text, never as HTML (`h()` in `src/ui/dom.js`).
- Every volume change goes through `app.applyVolume()`, which applies the highest volume and quiet hours. `Output.setVolume` enforces the cap.
- The loudness check belongs to one toy (`loudnessAt` and `askIn` in `src/profiles.js`). A value that is missing or makes no sense means the check is asked for, never that it was done. It counts on one phone only: `src/backup.js` drops the checks from a backup made on another phone.
- The speaker device opens no audio context and no microphone, so an iPhone keeps its Bluetooth route.
- The service worker is skipped on localhost unless the address has `?sw=1`.
- The test hook is `?test=1` (exposes `window.__vt`, and `window.__vtSpeaker` in speaker mode); `&loop=<ms>` feeds the app's own delayed output back as the microphone.

## Where things are

- `src/settings.js`: every setting with its default and check. `src/profiles.js`: toys. `src/pwa.js`: install, offline, updates, wake lock.
- `src/app.js`: main screen wiring. `src/ui/`: one module per sheet or screen.
- `src/speech/`: type-to-talk (speech synthesis, quick phrases).
- `src/audio/`: engine, voices, soundboard, hands-free, checks.
- `src/remote/`: remote speaker. `link.js` is the WebRTC link for both ends, `talker.js` the sending side; `src/ui/speaker.js` is the receiving screen (`?speaker=<code>`).
- `server/signal.js`: pairing service, run by `scripts/serve.js` next to the static files.
- `src/config.js`: `REMOTE_SERVER`, the address of the pairing service for copies served from a static host.

## Hosting

- GitHub Pages: https://jfharney77.github.io/toy-voice-thrower/ (static files only; cannot run the pairing service).
- Railway: planned home of `scripts/serve.js` (`railway.json` is in place).

## Open work

- **Deploy to Railway (next step).** The Railway CLI login on the development machine had expired, so nothing is deployed. After `railway login`: create a project and service, `railway up` from the repository root, generate a domain, check `/signal/health`, then set `REMOTE_SERVER` in `src/config.js` to that address so the Pages copy can use the remote speaker too. Then test with two real devices.
- **Real-device findings so far (iPhone + Bluetooth speaker):** with the microphone on, the iPhone played the voice through its own speaker instead of the Bluetooth speaker. The remote speaker exists to get round this: the phone beside the toy only plays sound. Since spec 14 the app lets go of the microphone before sounds and typed speech on an iPhone; that is untested on a real one. Whether an iPhone in speaker mode keeps using Bluetooth, and with the screen locked, is untested.
- Type-to-talk (spec 09) is built but untested on a real phone. Its speech skips the limiter, so `src/speech/tts.js` holds it to `SPEECH_MAX` of the phone's speech volume and `app.say()` applies the volume caps. It is refused while the remote speaker or hands-free is on.
- Not built: the iOS audio-session experiment from spec 08; a relay (TURN) server for networks that block direct connections.
- Hands-free is refused while the remote speaker is on.
- No listening pass has been done on the voices or sounds through a real toy speaker.
