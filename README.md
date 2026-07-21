# balloonatic — mix portfolio

Before/after showcase of song mixing practice. Each song has a synced A/B player:
the raw and mixed versions play in lockstep and you can flip between them
instantly mid-playback. Songs with multiple mix versions have a version picker.

## Layout

- `mix practice/` — original WAVs, one folder per song ("artist - song").
  The raw version's filename ends in `raw`; everything else is a mix.
  Not committed to git (too large).
- `photos/` — original photos (not committed).
- `site/` — the website (Vite, vanilla JS).
  - `site/scripts/build-media.mjs` — transcodes WAVs to AAC `.m4a`,
    extracts waveform peaks, generates `site/public/songs.json`, and
    compresses the hero photo. Uses macOS built-ins (`afconvert`, `sips`).
  - `site/public/audio/` — generated web audio (git-ignored, rebuildable).
  - `site/public/songs.json` — generated manifest. Hand-editable: tweak
    `title` / `label` fields freely; they survive re-runs of the media script
    only if you re-edit, so prefer renaming source files/folders for
    permanent changes.

## Develop

```bash
cd site
npm install
npm run media   # regenerate audio + manifest (run after adding/renaming songs)
npm run dev     # local dev server
```

## Deploy

Hosted on Cloudflare Pages (free) at balloonatic.pages.dev.

Audio and the hero image are gitignored — regenerate them locally before
deploying (or after cloning). `npm run build` / `npm run deploy` will fail
if they are missing.

```bash
cd site
npm run media    # required on a fresh clone / after song changes
npm run deploy   # builds (with media preflight) then uploads via wrangler
```
