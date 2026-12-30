/* Every gameplay number lives here. Distances are metres, times are seconds. */
export const TUNE = {
  move: {
    gravity: 9,
    launch: 1.2,            // boost on the speed you had when you let go
    maxSpeed: 8,            // cap on launch speed
    launchWindow: 0.1,      // launch speed is averaged over this long
    launchMin: 0.5,         // slower pushes than this don't launch at all
    pushMax: 12,            // fastest a planted hand can move the body
    groundFriction: 7,      // how quickly you stop when sliding on your belly
  },
  hand: {
    radius: 0.07,
    sweepStep: 0.03,        // must stay below the radius or hands can skip through things
    grabRange: 0.12,        // how far past the hand's surface grip can reach
    gripOn: 0.5, gripOff: 0.35,
    letGoTime: 0.35,        // after letting go, the hand ignores collisions this long
    maxReach: 0.8,          // if hand and controller get further apart than this, start over
    settleSpeed: 1,         // speed of the gentle push out when a hand starts inside something
  },
  body: {
    headRadius: 0.16,
    chestRadius: 0.18,
    chestDrop: 0.35,        // chest is this far below the head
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
    speed: 4.4, slow: 0.4, jump: 5.4, climbSpeed: 2.4, climbRange: 0.5, letGoTime: 0.35,
  },
  xr: { frameRate: 72, foveation: 0.5 },
  sound: { volume: 0.8 },
};
