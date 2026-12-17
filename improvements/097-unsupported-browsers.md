# 097. Unsupported browsers

Kind: Function. Batch: 20. Status: Built.

## Why

An old browser shows a page whose buttons do nothing.

## Design

Missing features are checked at load and named in a message. An older browser that cannot load modules gets plain text.

## Done when

With AudioWorklet missing, a message appears before any tap.
