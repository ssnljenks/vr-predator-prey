# Animal models

Put the rigged models here, with exactly these names:

- `wolf.glb`
- `mouse.glb`

The game uses them automatically from the next build. Until then it draws the placeholder animals.

What works best:

- One GLB file with the skeleton (rig) and textures inside. Animations aren't needed: the game moves the arms itself.
- T-pose or standing on all fours. Size and facing direction are worked out for you.
- Up to about 4,000 triangles for the mouse, because nine can be on screen, and 15,000 for the wolf.
- One texture, 1024 x 1024 or smaller.
- No Draco compression.

If something looks wrong, the browser console says which bones were found. Size, turn and bone names can be set by hand in `src/characters/modelSetup.js`.
