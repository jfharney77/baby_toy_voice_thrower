# 003. Accent colours

Kind: Visual. Batch: 1. Status: Built.

## Why

Everyone gets orange.

## Design

`settings.accent` picks one of five named colour pairs (orange, berry, blue, green, violet), each with a light and a dark value so button text keeps 4.5:1 contrast. Swatches sit under Settings, Look.

## Done when

Picking Blue recolours the Talk button, sliders and selected voice, and survives a reload. Every pair passes a contrast unit test.
