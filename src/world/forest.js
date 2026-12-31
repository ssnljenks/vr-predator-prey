import { World } from './collision.js';
import { seeded } from '../core/math.js';

const TILT = .42, SLOPE = Math.tan(TILT);     // of the cabin roof

/**
 * The forest: 64 m square, cabin in the middle, a ring of open ground to run round.
 * Pure data, like the test yard. `world` is everything you can touch, `decor` is only drawn.
 * Tunnels run in short covered lengths with gaps, so a mouse can hide but a wolf can
 * always reach in from one end.
 */
export function buildForest() {
  const w = new World(), decor = new World(), r = seeded(77), HALF = 32;
  const signs = [], paint = [], firs = [], bushes = [], keepOut = [];
  const m = (material, more) => ({ material, ...more }), climb = (material, more) => ({ material, climb: true, ...more });
  const sign = (text, x, y, z, yaw = 0, width = 1) => signs.push({ text, pos: [x, y, z], yaw, width, tone: 'warning' });
  const clearing = (x, z, rad) => keepOut.push([x, z, rad]);
  const blot = (pos, size) => paint.push({ pos, size, material: 'stain' });

  /* ---- Cliffs round the edge: big overlapping rocks, with a plain wall behind to be safe ---- */
  for (const s of [-1, 1]) {
    w.box([s * (HALF + 2.2), 3.4, 0], [2, 7.8, HALF * 2 + 6], m('cliff'));
    w.box([0, 3.4, s * (HALF + 2.2)], [HALF * 2 + 6, 7.8, 2], m('cliff'));
    for (const across of [false, true]) for (let i = 0; i < 15; i++) {
      const t = -HALF - .6 + i * 4.66 + r(-.5, .5), e = s * (HALF + r(1.7, 2.3)), long = r(3.4, 4.3), deep = r(2.2, 2.7), h = r(5.6, 8.2);
      w.rock(across ? [e, r(1, 2.4), t] : [t, r(1, 2.4), e], across ? [deep, h, long] : [long, h, deep], r, m('cliff'), 19);
    }
  }
  for (let i = 0; i < 40; i++) {
    const side = i % 4, t = r(-HALF + 1, HALF - 1), e = HALF + r(-.1, .5), R = r(.6, 1.5), x = side < 2 ? t : (side === 2 ? e : -e), z = side < 2 ? (side ? e : -e) : t;
    w.rock([x, R * .2, z], [R * r(.9, 1.2), R * r(.7, 1), R * r(.9, 1.2)], r, m('rock'));
  }

  /* ---- Cabin: two doors, a window to leap through and a mouse hole each side ---- */
  const X = 5, Z = 4, H = 2.9, T = .24, TOP = H + (Z + T / 2) * SLOPE;                  // TOP: underside of the roof at the ridge
  const wall = (x, y, z, sx, sy, sz) => w.box([x, y, z], [sx, sy, sz], m('planks', { grain: sx > sz ? 'x' : 'z' }));
  const beam = (pos, size, rot) => w.box(pos, size, climb('timber'), rot), trim = (pos, size, rot) => decor.box(pos, size, m('timber'), rot);
  decor.box([0, .003, 0], [X * 2 - T, .006, Z * 2 - T], m('boards')); 
  for (const s of [-1, 1]) {                                        // front and back, with doorways
    const door = s * 1.5, z = s * Z, L = X * 2 - T;
    for (const [a, b] of [[-L / 2, door - .85], [door + .85, L / 2]]) wall((a + b) / 2, H / 2, z, b - a, H, T);
    wall(door, (H + 2.25) / 2, z, 1.7, H - 2.25, T);
    for (const e of [-1, 1]) trim([door + e * .91, 1.16, z], [.14, 2.32, T + .07]);
    trim([door, 2.31, z], [1.96, .14, T + .09]); decor.box([door, .012, z], [1.7, .024, T + .1], m('timber'));
    w.box([0, H + .01, s * (Z - .02)], [X * 2, .1, .2], m('timber'));                // the plate the roof rests on

    // ends: a hole at the bottom, a window on the left, and the triangle up to the roof
    const x = s * X, hole = s * 1.25, W = Z + T / 2;
    if (s < 0) { wall(x, .86, 0, T, .28, W * 2); wall(x, 1.65, -(W + 1.02) / 2, T, 1.3, W - 1.02); wall(x, 1.65, (W + 1.02) / 2, T, 1.3, W - 1.02); wall(x, 2.6, 0, T, .6, W * 2); }
    else wall(x, (H + .72) / 2, 0, T, H - .72, W * 2);
    wall(x, .36, (-W + hole - .45) / 2, T, .72, W + hole - .45); wall(x, .36, (W + hole + .45) / 2, T, .72, W - hole - .45);
    w.board(x, T, [[-W, H], [W, H], [0, TOP + .02]], m('planks'));
    for (const e of [-1, 1]) {
      trim([x, .36, hole + e * .47], [T + .04, .72, .05]); w.box([x + s * .02, H / 2, e * (Z + .02)], [.3, H, .3], m('timber'));   // hole edge, corner post
      w.box([s * (X + .5), 0, 0].map((v, i) => v + [0, TOP - 2.325 * SLOPE + .02, e * 2.35][i]), [.05, .2, 5.1], m('timber'), [e * TILT, 0, 0]);  // boards up the roof's edge
      if (s < 0) trim([x, 1.65, e * 1.07], [T + .07, 1.5, .12]);
    }
    trim([x, .745, hole], [T + .04, .05, 1]);
    if (s < 0) { trim([x, .97, 0], [T + .14, .07, 2.3]); trim([x, 2.35, 0], [T + .08, .12, 2.3]); }

    w.box([0, TOP - 2.325 * SLOPE + .05 * Math.cos(TILT), s * (2.325 + .05 * Math.sin(TILT))], [X * 2 + 1, .1, 4.65 / Math.cos(TILT)], m('roof', { grain: 'z' }), [s * TILT, 0, 0]);
    w.box([0, TOP + .1095 - .15 * SLOPE + .02, s * .15], [X * 2 + 1.06, .04, .36], m('timber'), [s * TILT, 0, 0]);       // ridge boards
    w.box([0, TOP - 4.65 * SLOPE + .05, s * 4.67], [X * 2 + 1.05, .17, .05], m('timber'));                                // along the eaves
    for (const at of [-3.75, -1.25, 1.25, 3.75]) beam([at, TOP - 2 * SLOPE - .055, s * 1.97], [.1, .12, 4.15 / Math.cos(TILT)], [s * TILT, 0, 0]);
  }
  beam([0, H - .06, 0], [X * 2 - .2, .16, .2]); beam([0, TOP - .1, 0], [X * 2 - .2, .2, .08]);
  for (const x of [-2.5, 2.5]) { beam([x, H - .02, 0], [.16, .14, Z * 2 - .2]); beam([x, (H + TOP) / 2, 0], [.12, TOP - H, .12]); }
  w.box([X + .47, 2.7, 2.6], [.7, 5.8, 1.3], m('rock')); w.box([X + .47, 5.62, 2.6], [.86, .16, 1.46], m('rock'));          // chimney
  decor.capsule([.6, 2.36, 0], [.6, H - .1, 0], .009, m('metal')); decor.capsule([.6, 2.36, 0], [.6, 2.45, 0], .035, m('metal'));  // the bulb's wire

  // table, crates, bed and a loose board
  w.box([-2.4, .8, -2.2], [1.7, .07, .9], m('boards')); for (const a of [-1, 1]) for (const b of [-1, 1]) w.box([-2.4 + a * .76, .385, -2.2 + b * .36], [.09, .77, .09], m('timber'));
  const crate = (x, z, s, turn, y = 0) => w.box([x, y + s / 2, z], [s, s, s], m('crate'), [0, turn, 0]);
  crate(3.7, 2.6, .8, .06); crate(3.95, 1.72, .6, .4); crate(3.68, 2.62, .45, .5, .8);
  w.box([-3.9, .15, 2.6], [1.36, .3, 1.98], m('timber')); w.box([-3.9, .38, 2.6], [1.28, .18, 1.9], m('cloth')); w.box([-3.9, .5, 3.25], [.8, .1, .42], m('cloth')); w.box([-3.9, .5, 3.62], [1.36, .7, .07], m('timber'));
  w.box([.8, .03, .3], [1.6, .05, .3], m('timber'), [0, .7, 0]);
  blot([1.6, .014, -.6], [1.9, 0, 1.5]); blot([2.5, .016, .1], [1, 0, .9]); blot([4.872, 1.2, -1.6], [0, 1.3, 1.5]);
  for (let i = 0; i < 4; i++) paint.push({ pos: [-3.3 + i * .16, 1.5, -3.876], size: [.05, .95, .006], material: 'scratch', roll: .22 });
  for (let i = 0; i < 4; i++) paint.push({ pos: [3.2 + i * .15, 1.3, 4.122], size: [.05, .8, .006], material: 'scratch', roll: -.25 });
  sign('KEEP OUT', -.25, 1.8, 4.14, 0, 1.1); clearing(0, 0, 8.6);

  /* ---- Tunnels: old timber drains, mouse-sized ---- */
  const tunnel = (x, z, alongX, count) => {
    for (let i = 0; i < count; i++) {
      const o = i * 2.5, at = (side, up, u, v) => alongX ? [[x + o, up, z + side], [1.8, v, u]] : [[x + side, up, z + o], [u, v, 1.8]];
      for (const s of [-1, 1]) for (const [y, h] of [[.16, .4], [.52, .32]]) w.box(...at(s * .5, y, .14, h), m('timber'));
      for (const [side, u] of [[-.4, .5], [.01, .34], [.41, .48]]) w.box(...at(side, .75, u, .14), m('timber')); clearing(alongX ? x + o : x, alongX ? z : z + o, 1.9);
    }
  };
  tunnel(-22.75, -14.75, true, 6); tunnel(17.25, 5.25, false, 6); tunnel(-19.75, 4.25, false, 5); tunnel(5.75, -21.25, true, 5);

  /* ---- Rocks: a pile to weave through, and lone boulders ---- */
  for (const [x, z, R, y = 0] of [[18, -14, 2.4], [22, -11.5, 1.8], [21.8, -17, 2.1], [15.6, -10.4, 1.3], [17.8, -18.6, 1.5], [25.4, -14.6, 1.6], [19.6, -14.4, 1.7, 1.7],
    [-10, 17, 1.8], [-13, 19.4, 1.3], [9.5, 13, 1.2], [-25, -4, 1.7], [-9.5, -7.5, 1], [24, 24, 1.9], [-5, -26, 1.6], [11.6, -8, .8]]) {
    w.rock([x, y + R * .28, z], [R * r(1, 1.16), R * r(.95, 1.1), R * r(1, 1.16)], r, m('rock'), 21); clearing(x, z, R + 1.4);
  }

  /* ---- Watch platform: ladder up, vine down ---- */
  const px = -20, pz = 20;
  w.box([px, 3.95, pz], [4, .1, 4], m('boards'));
  for (const s of [-1, 1]) { w.box([px + s * 1.85, 3.82, pz], [.12, .16, 4], m('timber')); w.box([px, 3.82, pz + s * 1.85], [3.6, .16, .12], m('timber')); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) w.box([px + a * 1.85, 1.85, pz + b * 1.85], [.22, 3.9, .22], climb('timber'));
  for (const s of [-1, 1]) { w.capsule([px + s * .4, 0, pz - 2.25], [px + s * .4, 4.7, pz - 2.25], .05, climb('timber')); w.box([px + s * .4, 3.95, pz - 2.1], [.06, .06, .3], m('timber')); }
  for (let y = .4; y < 4.6; y += .4) w.capsule([px - .4, y, pz - 2.25], [px + .4, y, pz - 2.25], .04, climb('timber'));
  w.capsule([px + 2.4, .9, pz + .5], [px + 2.4, 5, pz + .5], .05, climb('vine')); w.capsule([px, 5, pz + .5], [px + 2.5, 5, pz + .5], .07, climb('timber'));
  w.capsule([px, 3.95, pz + .5], [px, 5, pz + .5], .07, climb('timber'));
  w.box([px - 1.9, 4.6, pz], [.08, .1, 4], climb('timber')); for (const z of [-1.9, 0, 1.9]) w.box([px - 1.9, 4.3, pz + z], [.09, .6, .09], m('timber'));
  w.box([px, 1.7, pz - 1.985], [3.92, .13, .05], m('timber')); sign('IT HUNTS AT NIGHT', px + 1.1, 1.7, pz - 2.03, Math.PI, 1.3); clearing(px, pz, 4.4);

  /* ---- Fallen logs, a broken fence and crates ---- */
  for (const [x, z, a, len, R] of [[8, 6.5, .5, 5, .34], [-9, 9, -.8, 6, .4], [-13, -8, 1.9, 5, .3], [13, 21, .2, 6, .42], [2, -13, 2.8, 5, .36], [25, 2, 1.4, 5, .34], [-27, -22, .7, 5, .4]]) {
    const c = Math.cos(a) * len / 2, s = Math.sin(a) * len / 2; w.capsule([x - c, R * .85, z - s], [x + c, R * .72, z + s], R, climb('bark', { tip: R * .84, sawn: true }));
    clearing(x, z, len / 2 + .8);
  }
  for (let i = 0; i < 9; i++) {
    if (i === 3 || i === 6) continue;
    const x = -6 + i * 1.5, h = r(.85, 1.1), end = i === 2 || i === 5 || i === 8, lean = r(-.1, .1);
    w.box([x, h / 2 - .1, 26], [.14, h + .2, .14], m('timber'), [0, 0, lean]);
    for (const y of [.3, .66]) w.box([x + (end ? .42 : .75), y, 25.92], [end ? 1 : 1.62, .12, .05], m('timber'), [0, 0, end ? -.12 : r(-.04, .04)]);
  }
  clearing(0, 26, 6.6); sign('DO NOT FEED IT', -3.75, .64, 25.87, Math.PI, 1);
  for (const [x, z, s] of [[7, -5.6, .9], [7.7, -4.6, .7], [-7, 5.6, .9], [13, -26, 1]]) { crate(x, z, s, r(0, 1.5)); clearing(x, z, 1.6); }

  /* ---- Lanterns that barely work, each hung from a post ---- */
  const lamps = [[-7.5, 2.6, -5.5], [10, 2.6, 17]];
  for (const [x, y, z] of lamps) {
    w.box([x - .5, 1.6, z], [.14, 3.4, .14], climb('timber')); w.box([x - .16, 3.1, z], [.9, .09, .09], m('timber')); trim([x - .3, 2.93, z], [.42, .06, .06], [0, 0, .78]);
    decor.capsule([x, y + .2, z], [x, 3.08, z], .012, m('metal')); decor.box([x, y + .19, z], [.26, .04, .26], m('metal')); decor.box([x, y - .15, z], [.22, .03, .22], m('metal'));
    for (const a of [-1, 1]) for (const b of [-1, 1]) decor.box([x + a * .095, y + .02, z + b * .095], [.015, .33, .015], m('metal'));
    clearing(x, z, 3);
  }

  /* ---- Trees ---- */
  const spots = [], by = (x, z, a, b, hx, hz) => Math.abs(x - a) < hx && Math.abs(z - b) < hz;
  for (let tries = 0; tries < 4000 && spots.length < 92; tries++) {
    const x = r(-HALF + 1.8, HALF - 1.8), z = r(-HALF + 1.8, HALF - 1.8);
    if (Math.hypot(x - 24, z + 25) < 4 || by(x, z, 0, 0, 8.3, 7.5) || by(x, z, px, pz, 4.9, 4.9) || keepOut.some(([a, b, R]) => Math.hypot(x - a, z - b) < R) || spots.some(([a, b]) => Math.hypot(x - a, z - b) < 3.1)) continue;
    const R = r(.22, .46), h = r(7, 11), dead = r() < .26, top = dead ? h * .6 : h;
    const trunk = w.capsule([x, -.4, z], [x, top, z], R, climb('bark', { trunk: true, tip: dead ? R * .6 : R * .16, turn: r(0, 6) })); w.capsule([x, -.3, z], [x, .75, z], R * 1.4, climb('bark', { tip: R * .8, draw: false, flare: true }));
    spots.push([x, z, R, h, dead, trunk]);
  }
  for (const [x, z, R, h, dead, trunk] of spots) {
    const low = Math.max(2.7, h * .36); if (!dead) firs.push({ pos: [x, 0, z], low, top: h + .5, r: r(1.9, 2.4), turn: r(0, 6) });
    for (let k = 0, tries = 0; k < (dead ? 5 : 2) && tries < 14; tries++) {
      const a = r(0, 6.28), y = r(1.6, dead ? h * .55 : 2.7), L = r(.9, 1.7), a0 = [x, y, z], b = [x + Math.cos(a) * L, y + r(.15, .7), z + Math.sin(a) * L], p = trunk.a.clone(); let free = true;
      for (let t = .45; t <= 1.1; t += .1) free &&= w.dist(p.set(...a0.map((v, i) => v + (b[i] - v) * t)), trunk) > .16;
      if (free) { w.capsule(a0, b, r(.05, .085), climb('bark', { tip: .02 })); k++; }
    }
  }
  const free = (x, z, room) => { w.floor = -9; const d = w.dist(spots[0][5].a.clone().set(x, .3, z)); w.floor = 0; return d > room; };   // room from everything but the ground
  for (let tries = 0; tries < 1500 && bushes.length < 34; tries++) {
    const x = r(-HALF + 2, HALF - 2), z = r(-HALF + 2, HALF - 2), R = r(.55, .95);
    if (by(x, z, 0, 0, 7.5, 6.5) || !free(x, z, R * .72) || keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q * .75) || bushes.some(b => Math.hypot(b.pos[0] - x, b.pos[2] - z) < b.r + R)) continue;
    bushes.push({ pos: [x, R * .5, z], r: R, turn: r(0, 6) });
  }

  /* ---- Small things on the ground, never inside the cabin or through anything ---- */
  const litter = [], ferns = [], indoors = (x, z) => by(x, z, 0, 0, 5.3, 4.4);
  for (let i = 0; i < 260; i++) { const x = r(-31, 31), z = r(-31, 31), R = r(.025, .09); if (!indoors(x, z) && free(x, z, .1)) litter.push({ pos: [x, R * .25, z], r: R, turn: r(0, 6) }); }
  for (let tries = 0; tries < 900 && ferns.length < 32; tries++) {
    const near = spots[Math.floor(r() * spots.length)], a = r(0, 6.28), d = near[2] + r(.35, .9), x = near[0] + Math.cos(a) * d, z = near[1] + Math.sin(a) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) < 30.5 && free(x, z, .2) && !ferns.some(f => Math.hypot(f.pos[0] - x, f.pos[2] - z) < .7)) ferns.push({ pos: [x, 0, z], size: r(.8, 1.35), turn: r(0, 6) });
  }

  /* ---- The lobby: a small camp outside the map ---- */
  const L = 60;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, b = (i + .5) / 14 * Math.PI * 2; w.box([Math.sin(a) * 6, 1.35, L + Math.cos(a) * 6], [2.78, 2.7, .3], m('planks'), [0, a, 0]);
    w.box([Math.sin(b) * 6.12, 1.5, L + Math.cos(b) * 6.12], [.26, 3, .26], m('timber'), [0, b, 0]);
  }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; w.rock([Math.sin(a) * .52, .06, L + 2.6 + Math.cos(a) * .52], [.2, .15, .17], r, m('rock'), 12); }
  w.capsule([-.36, .07, L + 2.5], [.36, .13, L + 2.72], .07, m('bark', { sawn: true })); w.capsule([.12, .1, L + 2.95], [-.1, .2, L + 2.28], .065, m('bark', { sawn: true })); w.capsule([-.26, .1, L + 2.86], [.22, .22, L + 2.4], .055, m('bark', { sawn: true }));
  const pads = [['mouse', -2.1, -1.9, 'MOUSE'], ['random', -.7, -2.5, 'RANDOM'], ['wolf', .7, -2.5, 'WOLF'], ['yard', 2.1, -1.9, 'PRACTICE'], ['gore', 3.3, -.8, 'GORE']].map(([id, x, z, label]) => {
    w.capsule([x, -.1, L + z], [x, .4, L + z], .12, m('bark', { sawn: true })); return { id, label, pos: [x, .62, L + z] };
  });

  const preySpawns = [[-4, 0, 13], [4, 0, 11], [12, 0, 9], [-14, 0, 12], [-24, 0, 10], [22, 0, 14], [-15, 0, -3], [0, 0, 20], [8, 0, 26], [-26, 0, 26], [0, 0, -8], [27, 0, 8]];
  return { name: 'forest', world: w, decor, half: HALF, signs, paint, firs, litter, ferns, bushes, lamps, pads, markers: [], preySpawns, wolfSpawn: [24, 0, -25],
    grass: 1700, bulb: [.6, 2.28, 0], fire: [0, .14, L + 2.6], lobby: { pos: [0, 0, L], yaw: 0, radius: 9 }, limit: HALF + 3 };
}
