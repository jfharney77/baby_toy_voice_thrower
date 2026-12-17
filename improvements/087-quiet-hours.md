# 087. Quiet hours

Kind: Function. Batch: 18. Status: Built.

## Why

The volume that suits daytime is too loud at 2 am.

## Design

Between two chosen times the volume is capped at a chosen level, and a note says so.

## Done when

Inside the hours, including across midnight, the output gain is capped; outside it is not.

## As built

Hands-free calibration now records the volume as heard, after any cap. If a cap lifts, hands-free switches off and asks to be set up again.
