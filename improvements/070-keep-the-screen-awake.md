# 070. Keep the screen awake

Kind: Function. Batch: 14. Status: Built.

## Why

The phone locks mid-story, and the sound stops with it.

## Design

A wake lock is held while the microphone is on or something is playing, and released after. A switch turns it off.

## Done when

The lock is requested when the microphone starts and released when it stops.
