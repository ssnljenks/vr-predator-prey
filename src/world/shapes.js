/* Turns a map's solids into meshes that match them, with photographs mapped on. */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, UP } from '../core/math.js';
import { KINDS } from './materials.js';
import { onConvex } from './collision.js';

// Where each board starts and ends in the plank picture.
const BOARDS = [[.063, .166], [.17, .277], [.281, .39], [.394, .502], [.506, .615], [.619, .726], [.73, .84], [.844, .949]];
let turn = 0;
const pick = n => (turn = (turn * 5 + 3) % 1009) % n;
const flat = g => g.index ? g.toNonIndexed() : g;

function tinted(g, kind, tint) {
  const c = new THREE.Color(tint ?? kind.tint).multiplyScalar(kind.gain), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
const setUV = (g, f) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), a = V(), b = V(); for (let i = 0; i < p.count; i++) { const [u, v] = f(a.fromBufferAttribute(p, i), b.fromBufferAttribute(n, i), i); uv[i * 2] = u; uv[i * 2 + 1] = v; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };

function boxUV(g, s, k) {
  const size = s.half.toArray().map(v => v * 2), long = s.grain ? 'xyz'.indexOf(s.grain) : size.indexOf(Math.max(...size)), shift = s.inv ? V(pick(50) * .31, pick(50) * .37, pick(50) * .29) : s.pos, seeds = [pick(8), pick(8), pick(8)], slide = pick(90) / 90;
  return setUV(g, (p, n) => {
    const a = n.toArray().map(Math.abs), face = a.indexOf(Math.max(...a)), rest = [0, 1, 2].filter(i => i !== face), P = p.toArray(), W = shift.toArray();
    let g0 = rest.includes(long) ? long : rest[0]; const other = rest.find(i => i !== g0);
    if (k.lay === 'single') { const [b0, b1] = BOARDS[seeds[face]]; return [b0 + (P[other] / size[other] + .5) * (b1 - b0), (P[g0]) / k.tile + slide]; }
    const along = (P[g0] + W[g0]) / k.tile, side = (P[other] + W[other]) / k.tile; return k.lay === 'across' ? [along, side] : [side, along];
  });
}

/** Rock faces are mapped from whichever side they look towards most. */
function rockUV(g, k) {
  const p = g.attributes.position, A = V(), B = V(), C = V(), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2); const n = B.clone().sub(A).cross(C.clone().sub(A)).toArray().map(Math.abs), f = n.indexOf(Math.max(...n));
    [A, B, C].forEach((v, j) => { uv[(i + j) * 2] = (f === 0 ? v.z : v.x) / k.tile; uv[(i + j) * 2 + 1] = (f === 1 ? v.z : v.y) / k.tile; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

const spheres = {};
function rockShape(s, detail) {
  if (!spheres[detail]) { const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); spheres[detail] = mergeVertices(g, 1e-4); }
  const g = spheres[detail].clone(), p = g.attributes.position, d = V(), o = V();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); if (s.type === 'convex') onConvex(s, d, o); else o.copy(s.pos).addScaledVector(d, s.r); p.setXYZ(i, o.x, o.y, o.z); }
  g.computeVertexNormals(); return g.toNonIndexed();
}

/** Trunks, branches and logs: rings of points along a line, thinner towards the tip. */
function roundWood(s, k) {
  const tree = s.trunk, sides = tree ? 14 : s.r > .2 ? 12 : s.r > .1 ? 8 : 6, stops = [], L = s.len, off = s.turn || 0;
  if (tree) { for (const y of [.4, .52, .7, .95, 1.2]) stops.push(y / L); for (let y = 2.4; y < L - .5; y += 1.5) stops.push(y / L); stops.push(1); }
  else stops.push(...(s.sawn ? [-s.r * .5 / L, 1 + s.tip * .5 / L] : [0, .5, 1]));
  const q = new THREE.Quaternion().setFromUnitVectors(UP, s.axis), around = Math.max(1, Math.round(6.283 * s.r / k.tile * (tree ? 1.4 : 1))), pos = [], uv = [], idx = [], v = V(), up0 = pick(40) / 40;
  const radius = (t, a) => { let r = s.r + (s.tip - s.r) * Math.min(1, Math.max(0, t)); if (tree) { const f = Math.max(0, 1 - (t * L - .4) / .75), flare = s.r * 1.4 + (s.r * .8 - s.r * 1.4) * Math.min(1, (t * L - .1) / 1.05); r = Math.max(r, f > 0 ? flare * (1 - .16 * f * (.5 - .5 * Math.cos(a * 5 + off))) : 0); } return r; };
  for (const t of stops) for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, r = radius(t, a); v.set(Math.cos(a + off) * r, t * L, Math.sin(a + off) * r).applyQuaternion(q).add(s.a); pos.push(v.x, v.y, v.z); uv.push(-i / sides * around, t * L / k.tile + up0); }
  const w = sides + 1; for (let j = 0; j < stops.length - 1; j++) for (let i = 0; i < sides; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal; for (let j = 0; j < stops.length; j++) { const a = j * w, b = a + sides, m = V().fromBufferAttribute(n, a).add(v.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } }
  // The tip: a point, or a broken-off top
  if (!s.sawn) { const end = s.b.clone().addScaledVector(s.axis, tree ? s.tip * 2.5 : s.tip * 2), base = (stops.length - 1) * w, P = [], U = []; for (let i = 0; i < sides; i++) { for (const c of [base + i, -1, base + i + 1]) { if (c < 0) { P.push(end.x, end.y, end.z); U.push(0, stops.at(-1) * L / k.tile + up0 + .2); } else { P.push(...pos.slice(c * 3, c * 3 + 3)); U.push(...uv.slice(c * 2, c * 2 + 2)); } } }
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); c.computeVertexNormals(); return [g.toNonIndexed(), c]; }
  return [g.toNonIndexed()];
}

/** The sawn ends of a log, showing the wood inside. */
function logEnds(s) {
  return [-1, 1].map(e => { const r = e < 0 ? s.r : s.tip, g = new THREE.CircleGeometry(r * .995, 12), at = (e < 0 ? s.a : s.b).clone().addScaledVector(s.axis, e * r * .5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), s.axis.clone().multiplyScalar(e))).translate(at.x, at.y, at.z);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .4 + uv.getX(i) * .1, uv.getY(i) * .22); return g.toNonIndexed(); });
}

const place = (g, s) => g.applyMatrix4(new THREE.Matrix4().compose(s.pos, s.quat, V(1, 1, 1)));

/** Everything needed to draw one solid, as [material, geometry] pairs. */
export function shapesOf(s) {
  if (s.draw === false) return [];
  const k = KINDS[s.material], on = k && { siding: 'siding', planks: 'planksPhoto', roof: 'roofPhoto', rock: 'rockPhoto', bark: 'barkPhoto' }[k.on];
  if (s.type === 'box') {
    const g = new THREE.BoxGeometry(s.half.x * 2, s.half.y * 2, s.half.z * 2);
    if (!k) return [[s.material, flat(place(g, s))]];
    if (k.lay === 'rock') return [[on, tinted(rockUV(flat(place(g, s)), k), k, s.tint)]];
    const out = [[on, tinted(flat(place(boxUV(g, s, k), s)), k, s.tint)]];
    if (s.material === 'crate') {                                   // battens round the edges
      const h = s.half.x, t = .055; for (const a of [0, 1, 2]) for (const e of [-1, 1]) for (const f of [-1, 1]) {
        const size = [t, t, t], at = [0, 0, 0]; size[a] = h * 2 + .02; at[(a + 1) % 3] = e * (h - t / 2 + .01); at[(a + 2) % 3] = f * (h - t / 2 + .01);
        const b = new THREE.BoxGeometry(...size), half = V(...size).multiplyScalar(.5); boxUV(b, { half, inv: true, pos: s.pos }, { ...KINDS.timber }); b.translate(...at); out.push([on, tinted(flat(place(b, s)), { tint: 0xf4cf9c, gain: 1.45 })]);
      }
    }
    return out;
  }
  if (s.type === 'convex' && s.outline) {
    const o = s.outline, pts = [], x = s.pos.x, h = s.thick / 2; for (let i = 1; i < o.length - 1; i++) for (const e of [-1, 1]) for (const c of e < 0 ? [0, i + 1, i] : [0, i, i + 1]) pts.push(x + e * h, o[c][1], o[c][0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals();
    // face outwards whichever way round the outline was given
    const n = g.attributes.normal, p = g.attributes.position; if (n.getX(0) * (p.getX(0) - x) < 0) { const a = p.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) [a[i + 3 + j], a[i + 6 + j]] = [a[i + 6 + j], a[i + 3 + j]]; g.computeVertexNormals(); }
    return [[on, tinted(setUV(g, q => [q.z / k.tile, q.y / k.tile]), k, s.tint)]];
  }
  if (s.type === 'convex' || (s.type === 'sphere' && k)) { const big = s.type === 'sphere' ? s.r : s.pos.distanceTo(onConvex(s, V(0, 1, 0), V())); const g = rockShape(s, s.material === 'cliff' ? 4 : big > 1.1 ? 4 : big > .3 ? 3 : 1); return k ? [[on, tinted(rockUV(g, k), k, s.tint)]] : [[s.material, g]]; }
  if (s.type === 'sphere') return [[s.material, flat(new THREE.SphereGeometry(s.r, 9, 7).translate(...s.pos.toArray()))]];
  if (s.material === 'timber' || s.material === 'bark') {
    const kind = KINDS.bark, tint = s.material === 'timber' ? 0xd8b890 : undefined, out = roundWood(s, kind).map(g => ['barkPhoto', tinted(g, kind, tint)]);
    if (s.sawn) for (const g of logEnds(s)) out.push(['planksPhoto', tinted(g, { tint: 0xf0d2a8, gain: 1.25 })]);
    return out;
  }
  const g = new THREE.CapsuleGeometry(s.r, s.len, s.r < .06 ? 1 : 2, s.r < .06 ? 6 : 9); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, s.axis)).translate(...s.a.clone().add(s.b).multiplyScalar(.5).toArray());
  return [[s.material, flat(g)]];
}

export function pebble(l) {
  const g = new THREE.IcosahedronGeometry(l.r, 0); g.scale(1.2, .75, 1).rotateY(l.turn).rotateX(l.turn * .2).translate(...l.pos); return ['rockPhoto', tinted(rockUV(g, { tile: .8 }), { tint: 0xc9d0d6, gain: 1 })];
}
