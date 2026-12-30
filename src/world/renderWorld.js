import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, UP } from '../core/math.js';
import { makeMaterials } from './materials.js';
import { makePanel } from '../ui/panel.js';

const at = (g, pos, quat = new THREE.Quaternion()) => g.applyMatrix4(new THREE.Matrix4().compose(pos, quat, V(1, 1, 1)));

function solidGeometry(s) {
  if (s.type === 'box') return at(new THREE.BoxGeometry(s.half.x * 2, s.half.y * 2, s.half.z * 2), s.pos, s.quat);
  if (s.type === 'sphere') return at(new THREE.SphereGeometry(s.r, s.r > .5 ? 32 : 12, s.r > .5 ? 20 : 8), s.pos);
  const thin = s.r < .06;
  return at(new THREE.CapsuleGeometry(s.r, s.len, thin ? 2 : 5, thin ? 8 : 18), s.a.clone().add(s.b).multiplyScalar(.5),
    new THREE.Quaternion().setFromUnitVectors(UP, s.axis));
}

function leafGeometry(l) {
  const g = new THREE.SphereGeometry(l.r, 22, 14), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + .16 * Math.sin(v.x * 7 + l.r * 20) * Math.cos(v.y * 6 + v.z * 5));
    p.setXYZ(i, v.x, v.y * .8, v.z);
  }
  g.computeVertexNormals();
  return at(g, V(...l.pos));
}

/** Draws a map from its collision data, merged to one mesh per material. */
export function renderWorld(map, scene) {
  const M = makeMaterials(), group = new THREE.Group(), byMaterial = {};
  const put = (m, g) => (byMaterial[m] ||= []).push(g);
  for (const s of map.world.solids) put(s.material, solidGeometry(s));
  for (const l of map.leaves) put('leaves', leafGeometry(l));
  for (const p of map.paint) put('paint', at(new THREE.BoxGeometry(...p.size), V(...p.pos)));
  put('ground', at(new THREE.PlaneGeometry(160, 160), V(), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2)));
  for (const [name, list] of Object.entries(byMaterial)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), M[name]);
    mesh.receiveShadow = name !== 'paint'; mesh.castShadow = !['ground', 'paint'].includes(name);
    mesh.matrixAutoUpdate = false; group.add(mesh);
  }
  for (const s of map.signs) {
    const lines = s.text.split('\n').length, panel = makePanel(s.width, s.width * (.08 + lines * .17));
    panel.write(s.text); panel.position.set(...s.pos); panel.rotation.y = s.yaw; group.add(panel);
  }
  scene.add(group);
  return group;
}

/** Glowing rings to reach. Each one chimes and turns green once touched. */
export class Markers {
  constructor(list, scene) {
    const geo = new THREE.TorusGeometry(.2, .035, 10, 28);
    this.todo = new THREE.MeshBasicMaterial({ color: 0xffc23a }); this.done = new THREE.MeshBasicMaterial({ color: 0x58d68a });
    this.list = list.map(m => { const mesh = new THREE.Mesh(geo, this.todo); mesh.position.set(...m.pos); scene.add(mesh); return { ...m, mesh, reached: false }; });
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
