# 034. Voice links

Kind: Function. Batch: 7. Status: Built.

## Why

A voice code has to be pasted by hand into the right screen.

## Design

Opening the app with `#voice=<code>` shows the voice's name and traits and asks before adding it. The code sits after the # so it never reaches a server.

## Done when

A valid link offers the voice and adds it on confirmation; a damaged one explains itself; the address is cleaned afterwards.
