# 031. Undo deleting a voice

Kind: Function. Batch: 7. Status: Built.

## Why

Delete is one tap with no confirmation and no way back.

## Design

Deleting shows a message with Undo for six seconds, which restores the voice, its star and its place.

## Done when

Undo brings back the same voice with the same star position.
