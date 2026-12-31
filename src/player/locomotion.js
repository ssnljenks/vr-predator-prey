import { V, UP } from '../core/math.js';
import { solidDist } from '../world/collision.js';

/**
 * Arm movement: push off anything with your hands, hold climbable things with grip.
 *
 * This knows nothing about WebXR, rendering or sound. It takes one plain input per
 * frame and reports what happened through `onEvent`, so it can be tested on its own,
 * driven by an AI, or replayed from network data later.
 *
 * input = {
 *   head:  Vector3                                  head position in play space
 *   hands: [{ tracked, pos: Vector3, grip: 0..1 }]  left, right, also in play space
 *   turn:  -1..1                                    snap turn stick
 * }
 *
 * Events: contact {hand, speed, pos}, grab {hand, pos}, release {hand}, launch {speed}, land {speed}
 */
const newHand = index => ({
  index,
  pos: V(),            // where the hand is seen, never inside a solid
  anchor: V(),         // the spot it is planted on
  normal: V(0, 1, 0),  // direction out of the surface it last touched
  touch: false,        // planted on something
  hold: null,          // the climbable solid it is gripping
  free: 0,             // time left ignoring collisions after letting go
  ignore: null,        // the solid just let go of, ignored until the hand is clear of it
  ready: false,        // false = position unknown, so start again from the head
  settle: false,       // started inside something and is being eased out
  grip: false,
});

const _w = V(), _real = V(), _want = V(), _fix = V(), _free = V(), _step = V(), _n = V(), _c = V();

export class Locomotion {
  constructor(world, tune, onEvent = () => {}) {
    this.world = world;
    this.tune = tune;
    this.onEvent = onEvent;
    this.pos = V();          // where the play space origin is in the world
    this.yaw = 0;
    this.scale = 1;          // animal size
    this.power = 1;          // launch multiplier
    this.topSpeed = tune.move.maxSpeed;
    this.vel = V();
    this.grounded = false;
    this.headLocal = V();
    this.head = V();
    this.hands = [newHand(0), newHand(1)];
    this.history = [];
    this.turnReady = true;
  }

  toWorld(local, out) { return out.copy(local).multiplyScalar(this.scale).applyAxisAngle(UP, this.yaw).add(this.pos); }
  _updateHead() { return this.toWorld(this.headLocal, this.head); }

  /** Forget where the hands were, for teleports and turns. */
  resetHands() {
    for (const h of this.hands) { h.ready = h.touch = h.settle = false; h.hold = h.ignore = null; h.free = 0; }
    this.history.length = 0;
  }

  /** Become an animal: its size, strength and speed. No argument means a plain full-size body. */
  become(animal) {
    this.scale = animal?.scale ?? 1; this.power = animal?.power ?? 1; this.topSpeed = animal?.topSpeed ?? this.tune.move.maxSpeed;
    this.resetHands(); this._updateHead();
  }

  /** A sudden burst, for dashes and lunges. Hands come free so they don't stop it. */
  burst(v) {
    this.vel.copy(v); this.history.length = 0; this.grounded = false;
    for (const h of this.hands) { h.touch = h.settle = false; h.hold = null; h.free = .25; }
  }

  /** Put the player's head above a point on the ground. */
  placeAt(x, y, z, yaw = this.yaw) {
    this.yaw = yaw; this.vel.set(0, 0, 0); this._updateHead();
    this.pos.x += x - this.head.x; this.pos.z += z - this.head.z;
    this.pos.y += y + this.tune.body.spawnHeight * this.scale - this.head.y;
    this.resetHands(); this._updateHead();
  }

  step(dt, input) {
    const { move } = this.tune, S = this.scale;
    this.trackHead(input.head);
    this._snapTurn(input.turn || 0);

    this.vel.y -= move.gravity * dt;
    _free.copy(this.vel).multiplyScalar(dt);            // how the body moves if no hand is planted
    const was = this.hands.some(h => h.touch);

    let count = 0; _fix.set(0, 0, 0);
    this.hands.forEach((h, i) => {
      if (!this._hand(h, input.hands[i], dt)) return;
      _w.copy(h.anchor).sub(this.toWorld(input.hands[i].pos, _real));
      if (h.settle) { if (_w.length() < .02 * S) h.settle = false; _w.clampLength(0, this.tune.hand.settleSpeed * S * dt); }
      _fix.add(_w); count++;
    });

    _step.copy(_free);
    if (count) _step.copy(_fix.divideScalar(count)).clampLength(0, move.pushMax * S * dt);

    if (count) this.vel.set(0, 0, 0);
    else if (was) this._launch();
    this.history.push({ v: _step.clone().divideScalar(dt), t: dt });
    let total = this.history.reduce((s, x) => s + x.t, 0);
    while (this.history.length > 1 && total - this.history[0].t >= move.launchWindow - 1e-6) total -= this.history.shift().t;

    this.moveBody(_step, dt);

    // The body may not have moved the way the free hand expected (the other hand pushed,
    // or a wall stopped us), so check the path the hand really took.
    this.hands.forEach((h, i) => {
      if (!input.hands[i].tracked) return;
      if (h.touch) { h.pos.copy(h.anchor); return; }
      this.toWorld(input.hands[i].pos, _real);
      if (h.free <= 0 && this._sweep(h, h.pos, _real)) { this._contact(h, h.pos.distanceTo(_real) / dt); h.pos.copy(h.anchor); }
      else h.pos.copy(_real);
    });
  }

  trackHead(head) {
    const jump = _w.copy(head).sub(this.headLocal).length() > this.tune.body.recenterJump;
    if (jump) this._updateHead();                       // recentred or put back on: stay where we were
    this.headLocal.copy(head);
    if (jump) { this.pos.add(_w.copy(this.head).sub(this.toWorld(head, _c))); this.resetHands(); }
    this._updateHead();
  }

  /** Free flight for ghosts: no gravity, no walls. */
  fly(input, move) { this.trackHead(input.head); this._snapTurn(input.turn || 0); this.pos.add(move); this.vel.set(0, 0, 0); this._updateHead(); }

  _snapTurn(x) {
    const { turn } = this.tune;
    if (Math.abs(x) < turn.off) this.turnReady = true;
    if (Math.abs(x) <= turn.on || !this.turnReady) return;
    this.turnReady = false;
    const a = -Math.sign(x) * turn.angle, held = this.hands.filter(h => h.hold);
    // Turn around the head, or around what you're holding so you keep your grip.
    const pivot = _c.copy(this.head);
    if (held.length) { pivot.set(0, 0, 0); held.forEach(h => pivot.add(h.anchor)); pivot.divideScalar(held.length); }
    this.pos.sub(pivot).applyAxisAngle(UP, a).add(pivot);
    this.yaw += a; this.vel.applyAxisAngle(UP, a);
    for (const e of this.history) e.v.applyAxisAngle(UP, a);
    for (const h of this.hands) if (!h.hold) { h.ready = h.touch = false; }
    this._updateHead();
  }

  /** Works out what one hand is doing this frame. Returns true if it is planted. */
  _hand(h, inp, dt) {
    const T = this.tune.hand, S = this.scale, R = T.radius * S;
    if (!inp.tracked) { h.ready = h.touch = h.settle = h.grip = false; h.hold = h.ignore = null; h.free = 0; return false; }
    this.toWorld(inp.pos, _real);
    _want.copy(_real).add(_free);
    h.grip = inp.grip > (h.grip ? T.gripOff : T.gripOn);

    if (h.hold && !h.grip) {
      h.ignore = h.hold; h.hold = null; h.touch = false; h.free = T.letGoTime;
      this.onEvent({ type: 'release', hand: h.index });
    } else if (h.free > 0 && (h.free -= dt) <= 0) h.ready = false;
    if (h.ignore && h.free <= 0 && solidDist(h.ignore, _want) > R * 1.1) h.ignore = null;

    // Lost or stretched too far: reach out again from the head, so a hand can never
    // turn up on the far side of a wall.
    let fresh = false;
    if (!h.ready || (h.free <= 0 && h.pos.distanceTo(_real) > T.maxReach * S)) {
      h.touch = h.settle = false; h.hold = null; h.ready = fresh = true; h.pos.copy(this.head);
    }

    if (!h.hold) {
      const before = h.touch;
      h.touch = h.free <= 0 && this._sweep(h, h.pos, _want);
      const at = h.touch ? h.anchor : _want;
      if (fresh && h.touch) h.settle = h.anchor.distanceTo(_want) > .04 * S;
      const solid = h.grip && this.world.climbable(at, R + T.grabRange * S);
      if (solid) {
        h.hold = solid; h.touch = true; h.ignore = null; h.free = 0; h.anchor.copy(at);
        this.world.normal(at, h.normal);
        this.onEvent({ type: 'grab', hand: h.index, pos: h.anchor });
      } else if (h.touch && !before) this._contact(h, fresh ? 0 : h.pos.distanceTo(_want) / dt);
    }
    return h.touch;
  }

  /** Move a hand from one place to another, stopping at the first surface. */
  _sweep(h, from, to) {
    const T = this.tune.hand, R = T.radius * this.scale - 1e-4, W = this.world;
    if (h.touch && W.dist(to, h.ignore) < R) { h.anchor.copy(h.pos); return true; }   // planted hands stay planted
    const k = Math.max(1, Math.ceil(from.distanceTo(to) / (T.sweepStep * this.scale)));
    for (let i = 1; i <= k; i++) {
      _c.lerpVectors(from, to, i / k);
      const d = W.dist(_c, h.ignore);
      if (d < R) { W.normal(_c, h.normal, h.ignore); h.anchor.copy(_c).addScaledVector(h.normal, R + 1e-4 - d); return true; }
    }
    return false;
  }

  _contact(h, speed) { h.touch = true; this.onEvent({ type: 'contact', hand: h.index, speed, pos: h.anchor }); }

  _launch() {
    const { move } = this.tune, k = this.power;
    const total = this.history.reduce((s, x) => s + x.t, 0);
    if (!total) return;
    _w.set(0, 0, 0);
    for (const x of this.history) _w.addScaledVector(x.v, x.t / total);
    if (_w.length() < move.launchMin) return;
    this.vel.copy(_w).multiplyScalar(move.launch * k).clampLength(0, this.topSpeed);
    this.onEvent({ type: 'launch', speed: this.vel.length() });
  }

  /** Move the body, in small enough pieces that it can't skip through a wall. */
  moveBody(step, dt) {
    const b = this.tune.body, S = this.scale, k = Math.max(1, Math.ceil(step.length() / (.1 * S)));
    const wasGrounded = this.grounded, fall = -this.vel.y;
    this.grounded = false;
    for (let i = 0; i < k; i++) {
      this.pos.addScaledVector(step, 1 / k);
      for (let it = 0; it < 3; it++) for (const [drop, r] of [[0, b.headRadius], [b.chestDrop, b.chestRadius]]) {
        _c.copy(this._updateHead()); _c.y -= drop * S;
        const d = this.world.dist(_c);
        if (d >= r * S) continue;
        this.world.normal(_c, _n);
        this.pos.addScaledVector(_n, r * S - d);
        const v = this.vel.dot(_n); if (v < 0) this.vel.addScaledVector(_n, -v);
        if (_n.y > .6) this.grounded = true;
      }
    }
    if (this.grounded) {
      const f = Math.exp(-this.tune.move.groundFriction * dt); this.vel.x *= f; this.vel.z *= f;
      if (!wasGrounded && fall > 1.5) this.onEvent({ type: 'land', speed: fall, pos: this.head });
    }
    this._updateHead();
  }
}
