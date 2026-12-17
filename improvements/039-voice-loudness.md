# 039. Voice loudness

Kind: Function. Batch: 8. Status: Built.

## Why

Custom voices can come out quieter than the built-in ones, and `gainDb` has no control.

## Design

A loudness slider in the designer, limited to the allowed range. The limiter still caps the result.

## Done when

Raising it raises the output, and the peak never passes the ceiling.
