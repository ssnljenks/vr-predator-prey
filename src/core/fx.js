import * as THREE from 'three';
import { V } from './math.js';
import { TUNE } from '../tuning.js';
import { Footprints } from './footprints.js';

const N = 90;

/** Small shared effects: the burst when someone is caught, and the footprints a wolf can follow. */
export class Effects {
  constructor(scene) {
    const make = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; };
    this.bits = make(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x6d1216, emissive: 0x160203, flatShading: true }), N);
    this.list = []; this.m = new THREE.Matrix4(); this.bits.visible = false; this.prints = new Footprints(scene);
  }
  burst(at) {
    for (let i = 0; i < 30 * TUNE.gore; i++) this.list.push({ p: at.clone(), v: V(Math.random() - .5, Math.random() * 1.1, Math.random() - .5).multiplyScalar(4.5), s: .012 + Math.random() * .035, t: 2.5 });
    this.list.splice(0, this.list.length - N);
  }
  update(dt, round, showPrints) {
    this.list = this.list.filter(b => (b.t -= dt) > 0); this.bits.visible = this.list.length > 0; this.bits.count = this.list.length;
    this.list.forEach((b, i) => {
      if (b.p.y > b.s) { b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); } else b.p.y = b.s;
      this.bits.setMatrixAt(i, this.m.makeScale(b.s, b.s, b.s).setPosition(b.p));
    });
    this.bits.instanceMatrix.needsUpdate = true;
    this.prints.update(showPrints ? round.tracks : null, round?.clock);
  }
}
