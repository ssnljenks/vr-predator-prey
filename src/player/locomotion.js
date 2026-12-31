import { V, UP } from '../core/math.js';
import { solidDist } from '../world/collision.js';

/**
 * Arm movement: push off anything with your hands, hold climbable things with grip.
 *
 * What a hand does when it touches something:
 *   light touch   the hand slides over the surface and the body doesn't notice
 *   planted       pressed into a wall, or the floor while you're slow: the hand stays put
 *                 and the body moves the opposite way
 *   gliding       pressed into the floor while you're already moving: it holds you up and
 *                 you keep your speed. Pushing backwards adds speed when the hand lifts.
 *                 Pushing forwards brakes.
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
  slide: false,        // touching, but not planted
  press: 0,            // how far the real hand is pushed past the surface
  give: V(),           // where the real hand was, relative to the anchor, when it was planted
  last: V(),           // the controller's last position in play space
  own: V(),            // the hand's own velocity, leaving out the body's
  hold: null,          // the climbable solid it is gripping
  free: 0,             // time left ignoring collisions after letting go
  ignore: null,        // the solid just let go of, ignored until the hand is clear of it
  ready: false,        // false = position unknown, so start again from the head
  settle: false,       // started inside something and is being eased out
  grip: false,
});

const _t = V(), _at = V(), _lift = V(), _d = V();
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
    this.history = [];       // recent body movement, for launching off planted hands
    this.strokes = [];       // recent hand movement while gliding, for adding speed
    this.gliding = false;
    this.turnReady = true;
  }

  toWorld(local, out) { return out.copy(local).multiplyScalar(this.scale).applyAxisAngle(UP, this.yaw).add(this.pos); }
  _updateHead() { return this.toWorld(this.headLocal, this.head); }

  /** Forget where the hands were, for teleports and turns. */
  resetHands() {
    for (const h of this.hands) { h.ready = h.touch = h.slide = h.settle = false; h.hold = h.ignore = null; h.free = 0; }
    this.history.length = this.strokes.length = 0; this.gliding = false;
  }

  /** Become an animal: its size, strength and speed. No argument means a plain full-size body. */
  become(animal) {
    this.scale = animal?.scale ?? 1; this.power = animal?.power ?? 1; this.topSpeed = animal?.topSpeed ?? this.tune.move.maxSpeed;
    this.resetHands(); this._updateHead();
  }

  /** A sudden burst, for dashes and lunges. Hands come free so they don't stop it. */
  burst(v) {
    this.vel.copy(v); this.history.length = this.strokes.length = 0; this.grounded = this.gliding = false;
    for (const h of this.hands) { h.touch = h.slide = h.settle = false; h.hold = null; h.free = .25; }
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

    let count = 0; _fix.set(0, 0, 0); _lift.set(0, 0, 0); _t.set(0, 0, 0); let glides = 0;
    this.hands.forEach((h, i) => {
      if (this._hand(h, input.hands[i], dt)) {
        _w.copy(h.anchor).add(h.give).sub(this.toWorld(input.hands[i].pos, _real));
        if (h.settle) { if (_w.length() < .02 * S) h.settle = false; _w.clampLength(0, this.tune.hand.settleSpeed * S * dt); }
        _fix.add(_w); count++;
      } else if (h.slide && h.press > this.tune.hand.light * S) {
        // Gliding: the hand holds the body up without holding it back.
        _w.copy(h.normal).multiplyScalar(h.press - this.tune.hand.light * S).clampLength(0, (h.settle ? this.tune.hand.settleSpeed : move.pushMax) * S * dt);
        if (_w.lengthSq() > _lift.lengthSq()) _lift.copy(_w); _t.add(h.own); glides++;
      } else h.settle = false;
    });

    if (count) {
      _step.copy(_fix.divideScalar(count));
      const more = _lift.dot(UP) - _step.y; if (glides && more > 0) _step.y += more;
      _step.clampLength(0, move.pushMax * S * dt);
      this.vel.set(0, 0, 0); this.strokes.length = 0; this.gliding = false;
    } else {
      _step.copy(_free).add(_lift);
      if (was) this._launch();
      if (glides) this._glide(_t.divideScalar(-glides), dt); else if (this.gliding) this._kick();
    }
    this._remember(this.history, _step.clone().divideScalar(dt), dt);

    this.moveBody(_step, dt);

    // The body may not have moved the way the free hand expected (the other hand pushed,
    // or a wall stopped us), so check the path the hand really took.
    this.hands.forEach((h, i) => {
      if (!input.hands[i].tracked) return;
      if (h.touch) { h.pos.copy(h.anchor); return; }
      this.toWorld(input.hands[i].pos, _real);
      if (h.free > 0) { h.pos.copy(_real); return; }
      const before = h.slide, speed = h.pos.distanceTo(_real) / dt; h.slide = this._trace(h, h.pos, _real);
      if (h.slide && !before) this._contact(h, speed); h.pos.copy(_at);
    });
  }

  _remember(list, v, t) {
    list.push({ v, t }); let total = list.reduce((s, x) => s + x.t, 0);
    while (list.length > 1 && total - list[0].t >= this.tune.move.launchWindow - 1e-6) total -= list.shift().t;
  }
  _average(list, out) {
    let t = 0; out.set(0, 0, 0); for (const x of list) { out.addScaledVector(x.v, x.t); t += x.t; }
    return t ? out.divideScalar(t) : out;
  }

  /** Hands pressed on the floor while moving. `push` is the speed they would give the body. */
  _glide(push, dt) {
    const { move } = this.tune, v = this.vel, speed = Math.hypot(v.x, v.z) || 1, along = (push.x * v.x + push.z * v.z) / speed;
    this.gliding = true; this._remember(this.strokes, push.clone(), dt);
    if (v.y < 0) v.y = 0;
    const f = Math.exp(-(along < -move.brakeAt * this.scale ? move.brake : along > move.launchMin * this.scale ? 0 : move.handFriction) * dt); v.x *= f; v.z *= f;
  }

  /** The hands have left the floor: add their push to the speed you already had. */
  _kick() {
    const { move } = this.tune, v = this.vel, speed = Math.hypot(v.x, v.z);
    this._average(this.strokes, _w); this.strokes.length = 0; this.gliding = false;
    if (_w.length() < move.launchMin) return;
    _w.multiplyScalar(move.launch * this.power);
    const push = Math.hypot(_w.x, _w.z), along = speed ? (_w.x * v.x + _w.z * v.z) / speed : push;
    if (along > 0 && push > .01) {                      // faster of the two, steering towards the push
      _d.set(v.x + _w.x, 0, v.z + _w.z).normalize().multiplyScalar(Math.max(speed, push)); v.x = _d.x; v.z = _d.z;
    }
    v.y = Math.max(v.y, _w.y); v.clampLength(0, Math.max(this.topSpeed, speed));
    this.onEvent({ type: 'launch', speed: v.length() });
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
    for (const e of [...this.history, ...this.strokes]) e.v.applyAxisAngle(UP, a);
    for (const h of this.hands) { h.give.applyAxisAngle(UP, a); if (!h.hold) h.ready = h.touch = h.slide = false; }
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
    if (!h.ready || (h.free <= 0 && !h.slide && h.pos.distanceTo(_real) > T.maxReach * S)) {
      h.touch = h.slide = h.settle = false; h.hold = null; h.ready = fresh = true; h.pos.copy(this.head); h.last.copy(inp.pos);
    }
    h.own.copy(inp.pos).sub(h.last).multiplyScalar(S / dt).applyAxisAngle(UP, this.yaw); h.last.copy(inp.pos);

    if (!h.hold) {
      const before = h.touch || h.slide;
      if (h.free > 0) h.touch = h.slide = false;
      else if (h.touch) this._stay(h, R);
      if (!h.touch && h.free <= 0) {
        h.slide = this._trace(h, h.pos, _want);
        if (h.slide && this._plants(h, dt)) {
          h.touch = true; h.slide = false; h.anchor.copy(_at);
          h.give.copy(h.normal).multiplyScalar(-Math.min(h.press, T.light * S));
        }
        if (fresh && (h.touch || h.slide)) h.settle = h.press > .04 * S;
      }
      _at.copy(h.touch ? h.anchor : h.slide ? _at : _want);
      const solid = h.grip && this.world.climbable(_at, R + T.grabRange * S);
      if (solid) {
        h.hold = solid; h.touch = true; h.slide = false; h.ignore = null; h.free = 0; h.anchor.copy(_at); h.give.set(0, 0, 0);
        this.world.normal(_at, h.normal);
        this.onEvent({ type: 'grab', hand: h.index, pos: h.anchor });
      } else if ((h.touch || h.slide) && !before) this._contact(h, fresh ? 0 : h.pos.distanceTo(_want) / dt);
    }
    return h.touch;
  }

  /** Is this hand really pushing, or only brushing past? Uses the surface `_trace` just found. */
  _plants(h, dt) {
    const T = this.tune.hand, S = this.scale;
    if (h.press < T.light * S) return false;            // a light touch
    const v = this.vel, floor = h.normal.y >= T.floorSlope, into = -h.own.dot(h.normal);
    const past = Math.hypot(v.x, v.z) > T.plantBelow;   // slower than this, any press is a push
    // Walls and trunks catch you unless you're running along them with a hand trailing.
    return !past || (!floor && (into > T.wallPush * S || Math.abs(_w.set(v.x, 0, v.z).dot(h.normal)) > .5 * Math.hypot(v.x, v.z)));
  }

  /** Does a planted hand stay planted? Lifting it lets go without dragging the body back down. */
  _stay(h, R) {
    const up = _w.copy(_want).sub(h.anchor).sub(h.give).dot(h.normal);
    if (up > 0) h.give.addScaledVector(h.normal, up);
    if (h.give.dot(h.normal) > 1e-4 || this.world.dist(_want, h.ignore) >= R) h.touch = false;
  }

  /**
   * Move a hand from one place to another, sliding along anything in the way. Leaves the
   * end point in `_at`, and fills in `press` and `normal`. Returns true if it's touching.
   */
  _trace(h, from, to) {
    const T = this.tune.hand, R = T.radius * this.scale - 1e-4, W = this.world, len = from.distanceTo(to);
    const k = Math.max(1, Math.ceil(len / (T.sweepStep * this.scale))); let hit = false;
    _at.copy(from); _d.copy(to).sub(from).divideScalar(k);
    for (let i = 0; i < k; i++) {
      _at.add(_d); hit = false;
      for (let it = 0; it < 3; it++) {
        const d = W.dist(_at, h.ignore); if (d >= R) break;
        W.normal(_at, h.normal, h.ignore); _at.addScaledVector(h.normal, R + 1e-4 - d); hit = true;
      }
    }
    h.press = _w.copy(to).sub(_at).length();
    return hit;
  }

  _contact(h, speed) { this.onEvent({ type: 'contact', hand: h.index, speed, pos: h.pos }); }

  /** Planted hands have come off: launch with the body's recent speed. */
  _launch() {
    const { move } = this.tune; this._average(this.history, _w);
    if (_w.length() < move.launchMin) return;
    this.vel.copy(_w).multiplyScalar(move.launch * this.power).clampLength(0, this.topSpeed);
    this.onEvent({ type: 'launch', speed: this.vel.length() });
  }

  /** The two balls that make up the body. True if either would be inside something. */
  _blocked(rise) {
    const b = this.tune.body, S = this.scale;
    return [[0, b.headRadius], [b.chestDrop, b.chestRadius]].some(([drop, r]) => { _t.copy(this.head); _t.y += rise - drop * S; return this.world.dist(_t) < r * S - 1e-4; });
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
        // Low edges and bumps: ride up over them and keep going. Anything taller is a wall.
        if (_n.y > b.bumpSlope && _n.y < .98 && !this._blocked(b.bump * S)) {
          this.pos.y += Math.min(b.bump * S, (r * S - d) / _n.y); if (this.vel.y < 0) this.vel.y = 0;
          this.grounded = true; continue;
        }
        this.pos.addScaledVector(_n, r * S - d);
        const v = this.vel.dot(_n); if (v < 0) this.vel.addScaledVector(_n, -v);
        if (_n.y > .6) this.grounded = true;
      }
    }
    if (this.grounded) {
      const m = this.tune.move, slow = Math.hypot(this.vel.x, this.vel.z) < m.stopBelow, f = Math.exp(-(slow ? m.stopFriction : m.groundFriction) * dt); this.vel.x *= f; this.vel.z *= f;
      if (!wasGrounded && fall > 1.5) this.onEvent({ type: 'land', speed: fall, pos: this.head });
    }
    this._updateHead();
  }
}
