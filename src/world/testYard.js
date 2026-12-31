import { World } from './collision.js';
import { seeded } from '../core/math.js';

/**
 * The milestone 1 test yard. Returns collision, markers to reach and sign text.
 * Pure data: `renderWorld.js` draws the same solids the player collides with.
 */
export function buildTestYard() {
  const w = new World(), r = seeded(11);
  const markers = [], signs = [], paint = [], firs = [];
  const climb = m => ({ climb: true, material: m });
  const marker = (name, x, y, z) => markers.push({ name, pos: [x, y, z] });
  const sign = (text, x, y, z, yaw = 0, width = 1.2) => signs.push({ text, pos: [x, y, z], yaw, width });

  /* ---- Edge of the yard ---- */
  const HALF = 24;
  for (const s of [-1, 1]) {
    w.box([s * HALF, 1.75, 0], [.5, 3.5, HALF * 2 + .5], { material: 'wall' });
    w.box([0, 1.75, s * HALF], [HALF * 2 - .5, 3.5, .5], { material: 'wall' });
  }

  /* ---- Straight ahead: a lane for running, with logs to clear ---- */
  for (let z = 5; z <= 20; z += 5) {
    paint.push({ pos: [0, .005, -z], size: [3, .01, .08] });
    sign(`${z} m`, 1.9, .35, -z, 0, .5);
  }
  w.capsule([-1.6, .16, -8], [1.6, .16, -8], .16, { ...climb('bark'), sawn: true });
  w.capsule([-1.6, .27, -12.5], [1.6, .27, -12.5], .27, { ...climb('bark'), sawn: true });
  w.capsule([-1.6, .4, -17], [1.6, .4, -17], .4, { ...climb('bark'), sawn: true });
  marker('Run', 0, .9, -21);
  sign('RUN\nSwing your hands\ndown and back', -2.4, 1, -4, .35, 1.1);

  /* ---- Right: trees, a deck, monkey bars and a second deck ---- */
  const tree = (x, z, rad, h) => {
    w.capsule([x, -.4, z], [x, h + 2, z], rad, { ...climb('bark'), trunk: true, tip: rad * .3 }); w.capsule([x, -.3, z], [x, .75, z], rad * 1.4, { ...climb('bark'), tip: rad * .8, draw: false });
    firs.push({ pos: [x, 0, z], low: Math.max(4.6, h - 1.6), top: h + 2.6, r: 1.9, turn: r(0, 6) });
  };
  const branch = (a, b, rad) => w.capsule(a, b, rad, climb('bark'));
  tree(7, -5, .26, 6.5);
  branch([7, 1.5, -5], [8.5, 1.9, -4.7], .08);
  branch([7, 2.6, -5], [5.7, 3.1, -5.6], .08);
  branch([7, 3.7, -5], [9.6, 4.3, -6.4], .09);
  tree(10.6, -8, .36, 7.5);
  branch([10.6, 2.1, -8], [9, 2.5, -8.5], .09);
  branch([10.6, 3.4, -8], [9.7, 3.8, -6.6], .09);
  branch([10.6, 5, -8], [12.6, 5.3, -8.4], .08);
  tree(7.4, -11.5, .2, 6);
  branch([7.4, 2.2, -11.5], [8.7, 2.6, -11], .07);
  branch([7.4, 3.5, -11.5], [6.4, 3.9, -12.5], .07);
  sign('CLIMB\nHold grip on trees,\nvines, logs, bars\nand yellow holds', 4.4, 1.1, -3.4, -.5, 1.2);

  const deck = (x, z, sx, sz, top) => {
    w.box([x, top - .1, z], [sx, .2, sz], { material: 'wood' });
    for (const a of [-1, 1]) for (const b of [-1, 1])
      w.box([x + a * (sx / 2 - .12), (top - .2) / 2, z + b * (sz / 2 - .12)], [.18, top - .2, .18], { material: 'wood' });
  };
  deck(13, -8, 3.6, 3.2, 4);
  marker('First deck', 13.6, 4.9, -7.2);
  for (const x of [12.3, 13.7]) for (const z of [-9.4, -17.6]) w.capsule([x, 4, z], [x, 5.6, z], .05, climb('metal'));
  for (const x of [12.3, 13.7]) w.capsule([x, 5.6, -9.4], [x, 5.6, -17.6], .04, climb('metal'));
  for (let z = -9.95; z > -17.4; z -= .55) w.capsule([12.3, 5.6, z], [13.7, 5.6, z], .035, climb('metal'));
  deck(13, -18.8, 3.6, 2.8, 4);
  marker('Bars', 13, 4.9, -19.2);
  for (const [x, z] of [[11, -14.2], [15, -14.2]]) w.capsule([x, .3, z], [x, 5.6, z], .03, climb('vine'));
  for (const s of [-1, 1]) w.capsule([13 + s * .7, 5.6, -14.2], [13 + s * 2, 5.6, -14.2], .04, climb('metal'));

  /* ---- Left: climbing wall with holds, and a flat top ---- */
  w.box([-11, 2.5, -8], [3.4, 5, 8], { material: 'stone' });
  for (let y = .7; y < 5; y += .42) for (let z = -11.4; z <= -4.6; z += .85)
    if (r() < .8) w.sphere([-9.27, y + r(-.1, .1), z + r(-.22, .22)], r(.07, .11), climb('hold'));
  for (let z = -11; z <= -5; z += 1.5) w.capsule([-9.5, 5.04, z - .35], [-9.5, 5.04, z + .35], .06, climb('hold'));
  marker('Wall top', -11, 5.9, -8);
  sign('WALL\nGrip the\nyellow holds', -6.6, 1, -2.6, .7, 1.1);

  /* ---- Back left: blocks to leap up, no grip needed ---- */
  [[-3.6, -21, .5, 1.7], [-5.7, -21.2, 1, 1.6], [-7.8, -20.6, 1.6, 1.6], [-9.9, -19.4, 2.2, 1.5], [-11.9, -17.8, 2.9, 1.8]]
    .forEach(([x, z, h, s]) => w.box([x, h / 2, z], [s, h, s], { material: 'crate' }));
  marker('Blocks', -11.9, 3.8, -17.8);
  sign('LEAP\nPush down hard\nwith both hands', -2.6, 1, -18.6, .5, 1.1);

  /* ---- Back right: two walls to kick between ---- */
  w.box([4.4, 2, -20.4], [.4, 4, 3], { material: 'wall' });
  w.box([6.1, 2, -20.4], [.4, 4, 3], { material: 'wall' });
  marker('Between walls', 5.25, 3.9, -20.4);

  /* ---- Behind you: ramp, boulders, and a very thin panel ---- */
  w.box([-7, .66, 9], [3, .3, 5], { material: 'wood' }, [.32, 0, 0]);
  w.box([-7, .7, 12.7], [3, 1.4, 2.8], { material: 'wood' });
  w.sphere([5, .45, 9], 1.1, { material: 'rock' });
  w.sphere([7.2, .7, 11], 1.7, { material: 'rock' });
  w.sphere([4.3, .1, 12.2], 1, { material: 'rock' });
  marker('Boulder', 7.2, 3.1, 11);
  w.box([0, 1, 7], [2.4, 2, .04], { material: 'metal' });
  sign('THIN PANEL\nYour hands should\nnever pass through', 0, 2.45, 7, Math.PI, 1.6);

  /* ---- Beside the start: bodies to practise tearing ---- */
  const bodies = [[2.6, .55, .4], [3.4, .55, 1.3], [2.4, .55, 1.9]];

  /* ---- To your left at the start: gravity and speed controls, low enough for a mouse ---- */
  const dials = [], X = -1.15;
  w.box([X - .2, .17, -.1], [.1, .1, 3.3], { material: 'metal' });
  for (const z of [-1.6, 1.4]) w.box([X - .2, .06, z], [.1, .12, .1], { material: 'metal' });
  [['animal', 0, 'MOUSE\nOR WOLF'], ['gravity', -1, 'GRAVITY\nLESS'], ['gravity', 1, 'GRAVITY\nMORE'], ['speed', -1, 'TOP SPEED\nLESS'], ['speed', 1, 'TOP SPEED\nMORE'], ['power', -1, 'LAUNCH\nLESS'], ['power', 1, 'LAUNCH\nMORE'], ['reset', 0, 'RESET']]
    .forEach(([id, way, label], i) => dials.push({ id, way, label, pos: [X, .38, 1.35 - i * .42] }));

  return { name: 'yard', bodies, dials, board: { pos: [X - .55, 1.12, -.1], yaw: Math.PI / 2 }, world: w, half: HALF, markers, signs, paint, firs, spawn: { pos: [0, 0, 0], yaw: 0 }, limit: HALF + 6 };
}
