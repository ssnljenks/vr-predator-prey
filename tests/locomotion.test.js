import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/collision.js';
import { buildTestYard } from '../src/world/testYard.js';
import { Locomotion } from '../src/player/locomotion.js';
import { TUNE } from '../src/tuning.js';
import { V } from '../src/core/math.js';

const R = TUNE.hand.radius;

/** A pretend player: a head and two arms that move smoothly to where they're told. */
function player(world, { hz = 72, at = [0, 0, 0], yaw = 0 } = {}) {
  const events = [], loco = new Locomotion(world, TUNE, e => events.push({ ...e, pos: e.pos?.clone() }));
  const input = { head: V(0, 1.6, 0), turn: 0, hands: [-1, 1].map(s => ({ tracked: true, pos: V(s * .25, 1.4, -.3), grip: 0 })) };
  loco.headLocal.copy(input.head); loco.placeAt(...at, yaw);
  const p = {
    loco, input, events, deepest: 1,
    tick() {
      loco.step(1 / hz, input);
      // A hand still letting go may pass through things; otherwise it must stay outside them.
      for (const h of loco.hands) if (h.free <= 0 && !h.hold && !h.ignore) p.deepest = Math.min(p.deepest, world.dist(h.pos));
    },
    wait(t) { for (let i = 0; i < Math.round(t * hz); i++) p.tick(); return p; },
    /** Move hands to offsets from the head over t seconds. null leaves a hand where it is. */
    arms(l, r, t) {
      const from = input.hands.map(h => h.pos.clone()), to = [l, r].map((o, i) => o ? V(...o).add(input.head) : from[i]), n = Math.max(1, Math.round(t * hz));
      for (let k = 1; k <= n; k++) { input.hands.forEach((h, i) => h.pos.lerpVectors(from[i], to[i], k / n)); p.tick(); }
      return p;
    },
    grip(l, r) { input.hands[0].grip = l; input.hands[1].grip = r; return p; },
  };
  return p;
}
const flat = () => new World();

test('stands still on the ground without drifting', () => {
  const p = player(flat()).wait(2), x = p.loco.pos.clone(); p.wait(3);
  assert.ok(p.loco.pos.distanceTo(x) < .005); assert.ok(p.loco.grounded);
});

/** Swing the hands round in ovals that dip below floor level, like someone running. */
function run(p, hz, seconds, alternate = false) {
  for (let i = 0; i < seconds * hz; i++) {
    p.input.hands.forEach((h, k) => {
      const a = i / hz * 1.8 * Math.PI * 2 + (alternate && k ? Math.PI : 0);
      h.pos.set(k ? .25 : -.25, p.input.head.y - .52 - .16 * Math.sin(a), -.1 - .38 * Math.cos(a));
    });
    p.tick();
  }
  return -p.loco.head.z;
}
for (const alternate of [false, true]) test(`running goes the same distance at any frame rate, ${alternate ? 'arms alternating' : 'arms together'}`, () => {
  const went = [45, 60, 72, 90, 120].map(hz => {
    const p = player(flat(), { hz }).wait(.5), d = run(p, hz, 5, alternate);
    assert.ok(p.deepest > R - .002, `hand sank to ${p.deepest}`); return d;
  });
  assert.ok(Math.min(...went) > 15, `went ${went.map(d => d.toFixed(1))} m in 5 s`);
  assert.ok(Math.max(...went) / Math.min(...went) < 1.2, `uneven: ${went.map(d => d.toFixed(1))}`);
});

test('pushing down hard with both hands leaps, and speed is capped', () => {
  const p = player(flat()).wait(.5).arms([-.25, -.45, -.2], [.25, -.45, -.2], .2); let top = 0;
  p.arms([-.25, -1.15, -.2], [.25, -1.15, -.2], .1); p.arms([-.25, -.5, -.2], [.25, -.5, -.2], .1);
  for (let i = 0; i < 90; i++) { p.tick(); top = Math.max(top, p.loco.head.y); assert.ok(p.loco.vel.length() <= TUNE.move.maxSpeed + .01); }
  assert.ok(top > 1.8, `top was ${top.toFixed(2)}`); assert.ok(p.events.some(e => e.type === 'launch'));
});

test('hands and body cannot pass through a thin panel', () => {
  const w = flat(); w.box([0, 1, -.6], [4, 2, .04]);
  const p = player(w).wait(.5).arms([-.2, .1, -.1], [.2, .1, -.1], .1);
  for (let i = 0; i < 6; i++) p.arms([-.2, 0, -.75], [.2, 0, -.75], .03).arms([-.2, .1, -.1], [.2, .1, -.1], .03);
  for (const h of p.loco.hands) assert.ok(h.pos.z > -.6);
  p.loco.vel.set(0, 2, -8); p.arms([-.2, .1, .2], [.2, .1, .2], .02).wait(.5);
  assert.ok(p.loco.head.z > -.6, 'body went through'); assert.ok(p.deepest > R - .002);
});

test('snap turning beside a wall does not put a hand behind it', () => {
  const w = flat(); w.box([0, 2, -.45], [6, 4, .1]);
  const p = player(w, { yaw: Math.PI / 2 }).wait(.3).arms([-.2, -.1, -.6], [.2, -.1, -.6], .2);
  for (let i = 0; i < 6; i++) { p.input.turn = 1; p.tick(); p.input.turn = 0; p.wait(.1); for (const h of p.loco.hands) assert.ok(h.pos.z > -.4 || !h.touch, `hand at ${h.pos.z}`); }
  assert.ok(p.loco.head.z > -.4 + TUNE.body.headRadius - .01);
});

/** Climb hand over hand up something straight ahead. */
function climb(p, pulls, reach = -.36) {
  p.arms([-.1, .35, reach], [.1, -.15, reach], .25).grip(1, 0).wait(.05);
  for (let i = 0; i < pulls; i++) {
    const up = i % 2;
    p.arms(up ? null : [-.1, -.25, reach], up ? [.1, -.25, reach] : null, .3);
    const next = up ? 0 : 1; p.grip(next === 0 ? 0 : 1, next === 1 ? 0 : 1);
    if (next === 0) p.arms([-.3, .1, reach + .15], null, .12).arms([-.1, .35, reach], null, .12); else p.arms(null, [.3, .1, reach + .15], .12).arms(null, [.1, .35, reach], .12);
    p.grip(1, 1).wait(.04); p.grip(next === 0 ? 1 : 0, next === 1 ? 1 : 0).wait(.03);
  }
  return p;
}

test('climbs a tree hand over hand, hangs, then drops cleanly', () => {
  const map = buildTestYard(), p = player(map.world, { at: [7, 0, -4.35] }).wait(.3), y = p.loco.head.y;
  climb(p, 6);
  const h = p.loco.head.y; assert.ok(h > y + 1.8, `climbed ${(h - y).toFixed(2)} m`);
  p.grip(1, 1).wait(.05); const hang = p.loco.head.y; p.wait(1);
  assert.ok(Math.abs(p.loco.head.y - hang) < .03, 'slid while holding on');
  p.grip(0, 0).wait(.3); assert.ok(p.loco.head.y < hang - .3, 'did not start falling');
  p.wait(2); assert.ok(p.loco.head.y < 1.1, `still at ${p.loco.head.y}`);
});

test('grip does nothing on things that cannot be climbed', () => {
  const w = flat(); w.box([0, 2, -.6], [4, 4, .3]);
  const p = player(w).wait(.3).arms([-.1, .2, -.42], [.1, .2, -.42], .2).grip(1, 1).wait(.2);
  assert.ok(p.loco.hands.every(h => !h.hold)); assert.ok(p.loco.head.y < .8);
});

test('letting go with a hand deep inside a trunk does not fling you', () => {
  const w = flat(); w.capsule([0, -1, -.7], [0, 8, -.7], .3, { climb: true });
  const p = player(w).wait(.2).arms([-.1, .2, -.34], [.1, .2, -.34], .2).grip(1, 1).wait(.1);
  p.loco.pos.y += 3; p.loco.hands.forEach(h => { h.anchor.y += 3; h.pos.y += 3; });
  p.grip(0, 0).arms([-.1, .2, -.65], [.1, .2, -.65], .2);
  assert.ok(p.loco.world.dist(p.loco.hands[0].pos) < -.1, 'hand should be inside the trunk for this test');
  for (let i = 0; i < 100; i++) { p.tick(); assert.ok(Math.hypot(p.loco.vel.x, p.loco.vel.z) < .3, `flung at ${p.loco.vel.length()}`); }
  assert.ok(p.loco.head.y < 1.2, 'should have dropped to the ground');
});

test('snap turn keeps your grip', () => {
  const map = buildTestYard(), p = player(map.world, { at: [7, 0, -4.35] }).wait(.3); climb(p, 3); p.grip(1, 1).wait(.1);
  const y = p.loco.head.y; p.input.turn = 1; p.wait(.2); p.input.turn = 0; p.wait(.2);
  assert.ok(p.loco.hands.some(h => h.hold)); assert.ok(Math.abs(p.loco.head.y - y) < .1); assert.ok(Math.abs(p.loco.yaw + TUNE.turn.angle) < 1e-6);
});

test('arms hanging below the floor at the start lift you gently', () => {
  const w = flat(), p = player(w); p.input.hands.forEach((h, i) => h.pos.set(i ? .25 : -.25, .75, 0)); let last = p.loco.head.y;
  for (let i = 0; i < 72; i++) { p.tick(); assert.ok(p.loco.head.y - last < .03); last = p.loco.head.y; }
  assert.ok(p.loco.hands.every(h => h.pos.y > R - .002)); assert.ok(last > .85 && last < 1.1, `head at ${last}`);
});

test('recentring the headset or losing a controller does not move you', () => {
  const p = player(flat()).wait(.5), a = p.loco.head.clone();
  const jump = V(2, 0, 3); p.input.head.add(jump); p.input.hands.forEach(h => h.pos.add(jump)); p.wait(.3);
  assert.ok(p.loco.head.distanceTo(a) < .02);
  p.input.hands[0].tracked = false; p.wait(.3); p.input.hands[0].tracked = true; p.wait(.3);
  assert.ok(p.loco.head.distanceTo(a) < .02);
});

test('ten minutes of random flailing never breaks out, sinks a hand or goes too fast', () => {
  const map = buildTestYard(); let s = 5; const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; };
  const p = player(map.world);
  for (let i = 0; i < 3000; i++) {
    if (i % 60 === 0) p.loco.placeAt(...[[0, 0, 0], [7, 0, -4], [-8.6, 0, -8], [5.25, 0, -19], [13, 4, -8], [-7, 1.6, 12], [0, 0, 6.5]][i / 60 % 7]);
    p.grip(r(0, 1) > .5 ? 1 : 0, r(0, 1) > .5 ? 1 : 0); p.input.turn = r(0, 1) > .9 ? Math.sign(r(-1, 1)) : 0;
    p.arms([r(-.6, .2), r(-.7, .5), r(-.7, .3)], [r(-.2, .6), r(-.7, .5), r(-.7, .3)], r(.06, .35));
    const h = p.loco.head;
    assert.ok(Number.isFinite(h.x + h.y + h.z)); assert.ok(p.loco.vel.length() < 25);
    assert.ok(h.y > .1 && map.world.dist(h) > .05, `head inside something at ${h.toArray()} step ${i}`);
    assert.ok(Math.abs(h.x) < 24 && Math.abs(h.z) < 24 || h.y > 3, `escaped at ${h.toArray()} step ${i}`);
  }
  assert.ok(p.deepest > R - .03, `hand sank to ${p.deepest}`);
});
