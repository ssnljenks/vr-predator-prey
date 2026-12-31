/* Fir branches, bushes, grass and ferns. Flat cut-outs, except the ferns, which are real leaves. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { V, UP, seeded } from '../core/math.js';

// Where things are in plants.webp, as [left, bottom, right, top].
const AT = { fir: [.004, .004, .497, .997], bush: [[.502, .709, .997, .997], [.502, .416, .997, .705]], grass: [[.502, .209, .997, .355], [.502, .002, .997, .148]] };

/** A growing list of triangles with colour, normal and mapping. */
class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c) { for (const [p, n, u, v, k] of [a, b, c]) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(k, k, k); } }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  get geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}

function fir(cards, f, r) {
  const [x0, y0, x1, y1] = AT.fir, tall = f.top - f.low, rings = Math.round(tall / .42), base = V(...f.pos), out = V(), side = V(), p = V(), n = V();
  for (let k = 0; k <= rings; k++) {
    const t = k / rings, y = f.low + tall * t, len = f.r * (1 - t * .84) * (k ? 1 : .8), arms = t > .85 ? 4 : t > .5 ? 5 : 6, wide = len * .36 + .1;
    for (let i = 0; i < arms; i++) {
      const a = f.turn + (i + (k % 2) * .5) / arms * 6.283 + r(-.2, .2), L = len * r(.85, 1.12), rise = .28 - (1 - t) * .3 + r(-.08, .08), sag = L * (.1 + (1 - t) * .14), roll = r(-.35, .35);
      out.set(Math.cos(a), 0, Math.sin(a)); side.set(-out.z, 0, out.x);
      const row = j => [-1, 1].map(s => { const q = j / 2; p.copy(base).addScaledVector(out, L * q).addScaledVector(side, s * wide); p.y = y + rise * L * q - sag * q * q * 1.6 + s * roll * wide - (j ? .06 * L : 0) * Math.abs(s); n.copy(out).multiplyScalar(.45).addScaledVector(UP, .9).addScaledVector(side, s * .3).normalize(); return [p.clone(), n.clone(), s < 0 ? x0 : x1, y0 + (y1 - y0) * q, .5 + q * .62]; });
      const rows = [0, 1, 2].map(row); for (let j = 0; j < 2; j++) cards.quad(rows[j][0], rows[j][1], rows[j + 1][1], rows[j + 1][0]);
    }
  }
  for (let i = 0; i < 2; i++) { const a = f.turn + i * 1.57; side.set(Math.cos(a), 0, Math.sin(a)); const q = (s, h, v) => [base.clone().addScaledVector(side, s * .42).setY(f.top - .75 + h), V(side.x * s * .5, .8, side.z * s * .5).normalize(), s < 0 ? x0 : x1, v, 1.05]; cards.quad(q(-1, 0, .3), q(1, 0, .3), q(1, 1.45, y1), q(-1, 1.45, y1)); }
}

function bush(cards, b, r) {
  const c = V(b.pos[0], 0, b.pos[2]), side = V(), out = V();
  const card = (at, a, w, h, lean, pic, dark) => {
    const [x0, y0, x1, y1] = AT.bush[pic]; side.set(Math.cos(a), 0, Math.sin(a)); out.set(-side.z, 0, side.x);
    const q = (s, t) => { const p = c.clone().add(at).addScaledVector(side, s * w).addScaledVector(out, t * h * lean); p.y = t * h * Math.cos(lean) - .03; return [p, p.clone().sub(c).setY(b.r * .5 + t).normalize(), s < 0 ? x0 : x1, t ? y1 : y0, (t ? 1.1 : .42) * dark]; };
    cards.quad(q(-1, 0), q(1, 0), q(1, 1), q(-1, 1));
  };
  for (let i = 0; i < 3; i++) card(V(), b.turn + i * 1.047, b.r * 1.02, b.r * 1.38, 0, i % 2, .85);
  for (let i = 0; i < 5; i++) { const a = b.turn + i * 1.257 + r(-.2, .2); card(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(b.r * .5), a + 1.5708, b.r * .72, b.r * 1.02, -.32 + r(-.1, .1), (i + 1) % 2, 1); }
}

function tuft(pic) {
  const cards = new Cards(), [x0, y0, x1, y1] = AT.grass[pic];
  for (let i = 0; i < 3; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a), q = (e, t) => [V(c * e * .3, t * .19, s * e * .3), V(c * e * .25, 1, s * e * .25).normalize(), e < 0 ? x0 : x1, t ? y1 : y0, t ? 1.15 : .5]; cards.quad(q(-1, 0), q(1, 0), q(1, 1), q(-1, 1)); }
  return cards.geometry;
}

const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion();
function scatter(geo, mat, spots, group, small = false) {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length); mesh.frustumCulled = false; mesh.receiveShadow = true;
  spots.forEach((s, i) => mesh.setMatrixAt(i, m4.compose(V(...s.pos), quat.setFromAxisAngle(UP, s.turn), V(s.size, s.size * (s.tall || 1), s.size)))); mesh.userData = { all: spots.length, small }; group.add(mesh); return mesh;
}

/** Thins out the grass and then the ferns, for when the headset can't keep up. */
export function thinPlants(group, level) {
  group.traverse(o => { if (!o.userData.all) return; o.count = Math.round(o.userData.all * (o.userData.small ? [1, 1, .4, 0] : [1, 1, 1, 0])[level]); o.visible = o.count > 0; });
}

/** `bare(x, z)` says how worn the ground is, 0 to 1. */
export function growPlants(map, M, group, put, bare) {
  const r = seeded(41), quarter = p => (p[0] > 0 ? 1 : 0) + (p[2] > 0 ? 2 : 0), sets = [0, 1, 2, 3].map(() => new Cards());
  for (const f of map.firs || []) fir(sets[quarter(f.pos)], f, r); for (const b of map.bushes || []) bush(sets[quarter(b.pos)], b, r);
  sets.forEach((c, i) => { if (c.p.length) put('leaves', c.geometry, i); });
  if (map.grass) {
    const spots = [[], []], p = V(); let n = 0;
    for (let tries = 0; tries < 30000 && n < map.grass; tries++) {
      const cx = r(-31, 31), cz = r(-31, 31); if (bare(cx, cz) > .42) continue;
      for (let k = 0; k < 7 && n < map.grass; k++) { const a = r(0, 6.28), d = Math.sqrt(r()) * 1.1, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, size = r(.65, 1.3); if (map.world.dist(p.set(x, .06, z)) < .055 || Math.abs(x) > 31.5 || Math.abs(z) > 31.5 || bare(x, z) > .5) continue; spots[n++ % 2].push({ pos: [x, -.005, z], turn: r(0, 6.28), size, tall: r(.75, 1.15) }); }
    }
    spots.forEach((s, i) => scatter(tuft(i), M.grass, s, group, true));
  }
  if (map.ferns?.length) new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}textures/fern.glb`).then(({ scene }) => {
    const kinds = []; scene.traverse(o => { if (o.isMesh) kinds.push(o.geometry); });
    kinds.forEach((g, i) => {
      const p = g.attributes.position, c = new Float32Array(p.count * 3), n = g.attributes.normal; for (let j = 0; j < p.count; j++) { c.fill(.45 + Math.min(1, Math.hypot(p.getX(j), p.getZ(j)) / .22) * .75, j * 3, j * 3 + 3); if (n.getY(j) < 0) n.setXYZ(j, -n.getX(j), -n.getY(j), -n.getZ(j)); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); scatter(g, M.fern, map.ferns.filter((_, j) => j % kinds.length === i), group);
    });
  }).catch(() => {});
}
