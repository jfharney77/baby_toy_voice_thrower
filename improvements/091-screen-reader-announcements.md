# 091. Screen reader announcements

Kind: Function. Batch: 19. Status: Built.

## Why

State changes on the Talk button are silent to a screen reader.

## Design

A hidden live region announces voice changes, microphone state and lock state, not every press.

## Done when

Changing voice announces its name once.
