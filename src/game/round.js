import { V } from '../core/math.js';
import { TUNE } from '../tuning.js';
import { Nav } from './nav.js';
import { PreyBot, WolfBot } from './bots.js';

const _d = V(), _m = V();

/** Picks a predator. Each round someone misses out, their chance goes up. */
export function pickPredator(missed, rng = Math.random, power = TUNE.round.pityPower) {
  const w = missed.map(m => (1 + m) ** power); let r = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return w.length - 1;
}
/** Everyone's missed-round counts after a pick. */
export const afterPick = (missed, picked) => missed.map((m, i) => i === picked ? 0 : m + 1);

/**
 * One round of FERAL: the clock, the reveals, catching and who won. No rendering.
 *
 * A player is plain data: { id, species, scale, alive, head, yaw, hands, phase, human }.
 * Computer players fill theirs in here. A real player's is filled in from outside each
 * frame, which is also how online players would work.
 *
 * Events: release, howl, reveal, revealEnd, caught {player}, end {winner},
 *         dash/growl/lunge/step {player}
 */
export class Round {
  constructor(map, { role = 'mouse', rng = Math.random, onEvent = () => {}, time = TUNE.round.time } = {}) {
    Object.assign(this, { map, rng, emit: onEvent, left: time, length: time, grace: TUNE.round.headStart, over: null, revealFor: 0, clock: 0, scent: [], scentIn: 0 });
    map.navs ||= Object.fromEntries(Object.entries(TUNE.animals).map(([k, a]) => [k, new Nav(map.world, map.half, a.nav)]));
    this.navs = map.navs;
    const T = TUNE.round, make = (id, species, at, human) => {
      const p = { id, species, scale: TUNE.animals[species].scale, alive: true, head: V(), yaw: 0, hands: [V(), V()], phase: rng() * 6, human };
      const c = this.navs[species]; c.point(c.nearest(_d.set(...at)), p.head); p.head.y = .56 * p.scale;
      p.yaw = Math.atan2(p.head.x, p.head.z); return p;                       // face the middle
    };
    const spots = map.preySpawns.slice().sort(() => rng() - .5);
    this.predator = make('predator', 'wolf', map.wolfSpawn, role === 'wolf');
    this.prey = Array.from({ length: T.prey }, (_, i) => make(`prey${i}`, 'mouse', spots[i % spots.length], role === 'mouse' && i === 0));
    this.players = [this.predator, ...this.prey];
    this.human = this.players.find(p => p.human) || null;
    this.bots = this.players.filter(p => !p.human).map(p => p === this.predator ? new WolfBot(this, p) : new PreyBot(this, p));
    this.nextReveal = T.revealEvery; this.howled = false;
  }
  get revealing() { return this.revealFor > 0; }
  get preyLeft() { return this.prey.filter(p => p.alive).length; }

  /** Can `a` see `b`? Bushes hide things unless you're close. */
  sees(a, b, range, needFacing) {
    const d = a.head.distanceTo(b.head); if (d > range) return false;
    _d.copy(b.head).sub(a.head).divideScalar(d || 1);
    if (needFacing && _d.x * -Math.sin(a.yaw) + _d.z * -Math.cos(a.yaw) < .15) return false;
    if (d > 2.5) for (const s of this.map.bushes) {
      _m.set(...s.pos).sub(a.head); const t = Math.min(d, Math.max(0, _m.dot(_d)));
      if (_m.addScaledVector(_d, -t).length() < s.r * .8) return false;
    }
    return this.map.world.clear(a.head, b.head);
  }

  /** A footfall or hand slap. Loud ones attract a computer wolf. */
  footstep(player, speed) {
    this.emit({ type: 'step', player, speed });
    if (player === this.predator || this.grace > 0) return;
    const reach = speed * TUNE.bots.wolf.hear * TUNE.animals[player.species].noise;
    if (player.head.distanceTo(this.predator.head) < reach) this.bots.find(b => b.p === this.predator)?.hear(player);
  }

  /** `hand` is which paw made the catch, when a real player did it. */
  capture(prey, hand = -1) {
    if (!prey.alive || this.grace > 0 || this.over) return;
    prey.alive = false; this.emit({ type: 'caught', player: prey, hand });
    if (!this.preyLeft) this.finish('predator');
  }
  finish(winner) { if (this.over) return; this.over = winner; this.revealFor = 0; this.emit({ type: 'end', winner }); }

  /** Catching by a real player: touch a body with a paw, or get close in the on-screen preview. */
  humanCatch(onScreen) {
    const w = this.predator; if (!w.human) return;
    for (const p of this.prey) {
      if (!p.alive) continue;
      _m.copy(p.head); _m.y -= .2 * p.scale;
      const r = TUNE.animals[p.species].bodyRadius + TUNE.catch.hand;
      const hand = w.hands.findIndex(h => h.distanceTo(_m) < r);
      if (onScreen ? _m.distanceTo(w.head) < TUNE.flat.catchRange : hand >= 0) this.capture(p, onScreen ? -1 : hand);
    }
  }

  step(dt) {
    if (this.over) return;
    const T = TUNE.round; this.clock += dt;
    if (this.grace > 0) { this.grace -= dt; if (this.grace <= 0) this.emit({ type: 'release' }); }
    else {
      this.left -= dt; const gone = this.length - this.left;
      if (this.nextReveal < this.length) {
        if (!this.howled && gone >= this.nextReveal - T.howlLead) { this.howled = true; this.emit({ type: 'howl' }); }
        if (gone >= this.nextReveal) { this.nextReveal += T.revealEvery; this.howled = false; this.revealFor = T.revealTime; this.emit({ type: 'reveal' }); }
        else if (this.revealFor > 0) this._reveal(dt);
      } else if (this.revealFor > 0) this._reveal(dt);
    }
    this.scentIn -= dt;
    if (this.scentIn <= 0) {
      this.scentIn = TUNE.scent.every;
      for (const p of this.prey) if (p.alive) this.scent.push({ owner: p, t: this.clock, pos: V(p.head.x, Math.max(.03, p.head.y - .5 * p.scale), p.head.z) });
      while (this.scent.length && this.clock - this.scent[0].t > TUNE.scent.lasts) this.scent.shift();
    }
    for (const b of this.bots) { if (this.over) return; if (b.p.alive) b.update(dt); }
    if (this.left <= 0) { this.left = 0; this.finish('prey'); }
  }
  _reveal(dt) { this.revealFor -= dt; if (this.revealFor <= 0) this.emit({ type: 'revealEnd' }); }
}
