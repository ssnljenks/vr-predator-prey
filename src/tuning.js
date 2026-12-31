/* Every gameplay number lives here. Distances are metres, times are seconds. */
export const TUNE = {
  gore: 1,                  // starting choice: 0 = off, 1 = normal, 2 = extreme
  goreLevels: [             // blood: drops per splash. chunks: loose bits per tear. ease: how far you must pull
    { name: 'Off' },
    { name: 'Normal', blood: 1, chunks: 3, ease: 1, splat: 1 },
    { name: 'Extreme', blood: 2.4, chunks: 11, ease: .7, splat: 1.6 },
  ],
  rip: {
    // Metres a joint must be stretched before it tears. The weakest joint between your hands goes first.
    neck: 0.15, shoulder: 0.1, hip: 0.11, tail: 0.08, waist: 0.19,
    reach: 0.16,            // how far past a body part's surface your paw can grab it
    thinBias: 0.06,         // how much paws favour legs and tails over the body behind them
    grabWindow: 0.25,       // pressing grip slightly early still counts
    struggle: 5,            // a freshly caught body fights back this long
    throwBoost: 1.15, throwMax: 10,
    drip: 6,                // a fresh stump drips this long
    screenReach: 2.2,       // on-screen preview: how close a body must be to grab
  },
  move: {
    gravity: 10.5,
    launch: 1.2,            // boost on the speed you had when you let go
    maxSpeed: 8,            // cap on launch speed
    launchWindow: 0.1,      // launch speed is averaged over this long
    launchMin: 0.5,         // slower pushes than this don't launch at all
    pushMax: 12,            // fastest a planted hand can move the body
    groundFriction: 2.2,    // how quickly you slow down when sliding on your belly
    stopFriction: 9,        // and once you're nearly stopped, so you don't drift
    stopBelow: 0.7,
    handFriction: 1.2,      // slowing from hands resting on the floor while you glide
    brake: 7, brakeAt: 0.5, // slowing when hands push forwards against the way you're going
  },
  hand: {
    radius: 0.07,
    sweepStep: 0.03,        // must stay below the radius or hands can skip through things
    grabRange: 0.12,        // how far past the hand's surface grip can reach
    gripOn: 0.5, gripOff: 0.35,
    letGoTime: 0.35,        // after letting go, the hand ignores collisions this long
    maxReach: 0.8,          // if hand and controller get further apart than this, start over
    light: 0.03,            // a hand pressed in less than this only brushes, and never slows you
    plantBelow: 1.1,        // on the floor, hands only stick when you're slower than this
    wallPush: 0.4,          // running along a wall, a hand has to push this fast to stick
    floorSlope: 0.6,        // surfaces flatter than this count as floor
    settleSpeed: 1,         // speed of the gentle push out when a hand starts inside something
  },
  body: {
    headRadius: 0.16,
    chestRadius: 0.18,
    chestDrop: 0.35,        // chest is this far below the head
    bump: 0.16,             // edges up to about this high are glided over
    bumpSlope: 0.12,
    spawnHeight: 0.6,       // head height when you appear, low enough for hands to reach the floor
    recenterJump: 0.5,      // a head jump bigger than this in one frame is a headset recentre
  },
  turn: { angle: Math.PI / 6, on: 0.7, off: 0.4 },
  haptics: {
    contact: 0.2, contactFast: 0.5, contactMs: 25,   // light touch, extra when hitting fast
    grab: 0.7, grabMs: 40,
    release: 0.15, releaseMs: 15,
  },
  flat: {                   // on-screen preview only
    slow: 0.4, climbSpeed: 2.4, climbRange: 0.5, letGoTime: 0.35, catchRange: 1.15,
  },
  round: {
    prey: 9,
    time: 180,
    headStart: 6,           // the predator can't catch anyone until this is up
    revealEvery: 60, revealTime: 3,
    howlLead: 2.6,          // the howl starts this long before the reveal
    endPause: 6,            // time to read the result before the lobby
    pityPower: 2,           // how sharply your chance of being predator climbs
  },
  ghost: { speed: 7 },
  tracks: {
    lasts: 14, most: 2400,  // seconds a print takes to fade, and how many can exist at once
    front: 0.085, back: 0.13,   // print sizes
    step: 0.14,             // distance between prints when walking
    runFrom: 1.8, bound: 0.42, stretch: 0.13,   // running: groups this far apart, plus this much per m/s
    standHeight: 1.15,      // higher than this off the ground (times the animal's size) counts as in the air
    flat: 0.75,             // no prints on surfaces steeper than this
    jump: 0.8,
  },
  animals: {
    // scale: size next to a person. power: launch strength. topSpeed: cap on launches.
    // noise: how far your footfalls carry. flat: speeds for the on-screen preview.
    mouse: { name: 'Mouse', side: 'prey', scale: 0.5, power: 2.08, topSpeed: 5.2, noise: 0.45, bodyRadius: 0.2,
      ability: { name: 'Dash', cooldown: 6, forward: 7.5, up: 1.6 },
      flat: { speed: 4.2, jump: 4.6 }, nav: { radius: 0.36, heights: [0.18, 0.34] } },
    wolf: { name: 'Wolf', side: 'predator', scale: 1.15, power: 0.96, topSpeed: 7.6, noise: 1, bodyRadius: 0.4,
      ability: { name: 'Lunge', cooldown: 7, forward: 9.5, up: 2.6 },
      flat: { speed: 5, jump: 5.4 }, nav: { radius: 0.42, heights: [0.32, 0.75] } },
  },
  catch: { hand: 0.17 },    // how close a paw must get to a body, on top of the body's own size
  bots: {
    mouse: { walk: 1.5, fresh: 3.9, tired: 3, tireTime: 12, sight: 14, dash: 1.9, dashTime: 0.45, dashAt: 3.2, tunnelTime: 7 },
    wolf: { walk: 2.2, chase: 3.9, climb: 1.7, sight: 15, close: 3, hear: 3.2, smell: 2.5, forget: 4,
      reach: 1.2, eatTime: 2.4, lungeAt: 4.6, lungeWindup: 0.35, lungeTime: 0.45, lungeSpeed: 9.5, giveUp: 3 },
  },
  xr: { frameRate: 72, foveation: 0.5, slow: 0.9, slowFor: 3 },     // below 90% of the frame rate for 3 seconds, drop some detail,
  sound: { volume: 0.8 },
};
