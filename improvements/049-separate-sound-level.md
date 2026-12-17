# 049. Separate sound level

Kind: Function. Batch: 10. Status: Built.

## Why

Songs that suit bedtime are too loud when the voice level is right.

## Design

`settings.soundLevel` scales the soundboard's own gain, before the master volume. A slider sits in the sounds sheet.

## Done when

Halving it lowers sounds but not the voice.
