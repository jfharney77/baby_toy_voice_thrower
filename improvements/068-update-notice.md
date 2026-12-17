# 068. Update notice

Kind: Function. Batch: 14. Status: Built.

## Why

A cached app could stay old for ever.

## Design

A new version installs in the background and a message offers Reload. It never reloads by itself.

## Done when

A waiting worker shows the message, and accepting it reloads once.
