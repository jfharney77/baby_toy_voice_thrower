# 102. Quick sounds for each toy

Kind: Function. Batch: 21. Status: Built.

## Why

A toy cow should moo and a toy robot should beep, but every toy showed the same four buttons.

## Design

Stars belong to the toy in use. Its first four starred sounds are the buttons under Talk, and the Starred tab lists all of its stars. With several toys, the Sounds sheet says whose stars they are.

A new toy starts with the stars of the toy in use, as it does with the voice and volume. After an update, every toy starts with the stars they used to share, so no button disappears. An older backup is read the same way.

## Done when

Starring a sound for one toy leaves the other toy's buttons alone, switching toys swaps the buttons, both survive a reload, and old settings and backups keep their stars.
