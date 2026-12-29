# 14. Microphone off for sounds on an iPhone

Size: Small.

## Goal

On an iPhone, sounds and typed speech come out of the Bluetooth toy even if the microphone was on.

## Why

A real iPhone played through its own speaker instead of the toy's while a page held the microphone. Sounds and typed speech do not need it.

## Design

- On iPhone and iPad only, the app turns the microphone off just before a sound, a song or a typed line.
- It stays on while hands-free or a remote speaker is in use, and while Talk is held or locked on, so the voice is not cut off.
- The next press of Talk turns it back on, as the first press always has; the press after that talks.
- Tiles in the Sounds sheet now go through `app.playSound()`, as the quick buttons do.
- Listen in the voice list is left as it was.

## Files

- `src/app.js`, `src/ui/soundboard.js`

## Acceptance criteria

- With the microphone on, tapping a sound tile, a quick sound, Play all or Speak on an iPhone turns it off first.
- With hands-free, a remote speaker or Talk in use it stays on.
- Other devices behave as before.

## Risks

- Untested on a real iPhone. The phone may need a moment to go back to Bluetooth, so the start of the first sound may still come from the phone or be lost.
- Going back and forth between sounds and Talk costs one extra press each time.
