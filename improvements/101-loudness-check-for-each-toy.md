# 101. Loudness check for each toy

Kind: Function. Batch: 21. Status: Built.

## Why

Each toy has its own speaker and stuffing, so a phone volume that is safe with one can be too loud with another. The app kept one check for all of them.

## Design

Each toy keeps when its check was last done (`loudnessAt`) and how many talks are left before the app asks for it (`askIn`). A new toy is asked about after its third talk. The message names the toy when there are several, and comes back after each talk, on switching to the toy and on opening the app, until the check is done or the message is closed. Settings shows the check for the toy in use; the Toys sheet shows it for every toy.

The old check did not say which toy it was for. It carries over only if there is one toy, the first. With several toys, or a check with no date, each toy is asked about again. A stored value that makes no sense counts as not done.

The check sets the phone's volume, which the app cannot read or change. Many phones keep a separate volume for each Bluetooth speaker. On one that does not, turning the phone up for a quiet toy also turns up a louder one.

## Done when

Checking one toy leaves the other "not done yet", a second toy gets its own reminder after three talks, and settings from an older version load with the rules above.
