import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, UP, clamp } from '../core/math.js';

/* Stand-in paws for milestone 1. The real animals' front legs replace these in milestone 2. */
function pawGeometry() {
  const parts = [], q = new THREE.Quaternion(), dark = new THREE.Color(0x5b4632), light = new THREE.Color(0xa98660), claw = new THREE.Color(0xe8dcc0);
  const add = (g, pos, scale, color, rot) => {
    q.setFromEuler(new THREE.Euler(...(rot || [0, 0, 0])));
    g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), q, V(...scale)));
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const p = g.attributes.position, m = Math.sin(p.getX(i) * 90) * Math.sin(p.getZ(i) * 70 + p.getY(i) * 60) * .5 + .5;
      if (color) k.copy(color); else k.copy(light).lerp(dark, .25 + m * .5);
      k.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
  };
  add(new THREE.SphereGeometry(1, 20, 14), [0, 0, 0], [.056, .045, .066]);
  add(new THREE.CylinderGeometry(.036, .044, .17, 18, 4), [0, .008, .105], [1, 1, .85], null, [Math.PI / 2, 0, 0]);
  add(new THREE.SphereGeometry(1, 18, 12), [0, .008, .19], [.044, .0374, .02]);
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) / 1.5, x = u * .04, z = -.056 + u * u * .014;
    add(new THREE.SphereGeometry(1, 12, 10), [x, -.012, z], [.0185, .021, .03]);
    add(new THREE.ConeGeometry(.0065, .034, 7), [x * 1.08, -.019, z - .037], [1, 1, 1], claw, [-Math.PI / 2 - .5, 0, 0]);
  }
  return mergeGeometries(parts);
}

const _fwd = V(), _up = V(), _x = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _turn = new THREE.Quaternion();

export class Paws {
  constructor(scene) {
    const geo = pawGeometry(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.meshes = [0, 1].map(() => { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); return m; });
  }
  hide() { for (const m of this.meshes) m.visible = false; }

  update(dt, loco, input) {
    _turn.setFromAxisAngle(UP, loco.yaw);
    this.meshes.forEach((m, i) => {
      const h = loco.hands[i], inp = input.hands[i], first = !m.visible;
      m.visible = inp.tracked; if (!inp.tracked) return;
      m.position.copy(h.pos); m.scale.setScalar(loco.scale);
      // Palms face inward when held out, like your own hands, and flatten onto whatever they touch.
      _q.copy(_turn).multiply(inp.aim);
      _fwd.set(0, 0, -1).applyQuaternion(_q);
      if (h.touch) _up.copy(h.normal); else _up.set(i ? .8 : -.8, .6, 0).applyQuaternion(_q);
      // Reaching straight at a wall, the claws point up it and the forearm still comes from you.
      const into = clamp(-_fwd.dot(_up), 0, .4);
      _fwd.addScaledVector(_x.set(0, 1, 0).applyQuaternion(_q), into).addScaledVector(_up, -_fwd.dot(_up));
      _fwd.normalize().multiplyScalar(Math.sqrt(1 - into * into)).addScaledVector(_up, -into);
      _up.addScaledVector(_fwd, -_up.dot(_fwd)).normalize(); _x.crossVectors(_up, _fwd.negate()).normalize(); _up.crossVectors(_fwd, _x);
      _q.setFromRotationMatrix(_m.makeBasis(_x, _up, _fwd));
      m.quaternion.slerp(_q, first ? 1 : 1 - Math.exp(-30 * dt));
    });
  }
}
