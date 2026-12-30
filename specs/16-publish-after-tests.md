# 16. Publish only after the tests pass

Size: Small.

## Goal

A broken push to `main` never reaches the phones that use the published app.

## Why

GitHub Pages publishes the branch itself, about a minute after a push. The tests take longer, so a failing version is live before they finish, and installed copies update to it.

## Design

- The Tests workflow gains a `publish` job that needs the `test` job and runs only for a push to `main`.
- It publishes the files the app serves and leaves out the tests, specs and server. A Node test compares the list with `sw.js`.
- It first looks up the repository's Pages source and publishes only if that is "GitHub Actions". Otherwise it leaves a note and passes, so nothing breaks before the setting is changed or in a repository with no site.

## The setting

On GitHub: Settings → Pages → Build and deployment → Source → **GitHub Actions**. It is not changed by this work. Until it is, GitHub goes on publishing `main` at once, tested or not.

## Files

- `.github/workflows/test.yml`, `tests/server/publish.test.js`

## Acceptance criteria

- With the setting changed, a push to `main` with a failing test publishes nothing, and one that passes publishes.
- With it unchanged, the job passes with a note.

## Risks

- The job itself has not run on GitHub yet; that needs a push.
- A test that fails now and then holds back a good version until the run is repeated.
