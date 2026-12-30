# 15. Child lock after a reload

Size: Small.

## Goal

The child lock stays on until someone holds the padlock, whatever happens to the page.

## Why

Pulling the page down, or closing and reopening the app, unlocked everything. Children find both.

## Design

- Locking writes an entry of its own to the phone's storage, `vt.lock.v1`; unlocking removes it. It is not one of the settings, so it is not in backups and a second tab cannot overwrite it.
- On opening, a lock that was left on is applied before anything else can be tapped, and a message says how to open it.
- A voice link, the welcome and the first setup check would open over the lock. The link waits until the padlock is opened; the others are left out while it is on.
- The microphone is off after a reload, so the first press of Talk turns it on, as always.
- Resetting the app clears the lock.

## Files

- `src/ui/child-lock.js`, `src/app.js`, `src/ui/settings.js`

## Acceptance criteria

- Locked, then reloaded: still locked, and Talk still works.
- Unlocked, then reloaded: unlocked.
- A voice link opened while locked shows nothing until the padlock is opened.

## Risks

- The lock covers this app only. It cannot stop a child leaving the app; Guided Access on an iPhone or app pinning on Android does that.
