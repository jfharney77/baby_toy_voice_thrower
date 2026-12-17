# 035. Backup and restore

Kind: Function. Batch: 7. Status: Built.

## Why

Voices live in one browser and vanish with its data.

## Design

Settings can save a JSON file of voices, stars, toys and preferences, and load one back. Every value goes through the same validation as storage.

## Done when

A round trip restores everything; a damaged or hostile file changes nothing and says why.
