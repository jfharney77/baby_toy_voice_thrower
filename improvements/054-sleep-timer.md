# 054. Sleep timer

Kind: Function. Batch: 11. Status: Built.

## Why

Nobody wants to creep back in to stop the rain.

## Design

A timer of 15, 30 or 60 minutes fades calm sounds and repeating songs over the last 20 seconds, then stops them. The time left is shown.

## Done when

When the time is up the output is silent and the timer clears.

## As built

The app suspends sound when the page is hidden, so the timer needs the page left open with the screen on (see 70). The screen says so.
