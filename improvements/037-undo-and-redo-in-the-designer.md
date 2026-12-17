# 037. Undo and redo in the designer

Kind: Function. Batch: 8. Status: Built.

## Why

One slip on a slider loses a good setting.

## Design

Each finished change goes on a history of up to 50 steps with Undo and Redo buttons.

## Done when

Undo steps back through changes one at a time, Redo returns, and a new change clears Redo.
