# 17. Remembered sleep timer

Size: Small.

## Goal

A parent who sets the sleep timer once is covered every night.

## Why

The timer cleared itself after each use. Forgetting to set it again left rain or a fan playing beside the baby until morning, more so now that calm sounds can carry on with the screen off (spec 12).

## Design

- The "Stop after" choice is saved: never, 15 minutes, 30 minutes or an hour. It covers songs and calm sounds, as before.
- The countdown starts when a song or calm sound starts from silence. Changing from one to another lets it run on, so browsing sounds does not extend the night.
- Choosing a time while something plays starts the countdown at once.
- It starts as "Never", so nothing changes for anyone who has not chosen a time.
- It is part of a backup. A backup without a valid time leaves this phone's choice alone.

## Files

- `src/settings.js`, `src/audio/soundboard.js`, `src/ui/soundboard.js`, `src/app.js`, `src/backup.js`

## Acceptance criteria

- Choose 30 minutes, reload, start rain: the main screen says it stops in 30 minutes.
- Going from rain to the fan keeps the time left; stopping and starting again gives the full time.
- Choosing "Never" cancels the countdown and is remembered too.

## Risks

- Someone who wants one night without the timer has to choose "Never", and then set it again.
