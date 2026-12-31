import * as THREE from 'three';
import { V, UP, clamp } from '../core/math.js';
import { TUNE } from '../tuning.js';

const _w = V(), _z = V(), _e = new THREE.Euler();

/**
 * On-screen preview for phone and desktop: walk and look, using the same body,
 * collision and climbing surfaces as VR. The arms are only for show.
 */
export class FlatControls {
  constructor(canvas, loco, sfx) {
    Object.assign(this, { loco, sfx, active: false, yaw: 0, pitch: 0, keys: {}, stick: { x: 0, y: 0 }, jump: false, ability: false, rip: null, burst: 0, free: 0, clinging: false });
    const ptr = new Map(), k = this.keys;
    addEventListener('keydown', e => { if (!this.active) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.jump = true; } if (e.code === 'KeyE' && !e.repeat) this.ability = true; if (!e.repeat) this.rip = { KeyF: 'grab', Digit1: 'leg', Digit2: 'head', Digit3: 'split' }[e.code] || this.rip; k[e.code] = true; });
    addEventListener('keyup', e => { k[e.code] = false; });
    addEventListener('blur', () => { for (const c in k) k[c] = false; });
    canvas.addEventListener('pointerdown', e => {
      ptr.set(e.pointerId, { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, stick: e.pointerType === 'touch' && e.clientX < innerWidth * .45 });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    });
    canvas.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;
      if (p.stick) { this.stick.x = clamp((e.clientX - p.sx) / 50, -1, 1); this.stick.y = clamp((e.clientY - p.sy) / 50, -1, 1); }
      else { this.yaw -= (e.clientX - p.x) * .005; this.pitch = clamp(this.pitch - (e.clientY - p.y) * .005, -1.4, 1.4); }
      p.x = e.clientX; p.y = e.clientY;
    });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (ptr.get(e.pointerId)?.stick) this.stick.x = this.stick.y = 0; ptr.delete(e.pointerId); });
  }

  _wish() {
    const k = this.keys;
    return _w.set(clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick.x, -1, 1), 0,
      clamp((k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.stick.y, -1, 1));
  }
  /** The direction you're looking. */
  dir(out) { return out.set(0, 0, -1).applyEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ')); }

  /** `speeds` is an animal's { speed, jump }. */
  step(dt, speeds = { speed: 4.4, jump: 5.4 }) {
    const { loco } = this, F = TUNE.flat, v = loco.vel, S = loco.scale;
    loco.trackHead(_w.set(0, 0, 0));
    const { x: mx, z: mz } = this._wish();
    this.free -= dt; this.burst -= dt;
    // Grab climbable things you walk into; forward climbs, back lowers, jump lets go.
    const s = this.free <= 0 && this.burst <= 0 && loco.world.climbable(loco.head, F.climbRange * Math.max(.6, S));
    const cling = this.clinging = !!s && (mz < -.2 || !loco.grounded);
    const bar = s && s.type === 'capsule' && Math.abs(s.axis.y) < .5;
    _w.set(mx, 0, mz).clampLength(0, 1).applyAxisAngle(UP, this.yaw).multiplyScalar(cling && !bar ? 1 : speeds.speed * (this.keys.ShiftLeft ? F.slow : 1));
    if (cling) {
      v.set(_w.x * (bar ? .5 : 1), bar && this.pitch < .3 ? 0 : -mz * F.climbSpeed, _w.z * (bar ? .5 : 1));
    } else {
      v.y -= TUNE.move.gravity * dt;
      const a = this.burst > 0 ? 0 : Math.min(1, dt * (loco.grounded ? 12 : 4)); v.x += (_w.x - v.x) * a; v.z += (_w.z - v.z) * a;
    }
    if (this.jump && (loco.grounded || cling)) { v.y = speeds.jump; if (cling) this.free = F.letGoTime; this.sfx.contact(3); }
    this.jump = false;
    loco.moveBody(_w.copy(v).multiplyScalar(dt), dt);
  }

  flyStep(dt, speed) {
    this.loco.fly({ head: _z.set(0, 0, 0) }, this._wish().clampLength(0, 1).applyEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ')).multiplyScalar(speed * dt));
    if (this.keys.Space) this.loco.pos.y += speed * .6 * dt;
    this.jump = false;
  }

  applyTo(rig, camera) {
    rig.position.copy(this.loco.pos); rig.rotation.y = 0; rig.scale.setScalar(this.loco.scale);
    camera.position.set(0, 0, 0); camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
