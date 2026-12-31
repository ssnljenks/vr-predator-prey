import * as THREE from 'three';
import { V, UP } from '../core/math.js';
import { pieceModels, stumpModel, gutsModel } from './models.js';

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V(), _p = V(), _d = V(), _a = V(), _b = V();

/** Draws bodies and torn parts. One draw call for each kind of part, however many there are. */
export class Remains {
  constructor(species, max, scene) {
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const make = (geo, mat, n) => { const i = new THREE.InstancedMesh(geo, mat, n); i.frustumCulled = false; i.count = 0; scene.add(i); return i; };
    this.parts = Object.fromEntries(Object.entries(pieceModels(species)).map(([k, g]) => [k, make(g, solid, k === 'arm' || k === 'leg' ? max * 2 : max)]));
    this.stumps = make(stumpModel(), solid, max * 14); this.guts = make(gutsModel(), solid, max * 2);
    this.strands = make(new THREE.CylinderGeometry(.5, .5, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x8e2427, flatShading: true }), 12);
    this.all = [...Object.values(this.parts), this.stumps, this.guts, this.strands];
  }

  update(bodies) {
    for (const m of this.all) m.count = 0;
    const put = (mesh, matrix) => { if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, matrix); };
    for (const g of bodies.groups) {
      for (const p of g.parts) {
        put(this.parts[p.shape], _m.compose(p.x, p.q, _s.setScalar(p.scale)));
        for (const s of p.stumps) {
          _q.copy(p.q).multiply(_q2.setFromUnitVectors(UP, s.out)); bodies.point(p, s.at, _p);
          put(this.stumps, _m.compose(_p, _q, _s.setScalar(s.r)));
          if (s.kind === 'waist') put(this.guts, _m.compose(_p, _q, _s.setScalar(s.r * .95)));
        }
      }
      // Skin and sinew stretching across a joint that's about to go.
      const j = g.weak; if (!j || j.gap < .012) continue;
      bodies.point(j.a, j.la, _a); bodies.point(j.b, j.lb, _b); _d.copy(_b).sub(_a); const len = _d.length(); _q.setFromUnitVectors(UP, _d.divideScalar(len));
      const thick = j.r * Math.max(.16, .75 - len / (j.r * 9));
      for (let i = 0; i < 3; i++) { _p.set(Math.sin(i * 2.1), 0, Math.cos(i * 2.1)).multiplyScalar(j.r * .5).applyQuaternion(_q).add(_a); put(this.strands, _m.compose(_p, _q, _s.set(thick, len, thick))); }
    }
    for (const m of this.all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
