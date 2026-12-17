# 023. Vibration on talk

Kind: Function. Batch: 5. Status: Built.

## Why

A parent looking at the child cannot see the button change.

## Design

`navigator.vibrate` gives one short pulse on open and two on close where it exists. A switch in Settings turns it off.

## Done when

Talking calls vibrate once on press and once on release, and not at all when switched off.
