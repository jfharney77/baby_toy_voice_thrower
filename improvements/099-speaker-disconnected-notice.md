# 099. Speaker disconnected notice

Kind: Function. Batch: 20. Status: Built.

## Why

When the toy's speaker drops out, sound jumps to the phone with no warning.

## Design

Audio output devices are compared on `devicechange`; losing one shows a message. Nothing shows where the browser hides outputs.

## Done when

Removing an output shows it, and adding one does not.

## As built

Only works where the browser lists audio outputs by name, which is mostly desktop Chrome and Android. iPhones list none, so nothing shows there. It also stops any sounds that were playing.
