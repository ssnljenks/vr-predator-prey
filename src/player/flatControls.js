import { V, UP, clamp } from '../core/math.js';
import { TUNE } from '../tuning.js';

const _w = V();

/**
 * On-screen preview for phone and desktop: walk and look, using the same body,
 * collision and climbing surfaces as VR. Only the arms are missing.
 */
export class FlatControls {
  constructor(canvas, loco, sfx) {
    Object.assign(this, { loco, sfx, active: false, yaw: 0, pitch: 0, keys: {}, stick: { x: 0, y: 0 }, jump: false, free: 0, clinging: false });
    const ptr = new Map(), k = this.keys;
    addEventListener('keydown', e => { if (!this.active) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.jump = true; } k[e.code] = true; });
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

  step(dt) {
    const { loco, keys: k } = this, F = TUNE.flat, v = loco.vel;
    loco.trackHead(_w.set(0, 0, 0));
    const mx = clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick.x, -1, 1);
    const mz = clamp((k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.stick.y, -1, 1);
    this.free -= dt;
    // Grab climbable things you walk into; forward climbs, back lowers, jump lets go.
    const s = this.free <= 0 && loco.world.climbable(loco.head, F.climbRange);
    const cling = this.clinging = !!s && (mz < -.2 || !loco.grounded);
    const bar = s && s.type === 'capsule' && Math.abs(s.axis.y) < .5;
    _w.set(mx, 0, mz).clampLength(0, 1).applyAxisAngle(UP, this.yaw).multiplyScalar(cling && !bar ? 1 : F.speed * (k.ShiftLeft ? F.slow : 1));
    if (cling) {
      v.set(_w.x * (bar ? .5 : 1), bar && this.pitch < .3 ? 0 : -mz * F.climbSpeed, _w.z * (bar ? .5 : 1));
    } else {
      v.y -= TUNE.move.gravity * dt;
      const a = Math.min(1, dt * (loco.grounded ? 12 : 4)); v.x += (_w.x - v.x) * a; v.z += (_w.z - v.z) * a;
    }
    if (this.jump && (loco.grounded || cling)) { v.y = F.jump; if (cling) this.free = F.letGoTime; this.sfx.contact(3); }
    this.jump = false;
    loco.moveBody(_w.copy(v).multiplyScalar(dt), dt);
  }

  applyTo(rig, camera) {
    rig.position.copy(this.loco.pos); rig.rotation.y = 0; rig.scale.setScalar(this.loco.scale);
    camera.position.set(0, 0, 0); camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
