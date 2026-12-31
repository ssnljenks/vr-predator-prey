import { World } from './collision.js';
import { seeded } from '../core/math.js';

/**
 * Forest blockout: 64 m square, cabin in the middle, a ring of open ground to run round.
 * Pure data, like the test yard. Tunnels run in short covered lengths with gaps, so a
 * mouse can hide but a wolf can always reach in from one end.
 */
export function buildForest() {
  const w = new World(), r = seeded(77), HALF = 32;
  const signs = [], paint = [], cones = [], leaves = [], bushes = [], keepOut = [];
  const m = material => ({ material }), climb = material => ({ material, climb: true });
  const sign = (text, x, y, z, yaw = 0, width = 1) => signs.push({ text, pos: [x, y, z], yaw, width, tone: 'warning' });
  const clearing = (x, z, rad) => keepOut.push([x, z, rad]);
  const blot = (pos, size, material = 'stain') => paint.push({ pos, size, material });

  /* ---- Cliffs round the edge ---- */
  for (const s of [-1, 1]) {
    w.box([s * (HALF + 1), 4, 0], [2, 8, HALF * 2 + 4], m('cliff'));
    w.box([0, 4, s * (HALF + 1)], [HALF * 2, 8, 2], m('cliff'));
  }
  for (let i = 0; i < 44; i++) {
    const side = i % 4, t = r(-HALF + 1, HALF - 1), e = HALF + r(.1, .7), R = r(.9, 1.9);
    w.sphere([side < 2 ? t : (side === 2 ? e : -e), r(-.3, .4), side < 2 ? (side ? e : -e) : t], R, m('rock'));
  }

  /* ---- Cabin: two doors, a window to leap through and a mouse hole each side ---- */
  const X = 5, Z = 4, H = 2.9, T = .24;
  const wall = (x, y, z, sx, sy, sz) => w.box([x, y, z], [sx, sy, sz], m('planks'));
  for (const s of [-1, 1]) {                                        // front and back, with doorways
    const door = s * 1.5, z = s * Z;
    wall((-X + door - .85) / 2, H / 2, z, X + door - .85, H, T); wall((X + door + .85) / 2, H / 2, z, X - door - .85, H, T);
    wall(door, (H + 2.25) / 2, z, 1.7, H - 2.25, T);
    // ends: a hole at the bottom, and a window on the left
    const x = s * X, hole = s * 1.25;
    wall(x, .72 + (s < 0 ? .14 : (H - .72) / 2), 0, T, s < 0 ? .28 : H - .72, Z * 2 - T);
    wall(x, .36, (-Z + hole - .45) / 2, T, .72, Z + hole - .45); wall(x, .36, (Z + hole + .45) / 2, T, .72, Z - hole - .45);
    if (s < 0) { wall(x, 1.95, -2.45, T, 1.9, 2.86); wall(x, 1.95, 2.45, T, 1.9, 2.86); wall(x, 2.6, 0, T, .6, 2.04); }
    w.box([0, H + .95, s * 2.18], [X * 2 + 1, .16, 5.05], m('roof'), [s * .42, 0, 0]);
  }
  w.box([0, H - .06, 0], [X * 2 - .3, .14, .2], climb('timber'));
  w.box([-2.4, .42, -2.2], [1.7, .84, .9], m('timber')); w.box([3.7, .4, 2.6], [.8, .8, .8], m('crate')); w.box([3.9, .3, 1.7], [.6, .6, .6], m('crate'), [0, .4, 0]);
  w.box([-3.9, .22, 2.6], [1.3, .44, 1.9], m('cloth')); w.box([.8, .12, .3], [1.6, .1, .35], m('timber'), [0, .7, .1]);
  blot([1.6, .012, -.6], [1.7, .012, 1.1]); blot([2.3, .013, -.1], [.8, .012, .7]); blot([4.87, 1.3, -1.6], [.012, .9, 1.2]);
  for (let i = 0; i < 4; i++) paint.push({ pos: [-2.6 + i * .16, 1.5, -3.87], size: [.045, .95, .012], material: 'scratch', roll: .22 });
  for (let i = 0; i < 4; i++) paint.push({ pos: [3.2 + i * .15, 1.3, 4.13], size: [.045, .8, .012], material: 'scratch', roll: -.25 });
  sign('KEEP OUT', 0, 1.8, 4.14, 0, 1.1); clearing(0, 0, 8.6);

  /* ---- Tunnels: old timber drains, mouse-sized ---- */
  const tunnel = (x, z, alongX, count) => {
    for (let i = 0; i < count; i++) {
      const o = i * 2.5, at = (side, up, u, v) => alongX ? [[x + o, up, z + side], [1.8, v, u]] : [[x + side, up, z + o], [u, v, 1.8]];
      for (const s of [-1, 1]) w.box(...at(s * .5, .34, .14, .68), m('timber'));
      w.box(...at(0, .75, 1.3, .14), m('timber')); clearing(alongX ? x + o : x, alongX ? z : z + o, 1.9);
    }
  };
  tunnel(-22.75, -14.75, true, 6); tunnel(17.25, 5.25, false, 6); tunnel(-19.75, 4.25, false, 5); tunnel(5.75, -21.25, true, 5);

  /* ---- Rocks: a pile to weave through, and lone boulders ---- */
  for (const [x, z, R, y = 0] of [[18, -14, 2.4], [22, -11.5, 1.8], [21.8, -17, 2.1], [15.6, -10.4, 1.3], [17.8, -18.6, 1.5], [25.4, -14.6, 1.6], [19.6, -14.4, 1.7, 2.1],
    [-10, 17, 1.8], [-13, 19.4, 1.3], [9.5, 13, 1.2], [-25, -4, 1.7], [-9.5, -7.5, 1], [24, 24, 1.9], [-5, -26, 1.6], [11.6, -8, .8]]) {
    w.sphere([x, y + R * .25, z], R, m('rock')); clearing(x, z, R + 1.3);
  }

  /* ---- Watch platform: ladder up, vine down ---- */
  const px = -20, pz = 20;
  w.box([px, 3.9, pz], [4, .2, 4], m('planks'));
  for (const a of [-1, 1]) for (const b of [-1, 1]) w.box([px + a * 1.85, 1.9, pz + b * 1.85], [.22, 3.8, .22], climb('timber'));
  for (const s of [-1, 1]) w.capsule([px + s * .4, .1, pz - 2.25], [px + s * .4, 4.7, pz - 2.25], .05, climb('timber'));
  for (let y = .4; y < 4.6; y += .4) w.capsule([px - .4, y, pz - 2.25], [px + .4, y, pz - 2.25], .04, climb('timber'));
  w.capsule([px + 2.4, .9, pz + .5], [px + 2.4, 5, pz + .5], .05, climb('vine')); w.capsule([px, 5, pz + .5], [px + 2.4, 5, pz + .5], .07, climb('timber'));
  w.capsule([px, 4, pz + .5], [px, 5, pz + .5], .07, climb('timber')); w.box([px - 1.5, 4.55, pz], [.1, .1, 4], climb('timber'));
  sign('IT HUNTS AT NIGHT', px + 1.2, 1.7, pz - 2.1, Math.PI, 1.3); clearing(px, pz, 4.4);

  /* ---- Fallen logs, a broken fence and crates ---- */
  for (const [x, z, a, len, R] of [[8, 6.5, .5, 5, .34], [-9, 9, -.8, 6, .4], [-13, -8, 1.9, 5, .3], [13, 21, .2, 6, .42], [2, -13, 2.8, 5, .36], [25, 2, 1.4, 5, .34], [-27, -22, .7, 5, .4]]) {
    const c = Math.cos(a) * len / 2, s = Math.sin(a) * len / 2; w.capsule([x - c, R * .85, z - s], [x + c, R * .85, z + s], R, climb('bark'));
    clearing(x, z, len / 2 + .8);
  }
  for (let i = 0; i < 9; i++) {
    if (i === 3 || i === 6) continue;
    const x = -6 + i * 1.5; w.box([x, .5, 26], [.14, r(.8, 1.1), .14], m('timber'), [0, 0, r(-.15, .15)]); w.box([x + .7, .62, 26], [1.5, .12, .06], m('timber'), [0, 0, r(-.12, .12)]);
  }
  clearing(0, 26, 6.6); sign('DO NOT FEED IT', -1.6, 1.15, 25.85, Math.PI, 1);
  for (const [x, z, s] of [[7, -5.6, .9], [7.7, -4.7, .7], [-7, 5.6, .9], [13, -26, 1]]) { w.box([x, s / 2, z], [s, s, s], m('crate'), [0, r(0, 1.5), 0]); clearing(x, z, 1.6); }

  /* ---- Lamp posts that barely work ---- */
  const lamps = [[-7.5, 2.9, -5.5], [10, 2.9, 17]];
  for (const [x, y, z] of lamps) { w.capsule([x, 0, z], [x, y + .3, z], .07, climb('metal')); w.box([x, y + .3, z], [.36, .1, .36], m('metal')); clearing(x, z, 1.5); }

  /* ---- Trees ---- */
  const spots = [];
  for (let tries = 0; tries < 4000 && spots.length < 92; tries++) {
    const x = r(-HALF + 1.5, HALF - 1.5), z = r(-HALF + 1.5, HALF - 1.5);
    if (Math.hypot(x - 24, z + 25) < 4 || keepOut.some(([a, b, R]) => Math.hypot(x - a, z - b) < R) || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 3.1)) continue;
    spots.push([x, z]); const R = r(.22, .48), h = r(6.5, 10.5), dead = r() < .28;
    w.capsule([x, -.5, z], [x, dead ? h * .65 : h, z], R, climb('bark'));
    if (!dead) for (let k = 0; k < 3; k++) cones.push({ pos: [x, h * .55 + k * 1.75, z], r: (2.1 - k * .5) * r(.85, 1.15), h: 2.6, turn: r(0, 6) });
    for (let k = 0; k < (dead ? 3 : 1); k++) {
      const a = r(0, 6.28), y = r(1.6, dead ? h * .6 : 3), L = r(.9, 1.7); w.capsule([x, y, z], [x + Math.cos(a) * L, y + r(.2, .8), z + Math.sin(a) * L], r(.05, .09), climb('bark'));
    }
  }
  for (let tries = 0; tries < 900 && bushes.length < 34; tries++) {
    const x = r(-HALF + 2, HALF - 2), z = r(-HALF + 2, HALF - 2), R = r(.55, .95);
    if (Math.hypot(x, z) < 7.5 || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 1) || keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q * .75)) continue;
    bushes.push({ pos: [x, R * .5, z], r: R }); leaves.push({ pos: [x, R * .45, z], r: R, low: true });
  }

  const litter = [];
  for (let i = 0; i < 260; i++) { const R = r(.03, .11); litter.push({ pos: [r(-HALF, HALF), R * .3, r(-HALF, HALF)], r: R, turn: r(0, 6) }); }

  /* ---- The lobby: a small camp outside the map ---- */
  const L = 60;
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; w.box([Math.sin(a) * 6, 1.4, L + Math.cos(a) * 6], [2.75, 2.8, .4], m('planks'), [0, a, 0]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; w.capsule([Math.sin(a) * .55 - .18, .1, L + 2.6 + Math.cos(a) * .55], [Math.sin(a) * .55 + .18, .1, L + 2.6 + Math.cos(a) * .55], .13, m('rock')); }
  w.capsule([-.35, .14, L + 2.5], [.35, .2, L + 2.75], .09, m('bark')); w.capsule([.1, .16, L + 2.95], [-.1, .26, L + 2.3], .08, m('bark'));
  const pads = [['mouse', -2.1, -1.9, 'MOUSE'], ['random', -.7, -2.5, 'RANDOM'], ['wolf', .7, -2.5, 'WOLF'], ['yard', 2.1, -1.9, 'PRACTICE'], ['gore', 3.3, -.8, 'GORE']].map(([id, x, z, label]) => {
    w.capsule([x, 0, L + z], [x, .36, L + z], .13, m('timber')); return { id, label, pos: [x, .62, L + z] };
  });

  const preySpawns = [[-4, 0, 13], [4, 0, 11], [12, 0, 9], [-14, 0, 12], [-24, 0, 10], [22, 0, 14], [-15, 0, -3], [0, 0, 20], [8, 0, 26], [-26, 0, 26], [0, 0, -8], [27, 0, 8]];
  return { name: 'forest', world: w, half: HALF, signs, paint, cones, litter, leaves, bushes, lamps, pads, markers: [], preySpawns, wolfSpawn: [24, 0, -25],
    bulb: [.6, 2.3, 0], fire: [0, .5, L + 2.6], lobby: { pos: [0, 0, L], yaw: 0, radius: 9 }, limit: HALF + 3 };
}
