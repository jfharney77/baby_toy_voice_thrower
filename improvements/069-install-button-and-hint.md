# 069. Install button and hint

Kind: Function. Batch: 14. Status: Built.

## Why

Few people know a page can be installed.

## Design

Settings shows Install where the browser offers it, steps for iPhone, and nothing once installed.

## Done when

The button appears after the browser's event and calls its prompt.

## As built

Localhost skips the offline copy so it cannot hide edits. Add `?sw=1` to try it there.
