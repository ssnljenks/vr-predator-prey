# VR Predator / Prey

A browser-based VR horror game for Meta Quest. Play as a real predator or a real prey animal, moving with your arms.

Play: https://ssnljenks.github.io/vr-predator-prey/

**Status: milestone 1.** Arm movement in a test yard. No animals or hunting yet.

## Working on it

```
npm install
npm run dev       # local copy
npm test          # movement and collision checks, about 2 seconds
npm run test:vr   # plays the built game in a headset emulator, about a minute
```

`npm run test:vr` needs Chromium: run `npx playwright install chromium` once. Screenshots go to `tests/shots/`.

Pushing to `main` tests, builds and deploys to GitHub Pages (Settings > Pages > Source must be "GitHub Actions").

## Where things are

- `src/tuning.js`: every gameplay number
- `src/player/locomotion.js`: arm movement, with no rendering or WebXR in it
- `src/player/xrInput.js`, `flatControls.js`: headset input, and the phone and desktop preview
- `src/world/collision.js`: solid shapes and lookups
- `src/world/testYard.js`: the test yard layout
- `docs/BRIEF.md`: the full game brief and milestones
- `starter/`: the original prototype and animal models, for reference
