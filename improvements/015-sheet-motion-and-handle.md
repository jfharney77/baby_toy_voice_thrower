# 015. Sheet motion and handle

Kind: Visual. Batch: 3. Status: Built.

## Why

Sheets snap in and out, and nothing suggests they can be dismissed by pulling.

## Design

Sheets slide up and their backdrop fades. A grab handle at the top can be dragged down to close. Reduced motion skips the slide.

## Done when

Dragging the handle down more than 90 px closes the sheet; a shorter drag springs back.

## As built

Sheets slide and fade in. Closing is immediate, except when the handle is dragged.
