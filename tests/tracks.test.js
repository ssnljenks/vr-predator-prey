import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/collision.js';
import { Tracks } from '../src/game/tracks.js';
import { Tuner } from '../src/game/tuner.js';
import { TUNE } from '../src/tuning.js';
import { V } from '../src/core/math.js';

const S = TUNE.animals.mouse.scale, DT = 1 / 72;
/** A mouse going in a straight line. `each` can change it every frame. */
function go({ speed = 1, time = 3, dir = V(0, 0, -1), world = new World(), y = .56 * S, each = () => {}, dt = DT } = {}) {
  const tracks = new Tracks(world), p = { scale: S, head: V(0, y, 0) }; let t = 0;
  for (; t < time; t += dt) { p.head.addScaledVector(dir, speed * dt); each(p, t); tracks.walk(p, t, dt); tracks.fade(t); }
  return { tracks, p, t, list: tracks.list };
}
/** Average distance between groups of prints along the way the mouse went. */
const spacing = list => { const f = list.filter(p => p.back && p.side < 0).map(p => p.pos.z); return (f[0] - f.at(-1)) / (f.length - 1); };

test('prints come from front and back paws, on both sides', () => {
  for (const speed of [1, 4]) { const { list } = go({ speed }); for (const back of [false, true]) for (const side of [-1, 1]) assert.ok(list.some(p => p.back === back && p.side === side), `missing ${back} ${side} at ${speed}`); }
});
test('left prints are on the left and right prints on the right, whichever way it runs', () => {
  for (const dir of [V(0, 0, -1), V(1, 0, 0), V(-.6, 0, .8)]) for (const p of go({ dir, speed: 3 }).list.slice(4)) { const right = p.pos.x * -dir.z + p.pos.z * dir.x; assert.ok(right * p.side > .02, `${right} on side ${p.side}`); assert.ok(p.dir.dot(dir) > .9, 'pointing the wrong way'); }
});
test('prints are spaced by distance, not time or frame rate, and farther apart when running', () => {
  const slow = spacing(go({ speed: 1 }).list), slower = spacing(go({ speed: .5, time: 6 }).list), fast = spacing(go({ speed: 4 }).list), faster = spacing(go({ speed: 5 }).list);
  assert.ok(Math.abs(slow - slower) < .03, `${slow} ${slower}`); assert.ok(fast > slow * 2, `${fast} ${slow}`); assert.ok(faster > fast);
  assert.ok(Math.abs(spacing(go({ speed: 4, dt: 1 / 45 }).list) - fast) < .1); assert.equal(go({ speed: 0 }).list.length, 0);
});
test('prints lie flat on whatever is under the mouse', () => {
  assert.ok(go().list.every(p => Math.abs(p.pos.y) < .01 && p.normal.y > .999 && Math.abs(p.dir.y) < .01));
  const w = new World(); w.box([0, .5, -3], [6, .2, 6], {}, [.2, 0, 0]); const { list } = go({ world: w, speed: 1, y: 0, each: p => { p.head.y = 3; p.head.y -= w.dist(p.head) * 0; let y = 2; while (w.dist(V(p.head.x, y, p.head.z)) > .01 && y > 0) y -= .01; p.head.y = y + .56 * S; } });
  const on = list.filter(p => p.pos.y > .1); assert.ok(on.length > 6); for (const p of on) { assert.ok(Math.abs(p.dir.dot(p.normal)) < 1e-6); assert.ok(p.normal.y < .99); assert.ok(Math.abs(w.dist(p.pos)) < .01, 'floating or buried'); }
});
test('no prints in the air', () => {
  assert.equal(go({ speed: 4, y: 1.4 }).list.length, 0); assert.equal(go({ speed: 4, each: p => { p.airborne = true; } }).list.length, 0);
  const { list } = go({ speed: 4, each: (p, t) => { p.airborne = t > 1 && t < 1.6; } }); assert.ok(!list.some(p => p.t > 1.01 && p.t < 1.59)); assert.ok(list.some(p => p.t > 1.6));
});
test('being moved somewhere else leaves no trail between', () => { const { list } = go({ each: (p, t) => { if (Math.abs(t - 1) < DT / 2) p.head.x += 6; } }); assert.ok(!list.some(p => p.pos.x > .5 && p.pos.x < 5.5)); });
test('old prints are cleared, and there is a limit', () => {
  const { tracks, t } = go({ speed: 4, time: 30 }); assert.ok(tracks.list.every(p => t - p.t <= TUNE.tracks.lasts + DT)); assert.ok(tracks.list.length <= TUNE.tracks.most); assert.ok(tracks.next > tracks.list.length);
});

test('practice yard numbers change, are remembered, and reset', () => {
  const box = {}, store = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: k => { delete box[k]; } }, g = TUNE.move.gravity, s = TUNE.animals.mouse.topSpeed, w = TUNE.animals.wolf.topSpeed;
  const a = new Tuner(store); a.nudge('gravity', 'mouse', 1); a.nudge('speed', 'mouse', -1); assert.equal(TUNE.move.gravity, g + .5); assert.ok(Math.abs(TUNE.animals.mouse.topSpeed - (s - .2)) < 1e-9); assert.equal(TUNE.animals.wolf.topSpeed, w, 'the other animal changed too');
  assert.match(a.lines('mouse')[0], /^Gravity 11 \(was 10.5\)$/); assert.ok(a.changed);
  TUNE.move.gravity = g; TUNE.animals.mouse.topSpeed = s; const b = new Tuner(store); assert.equal(TUNE.move.gravity, g + .5, 'not remembered'); b.reset(); assert.equal(TUNE.move.gravity, g); assert.ok(!b.changed); assert.ok(!('feral.tune' in box));
  for (let i = 0; i < 99; i++) b.nudge('gravity', 'wolf', 1); assert.equal(TUNE.move.gravity, 20); b.reset();
  box['feral.tune'] = JSON.stringify({ base: [1, 2, 3, 4, 5], now: [9, 9, 9, 9, 9] }); new Tuner(store); assert.equal(TUNE.move.gravity, g, 'used numbers saved for an older version of the game');
});
