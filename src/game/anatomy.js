/*
 * How a prey body comes apart. Positions are for a person-sized body with the head at
 * 0,0,0 looking down -Z, the same as the models, and get scaled to the animal.
 * at: rest position. mass: heavier parts drag lighter ones. balls: [x, y, z, radius]
 * used for collisions and grabbing, relative to the part's middle. thin: easier to grab,
 * because legs and tails hang against the belly.
 */
export const PARTS = {
  head: { at: [0, 0, 0], mass: 2, balls: [[0, 0, .02, .19], [0, -.045, -.27, .08]] },
  chest: { at: [0, -.27, .04], mass: 3, balls: [[0, 0, 0, .17]] },
  belly: { at: [0, -.45, .07], mass: 3, balls: [[0, 0, 0, .19]] },
  armL: { shape: 'arm', at: [-.17, -.49, .02], mass: .8, thin: true, balls: [[0, .16, 0, .05], [0, -.05, 0, .045], [0, -.27, 0, .07]] },
  armR: { shape: 'arm', at: [.17, -.49, .02], mass: .8, thin: true, balls: [[0, .16, 0, .05], [0, -.05, 0, .045], [0, -.27, 0, .07]] },
  legL: { shape: 'leg', at: [-.17, -.55, .02], mass: 1, thin: true, balls: [[0, .03, 0, .08], [0, -.05, -.1, .05]] },
  legR: { shape: 'leg', at: [.17, -.55, .02], mass: 1, thin: true, balls: [[0, .03, 0, .08], [0, -.05, -.1, .05]] },
  tail: { at: [0, -.44, .48], mass: .4, thin: true, balls: [[0, -.04, -.14, .035], [.05, .08, .2, .03]] },
};

/* a is the body side, b is the side that comes away. r: size of the stump. */
export const JOINTS = [
  { kind: 'neck', a: 'chest', b: 'head', at: [0, -.17, .03], r: .1 },
  { kind: 'waist', a: 'chest', b: 'belly', at: [0, -.36, .055], r: .16 },
  { kind: 'shoulder', a: 'chest', b: 'armL', at: [-.17, -.27, .02], r: .055 },
  { kind: 'shoulder', a: 'chest', b: 'armR', at: [.17, -.27, .02], r: .055 },
  { kind: 'hip', a: 'belly', b: 'legL', at: [-.17, -.49, .03], r: .075 },
  { kind: 'hip', a: 'belly', b: 'legR', at: [.17, -.49, .03], r: .075 },
  { kind: 'tail', a: 'belly', b: 'tail', at: [0, -.5, .26], r: .04 },
];
