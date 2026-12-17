# 010. Output waveform

Kind: Visual. Batch: 2. Status: Built.

## Why

There is no visible sign that sound is leaving the app, so a silent toy is hard to diagnose.

## Design

A thin canvas strip draws the post-limiter signal from `output.tap`. The loop runs only while sound is leaving and the page is visible.

## Done when

The strip moves while a sound plays and its loop stops within a second of silence.
