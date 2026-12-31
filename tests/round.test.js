import test from 'node:test';
import assert from 'node:assert/strict';
import { buildForest } from '../src/world/forest.js';
import { Round, pickPredator, afterPick } from '../src/game/round.js';
import { TUNE } from '../src/tuning.js';
import { seeded, V } from '../src/core/math.js';

const map = buildForest(), rngOf = s => { const r = seeded(s); return () => r(); };
function play(opts = {}, each = () => {}) {
  const log = [], round = new Round(map, { role: 'none', rng: rngOf(opts.seed || 9), onEvent: e => { if (e.type !== 'step') log.push({ ...e, at: round.length - round.left }); }, ...opts });
  for (let i = 0; i < 60 * 200 && !round.over; i++) { round.step(1 / 60); each(round); }
  return { round, log };
}

test('a round is 1 predator and 9 prey for 3 minutes', () => {
  const r = new Round(map, { role: 'mouse', rng: rngOf(1) });
  assert.equal(r.prey.length, 9); assert.equal(r.left, 180); assert.equal(r.human, r.prey[0]);
  assert.equal(new Round(map, { role: 'wolf', rng: rngOf(1) }).human.species, 'wolf');
  for (const p of r.prey) assert.ok(p.head.distanceTo(r.predator.head) > 15, 'prey starts too close to the wolf');
});

test('each minute the howl comes first, then a 3 second reveal', () => {
  const { log } = play({ role: 'mouse' }, r => { r.prey.forEach(p => { p.alive = true; }); r.over = null; });
  const at = t => log.filter(e => e.type === t).map(e => e.at);
  assert.deepEqual(at('reveal').map(Math.round), [60, 120]);
  at('howl').forEach((t, i) => assert.ok(at('reveal')[i] - t > 2 && at('reveal')[i] - t < 3));
  at('revealEnd').forEach((t, i) => assert.ok(Math.abs(t - at('reveal')[i] - 3) < .05));
});

test('prey win if anyone survives, the predator wins by catching all', () => {
  const r = new Round(map, { role: 'mouse', rng: rngOf(3), time: 1 }); r.bots = []; for (let i = 0; i < 600; i++) r.step(1 / 60); assert.equal(r.over, 'prey');
  const q = new Round(map, { role: 'mouse', rng: rngOf(3) }); q.prey.forEach(p => q.capture(p)); assert.equal(q.preyLeft, 9, 'no catching during the head start');
  q.grace = 0; q.prey.forEach(p => q.capture(p)); assert.equal(q.over, 'predator');
});

test('a real wolf catches by touching a body, not by being near it', () => {
  const r = new Round(map, { role: 'wolf', rng: rngOf(4) }), w = r.human, p = r.prey[0]; r.grace = 0;
  w.head.copy(p.head).add(V(0, .4, .8)); w.hands[0].copy(p.head).add(V(0, .1, .6)); w.hands[1].copy(w.hands[0]); r.humanCatch(false); assert.ok(p.alive);
  w.hands[1].copy(p.head).add(V(.1, 0, .1)); r.humanCatch(false); assert.ok(!p.alive);
});

test('the pity system raises your chance every round and resets it', () => {
  const chance = (missed, i) => { let n = 0; const r = rngOf(5); for (let k = 0; k < 20000; k++) if (pickPredator(missed, r) === i) n++; return n / 20000; };
  assert.ok(Math.abs(chance(Array(10).fill(0), 0) - .1) < .01);
  let missed = Array(10).fill(0), last = 0; for (let k = 0; k < 6; k++) { const c = chance(missed, 0); assert.ok(c > last - .008); last = c; missed = afterPick(missed, 1 + k); }
  assert.ok(last > .15); assert.ok(chance(afterPick(missed, 0), 0) < .01);
});

test('everywhere in the forest connects up, and only mice fit the tunnels', () => {
  new Round(map); const { mouse, wolf } = map.navs;
  for (const n of [mouse, wolf]) { n.explore(V(0, 0, 10)); let all = 0; for (const v of n.walk) all += v; assert.ok(n.found / all > .985, `${(n.found / all * 100).toFixed(1)}% reachable`); }
  mouse.explore(V(0, 0, 10));
  for (const [x, z] of [[-17.75, -14.75], [17.25, 10.25], [-19.75, 9.25], [10.75, -21.25], [5, 1.25], [-5, -1.25]]) {
    const c = mouse.cell(V(x, 0, z)); assert.ok(mouse.steps[c] >= 0, `mouse can't reach ${x},${z}`); assert.ok(!wolf.walk[c], `wolf fits at ${x},${z}`);
  }
  wolf.explore(V(0, 0, 10)); for (const [x, z] of [[1.5, 4], [-1.5, -4], [-1.5, -1]]) assert.ok(wolf.steps[wolf.cell(V(x, 0, z))] >= 0, `wolf can't reach ${x},${z}`);
});

test('computer players stay on the ground they can walk on, at sane speeds', () => {
  const last = new Map();
  play({ seed: 21 }, r => r.bots.forEach(b => {
    if (!b.p.alive) return; const f = b.feet, o = last.get(b);
    assert.ok(f.y > .3 || map.world.dist(V(f.x, .34, f.z)) > .08, `${b.p.id} inside something at ${f.toArray()}`);
    if (o) assert.ok(o.distanceTo(f) < .2, `jumped ${o.distanceTo(f)}`); last.set(b, f.clone());
  }));
});

test('a computer wolf is a fair threat: it catches some, not always all', () => {
  const caught = [2, 5, 11, 17, 23, 31, 43, 57].map(seed => 9 - play({ seed }).round.preyLeft), avg = caught.reduce((a, b) => a + b) / caught.length;
  assert.ok(avg >= 4 && avg <= 8, `caught ${caught}`); assert.ok(caught.some(c => c < 9), `caught ${caught}`);
});

test('a computer wolf climbs after someone hiding up high', () => {
  const r = new Round(map, { role: 'mouse', rng: rngOf(8) }); r.grace = .01; r.prey.slice(1).forEach(p => { p.alive = false; });
  r.human.head.set(-20, 4.35, 20); r.bots[0].feet.set(-14, 0, 14); r.predator.head.set(-14, .6, 14); r.bots[0].target = r.human;
  for (let i = 0; i < 60 * 25 && r.human.alive; i++) r.step(1 / 60); assert.ok(!r.human.alive);
});
