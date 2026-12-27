# 103. Loudness check on a new phone

Kind: Function. Batch: 21. Status: Built.

## Why

The check sets one phone's volume. A backup carried its date to another phone, which then said "Done today" without ever being checked.

## Design

The first time a phone saves a backup it makes up a random id for itself, and the backup carries it. A backup with the same id as this phone brings its checks back. Any other backup, including every one made before this change, loads its toys without their checks (see 101). The app then asks at once: in the message that says the backup was loaded, on the main screen, and on switching to each of the other toys. Closing the main-screen message answers for that toy.

A backup too old to hold toys leaves the toys on this phone alone. A check already done here still counts; toys without one are asked about at once.

If the volume, the highest volume or the quiet hours are missing from a backup or make no sense, this phone keeps its own, or takes the app's default if that is quieter. Before, a missing highest volume became 100%.

The id is random, says nothing about the phone, and is left out of problem reports. A phone set up as a copy of another may copy the id too; the app cannot tell those apart.

## Done when

A backup loaded on another phone shows "Not done yet" and asks, for each toy; the same file loaded where it was made keeps its checks; an old backup loads and asks.
