# 061. Toy profiles

Kind: Function. Batch: 13. Status: Built.

## Why

A household has several toys, each with a voice and a safe volume.

## Design

`src/profiles.js` keeps up to eight toys, each with a name, picture, voice and volume. Switching applies both, and changes are saved to the toy in use. From spec 10.

## Done when

Two toys keep separate voices and volumes over a reload; damaged data falls back to one toy.
