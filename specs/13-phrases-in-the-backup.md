# 13. Quick phrases in the backup

Size: Small.

## Goal

A backup carries the quick phrases and the child's name to another phone.

## Why

They were the only things a parent types in that a backup left behind.

## Design

- The file gains `phrases: { list, name }`, read through the same checks as storage.
- The speaking voice stays out. It names a voice on one device; the other device keeps its own choice.
- A file without phrases, or with damaged ones, leaves the phrases on the phone alone. The file's version number stays 1, so an older copy of the app still loads it and ignores the phrases.
- The question before loading says that phrases and the name will be replaced, when the file has them.
- The Backup card says the child's name is in the file. Problem reports still leave it out.

## Files

- `src/backup.js`, `src/speech/phrases.js`, `src/app.js`, `src/ui/settings-data.js`

## Acceptance criteria

- A round trip restores the phrases and the name and keeps the other phone's speaking voice.
- Backups made before this change load and change no phrases.

## Risks

- The file is plain text with a child's name in it. The card says so; the file is not encrypted.
