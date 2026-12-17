# 013. Voice strip that shows where you are

Kind: Visual. Batch: 3. Status: Built.

## Why

The strip hides its scrollbar, so nothing hints at more voices, and the selected one can be out of sight.

## Design

Edges with more content fade out through a mask set from the scroll position. Selecting a voice scrolls it into view.

## Done when

With six voices the right edge fades at the start and the left edge fades at the end; a voice chosen in the full list is scrolled into view.
