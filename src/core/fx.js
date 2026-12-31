import * as THREE from 'three';
import { V, clamp } from './math.js';
import { TUNE } from '../tuning.js';

const DROPS = 220, SPLATS = 240, CHUNKS = 60, PUFFS = 24, SCENT = 220;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Blood, loose chunks, the bloodless puff, and the wolf's scent trail. */
export class Effects {
  constructor(scene) {
    const make = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); scene.add(m); return m; };
    const red = new THREE.MeshLambertMaterial({ color: 0x74090f, emissive: 0x1c0204, flatShading: true });
    this.drops = make(new THREE.IcosahedronGeometry(1, 0), red, DROPS);
    const shape = new THREE.Shape(), k = 18;                                  // an uneven blot
    for (let i = 0; i <= k; i++) { const a = i % k / k * Math.PI * 2, r = .6 + .4 * Math.abs(Math.sin(a * 2.5 + 1) * Math.cos(a * 3.5)); shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    this.splats = make(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: 0x5a070c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), SPLATS);
    this.chunks = make(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), CHUNKS);
    this.puffs = make(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xa09c92, transparent: true, opacity: .55, flatShading: true }), PUFFS);
    this.scent = make(new THREE.IcosahedronGeometry(.055, 0), new THREE.MeshBasicMaterial({ color: 0x9fd05a, transparent: true, opacity: .7, fog: false }), SCENT);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.n = V(); this.s = V(); this.colors = [0x8a1f22, 0x6d1518, 0xcfc09a].map(c => new THREE.Color(c));
    this.clear(); this.scent.visible = false;
  }
  get level() { return TUNE.goreLevels[TUNE.gore]; }

  clear() {
    this.dropList = Array(DROPS).fill(null); this.chunkList = []; this.puffList = []; this.dropAt = this.splatAt = this.splatCount = 0;
    for (const m of [this.drops, this.splats, this.chunks, this.puffs]) { for (let i = 0; i < m.instanceMatrix.count; i++) m.setMatrixAt(i, HIDE); m.instanceMatrix.needsUpdate = true; m.visible = false; }
  }

  drop(p, v, size) { this.dropList[this.dropAt] = { p: p.clone(), v, s: size, t: 4 }; this.dropAt = (this.dropAt + 1) % DROPS; this.drops.visible = true; }

  /** A splash of blood, mostly along `dir` if given. */
  spray(at, amount, dir = null, force = 3) {
    if (!this.level.blood) return;
    for (let i = 0; i < Math.round(amount * this.level.blood); i++) {
      const v = V(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(.3, 1) * force); if (dir) v.addScaledVector(dir, rnd(.2, 1.1) * force * (Math.random() < .5 ? -1 : 1));
      this.drop(at, v, rnd(.007, .022));
    }
  }
  drip(at) { if (this.level.blood) this.drop(at, V(rnd(-.15, .15), 0, rnd(-.15, .15)), rnd(.008, .015)); }

  /** Loose bits of meat and bone that bounce and stay. */
  chunk(at, dir) {
    for (let i = 0; i < (this.level.chunks || 0); i++) this.chunkList.push({ p: at.clone(), v: V(rnd(-2, 2), rnd(1, 3.5), rnd(-2, 2)).addScaledVector(dir, rnd(-1.5, 1.5)), q: new THREE.Quaternion().random(), s: rnd(.012, .032), c: i % 3, on: true });
    this.chunkList.splice(0, this.chunkList.length - CHUNKS); this.chunkList.forEach((c, i) => this.chunks.setColorAt(i, this.colors[c.c])); if (this.chunks.instanceColor) this.chunks.instanceColor.needsUpdate = true;
  }

  /** What a catch looks like with gore off: a cloud of dust. */
  puff(at) { for (let i = 0; i < 12; i++) this.puffList.push({ p: at.clone(), v: V(rnd(-1, 1), rnd(0, 1.2), rnd(-1, 1)), s: rnd(.05, .12), t: 1 }); this.puffList.splice(0, this.puffList.length - PUFFS); }

  splat(p, normal, size) {
    this.q.setFromUnitVectors(this.s.set(0, 0, 1), normal).multiply(this.q2.setFromAxisAngle(this.s.set(0, 0, 1), rnd(0, 6.3)));
    this.splats.setMatrixAt(this.splatAt, this.m.compose(this.n.copy(p).addScaledVector(normal, rnd(.004, .012)), this.q, this.s.set(size, size * rnd(.6, 1), 1)));
    this.splatAt = (this.splatAt + 1) % SPLATS; this.splatCount++; this.splats.visible = true; this.splats.instanceMatrix.needsUpdate = true;
  }

  update(dt, world, round, showScent) {
    let live = 0; const out = V();
    if (this.drops.visible) {
      this.dropList.forEach((d, i) => {
        if (!d) return; d.v.y -= 9 * dt; d.t -= dt;
        const steps = Math.ceil(d.v.length() * dt / .06) || 1; let hit = false;
        for (let k = 0; k < steps && !hit; k++) { d.p.addScaledVector(d.v, dt / steps); hit = world.dist(d.p) < .015; }
        if (hit) { world.normal(d.p, out); d.p.addScaledVector(out, -world.dist(d.p)); this.splat(d.p, out, d.s * rnd(3, 6.5) * this.level.splat); }
        if (hit || d.t <= 0 || !this.level.blood) { this.dropList[i] = null; this.drops.setMatrixAt(i, HIDE); return; }
        live++; this.drops.setMatrixAt(i, this.m.makeScale(d.s, d.s, d.s).setPosition(d.p));
      });
      this.drops.instanceMatrix.needsUpdate = true; this.drops.visible = live > 0;
    }
    if (this.chunkList.some(c => c.on)) {
      this.chunkList.forEach((c, i) => {
        if (c.on) {
          c.v.y -= 9 * dt; c.p.addScaledVector(c.v, dt); const d = world.dist(c.p);
          if (d < c.s) { world.normal(c.p, out); c.p.addScaledVector(out, c.s - d); const k = c.v.dot(out); if (k < -1.2) this.splat(this.n.copy(c.p).addScaledVector(out, -c.s).clone(), out, c.s * rnd(2, 4)); if (k < 0) c.v.addScaledVector(out, -1.3 * k).multiplyScalar(.55); if (c.v.length() < .3 && out.y > .5) c.on = false; }
        }
        this.chunks.setMatrixAt(i, this.m.compose(c.p, c.q, this.s.set(c.s, c.s * .7, c.s * 1.3)));
      });
      this.chunks.instanceMatrix.needsUpdate = true;
    }
    this.chunks.visible = this.chunkList.length > 0;
    this.puffList = this.puffList.filter(p => (p.t -= dt) > 0); this.puffs.visible = this.puffList.length > 0; this.puffs.count = this.puffList.length;
    this.puffList.forEach((p, i) => { p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 2 * dt); const s = p.s * clamp(p.t * 1.6, 0, 1); this.puffs.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(p.p)); }); this.puffs.instanceMatrix.needsUpdate = true;

    this.scent.visible = !!showScent; if (!showScent) return;
    let n = 0; for (const s of round.scent) {
      if (n >= SCENT || !s.owner.alive) continue; const k = 1 - (round.clock - s.t) / TUNE.scent.lasts;
      this.scent.setMatrixAt(n++, this.m.makeScale(k, k, k).setPosition(s.pos.x, s.pos.y + .06, s.pos.z));
    }
    this.scent.count = n; this.scent.instanceMatrix.needsUpdate = true;
  }
}
