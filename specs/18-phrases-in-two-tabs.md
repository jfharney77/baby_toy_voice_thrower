# 18. Quick phrases in two tabs

Size: Small.

## Goal

Changing the quick phrases in one tab never undoes a change made in another.

## Why

Settings, voices and toys already follow each other between tabs (improvement 096). The phrases did not: each tab saved its whole copy, so one left open since yesterday could wipe out phrases added today.

## Design

- Every change (add, change, delete, the child's name, the speaking voice) first takes up what is stored, then changes that. This works even in a tab that was asleep and missed the news.
- A phrase is found by its words, not its place, since the other tab may have moved it. Saving an edit to a phrase the other tab deleted adds it back with the new words.
- An open Type to talk sheet and the Typed speech card redraw when another tab changes something.
- If the phone refuses to save, the changes are kept for the visit, as before.

## Files

- `src/speech/phrases.js`, `src/tabs.js`, `src/ui/type-to-talk.js`, `src/ui/settings-speech.js`

## Acceptance criteria

- A phrase added in each of two open tabs leaves both in the list.
- An editor open on a phrase changes that phrase after the other tab deletes an earlier one.

## Risks

- Two changes in the same instant can still lose one. That needs two hands on two tabs.
