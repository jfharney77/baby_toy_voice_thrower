# 004. Talk button tinted by voice

Kind: Visual. Batch: 1. Status: Built.

## Why

The only sign of which voice is active is a small emoji, easy to miss at a glance.

## Design

Each built-in voice has a `hue`; custom voices get one from their id. The Talk button gradient uses it when the microphone is on. It can be turned off under Look.

## Done when

Switching from Mouse to Bear visibly changes the button colour; text contrast stays at least 4.5:1 for every hue.
