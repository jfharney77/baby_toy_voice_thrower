# 081. QR code for the speaker link

Kind: Visual. Batch: 17. Status: Built.

## Why

Typing an eight-letter code into a second phone is slow.

## Design

`src/remote/qr.js` encodes the link with no library, drawn as SVG on white so cameras read it in dark mode.

## Done when

Codes decode to the link in a test that reads the modules back, and error correction words check out.
