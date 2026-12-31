import * as THREE from 'three';
import { V, UP } from '../core/math.js';
import { TUNE } from '../tuning.js';
import { PARTS, JOINTS } from './anatomy.js';

const _a = V(), _b = V(), _d = V(), _n = V(), _p = V(), _w = V(), _t = V(), _c = V();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const RATE = 1 / 240;

/**
 * Caught prey: floppy bodies that can be grabbed, stretched, torn apart and thrown.
 *
 * Every part is a rigid lump joined to its neighbours. Each step the lumps fall, then the
 * joints, hands and solid ground pull them back into place. No rendering in here.
 *
 * Events: tear {kind, pos, dir, hands}, strain {amount, pos, hands}, drip {pos},
 *         thud {speed, pos}, kick {pos, hand}
 */
export class Bodies {
  constructor(world, onEvent = () => {}, rng = Math.random) { Object.assign(this, { world, emit: onEvent, rng, groups: [], holds: [null, null] }); }
  clear() { this.groups = []; this.holds = [null, null]; }
  get parts() { return this.groups.flatMap(g => g.parts); }

  /** Turn a caught player into a body, in the pose they were in. */
  add(player, push = null) {
    const S = player.scale, yaw = new THREE.Quaternion().setFromAxisAngle(UP, player.yaw), group = { parts: [], joints: [], life: TUNE.rip.struggle, still: 0, calm: 0, kick: 0 };
    const place = (v, out) => out.set(...v).multiplyScalar(S).applyQuaternion(yaw).add(player.head), byName = {};
    for (const [name, P] of Object.entries(PARTS)) {
      const part = byName[name] = { name, shape: P.shape || name, thin: !!P.thin, scale: S, group, x: place(P.at, V()), q: yaw.clone(), v: V(), w: V(), x0: V(), q0: yaw.clone(),
        im: 1 / P.mass, ii: 1 / (P.mass * (.16 * S) ** 2), balls: P.balls.map(([x, y, z, r]) => ({ at: V(x, y, z).multiplyScalar(S), r: r * S })), stumps: [] };
      if (push) part.v.copy(push);
      group.parts.push(part);
    }
    for (const J of JOINTS) {
      const a = byName[J.a], b = byName[J.b], p = place(J.at, V()), local = o => p.clone().sub(o.x).applyQuaternion(o.q.clone().invert());
      group.joints.push({ kind: J.kind, r: J.r * S, a, b, la: local(a), lb: local(b), gap: 0 });
    }
    // Swing the arms to where the hands were.
    ['armL', 'armR'].forEach((n, i) => {
      const arm = byName[n], j = group.joints.find(j => j.b === arm), root = this.point(j.a, j.la, V()), dir = player.hands[i].clone().sub(root);
      if (dir.lengthSq() < 1e-6) return;
      arm.q.setFromUnitVectors(_d.set(0, -1, 0), dir.normalize()); arm.x.copy(root).sub(_a.copy(j.lb).applyQuaternion(arm.q));
    });
    this.groups.push(group); return group;
  }

  point(part, local, out) { return out.copy(local).applyQuaternion(part.q).add(part.x); }

  /* ---------- Hands ---------- */

  /** The part a hand is reaching for. Parts already held are left for the other hand. */
  nearest(pos, reach) {
    let best = null, bd = Infinity;
    for (const g of this.groups) for (const p of g.parts) {
      if (this.holds.some(h => h?.part === p)) continue;
      for (const b of p.balls) {
        const d = this.point(p, b.at, _a).distanceTo(pos) - b.r; if (d > reach) continue;
        const score = d - (p.thin ? TUNE.rip.thinBias * p.scale : 0); if (score < bd) { bd = score; best = p; }
      }
    }
    return best;
  }

  grab(hand, part, pos, turn = null) {
    let ball = part.balls[0], bd = Infinity;
    for (const b of part.balls) { const d = this.point(part, b.at, _a).distanceTo(pos) - b.r; if (d < bd) { bd = d; ball = b; } }
    // Hold it by its surface, so it comes into your paw instead of hovering beside it.
    const local = _b.copy(pos).sub(part.x).applyQuaternion(_q.copy(part.q).invert()).sub(ball.at).clampLength(0, ball.r * .9).add(ball.at).clone();
    this.holds[hand] = { part, local, pos: pos.clone(), from: pos.clone(), trail: [], turn: turn && turn.clone().invert().multiply(part.q), now: turn?.clone() || null };
    part.group.still = 0; this._aim(part.group);
  }

  /** Follow the hand each frame. Call before `step`. */
  move(hand, pos, dt, turn = null) {
    const h = this.holds[hand]; if (!h) return;
    h.from.copy(h.pos); h.jump = h.pos.distanceTo(pos) > .45 ? pos.clone().sub(h.pos) : null; h.pos.copy(pos);
    if (turn && h.now) h.now.copy(turn);
    if (h.jump) { h.trail.length = 0; h.from.copy(pos); return; }        // snap turns and teleports carry the body along
    h.trail.push({ d: _a.copy(h.pos).sub(h.from).clone(), t: dt }); let t = h.trail.reduce((s, x) => s + x.t, 0);
    while (h.trail.length > 1 && t - h.trail[0].t > .08) t -= h.trail.shift().t;
  }

  /** Let go, throwing whatever was held at the speed the hand was moving, or at `speed`. */
  release(hand, speed = null) {
    const h = this.holds[hand]; if (!h) return;
    this.holds[hand] = null; const g = h.part.group; g.still = 0; this._aim(g);
    if (this.holds.some(o => o && o.part.group === g)) return;           // still in the other hand
    const v = V(); if (speed) v.copy(speed); else { let t = 0; for (const e of h.trail) { v.add(e.d); t += e.t; } if (t) v.multiplyScalar(TUNE.rip.throwBoost / t); }
    v.clampLength(0, TUNE.rip.throwMax); for (const p of g.parts) { p.v.copy(v); p.w.multiplyScalar(.5); }
  }

  /** The joint that gives when both hands pull: the weakest one between them. */
  _aim(g) {
    g.weak = null; const [l, r] = this.holds; if (!l || !r || l.part.group !== g || r.part.group !== g) return;
    const from = new Map([[l.part, null]]), queue = [l.part];
    for (const p of queue) for (const j of g.joints) { const o = j.a === p ? j.b : j.b === p ? j.a : null; if (o && !from.has(o)) { from.set(o, { j, p }); queue.push(o); } }
    const size = j => TUNE.rip[j.kind]; let ties = [];
    for (let s = from.get(r.part); s; s = from.get(s.p)) { if (!ties.length || size(s.j) < size(ties[0])) ties = [s.j]; else if (size(s.j) === size(ties[0])) ties.push(s.j); }
    g.weak = ties[Math.floor(this.rng() * ties.length)] || null;
  }

  /* ---------- Tearing ---------- */

  tear(j) {
    const g = j.a.group, pos = this.point(j.a, j.la, V()).lerp(this.point(j.b, j.lb, _b), .5), dir = _d.copy(j.b.x).sub(j.a.x).normalize().clone();
    const hands = this.holds.map((h, i) => h && h.part.group === g ? i : -1).filter(i => i >= 0);
    g.joints.splice(g.joints.indexOf(j), 1); g.weak = null; g.still = 0;
    for (const [p, l, k] of [[j.a, j.la, 1], [j.b, j.lb, -1]]) p.stumps.push({ at: l.clone(), out: dir.clone().multiplyScalar(k).applyQuaternion(_q.copy(p.q).invert()), r: j.r, kind: j.kind, wet: TUNE.rip.drip, next: 0 });
    // Everything still joined to the b side becomes its own body.
    const loose = new Set([j.b]); for (const p of loose) for (const o of g.joints) { if (o.a === p) loose.add(o.b); if (o.b === p) loose.add(o.a); }
    const n = { parts: [...loose], joints: g.joints.filter(o => loose.has(o.a)), life: 0, still: 0, calm: 0, kick: 0, weak: null };
    g.parts = g.parts.filter(p => !loose.has(p)); g.joints = g.joints.filter(o => !loose.has(o.a)); for (const p of n.parts) p.group = n;
    if (j.kind === 'neck' || j.kind === 'waist') g.life = 0; else g.life = Math.min(g.life, 1.5);
    this.groups.push(n); this._aim(g); this._aim(n);
    this.emit({ type: 'tear', kind: j.kind, pos, dir, hands, scale: j.a.scale }); return n;
  }

  /* ---------- Physics ---------- */

  step(dt) {
    const T = TUNE.rip, ease = TUNE.goreLevels[TUNE.gore]?.ease || 1;
    for (const g of [...this.groups]) {
      const held = this.holds.map((h, i) => h && h.part.group === g ? i : -1).filter(i => i >= 0);
      const jumps = held.map(i => this.holds[i].jump).filter(Boolean);
      if (jumps.length) { _a.set(0, 0, 0); jumps.forEach(j => _a.add(j)); _a.divideScalar(jumps.length); for (const p of g.parts) { p.x.add(_a); p.v.set(0, 0, 0); } g.calm = .25; held.forEach(i => { this.holds[i].jump = null; }); }
      g.life -= dt; g.calm -= dt;
      if (held.length) g.still = 0;
      if (g.still < .5) {
        if (g.life > 0) this._struggle(g, dt, held);
        const k = Math.max(1, Math.ceil(dt / RATE - .01)); for (let i = 0; i < k; i++) this._sub(g, dt / k, held, (i + 1) / k);
        this._tidy(g, held);
        let fastest = 0; for (const p of g.parts) fastest = Math.max(fastest, p.v.length(), p.w.length() * .1);
        g.still = fastest < .12 && g.life <= 0 ? g.still + dt : 0;
        if (g.still >= .5) for (const p of g.parts) { p.v.set(0, 0, 0); p.w.set(0, 0, 0); }
      }
      if (g.weak && g.calm <= 0) {
        const amount = g.weak.gap / (T[g.weak.kind] * ease);
        if (amount > .12) this.emit({ type: 'strain', amount: Math.min(1, amount), pos: this.point(g.weak.a, g.weak.la, V()), hands: held });
        if (amount >= 1) this.tear(g.weak);
      }
      for (const p of g.parts) for (const s of p.stumps) {
        s.wet -= dt; s.next -= dt; if (s.wet <= 0 || s.next > 0 || g.still >= .5) continue;
        s.next = .05 + .35 * (1 - s.wet / T.drip); this.emit({ type: 'drip', pos: this.point(p, s.at, V()) });
      }
    }
  }

  _struggle(g, dt, held) {
    g.kick -= dt; if (g.kick > 0) return; g.kick = .07 + this.rng() * .16;
    const r = () => this.rng() * 2 - 1, p = g.parts[Math.floor(this.rng() * g.parts.length)], k = held.length ? 1 : .55;
    p.v.add(_a.set(r(), r() * .8 + .3, r()).multiplyScalar(1.9 * k)); p.w.add(_a.set(r(), r(), r()).multiplyScalar(13 * k));
    this.emit({ type: 'kick', pos: p.x.clone(), hand: held.length ? held[0] : -1 });
  }

  /** Shift and turn a part so the point `at` moves by `d`. `share` is how much of it this part takes. */
  _nudge(p, at, d, share) {
    p.x.addScaledVector(d, share * p.im); _w.copy(at).sub(p.x).cross(d).multiplyScalar(share * p.ii); this._spin(p, _w);
  }
  _spin(p, w) {
    const a = w.length(); if (a < 1e-7) return;
    p.q.premultiply(_q.setFromAxisAngle(_n.copy(w).divideScalar(a), Math.min(a, .5))).normalize();
  }
  _give(p, at, n) { return p.im + _t.copy(at).sub(p.x).cross(n).lengthSq() * p.ii; }

  _sub(g, h, held, along) {
    for (const p of g.parts) {
      p.x0.copy(p.x); p.q0.copy(p.q); p.v.y -= TUNE.move.gravity * h; p.v.multiplyScalar(1 - .4 * h); p.w.multiplyScalar(1 - 3 * h);
      p.x.addScaledVector(p.v, h); this._spin(p, _w.copy(p.w).multiplyScalar(h));
    }
    for (let it = 0; it < 3; it++) {
      for (const j of g.joints) {
        const pa = this.point(j.a, j.la, _a).clone(), pb = this.point(j.b, j.lb, _b).clone(), d = pb.clone().sub(pa), len = d.length(); j.gap = len;
        if (len > 1e-6) {
          const n = d.clone().divideScalar(len), w = (this._give(j.a, pa, n) + this._give(j.b, pb, n)), k = (j === g.weak && g.calm <= 0 ? .04 : 1) / w;
          this._nudge(j.a, pa, d, k); this._nudge(j.b, pb, d, -k);
        }
        // Stiff enough to hold a shape, loose enough to flop.
        _r.copy(j.a.q).multiply(_q.copy(j.b.q).invert()); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w);
        const s = j.kind === 'waist' ? .05 : j.kind === 'neck' ? .02 : .004, t = j.a.ii + j.b.ii; _w.set(_r.x, _r.y, _r.z).multiplyScalar(2 * s);
        const wa = _w.clone().multiplyScalar(-j.a.ii / t), wb = _w.clone().multiplyScalar(j.b.ii / t); this._spin(j.a, wa); this._spin(j.b, wb);
      }
      for (const p of g.parts) for (const b of p.balls) {
        this.point(p, b.at, _c); const d = this.world.dist(_c); if (d >= b.r) continue;
        const at = _c.clone(), out = this.world.normal(at, V()), push = b.r - d; at.addScaledVector(out, -b.r);
        this._nudge(p, at, out.clone().multiplyScalar(push), 1 / this._give(p, at, out));
        // Grip the ground: undo most of the sideways slide since the last step.
        _d.copy(p.x).sub(p.x0); _d.addScaledVector(out, -_d.dot(out)); p.x.addScaledVector(_d, -.35);
        if (it === 0) { const v = -p.v.dot(out); if (v > 1.6 && !(p.quiet > 0)) { p.quiet = .2; this.emit({ type: 'thud', speed: v, pos: p.x.clone(), wet: p.stumps.length > 0 }); } }
      }
      for (const i of held) {                                             // hands win every argument
        const H = this.holds[i], p = H.part, at = this.point(p, H.local, _a).clone(), d = _p.lerpVectors(H.from, H.pos, along).clone().sub(at), len = d.length();
        if (len > 1e-6) this._nudge(p, at, d, 1 / this._give(p, at, _n.copy(d).divideScalar(len)));
        if (H.turn && H.now) p.q.slerp(_r.copy(H.now).multiply(H.turn), .06);
      }
    }
    for (const p of g.parts) {
      p.quiet = (p.quiet || 0) - h; p.v.copy(p.x).sub(p.x0).divideScalar(h).clampLength(0, 14);
      _r.copy(p.q).multiply(_q.copy(p.q0).invert()); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w); p.w.set(_r.x, _r.y, _r.z).multiplyScalar(2 / h).clampLength(0, 25);
    }
  }

  /** If a body gets wedged and stretched right out, pull it back together. */
  _tidy(g, held) {
    const S = g.parts[0].scale; if (!g.joints.some(j => j !== g.weak && j.gap > .7 * S)) return;
    const root = held.length ? this.holds[held[0]].part : g.parts[0], done = new Set([root]); root.v.set(0, 0, 0);
    for (const p of done) for (const j of g.joints) {
      const [o, lp, lo] = j.a === p ? [j.b, j.la, j.lb] : j.b === p ? [j.a, j.lb, j.la] : []; if (!o || done.has(o)) continue;
      o.q.copy(p.q); o.x.copy(this.point(p, lp, _a)).sub(_b.copy(lo).applyQuaternion(o.q)); o.v.set(0, 0, 0); o.w.set(0, 0, 0); done.add(o);
    }
  }
}
