# 12. Calm sounds with the screen off

Size: Small.

## Goal

A calm sound keeps playing when the screen turns off or another app is opened, where the phone allows it. Where it does not, the app says so.

## Why

Rain or a fan is often wanted for an hour in a dark room. The app used to stop all sound the moment it was hidden.

## What an iPhone allows

- **Allowed:** any sound while the app is on screen. The app already keeps the screen on while something plays.
- **Often stopped:** sound made with Web Audio, as all of this app's is, once the screen locks or the app is left. WebKit's bug tracker has reports of it stopping, being fixed and stopping again between iOS versions (bugs 237878, 261554, 276016), and of home-screen apps being stopped where Safari was not (198277).
- **Not allowed:** the microphone in the background, or starting a new sound there.

The app does what those reports say can help. It cannot promise the result, so the Calm tab and Help say so on an iPhone.

## Design

- On hiding, the microphone, the voice, songs and typed speech stop as before. A calm sound leaves the audio clock running.
- `Output` gets a second way to the speaker, also after the limiter: a stream played by a media element. It starts silent with the tap that starts the calm sound, and takes over from the direct way only while the page is hidden. Only one way is open at a time, and neither while a remote speaker is in use.
- On Safari the audio session is set to "playback" while a calm sound plays and the microphone is off, and back to "auto" before the microphone starts. In "playback" an iPhone ignores its silent switch.
- The phone's own media controls show the sound's name, and pausing there stops it.
- A hidden page's timers can stall, so the sleep fade and the start of quiet hours are also set on the audio clock. If the phone froze the sound past the end of the timer, coming back stops it before anything is heard.
- When a calm sound ends in the background, the audio clock stops too.

## Files

- `src/audio/output.js`, `src/audio/session.js`, `src/audio/engine.js`, `src/audio/soundboard.js`, `src/app.js`, `src/ui/soundboard.js`

## Acceptance criteria

- With rain playing, hiding the page leaves it sounding through one route, with the microphone off.
- The sleep timer silences it, and quiet hours lower it, with the page's timers stopped.
- Songs still stop on hiding, and the audio clock is suspended when nothing calm plays.
- On an iPhone the Calm tab says the phone may stop the sound.

## Risks

- Untested on a real iPhone.
- A forgotten calm sound now plays on after the app is left. The sleep timer (spec 17) is the answer to that.
