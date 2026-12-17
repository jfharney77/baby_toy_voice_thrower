# 001. Theme choice

Kind: Visual. Batch: 1. Status: Built.

## Why

The app follows the phone's light or dark setting and offers no way to override it, which is awkward in a dim nursery with a phone set to light.

## Design

`settings.theme` is `auto`, `light` or `dark`. `src/ui/look.js` puts `data-theme` on `<html>`; `styles.css` defines the dark colours once for the system setting and once for the override. A three-way choice sits under Settings, Look.

## Done when

Choosing Dark on a light phone changes the background at once and survives a reload. Auto follows the phone.
