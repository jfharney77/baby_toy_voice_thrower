# 085. Connection quality

Kind: Function. Batch: 17. Status: Built.

## Why

Choppy sound has no explanation.

## Design

While connected, the link's statistics are read every two seconds and shown as Good, Fair or Poor with the round trip in milliseconds.

## Done when

Fixed statistics map to the right word, and the reading stops when the link closes.
