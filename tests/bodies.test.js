import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/collision.js';
import { buildForest } from '../src/world/forest.js';
import { Bodies } from '../src/game/bodies.js';
import { TUNE } from '../src/tuning.js';
import { V, seeded } from '../src/core/math.js';

const DT = 1 / 72;
function setup(world = new World(), at = [0, .6, 0], seed = 3) {
  const r = seeded(seed), log = [], b = new Bodies(world, e => log.push(e), () => r());
  const g = b.add({ scale: .5, yaw: 0, head: V(...at), hands: [V(at[0] - .15, at[1] - .2, at[2] - .1), V(at[0] + .15, at[1] - .2, at[2] - .1)] });
  g.life = 0; return { b, g, log, run(t, each = () => {}) { for (let i = 0; i < Math.round(t / DT); i++) { each(i * DT); b.step(DT); } } };
}
const part = (b, name) => b.parts.find(p => p.name === name);
const finite = b => b.parts.every(p => Number.isFinite(p.x.x + p.x.y + p.x.z + p.q.x + p.q.w));

/** Hold two parts and pull the hands apart at `speed` metres a second. */
function pull(s, one, two, speed = .8, time = 2) {
  const { b } = s, A = part(b, one), B = part(b, two); b.grab(0, A, A.x.clone()); b.grab(1, B, B.x.clone());
  const a = A.x.clone(), c = B.x.clone(), mid = a.clone().lerp(c, .5).setY(1), dir = c.clone().sub(a).normalize(), base = a.distanceTo(c) / 2;
  s.run(.3, t => { b.move(0, a.clone().lerp(mid.clone().addScaledVector(dir, -base), t / .3), DT); b.move(1, c.clone().lerp(mid.clone().addScaledVector(dir, base), t / .3), DT); });
  for (let t = 0; t < time && !s.log.some(e => e.type === 'tear'); t += DT) { b.move(0, mid.clone().addScaledVector(dir, -base - speed * t / 2), DT); b.move(1, mid.clone().addScaledVector(dir, base + speed * t / 2), DT); b.step(DT); }
  return s.log.find(e => e.type === 'tear');
}

test('a caught body falls, settles on the ground in one piece and goes to sleep', () => {
  const s = setup(); s.run(6); assert.equal(s.b.groups.length, 1); assert.ok(finite(s.b));
  for (const p of s.b.parts) for (const ball of p.balls) assert.ok(s.b.point(p, ball.at, V()).y > ball.r - .025, `${p.name} sank`);
  for (const j of s.g.joints) assert.ok(j.gap < .03, `${j.kind} gap ${j.gap}`); assert.ok(s.g.still >= .5, 'never came to rest');
});

for (const [one, two, kind] of [['chest', 'head', 'neck'], ['chest', 'armL', 'shoulder'], ['belly', 'legR', 'hip'], ['belly', 'tail', 'tail'], ['chest', 'belly', 'waist'], ['head', 'belly', 'neck'], ['armL', 'legR', 'shoulder']])
  test(`pulling ${one} and ${two} apart tears the ${kind}`, () => {
    const s = setup(), t = pull(s, one, two); assert.ok(t, 'never tore'); assert.equal(t.kind, kind); assert.equal(s.b.groups.length, 2); assert.deepEqual(t.hands, [0, 1]);
    const strain = s.log.filter(e => e.type === 'strain').map(e => e.amount); assert.ok(strain.length > 4, 'no build-up before the tear'); assert.ok(strain.at(-1) > strain[0]);
    assert.notEqual(part(s.b, one).group, part(s.b, two).group); assert.ok(s.b.holds[0].part.name === one && s.b.holds[1].part.name === two, 'both halves stay in your hands'); s.run(1); assert.ok(finite(s.b));
  });

test('holding without pulling, swinging and one hand never tear anything', () => {
  const s = setup(), A = part(s.b, 'chest'); s.b.grab(0, A, A.x.clone());
  s.run(4, t => s.b.move(0, V(Math.sin(t * 7) * .6, 1.1 + Math.cos(t * 5) * .3, Math.cos(t * 7) * .4), DT)); assert.ok(!s.log.some(e => e.type === 'tear'));
  for (const j of s.g.joints) assert.ok(j.gap < .12, `${j.kind} stretched ${j.gap} while swinging`);
  const B = part(s.b, 'head'); s.b.grab(1, B, B.x.clone()); const a = s.b.holds[0].pos.clone(), c = B.x.clone(); s.run(2, () => { s.b.move(0, a, DT); s.b.move(1, c, DT); }); assert.ok(!s.log.some(e => e.type === 'tear'));
});

test('a body can be torn all the way down to 8 parts, and loose parts can be torn again', () => {
  const s = setup(); let guard = 0;
  while (s.b.groups.some(g => g.joints.length) && guard++ < 20) { const j = s.b.groups.find(g => g.joints.length).joints[0]; s.log.length = 0; s.b.holds = [null, null]; pull(s, j.a.name, j.b.name); }
  assert.equal(s.b.groups.length, 8); assert.equal(s.b.parts.length, 8); s.b.holds = [null, null]; s.run(6); assert.ok(finite(s.b)); assert.ok(s.b.groups.every(g => g.still >= .5), 'parts kept moving');
});

test('letting go throws at hand speed, up to the cap', () => {
  const s = setup(), A = part(s.b, 'chest'); s.b.grab(0, A, A.x.clone()); s.run(.4, t => s.b.move(0, V(0, 1.2, -t * 5), DT)); s.b.release(0); const z = A.x.z;
  assert.ok(A.v.z < -4.5 && A.v.length() <= TUNE.rip.throwMax + .01, `${A.v.z}`); s.run(.3); assert.ok(A.x.z < z - .9);
});

test('a snap turn or teleport carries the body and tears nothing', () => {
  const s = setup(), A = part(s.b, 'chest'), B = part(s.b, 'head'); s.b.grab(0, A, A.x.clone()); s.b.grab(1, B, B.x.clone()); const a = A.x.clone().setY(1), c = a.clone().add(V(0, .16, 0));
  s.run(.5, () => { s.b.move(0, a, DT); s.b.move(1, c, DT); }); a.add(V(3, 0, 2)); c.add(V(3, 0, 2)); s.run(1, () => { s.b.move(0, a, DT); s.b.move(1, c, DT); });
  assert.ok(!s.log.some(e => e.type === 'tear')); assert.ok(A.x.distanceTo(a) < .2);
});

test('thrown bodies stay out of walls and inside the forest', () => {
  const map = buildForest(), s = setup(map.world, [0, 1, -2], 8), r = seeded(4);
  for (let i = 0; i < 25; i++) { for (const p of s.g.parts) p.v.set(r(-10, 10), r(0, 6), r(-10, 10)); s.g.still = 0; s.run(1.2); assert.ok(finite(s.b)); for (const p of s.b.parts) { assert.ok(map.world.dist(p.x) > -.03, `${p.name} inside something by ${map.world.dist(p.x)}`); assert.ok(Math.abs(p.x.x) < 33 && Math.abs(p.x.z) < 33); } }
});

test('extreme gore tears more easily than normal', () => {
  const at = g => { TUNE.gore = g; const s = setup(); pull(s, 'chest', 'belly', .4, 3); return s.log.filter(e => e.type === 'strain').length; };
  const normal = at(1), extreme = at(2); TUNE.gore = 1; assert.ok(extreme < normal, `${extreme} vs ${normal}`);
});

test('reaching for a leg or tail takes it, and reaching for the middle takes the body', () => {
  const s = setup(new World(), [0, 1.2, 0]);
  for (const n of ['armL', 'armR', 'legL', 'legR', 'tail']) { const p = part(s.b, n); for (const b of p.balls) assert.equal(s.b.nearest(s.b.point(p, b.at, V()), TUNE.rip.reach).name, n); }
  for (const n of ['head', 'chest', 'belly']) assert.equal(s.b.nearest(part(s.b, n).x.clone().add(V(0, 0, -.06)), TUNE.rip.reach).name, n);
  assert.equal(s.b.nearest(V(0, 3, 0), TUNE.rip.reach), null);
});
