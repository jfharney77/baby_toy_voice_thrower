# 096. Two tabs at once

Kind: Function. Batch: 20. Status: Built.

## Why

Two open tabs both hold the microphone and overwrite each other's settings.

## Design

Tabs talk over a BroadcastChannel. Turning the microphone on in one releases it in the others, with a message.

## Done when

Starting the microphone in tab two stops it in tab one.
