# Worldsphere Maker

Build, simulate and view whole-planet maps: plate-tectonic terrain, erosion and rivers, climate, biomes, hand painting, pins linked to Obsidian notes.

## Install

Download the latest `Worldsphere Maker Setup` from the Releases page and run it. Windows will warn that the app is unsigned: choose "More info", then "Run anyway".

The app checks this repository's releases when it starts and asks before updating.

## Files

Worlds are saved as `.worldsphere` files. Double-clicking one opens it in the app. The app also opens the `-worldsphere.zip` and `.png` saves made by the web version.

## Layout

- `app/` the built pages the app loads (`index.html` is the Maker, `viewer.html` the read-only Viewer)
- `src/` the sources those pages are built from (`python3 build.py` inside a folder holding them writes `index.html` and `viewer.html`)
- `main.js`, `preload.js` the desktop shell
- `.github/workflows/release.yml` builds the Windows installer and publishes a release when the version in `package.json` changes on `main`

## Releasing a new version

Raise `version` in `package.json` and push to `main`. The build publishes release `v<version>` itself; installed copies then offer the update.
