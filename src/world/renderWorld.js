import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, UP } from '../core/math.js';
import { makeMaterials } from './materials.js';
import { makePanel } from '../ui/panel.js';

const at = (g, pos, quat = new THREE.Quaternion()) => g.applyMatrix4(new THREE.Matrix4().compose(pos, quat, V(1, 1, 1)));

function solidGeometry(s) {
  if (s.type === 'box') return at(new THREE.BoxGeometry(s.half.x * 2, s.half.y * 2, s.half.z * 2), s.pos, s.quat);
  if (s.type === 'sphere') return at(new THREE.SphereGeometry(s.r, s.r > .5 ? 11 : 8, s.r > .5 ? 8 : 6), s.pos);
  const thin = s.r < .06;
  return at(new THREE.CapsuleGeometry(s.r, s.len, thin ? 1 : 2, thin ? 6 : 9), s.a.clone().add(s.b).multiplyScalar(.5),
    new THREE.Quaternion().setFromUnitVectors(UP, s.axis));
}

function leafGeometry(l) {
  const g = new THREE.SphereGeometry(l.r, 10, 7), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + .16 * Math.sin(v.x * 7 + l.r * 20) * Math.cos(v.y * 6 + v.z * 5));
    p.setXYZ(i, v.x, v.y * .8, v.z);
  }
  g.computeVertexNormals();
  return at(g, V(...l.pos));
}

let shared;
/** Draws a map from its collision data, merged to one mesh per material. */
export function renderWorld(map, scene) {
  const M = shared ||= makeMaterials(), group = new THREE.Group(), byMaterial = {};
  const put = (m, g) => (byMaterial[m] ||= []).push(g);
  for (const s of map.world.solids) put(s.material, solidGeometry(s));
  for (const l of map.leaves) put('leaves', leafGeometry(l));
  for (const c of map.cones || []) put('needles', at(new THREE.ConeGeometry(c.r, c.h, 7), V(...c.pos), new THREE.Quaternion().setFromAxisAngle(UP, c.turn)));
  for (const s of map.litter || []) put('rock', at(new THREE.IcosahedronGeometry(s.r, 0), V(...s.pos), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s.turn)));
  for (const p of map.paint) put(p.material || 'paint', at(new THREE.BoxGeometry(...p.size), V(...p.pos), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), p.roll || 0)));
  put(map.name === 'yard' ? 'yard' : 'ground', at(new THREE.PlaneGeometry(160, 160), V(), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2)));
  for (const [name, list] of Object.entries(byMaterial)) {
    const mesh = new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), M[name]);
    mesh.receiveShadow = !['paint', 'stain'].includes(name); mesh.castShadow = !['ground', 'yard', 'paint', 'stain', 'scratch'].includes(name);
    mesh.matrixAutoUpdate = false; mesh.name = name; group.add(mesh);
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
