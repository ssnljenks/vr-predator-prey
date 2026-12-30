# Game brief

A browser-based VR horror game (WebXR + Three.js) for Meta Quest, hosted on GitHub Pages. Inspired by GILLA's arm movement and "be the monster" idea, but original: don't copy its name, characters, maps or assets.

## Core idea

Players are PREY or PREDATORS, all real animals. Passives and abilities come from what the animal does in real life. Players see their own animal's front legs as hands.

## Starter code

`starter/cold-cut/index.html` is a playable single-file prototype. Reuse its arm movement, grip climbing, blood and chunks, sound, sound-hunting AI, wrist display and on-screen preview. Tested in the IWER emulator only, never on a real headset.

`starter/animals/` holds 11 code-sculpted animals. `preview.png` shows them.

- `10_core.js`: shared helpers and renderer setup
- `20_sculpt.js`: shapes to smooth skinned mesh, fur material, `Body` class, `pose()` animation
- `30_species.js`: the animals, with colours, patterns, passives and abilities as text
- `head.html` + the three files in order + `studio.js` + closing tags make a small model viewer. Call `studio('tiger', 0.7)` in the console.

Status: the models render well standing still. `Body.tear(edge)` and the movement in `pose()` are written but untested. Each animal takes roughly 0.4 to 1.1 seconds to generate on a desktop CPU, so generate behind a loading screen or bake them at build time. Fur layers multiply triangles (14k to 37k per layer), so the meshes need lighter versions for Quest.

Known model problems:

- Rabbit: eyes sink into the fur and the face is hard to read
- Armadillo: the head plate floats away from the head
- Wolf: teeth and jaw look messy
- Tiger and bear: look cute, and should look threatening

## Movement

- No stick walking. Push off floors, walls and objects with your hands to run, climb and leap.
- Each frame, sweep each hand from its last position to its new one so it can't pass through solids. A hand touching a surface stays planted and the body moves the opposite way. With two planted hands, average them. On release, launch with the average speed of the last 0.1 seconds, boosted slightly and capped.
- Grip holds climbable things. After letting go, that hand ignores collisions for about 0.35 seconds so the player drops cleanly.
- Right stick snap turns. Vibrate on contact.
- Also provide an on-screen preview for phone and desktop, with touch and keyboard controls.

## Predators

| Animal | Passive | Ability |
|---|---|---|
| Tiger | Prey notice it late when it moves slowly | Pounce: a huge leap |
| Grey wolf | Gets faster the longer it keeps running | Howl: reveals prey through walls |
| Grizzly bear | Tears twice as easily, one swipe can kill | Roar: freezes nearby prey |
| Cheetah | Every push launches further | Sprint: 4 seconds of extreme speed, then a recovery |
| Komodo dragon | Venomous scratches slow prey until they collapse | Tongue flick: shows scent trails |

## Prey

| Animal | Passive | Ability |
|---|---|---|
| Rabbit | Always hears the predator's direction | Zigzag: a sudden burst |
| White-tailed deer | Longer jumps | Bound: one enormous leap |
| Porcupine | First grab stuns the predator | Bristle: stuns anything touching it |
| Skunk | Predators hesitate before attacking | Spray: a blinding cloud |
| Armadillo | Survives the first two hits | Curl up: briefly invulnerable |
| Flying squirrel | Climbs any tree, glides with arms spread | Launch: springs high into the air |

## Ripping (predator only)

- Grab prey with one hand and it struggles. Grab another part with the other hand and pull apart to tear it.
- Head, each front leg, each back leg and tail come off. Pulling the chest and belly apart splits the torso in half.
- Before a tear: stretching, stronger vibration and dripping blood. After: the torn part stays in the hand and can be thrown, and stumps show muscle, bone and guts.
- Bodies and loose parts stay in the world and can be grabbed and torn again.
- Blood sprays, lands and leaves splats on floors and walls.
- Gore setting: off, normal, extreme.
- The on-screen preview needs buttons for grab, leg, head and split.

## Modes

- Predator: hunt 6 AI prey in 3 minutes. The prey use their own abilities.
- Prey: collect 8 food items and reach the burrow with 3 lives, while an AI predator using its real traits hunts by sight and sound. Hitting surfaces hard makes noise. Optional microphone input lets it hear the player.
- Lobby: pick side, animal and map, with the chosen animal on a turntable.

## Maps

1. Forest: hills, tall trees, logs, rocks, fog
2. Jungle: giant trees, dense plants, climbable vines
3. Caves: winding tunnels, glowing mushrooms, low light
4. Abandoned town: houses you can enter, wrecked cars, overgrown streets

Each needs its own lighting, sound, collision and AI pathfinding.

## Visual quality

This matters a lot. Animals must look like the real thing, not blocky and not made of visible spheres and cylinders. Predators should look threatening. If free animal models with clear licenses would look better than the sculpted ones, show Steven the options before switching.

## Technical

- Vite and Three.js, split into sensible modules, with gameplay numbers in one tuning file.
- Deploy to GitHub Pages with a GitHub Actions workflow. Say exactly which repo setting to change if it can't be changed for him.
- Aim for a steady 72 fps on Quest 3. Reduce fur layers with distance and use instancing. Report draw calls and triangles for each map.
- Test VR with the IWER headset emulator (`forceInstall: true` in Chromium) and Playwright. Look at screenshots of every animal and map before calling a milestone done.
- Single-player for now, but structured so multiplayer can be added later.

## Milestones

1. Project setup, GitHub Pages deploy, and COLD CUT's arm movement working in a simple test area with things to climb
2. Finished animals and lobby
3. Forest map and predator mode with ripping
4. Prey mode and all abilities
5. Jungle, caves and town
6. Performance and comfort pass
