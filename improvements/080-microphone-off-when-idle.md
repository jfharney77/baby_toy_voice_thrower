# 080. Microphone off when idle

Kind: Function. Batch: 16. Status: Built.

## Why

A microphone left open uses battery and unsettles people.

## Design

After a chosen time without talking (off, 5 or 15 minutes; 15 by default) the microphone is released, with a message. Hands-free is exempt.

## Done when

After the idle time the microphone is off and one press turns it back on.
