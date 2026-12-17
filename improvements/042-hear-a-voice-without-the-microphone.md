# 042. Hear a voice without the microphone

Kind: Function. Batch: 9. Status: Built.

## Why

Trying voices means talking, which is not possible beside a sleeping child or before granting the microphone.

## Design

`engine.preview()` feeds a short synthetic babble through the voice path, with the microphone disconnected meanwhile. A Listen button sits in the voice list and designer.

## Done when

Listen makes sound with the microphone off, stops by itself, and leaves the microphone as it was.
