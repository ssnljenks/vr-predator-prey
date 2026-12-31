import { V, clamp } from '../core/math.js';
import { TUNE } from '../tuning.js';
import { gait } from './gait.js';

const _a = V(), _b = V();
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Shared body for computer players: follows a path and swings its arms. */
class Bot {
  constructor(round, player) {
    this.round = round; this.p = player; this.nav = round.navs[player.species];
    this.feet = V(player.head.x, 0, player.head.z);
    this.path = []; this.think = round.rng() * .5; this.speed = 0; this.cool = 0;
  }
  follow(dt, speed) {
    const f = this.feet, path = this.path;
    while (path.length > 1 && this.nav.straight(f, path[1])) path.shift();
    let left = speed * dt; const x0 = f.x, z0 = f.z;
    while (path.length && left > 0) {
      const d = flatDist(path[0], f);
      if (d <= left) { f.x = path[0].x; f.z = path[0].z; left -= d; path.shift(); }
      else { f.x += (path[0].x - f.x) / d * left; f.z += (path[0].z - f.z) / d * left; left = 0; }
    }
    if (f.x !== x0 || f.z !== z0) this.face(f.x - x0, f.z - z0, dt);
    this.speed = Math.hypot(f.x - x0, f.z - z0) / dt;
  }
  face(x, z, dt) {
    if (Math.hypot(x, z) < 1e-6) return;
    const a = Math.atan2(-x, -z) - this.p.yaw; this.p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 9);
  }
  /** Put the body where the feet are and animate. */
  settle(dt) {
    const p = this.p, S = p.scale, before = Math.floor(p.phase / Math.PI);
    p.phase += dt * (this.speed * 2.6 / Math.sqrt(S) + .8);
    const run = clamp(this.speed / 2.5, 0, 1);
    p.head.set(this.feet.x, this.feet.y + S * (.56 + Math.abs(Math.sin(p.phase)) * .1 * run), this.feet.z);
    gait(p, .12 + run * .88);
    if (this.speed > .5 && Math.floor(p.phase / Math.PI) !== before) this.round.footstep(p, this.speed);
  }
}

export class PreyBot extends Bot {
  constructor(round, player) { super(round, player); this.fear = 0; this.energy = 1; this.dash = 0; this.rest = 0; this.hidden = 0; }

  update(dt) {
    const T = TUNE.bots.mouse, { round, p, nav } = this, wolf = round.predator, d = p.head.distanceTo(wolf.head);
    this.cool -= dt; this.dash -= dt; this.think -= dt; this.rest -= dt;
    const inTunnel = !round.navs[wolf.species].walk[nav.cell(this.feet)];
    this.hidden = inTunnel ? this.hidden + dt : 0;
    if (d < 3.5 || (d < T.sight && round.sees(p, wolf, T.sight, false))) this.fear = 2.5; else this.fear -= dt;

    if (this.fear > 0) {
      this.energy = Math.max(0, this.energy - dt / T.tireTime);
      if (this.think <= 0 || !this.path.length) { this.think = .5 + round.rng() * .4; this.flee(wolf, inTunnel); }
      if (d < T.dashAt && this.cool <= 0) { this.cool = TUNE.animals.mouse.ability.cooldown; this.dash = T.dashTime; round.emit({ type: 'dash', player: p }); }
      this.follow(dt, (T.tired + (T.fresh - T.tired) * this.energy) * (this.dash > 0 ? T.dash : 1));
    } else {
      this.energy = Math.min(1, this.energy + dt / T.tireTime);
      if (!this.path.length && this.rest <= 0) {
        this.rest = 1 + round.rng() * 4; nav.explore(this.feet, 40);
        this.path = nav.path(nav.queue[Math.floor(round.rng() * nav.found)]);
      }
      this.follow(dt, T.walk);
    }
    this.settle(dt);
  }

  flee(wolf, inTunnel) {
    const { nav, round } = this, W = round.navs[wolf.species], here = flatDist(this.feet, wolf.head);
    nav.explore(this.feet, 45); let best = -Infinity, pick = null;
    for (let i = 0; i < 16; i++) {
      const c = nav.queue[Math.floor(round.rng() * nav.found)]; if (nav.steps[c] < 8) continue;
      nav.point(c, _a); let score = flatDist(_a, wolf.head) - nav.steps[c] * .12;
      if (!W.walk[c]) score += this.hidden > TUNE.bots.mouse.tunnelTime ? -8 : 5;
      const path = nav.path(c), soon = path[Math.min(4, path.length - 1)];
      if (!inTunnel) score += (flatDist(soon, wolf.head) - here) * 5;       // don't set off towards the wolf
      if (score > best) { best = score; pick = path; }
    }
    if (pick) this.path = pick;
  }
}

export class WolfBot extends Bot {
  constructor(round, player) {
    super(round, player);
    Object.assign(this, { target: null, goal: null, lost: 0, busy: 0, windup: 0, lunge: 0, stuck: 0, skip: new Map(), dir: V() });
  }

  /** Something made a noise loud enough to hear from here. */
  hear(prey) { if (!this.target) { this.goal = prey.head.clone(); this.lost = 0; this.think = 0; } }

  update(dt) {
    const T = TUNE.bots.wolf, { round, p } = this;
    this.cool -= dt; this.think -= dt; this.busy -= dt; this.speed = 0;
    for (const [k, t] of this.skip) t <= dt ? this.skip.delete(k) : this.skip.set(k, t - dt);
    if (round.grace > 0 || this.busy > 0) { this.feet.y = Math.max(0, this.feet.y - 6 * dt); this.settle(dt); return; }

    this.look(dt);
    const t = this.target, goal = t ? t.head : this.goal;
    if (this.windup > 0) {
      this.windup -= dt; if (t) this.face(t.head.x - this.feet.x, t.head.z - this.feet.z, dt);
      if (this.windup <= 0) { this.lunge = T.lungeTime; this.dir.copy(t ? t.head : p.head).sub(p.head).setY(0).normalize(); round.emit({ type: 'lunge', player: p }); }
    } else if (this.lunge > 0) {
      this.lunge -= dt; const x = this.feet.x, z = this.feet.z;
      _a.copy(this.feet).addScaledVector(this.dir, T.lungeSpeed * dt);
      if (this.nav.straight(this.feet, _a)) this.feet.set(_a.x, this.feet.y, _a.z); else this.lunge = 0;
      this.speed = Math.hypot(this.feet.x - x, this.feet.z - z) / dt;
      if (this.lunge <= 0) this.busy = .35;                                   // a miss gives the prey a moment
    } else if (goal) {
      if (this.think <= 0) { this.think = .3; this.approach(goal); }
      const high = goal.y > 1.4 * p.scale, near = flatDist(goal, this.feet), up = goal.y - .5 * p.scale;
      if (t && ((high && near < 3.4) || this.feet.y > .3) && up > -.5) {      // claw straight up after climbers
        this.feet.y += clamp(up - this.feet.y, -4 * dt, T.climb * dt); this.speed = T.climb;
        if (Math.abs(up - this.feet.y) < .4) { const k = Math.min(1, T.climb * dt / Math.max(near, .01)); this.feet.x += (goal.x - this.feet.x) * k; this.feet.z += (goal.z - this.feet.z) * k; }
        this.face(goal.x - this.feet.x, goal.z - this.feet.z, dt);
      } else {
        this.follow(dt, t ? T.chase : T.walk * 1.3);
        if (t && this.cool <= 0 && near < T.lungeAt && near > 1.5 && this.nav.straight(this.feet, t.head)) {
          this.cool = TUNE.animals.wolf.ability.cooldown; this.windup = T.lungeWindup; round.emit({ type: 'growl', player: p });
        }
      }
      if (!t && !this.path.length) this.goal = null;
      this.stuck = t && this.speed < .3 ? this.stuck + dt : 0;                 // it's somewhere we can't get at
      if (this.stuck > T.giveUp) { this.skip.set(t.id, 6); this.target = this.goal = null; this.stuck = 0; }
    } else {
      if (!this.path.length) { this.nav.explore(this.feet, 70); this.path = this.nav.path(this.nav.queue[Math.floor(this.nav.found * (.5 + round.rng() * .5))]); }
      this.follow(dt, T.walk);
    }
    if (!t || goal.y < 1.4 * p.scale) this.feet.y = Math.max(0, this.feet.y - 6 * dt);
    this.settle(dt);
    for (const q of round.prey) if (q.alive && q.head.distanceTo(p.head) < T.reach && round.map.world.clear(p.head, q.head)) { round.capture(q); this.busy = T.eatTime; this.target = this.goal = null; break; }
  }

  look(dt) {
    const T = TUNE.bots.wolf, { round, p } = this; let best = null, bd = Infinity;
    for (const q of round.prey) {
      if (!q.alive || this.skip.has(q.id)) continue;
      const d = q.head.distanceTo(p.head) * (q === this.target ? .7 : 1);
      if (d < bd && (round.revealing || round.sees(p, q, T.sight, d > T.close))) { bd = d; best = q; }
    }
    if (best) { if (best !== this.target) this.think = 0; this.target = best; this.lost = 0; return; }
    if (this.target) {
      this.lost += dt;
      if (this.lost > T.forget || !this.target.alive) { this.goal = this.target.alive ? this.target.head.clone() : null; this.target = null; }
      return;
    }
    if (this.goal) return;
    // Nothing in sight: smell anyone right here, even keeping still, or pick up fresh tracks.
    for (const q of round.prey) if (q.alive && !this.skip.has(q.id) && flatDist(q.head, this.feet) < T.smell) { this.target = q; this.lost = 0; return; }
    let newest = -Infinity;
    for (const s of round.tracks.list) if (s.t > newest && s.owner.alive && !this.skip.has(s.owner.id) && flatDist(s.pos, this.feet) < T.smell) { newest = s.t; this.target = s.owner; this.lost = 0; }
  }

  /** Path to the best spot for grabbing the goal, which may be inside a tunnel. */
  approach(goal) {
    const { nav, round } = this; nav.explore(this.feet, 260);
    const c = nav.cell(goal), n = nav.n; let best = nav.nearest(goal), bs = Infinity;
    if (nav.steps[c] >= 0) best = c;
    else for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const o = c + i + j * n; if (o < 0 || o >= n * n || nav.steps[o] < 0) continue;
      nav.point(o, _b); _b.y = .56 * this.p.scale; const d = _b.distanceTo(goal);
      const s = d + nav.steps[o] * .02 + (d < 2.2 && round.map.world.clear(_b, goal) ? 0 : 2.5);
      if (s < bs) { bs = s; best = o; }
    }
    this.path = nav.path(best);
  }
}
