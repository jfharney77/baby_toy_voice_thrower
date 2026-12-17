# 067. Works offline

Kind: Function. Batch: 14. Status: Built.

## Why

A toy in the car has no Wi-Fi.

## Design

`sw.js` caches a listed set of files on install and serves them first. `npm run sw` writes the list and a version from file contents. Pairing requests are never touched. From spec 06.

## Done when

With the network off, the app loads and a voice works. A test fails if the list is out of date.
