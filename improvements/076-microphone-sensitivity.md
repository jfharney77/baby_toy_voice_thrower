# 076. Microphone sensitivity

Kind: Function. Batch: 16. Status: Built.

## Why

A whisper beside the cot barely registers.

## Design

`settings.micGain` from 0.5 to 3 sets a gain between microphone and voice. Changing it makes hands-free ask for setup again.

## Done when

Doubling it raises the level meter by about 6 dB, and the output stays under the ceiling.
