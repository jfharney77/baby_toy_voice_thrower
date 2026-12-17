# 065. Gentle volume changes

Kind: Function. Batch: 13. Status: Built.

## Why

Switching to a louder toy steps the level up at once.

## Design

Switching toys ramps the volume over 400 ms; dragging the slider stays immediate.

## Done when

After a switch the gain rises gradually, with no step.
