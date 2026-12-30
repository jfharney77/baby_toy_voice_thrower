# 11. Hands-free setup for each toy

Size: Small.

## Goal

Hands-free setup counts for the toy it was done with. Switching toys asks for it again.

## Why

The setup measures how much of the toy's sound comes back to the phone. That depends on the toy's speaker, its stuffing and where it sits. A setup made with a quiet toy could let a louder one loop its own sound back.

## Design

- The setup records the id of the toy in use when it starts, and is valid only for that toy.
- Changing toy, by any route (a tap, deleting the toy in use, another tab), drops the setup. If hands-free was on it switches off, and a message offers the setup for the new toy.
- The setup stays dropped on switching back, because the first toy may have been moved meanwhile.
- Loading a backup drops it too: a toy in the backup can share an id with a different toy on this phone.

## Files

- `src/audio/dsp/calibration.js`, `src/audio/hands-free.js`, `src/app.js`

## Acceptance criteria

- With hands-free on, switching to a quieter toy switches it off and names the toy to set up.
- Turning it on after switching there and back opens the setup.
- Tapping the toy already in use changes nothing.

## Risks

- A toy that is moved without switching is still not noticed. The runaway guard in spec 04 covers that case.
