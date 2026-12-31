import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, seeded } from '../core/math.js';
import { makeMaterials, forestFloor } from './materials.js';
import { shapesOf, pebble } from './shapes.js';
import { growPlants } from './plants.js';
import { makePanel } from '../ui/panel.js';

const SPLIT = ['barkPhoto', 'rockPhoto'];              // big enough to draw in quarters, so what's behind you is skipped
const FLAT = ['stain', 'scratch', 'paint', 'yard'];

/** How shaded and how worn the ground is everywhere, worked out from what stands on it. */
function groundMask(map) {
  const N = 256, half = map.half + 2, data = new Uint8Array(N * N * 4), p = V(), r = seeded(3), grid = Array.from({ length: 400 }, () => r());
  const noise = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), f = x - X, g = z - Z, s = v => v * v * (3 - 2 * v), at = (i, j) => grid[(((X + i) * 7 + (Z + j) * 131) % 400 + 400) % 400], a = at(0, 0) + (at(1, 0) - at(0, 0)) * s(f), b = at(0, 1) + (at(1, 1) - at(0, 1)) * s(f); return a + (b - a) * s(g); };
  const worn = (x, z) => {                               // a trodden ring round the cabin, and patches
    const ring = Math.abs(Math.hypot(x * .92, z) - 11.5) / 2.6, near = Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(x) - 5), Math.max(0, Math.abs(z) - 4)) / 2.6);
    return Math.min(1, Math.max(0, 1 - ring) * .75 + near * .9 + (noise(x * .22 + 40, z * .22 + 40) - .42) * .9);
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * half * 2 - half, z = (j + .5) / N * half * 2 - half, d = Math.min(.6, Math.max(0, map.world._near(p.set(x, .12, z)) ? distTo(map.world, p) : .6)), k = (i + j * N) * 4;
    data[k] = 255 * (.34 + .66 * Math.sqrt(d / .6)); data[k + 1] = 255 * Math.max(0, worn(x, z)); data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { texture: t, half, worn };
}
const distTo = (world, p) => { const floor = world.floor; world.floor = -9; const d = world.dist(p); world.floor = floor; return d; };

function decal(p) {
  if (p.material !== 'stain') return new THREE.BoxGeometry(...p.size).rotateZ(p.roll || 0).translate(...p.pos);
  const [a, b, c] = p.size, g = a ? new THREE.PlaneGeometry(a, c).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(c, b).rotateY(-Math.PI / 2); return g.translate(...p.pos);
}

let shared;
/** Draws a map from its collision data, merged to a few meshes. */
export function renderWorld(map, scene) {
  const M = shared ||= makeMaterials(), group = new THREE.Group(), lots = new Map();
  const put = (m, g, quarter = null) => {
    if (quarter === null && SPLIT.includes(m) && map.half) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()); quarter = c.z > 45 ? 4 : (c.x > 0 ? 1 : 0) + (c.z > 0 ? 2 : 0); }
    const k = `${m}|${quarter ?? ''}`; if (!lots.has(k)) lots.set(k, []); lots.get(k).push(g);
  };
  const mesh = (g, mat, cast, receive = true) => { const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; group.add(o); return o; };
  for (const s of [...map.world.solids, ...(map.decor?.solids || [])]) for (const [m, g] of shapesOf(s)) put(m, g);
  for (const l of map.litter || []) put(...pebble(l));
  for (const p of map.paint) put(p.material || 'paint', decal(p));
  const ground = new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2);
  if (map.name === 'yard') { growPlants(map, M, group, put, () => 1); mesh(ground, M.yard, false); }
  else {
    const mask = groundMask(map), uv = ground.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 62, uv.getY(i) * 62);
    mesh(ground, forestFloor(mask.texture, mask.half), false); growPlants(map, M, group, put, mask.worn);
  }
  for (const [key, list] of lots) {
    const name = key.split('|')[0], keep = ['position', 'normal', 'uv', ...(list[0].attributes.color ? ['color'] : [])];
    const g = mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(q.attributes)) if (!keep.includes(a)) q.deleteAttribute(a); return q; }));
    const o = mesh(g, M[name], !FLAT.includes(name), !['paint', 'leaves'].includes(name)); o.name = name; if (name === 'stain') o.renderOrder = 1;
  }
  for (const s of map.signs) {
    const lines = s.text.split('\n').length, panel = makePanel(s.width, s.width * (.08 + lines * .17), 512, s.tone);
    panel.write(s.text); panel.position.set(...s.pos); panel.rotation.y = s.yaw; group.add(panel);
  }
  scene.add(group);
  return group;
}

/** Glowing rings to reach. Each one chimes and turns green once touched. */
export class Markers {
  constructor(list, parent) {
    const geo = new THREE.TorusGeometry(.2, .035, 10, 28);
    this.todo = new THREE.MeshBasicMaterial({ color: 0xffc23a }); this.done = new THREE.MeshBasicMaterial({ color: 0x58d68a });
    this.list = list.map(m => { const mesh = new THREE.Mesh(geo, this.todo); mesh.position.set(...m.pos); parent.add(mesh); return { ...m, mesh, reached: false }; });
  }
  get count() { return this.list.filter(m => m.reached).length; }
  update(dt, points, onReach) {
    for (const m of this.list) {
      m.mesh.rotation.y += dt * 1.5;
      if (m.reached || !points.some(p => p.distanceTo(m.mesh.position) < .45)) continue;
      m.reached = true; m.mesh.material = this.done; onReach(m);
    }
  }
}
