# 022. Locked talk ends by itself

Kind: Function. Batch: 5. Status: Built.

## Why

A latched microphone that is forgotten stays live.

## Design

A latch lasts 60 seconds. The label counts down the last 10. Leaving the page, losing focus or opening a sheet also ends it.

## Done when

The latch ends after its time limit and whenever the page is hidden.
