import { V, UP } from '../core/math.js';
import { TUNE } from '../tuning.js';

/**
 * Ripping without a headset: buttons move a pair of pretend hands through the same grab,
 * pull and tear that VR uses.
 */
export class ScreenRip {
  constructor(bodies) { this.bodies = bodies; this.hands = [V(), V()]; this.reset(); }
  reset() { this.pull = null; this.carry = 0; this.side = V(1, 0, 0); this.front = V(0, 0, -1); this.up = V(0, 1, 0); this.head = V(); this.S = 1; }
  get holding() { return !!this.bodies.holds[0]; }

  /** Pick up the nearest body in front, or throw what you're holding. */
  grab() {
    const b = this.bodies;
    if (this.holding || b.holds[1]) { const v = this.front.clone().multiplyScalar(6.5).add(V(0, 1.8, 0)); b.release(1, v); b.release(0, v); this.pull = null; return 'throw'; }
    let best = null, bd = TUNE.rip.screenReach * this.S; const at = this.head.clone().addScaledVector(this.front, .5);
    for (const p of b.parts) { const d = p.x.distanceTo(at) + (p.name === 'chest' ? -.2 : 0); if (d < bd) { bd = d; best = p; } }
    if (!best) return null;
    b.grab(0, best, best.x.clone()); this.hands[0].copy(best.x); this.carry = 0; return 'grab';
  }

  /** `what` is 'leg' (any limb or the tail), 'head' or 'split'. Returns false if there's nothing to tear. */
  tear(what) {
    const b = this.bodies; if (!this.holding || this.pull) return false;
    const kinds = { leg: ['hip', 'shoulder', 'tail'], head: ['neck'], split: ['waist'] }[what], g = b.holds[0].part.group;
    const j = kinds.map(k => g.joints.find(j => j.kind === k)).find(Boolean); if (!j) return false;
    b.release(1, V()); const at = this.hands[0].clone(); b.holds[0] = null; b.grab(0, j.a, j.a.x.clone()); this.hands[0].copy(j.a.x);
    b.grab(1, j.b, j.b.x.clone()); this.hands[1].copy(j.b.x); this.pull = { t: 0, from: at }; return true;
  }

  /** Where the hands should be this frame. */
  update(dt, head, dir, scale) {
    this.head.copy(head); this.S = scale; this.front.copy(dir); this.side.crossVectors(dir, UP).normalize(); this.up.crossVectors(this.side, dir).normalize();
    const b = this.bodies; this.carry += dt;
    const spot = (x, y, z) => head.clone().addScaledVector(this.side, x * scale).addScaledVector(this.up, y * scale).addScaledVector(dir, z * scale), ease = 1 - Math.exp(-11 * dt);
    if (this.pull) {
      const t = this.pull.t += dt, out = .1 + Math.max(0, t - .3) * .75;
      this.hands[0].lerp(spot(-out, -.16, .72), ease); this.hands[1].lerp(spot(out, -.16, .72), ease);
      const done = !b.holds[0] || !b.holds[1] || b.holds[0].part.group !== b.holds[1].part.group;
      if (done && !this.pull.done) this.pull.done = t;
      if (this.pull.done && t > this.pull.done + .45) { b.release(1, this.side.clone().multiplyScalar(3).addScaledVector(this.front, 1.5).add(V(0, 1, 0))); this.pull = null; }
      else if (t > 2.5) { b.release(1, V()); this.pull = null; }
    } else if (this.holding) this.hands[0].lerp(spot(-.12, -.2, .7), ease);
    for (let i = 0; i < 2; i++) b.move(i, this.hands[i], dt);
  }
}
