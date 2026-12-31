/* Looks for things floating, gaps, and things growing through each other in the forest. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildForest } from '../src/world/forest.js';
import { solidDist, onConvex } from '../src/world/collision.js';
import { V } from '../src/core/math.js';

const map = buildForest(), w = map.world, all = [...w.solids, ...map.decor.solids], name = s => `${s.material} ${s.type} at ${(s.pos || s.a).toArray().map(v => v.toFixed(2))}`;

/** Points spread over a solid's surface, corners and edges included. */
function skin(s) {
  const out = [];
  if (s.type === 'box') { const N = 6; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const e of [-1, 1]) { const a = i / N * 2 - 1, b = j / N * 2 - 1; for (const p of [[e, a, b], [a, e, b], [a, b, e]]) out.push(V(...p).multiply(s.half).applyQuaternion(s.quat).add(s.pos)); } return out; }
  for (let i = 0; i < 160; i++) {
    const y = 1 - (i + .5) / 80, a = i * 2.39996, c = Math.sqrt(1 - y * y), d = V(Math.cos(a) * c, y, Math.sin(a) * c);
    if (s.type === 'convex') out.push(onConvex(s, d, V())); else if (s.type === 'sphere') out.push(d.multiplyScalar(s.r).add(s.pos));
    else { const t = (i * .618) % 1; out.push(d.clone().multiplyScalar(s.r).add(s.a)); out.push(s.a.clone().lerp(s.b, t).addScaledVector(d.projectOnPlane(s.axis).normalize(), s.r + (s.tip - s.r) * t)); out.push(s.b.clone().addScaledVector(d, s.tip)); }
  }
  return out;
}
const skins = new Map(all.map(s => [s, skin(s)])), box = s => { let lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const p of skins.get(s)) { lo.min(p); hi.max(p); } return [lo, hi]; }, boxes = new Map(all.map(s => [s, box(s)]));
const near = (a, b, g = .03) => { const [p, q] = boxes.get(a), [u, v] = boxes.get(b); return p.x < v.x + g && u.x < q.x + g && p.y < v.y + g && u.y < q.y + g && p.z < v.z + g && u.z < q.z + g; };
const touch = (a, b) => near(a, b) && (skins.get(a).some(p => solidDist(b, p) < .02) || skins.get(b).some(p => solidDist(a, p) < .02));

test('nothing floats: everything stands on the ground or is fixed to something that does', () => {
  const held = new Set(all.filter(s => boxes.get(s)[0].y < .012)), todo = [...held];
  while (todo.length) { const a = todo.pop(); for (const b of all) if (!held.has(b) && touch(a, b)) { held.add(b); todo.push(b); } }
  assert.deepEqual(all.filter(s => !held.has(s)).map(name), []);
});

test('signs, stains and scratches are fixed to something, not hanging in the air', () => {
  const on = p => Math.min(p.y, ...all.map(s => Math.abs(solidDist(s, p))));
  for (const s of map.signs) assert.ok(on(V(...s.pos)) < .06, `${s.text} hangs ${on(V(...s.pos)).toFixed(2)} m from anything`);
  for (const p of map.paint) assert.ok(on(V(...p.pos)) < .03, `${p.material} at ${p.pos}`);
});

test('the cabin has no gaps except its doors, window and mouse holes', () => {
  const holes = [], inside = V();
  const open = (x, y, z) => (Math.abs(z) > 3.8 && Math.abs(x - Math.sign(z) * 1.5) < .87 && y < 2.27) || (x < -4.8 && Math.abs(z) < 1.04 && y > .98 && y < 2.32) || (Math.abs(x) > 4.8 && Math.abs(z - Math.sign(x) * 1.25) < .47 && y < .74);
  for (let i = 0; i < 9000; i++) {
    const y = 1 - (i + .5) / 4500, a = i * 2.39996, c = Math.sqrt(1 - y * y), d = V(Math.cos(a) * c, y, Math.sin(a) * c); if (y < -.45) continue;
    inside.set(i % 3 - 1, [.4, 1.2, 2.4][i % 3], (i % 5 - 2) * .4); const p = inside.clone(); let hit = false, way = false;
    for (let t = 0; t < 9 && !hit; t += .02) { p.copy(inside).addScaledVector(d, t); if (open(p.x, p.y, p.z)) { way = true; break; } if (p.y < 0 || w.dist(p) < .012) hit = true; if (Math.abs(p.x) > 5.3 || Math.abs(p.z) > 4.4) break; }
    if (!hit && !way) holes.push(p.toArray().map(v => v.toFixed(1)).join());
  }
  assert.deepEqual([...new Set(holes)].slice(0, 8), []);
});

test('trees, branches and bushes do not grow through buildings or each other', () => {
  const trunks = w.solids.filter(s => s.trunk); assert.ok(trunks.length > 70 && map.bushes.length > 25 && map.ferns.length > 30, `${trunks.length} trees, ${map.bushes.length} bushes, ${map.ferns.length} ferns`);
  const built = w.solids.filter(s => ['timber', 'boards', 'planks', 'roof', 'crate'].includes(s.material) && (s.pos || s.a).z < 50);
  for (const t of trunks) for (const s of built) assert.ok(!touch(t, s), `${name(t)} goes through ${name(s)}`);
  for (const f of map.firs) for (const s of built) { const [lo, hi] = boxes.get(s); if (hi.y < f.low - .3) continue; assert.ok(Math.hypot(Math.max(lo.x - f.pos[0], 0, f.pos[0] - hi.x), Math.max(lo.z - f.pos[2], 0, f.pos[2] - hi.z)) > f.r * .95, `branches at ${f.pos} reach ${name(s)}`); }
  for (const b of map.bushes) for (const s of [...built, ...trunks]) assert.ok(solidDist(s, V(...b.pos)) > b.r * .45, `bush at ${b.pos} in ${name(s)}`);
  for (const l of [...map.litter, ...map.ferns]) assert.ok(w.solids.every(s => solidDist(s, V(l.pos[0], .05, l.pos[2])) > 0), `ground litter inside something at ${l.pos}`);
});

test('a rock\'s collision matches its shape, and it stays inside its lookup squares', () => {
  for (const s of w.solids.filter(s => s.type === 'convex')) for (const p of skins.get(s)) if (p.y > .3) assert.ok(w.dist(p) < .002, name(s));
});
