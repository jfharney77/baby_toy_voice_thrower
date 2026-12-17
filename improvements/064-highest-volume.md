# 064. Highest volume

Kind: Function. Batch: 13. Status: Built.

## Why

A child who gets the phone can drag the volume to the top.

## Design

`settings.maxVolume` caps the master volume whatever the slider or a toy says, and the slider's range ends there.

## Done when

With a cap of 50%, no path sets the output above it.
