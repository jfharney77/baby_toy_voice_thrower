# 084. Speaker level display

Kind: Visual. Batch: 17. Status: Built.

## Why

The speaker device looks the same whether or not sound arrives.

## Design

The speaker picture pulses with the received level, read by an analyser on the stream that is not connected to any output.

## Done when

The level rises while the other device talks and falls in silence.

## As built

The level comes from the connection's own statistics, not an analyser. An analyser needs an audio context on the speaker device, and that could change how an iPhone routes its sound, which is the thing the remote speaker exists to avoid.
