# 018. Song progress

Kind: Visual. Batch: 4. Status: Built.

## Why

Songs run up to a minute with no indication of position.

## Design

The sequencer reports its position, and the song tile's bar follows it.

## Done when

The bar is at zero at the start, advances with the song, and clears on stop.
