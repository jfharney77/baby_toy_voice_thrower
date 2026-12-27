# Build log

Built on 2026-12-15 in one session, in order, five at a time. Each batch was tested before the next began.

| Batch | Improvements | Subject | Tests added |
|---|---|---|---|
| 1 | 001 to 005 | Theme, dim, colours, text size | `tests/ui/color.test.js`, `tests/e2e/look.spec.js` |
| 2 | 006 to 010 | Talk button feedback, microphone light, wave | `tests/e2e/talk-look.spec.js` |
| 3 | 011 to 015 | Layout, volume slider, sheets | `tests/e2e/layout.spec.js` |
| 4 | 016 to 020 | Sound tiles, icon, voice traits | `tests/e2e/tiles.spec.js`, `tests/ui/voice-traits.test.js` |
| 5 | 021 to 025 | Slide to lock, vibration, keyboard | `tests/e2e/latch.spec.js` |
| 6 | 026 to 030 | Voice list | `tests/e2e/voice-list.spec.js`, `tests/ui/voice-list.test.js` |
| 7 | 031 to 035 | Undo, messages, sharing, backup | `tests/e2e/share.spec.js`, `tests/ui/backup.test.js` |
| 8 | 036 to 040 | Designer | `tests/e2e/designer.spec.js` |
| 9 | 041 to 045 | New voices, listening, recents, pictures | `tests/e2e/listen.spec.js`, `tests/ui/new-voices.test.js` |
| 10 | 046 to 050 | Soundboard controls | `tests/e2e/board.spec.js` |
| 11 | 051 to 055 | New sounds and songs, sleep timer | `tests/dsp/calm.test.js`, `tests/e2e/board.spec.js` |
| 12 | 056 to 060 | Song controls, now playing | `tests/e2e/board.spec.js` |
| 13 | 061 to 065 | Toys, highest volume | `tests/e2e/toys.spec.js`, `tests/ui/toys.test.js` |
| 14 | 066 to 070 | Install, offline, updates, screen on | `tests/e2e/pwa.spec.js`, `tests/server/sw.test.js` |
| 15 | 071 to 075 | Settings, about, help | `tests/e2e/settings.spec.js`, `tests/ui/about.test.js` |
| 16 | 076 to 080 | Microphone | `tests/e2e/mic.spec.js`, `tests/dsp/mic-watch.test.js` |
| 17 | 081 to 085 | Remote speaker | `tests/e2e/remote.spec.js`, `tests/server/qr.test.js` |
| 18 | 086 to 090 | Child safety | `tests/e2e/safety.spec.js`, `tests/ui/quiet.test.js` |
| 19 | 091 to 095 | Accessibility | `tests/e2e/access.spec.js` |
| 20 | 096 to 100 | Robustness, welcome | `tests/e2e/robust.spec.js`, `tests/ui/outputs.test.js` |
| 21 | 101 to 103 | Loudness check and quick sounds for each toy, the check on a new phone (2026-12-27) | `tests/ui/loudness.test.js`, `tests/ui/toy-sounds.test.js`, `tests/e2e/loudness.spec.js`, `tests/e2e/toy-sounds.spec.js` |

## Not built

Nothing is left over from the hundred, and nothing is half built.

## Not checked

The automated tests run in desktop Chrome with a fake microphone. These need a person with a real phone and toy:

- how the five new voices, twelve new sounds, five calm sounds, four songs and two new instruments sound through a small speaker;
- sliding up to lock, dragging sheets and the pitch pad with a thumb;
- installing on an iPhone: the microphone permission and Bluetooth routing may differ from Safari;
- whether the wake lock and vibration work on your phone (iPhones have no vibration for web pages);
- whether the phone keeps a separate volume for each Bluetooth speaker, which the loudness check for each toy relies on;
- scanning the QR code with a phone camera (a separate decoder, OpenCV, read it correctly).

## Found while testing

- The volume cap did not lift when quiet hours were switched on mid-session and then ended. Fixed.
- Hands-free calibrated under a volume cap stayed on after the cap lifted, louder than it was checked for. Fixed, with a test.
- Calm sounds stayed at a tenth of their level if hands-free switched off mid-sentence. Fixed, with a test.
- The browser test "each voice moves the pitch the right way" failed now and then. The original code gives the same odd readings as the new code (about 2 in 100 each, idle or loaded), so the test now takes the middle of five readings. One run of the new code, made while other tests were running, had 24 odd readings in 100. Four later runs did not repeat it.
- "A steady sound at the mic trips the breaker" failed once in five runs while batch 6 was tested, and passed in both later full runs. It takes 5 to 6 seconds against a limit of 8 on the original code too.
