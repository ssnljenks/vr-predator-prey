import * as THREE from 'three';
import { V, UP, clamp } from '../core/math.js';

const CELL = 3;      // size of a lookup square
const MARGIN = 1;    // solids are found from this far outside their own bounds
const FAR = MARGIN;  // distances are exact below this and never reported above it

const _p = V(), _q = V(), _ab = V(), _l = V();

/** Signed distance from a point to one solid: negative means inside. */
export function solidDist(s, p) {
  if (s.type === 'sphere') return p.distanceTo(s.pos) - s.r;
  if (s.type === 'capsule') {
    const t = clamp(_ab.copy(p).sub(s.a).dot(s.axis) / s.len, 0, 1);
    return _ab.copy(s.a).addScaledVector(s.axis, t * s.len).distanceTo(p) - s.r - (s.tip - s.r) * t;
  }
  if (s.type === 'convex') { let m = -Infinity; for (const f of s.planes) { const d = f.n.dot(p) - f.d; if (d > m) m = d; } return m; }
  _p.copy(p).sub(s.pos);
  if (s.inv) _p.applyQuaternion(s.inv);
  const x = Math.abs(_p.x) - s.half.x, y = Math.abs(_p.y) - s.half.y, z = Math.abs(_p.z) - s.half.z;
  const m = Math.max(x, y, z);
  return m <= 0 ? m : Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0));
}

/** The point on a convex solid's surface straight out from its middle. */
export function onConvex(s, dir, out) {
  let t = Infinity; for (const f of s.planes) { const c = f.n.dot(dir); if (c > 1e-6) t = Math.min(t, (f.d - f.n.dot(s.pos)) / c); }
  return out.copy(s.pos).addScaledVector(dir, t);
}

/**
 * Everything solid on a map, with fast "how far is the nearest surface" lookups.
 * No rendering in here, so movement and AI can run without a screen.
 */
export class World {
  constructor() {
    this.solids = [];
    this.cells = new Map();
    this.floor = 0;
  }

  _add(s, opts, min, max) {
    Object.assign(s, { climb: false, material: 'stone' }, opts);
    this.solids.push(s);
    const [x0, z0, x1, z1] = [min.x - MARGIN, min.z - MARGIN, max.x + MARGIN, max.z + MARGIN].map(v => Math.floor(v / CELL));
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = x * 4096 + z;
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(s);
    }
    return s;
  }

  /** Box by centre and full size. `rot` is an optional [x, y, z] Euler rotation. */
  box(pos, size, opts = {}, rot = null) {
    const quat = new THREE.Quaternion();
    if (rot) quat.setFromEuler(new THREE.Euler(...rot));
    const s = { type: 'box', pos: V(...pos), half: V(...size).multiplyScalar(.5), quat, inv: rot ? quat.clone().invert() : null };
    const b = new THREE.Box3(s.half.clone().negate(), s.half.clone()).applyMatrix4(new THREE.Matrix4().compose(s.pos, quat, V(1, 1, 1)));
    return this._add(s, opts, b.min, b.max);
  }

  /** `tip` in the options is the radius at the far end, for things that get thinner. */
  capsule(a, b, r, opts = {}) {
    const s = { type: 'capsule', a: V(...a), b: V(...b), r, tip: r };
    s.axis = s.b.clone().sub(s.a); s.len = s.axis.length(); s.axis.normalize();
    return this._add(s, opts, s.a.clone().min(s.b).subScalar(r), s.a.clone().max(s.b).addScalar(r));
  }

  /** Any solid with flat faces and no dents. A face is a direction `n` and how far out it is, `d`. */
  convex(pos, planes, min, max, opts = {}) { return this._add({ type: 'convex', pos: V(...pos), planes }, opts, V(...min), V(...max)); }

  /** A craggy boulder about `size` from its middle to its edge, cut by random flat faces. */
  rock(pos, size, rand, opts = {}, cuts = 17) {
    const at = V(...pos), planes = [];
    for (let i = 0; i < cuts; i++) {
      const y = 1 - (i + .5) / cuts * 2, a = i * 2.39996 + rand(-.25, .25), c = Math.sqrt(1 - y * y), n = V(Math.cos(a) * c / size[0], y / size[1], Math.sin(a) * c / size[2]), k = 1 / n.length();
      n.multiplyScalar(k); planes.push({ n, d: rand(.76, 1) * k + n.dot(at) });
    }
    const s = { planes, pos: at }, lo = at.clone(), hi = at.clone(), p = V();
    for (let i = 0; i < 300; i++) { const y = 1 - (i + .5) / 150, a = i * 2.39996, c = Math.sqrt(1 - y * y); onConvex(s, V(Math.cos(a) * c, y, Math.sin(a) * c), p); lo.min(p); hi.max(p); }
    return this.convex(pos, planes, lo.subScalar(.2).toArray(), hi.addScalar(.2).toArray(), opts);
  }

  /** A flat board of any outward-curving outline, standing across x. `outline` is [z, y] points, anticlockwise from +x. */
  board(x, thick, outline, opts = {}) {
    const planes = [-1, 1].map(s => ({ n: V(s, 0, 0), d: s * x + thick / 2 })), mid = outline.reduce((m, [z, y]) => [m[0] + z / outline.length, m[1] + y / outline.length], [0, 0]);
    outline.forEach(([z, y], i) => { const [z2, y2] = outline[(i + 1) % outline.length], n = V(0, z2 - z, -(y2 - y)).normalize(); if (n.y * (y - mid[1]) + n.z * (z - mid[0]) < 0) n.negate(); planes.push({ n, d: n.y * y + n.z * z }); });
    const zs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
    return this.convex([x, mid[1], mid[0]], planes, [x - thick, Math.min(...ys), Math.min(...zs)], [x + thick, Math.max(...ys), Math.max(...zs)], { outline, thick, ...opts });
  }

  sphere(pos, r, opts = {}) {
    const s = { type: 'sphere', pos: V(...pos), r };
    return this._add(s, opts, s.pos.clone().subScalar(r), s.pos.clone().addScalar(r));
  }

  _near(p) { return this.cells.get(Math.floor(p.x / CELL) * 4096 + Math.floor(p.z / CELL)); }

  /** Distance to the nearest surface, optionally pretending one solid isn't there. */
  dist(p, ignore = null) {
    let d = Math.min(FAR, p.y - this.floor);
    const list = this._near(p);
    if (list) for (const s of list) { if (s === ignore) continue; const e = solidDist(s, p); if (e < d) d = e; }
    return d;
  }

  /** Direction straight out of the nearest surface. */
  normal(p, out, ignore = null) {
    const e = .004, f = (x, y, z) => this.dist(_q.set(p.x + x, p.y + y, p.z + z), ignore);
    out.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e));
    return out.lengthSq() < 1e-12 ? out.copy(UP) : out.normalize();
  }

  /** The nearest climbable solid within `range`, or null. */
  climbable(p, range) {
    let best = null, d = range;
    for (const s of this._near(p) || []) { if (!s.climb) continue; const e = solidDist(s, p); if (e < d) { d = e; best = s; } }
    return best;
  }

  /** True if nothing solid is on the straight line between two points. */
  clear(a, b) {
    const len = a.distanceTo(b);
    for (let t = 0; t < len;) { const d = this.dist(_l.lerpVectors(a, b, t / len)); if (d < .01) return false; t += Math.max(d, .04); }
    return true;
  }
}
