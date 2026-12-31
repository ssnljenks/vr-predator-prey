# FERAL: game brief

A VR multiplayer horror game for Meta Quest, inspired by Gilla and Gorilla Tag arm movement. One predator hunts nine prey. It must be original: don't copy names, characters, maps or assets from other games.

Decided by Steven on 31 December 2026:

- **Web, not Unity.** WebXR and Three.js, hosted on GitHub Pages, opened in the Quest browser.
- **FERAL replaces the older realistic design, but ripping stays.**
- **Computer players first**, online play as a later step.
- **The maps look realistic**, using only CC0 assets listed in `CREDITS.md`. Steven is making the wolf and mouse in Meshy.

Build small and step by step. Explain things simply, because Steven is a beginner. Never generate paid AI 3D models without asking him first.

## Core game

- 1 predator against 9 prey. Rounds last 3 minutes. Maps are slightly bigger than Gilla's.
- Prey win by surviving. The predator wins by catching everyone.
- Caught prey spectate with a free-fly ghost camera. No infection mode.
- Every minute, all prey are revealed through walls for 3 seconds. Just before it, the predator's sound plays across the whole map: wolf howl, eagle screech, snake hiss, bear roar, crocodile bellow.
- The predator is picked at random with a pity system: your chance rises every round you aren't picked and resets when you are.

## Movement

- Everyone moves with two arms: push, climb and jump. No stick walking. Only ghosts fly with a stick.
- Each frame, sweep each hand from its last position to its new one so it can't pass through solids. A hand only plants when it is really pushing. Then it stays put and the body moves the opposite way. Light or glancing touches slide and never cost speed, and the body glides over bumps and small edges. With two planted hands, average them. On release, launch with the average speed of the last 0.1 seconds, boosted and capped.
- Grip holds climbable things. After letting go, that hand ignores collisions for about 0.35 seconds.
- Right stick snap turns. Vibrate on contact.
- The practice yard has buttons for gravity, top speed and launch power, with the numbers shown. They carry into rounds on that headset only.
- Animals move differently: Monkey has long arms and swings, Mouse has tiny fast pushes, Eagle flaps and glides, Wolf is fast on flat ground, Penguin slides on ice.
- Also provide an on-screen preview for phone and desktop.

## Prey

| Animal | Passive | Ability |
|---|---|---|
| Mouse | Tiny, fits in tunnels, quiet | Dash burst |
| Monkey | Long arms, climbs and swings | Throw a stun item |
| Rabbit | Higher jump, hears the predator from far | Double hop |
| Squirrel | Climbs trees fast, falls slowly | Glide for 3 seconds |
| Frog | Jumps far, swims fast | Tongue grapple to a wall |
| Deer | Fastest prey on flat ground | Back kick stun |
| Penguin | Slides fast on ice, swims fast | Belly slide dash |
| Turtle | Shell blocks one hit, slow | Hide in shell: invincible for 4 seconds, can't move |
| Bat | Hangs upside down, sees in the dark | Echolocation ping shows the predator through walls |
| Fox | Leaves fake scent trails | Burrow underground briefly |

## Predators

| Animal | Passive | Ability |
|---|---|---|
| Wolf | Smell trail, fast on the ground | Lunge |
| Eagle | Flaps and glides, sees prey from far above | Dive grab |
| Snake | Fits in tunnels, quiet, heat vision | Coil spring jump |
| Bear | Breaks doors and crates, tanky | Roar slows nearby prey |
| Crocodile | Hidden in water, fast swimmer | Snap dash |

## Ripping (predator only)

- Grab prey with one hand and it struggles. Grab another part with the other hand and pull apart to tear it.
- Head, front legs, back legs and tail come off. Pulling the chest and belly apart splits the torso.
- Before a tear: stretching, stronger vibration, dripping blood. After: the part stays in the hand and can be thrown.
- Bodies and loose parts stay in the world and can be torn again. A caught player is already a ghost by then, so ripping never keeps anyone waiting.
- Gore setting: off, normal, extreme. The on-screen preview needs buttons for it. Off means no blood, bodies or tearing: a catch leaves a puff of dust.

## Unlocks and lobby

- Animals unlock by playtime. No crystals, gold or pay-to-win. Start with Mouse, Monkey, Rabbit and Wolf.
- Cosmetics are separate, such as Golden Wolf or Skeleton Eagle.
- The lobby has a computer to change your name, create or join private lobbies with a code, and change settings.
- Private lobby settings: map, round time, force predator animal, reveal on or off.

## Maps

1. Forest: trees, cabin, rocks, tunnels for Mouse and Snake
2. Jungle: climbable and swingable trees, river
3. Caves: dark, tunnels, hanging spots for Bat
4. Ice tundra: open, ice sliding, snow hiding spots
5. Later: swamp for Crocodile

Maps loop so players can keep running. No unfair dead ends except loot and hiding spots.

## Art style

- Maps: realistic night forest. Photographed bark, ground, rock and wood, real plant shapes, nothing floating or unfinished. Every asset is CC0 and listed in `CREDITS.md`.
- Animals: stylised horror. Chunky, goofy proportions: big head, long arms, a body built for arm movement.
- You can tell the animal instantly from its outline: ears, snout, beak, wings, tail, shell.
- Dark muted palette, matte surfaces, clean outlines. Not bright.
- The wolf follows real mouse footprints: small front and back paws, left and right, fading with age, none while the mouse is in the air.
- Dark maps, heavy fog, dim flickering lights, a flashlight feel.
- Creepy and abandoned: broken props, warning signs, scratch marks, dark stains on walls.
- Animals look goofy in lobby light and scary in the dark.
- End every 3D model prompt with: low poly stylized game asset, chunky proportions, flat colors, matte texture, dark muted palette, clean silhouette, T-pose, isolated on white background, no realistic details

## Technical

- Vite and Three.js, split into modules, with gameplay numbers in one tuning file.
- Every push is tested. `main` deploys to GitHub Pages through GitHub Actions.
- Aim for a steady 72 fps on Quest 3. Report draw calls and triangles for each map. If the headset falls behind for 3 seconds, the game drops some detail by itself.
- Animals load from `public/models/wolf.glb` and `mouse.glb` when those files exist (see the README there). Until then the placeholders are used.
- Test VR with the IWER emulator (`forceInstall: true`) and Playwright, and look at the screenshots before calling a step done.
- Round rules and characters take plain player data, so computer players can be swapped for online ones. GitHub Pages can't run a game server, so online play needs a separate service.

## Steps

1. Done: project setup, deploy, arm movement and practice yard
2. First FERAL build: Forest blockout, Mouse against Wolf, round timer, catching, ghost camera, howl and reveal, computer players
3. Ripping, with the gore setting (built, waiting for a headset test)
4. Online play with private lobby codes, names and the lobby computer
5. More animals, starting with Monkey and Rabbit, plus playtime unlocks
6. Jungle, caves and ice tundra
7. Better models, cosmetics, performance and comfort. Swamp after that.

## Old material

`starter/` holds the first movement prototype and realistic animal models. The movement and sound have been ported. The realistic animals don't fit FERAL's look, but `starter/cold-cut/index.html` still has blood and chunk code to reuse for ripping.
