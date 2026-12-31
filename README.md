# FERAL

A browser-based VR horror game for Meta Quest. One predator hunts nine prey, and everyone moves with their arms.

Play: https://ssnljenks.github.io/vr-predator-prey/

**Status: first playable build, plus ripping.** Mouse against Wolf in the Forest, with computer players filling the other spots. The predator can tear caught prey apart, with a gore setting of off, normal or extreme. No online play yet.

## Working on it

```
npm install
npm run dev       # local copy
npm test          # movement, map and round rules, about 10 seconds
npm run test:vr   # plays the built game in a headset emulator, about 8 minutes
```

`npm run test:vr` needs Chromium: run `npx playwright install chromium` once. Screenshots go to `tests/shots/`.

Pushing to `main` tests, builds and deploys to GitHub Pages (Settings > Pages > Source must be "GitHub Actions").

## Where things are

- `src/tuning.js`: every gameplay number
- `src/game/round.js`, `bots.js`: round rules and computer players, with no rendering in them
- `src/game/bodies.js`, `anatomy.js`: floppy bodies, grabbing and tearing, with no rendering in them
- `src/characters/models.js`, `remains.js`: the placeholder animals, and their torn parts
- `src/core/fx.js`: blood, chunks and dust. `footprints.js`: mouse footprints, drawn
- `src/characters/riggedModel.js`: loads `public/models/wolf.glb` and `mouse.glb` when you add them
- `src/game/tracks.js`: mouse footprints. `src/game/tuner.js`: the practice yard's gravity and speed buttons
- `src/world/forest.js`: the Forest layout
- `src/world/shapes.js`, `plants.js`, `materials.js`: how the map is drawn. `public/textures/`: its pictures
- `src/player/locomotion.js`: arm movement, with no rendering or WebXR in it
- `src/player/xrInput.js`, `flatControls.js`, `screenRip.js`: headset input, and the phone and desktop preview
- `src/world/collision.js`: solid shapes and lookups
- `src/world/testYard.js`: the practice yard layout
- `docs/BRIEF.md`: the full game brief and steps
- `CREDITS.md`: every outside asset and where it came from
- `starter/`: the original prototype and animal models, for reference
