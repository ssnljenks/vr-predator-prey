import { V } from '../core/math.js';
import { TUNE } from '../tuning.js';

const _n = V();

/** The surface straight below a point, or null if there's nothing within `drop`. */
export function groundBelow(world, from, drop) {
  const at = from.clone();
  for (let i = 0; i < 40; i++) {
    const d = world.dist(at); if (d < .004) return { pos: at, normal: world.normal(at, V()) };
    if (from.y - at.y > drop) return null; at.y -= d;
  }
  return null;
}

/**
 * Footprints left by mice. Walking leaves one side at a time, close together. Running
 * leaves groups of four like a real bounding mouse: small front paws, then the bigger
 * back paws landing ahead of them. Spaced by distance travelled, never by time.
 *
 * A print is { id, owner, t, pos, normal, dir, back, side } where side is -1 for left.
 */
export class Tracks {
  constructor(world) { Object.assign(this, { world, list: [], next: 0, trails: new Map() }); }

  /** Call once a frame for each mouse. */
  walk(p, clock, dt) {
    const T = TUNE.tracks, S = p.scale; let tr = this.trails.get(p);
    if (!tr) this.trails.set(p, tr = { last: p.head.clone(), dir: V(), speed: 0, gone: 0, side: 1 });
    const dx = p.head.x - tr.last.x, dz = p.head.z - tr.last.z, d = Math.hypot(dx, dz); tr.last.copy(p.head);
    if (d > T.jump) { tr.gone = 0; tr.speed = 0; return; }                   // put somewhere else, not walked
    const k = Math.min(1, dt * 10); tr.speed += (d / dt - tr.speed) * k;
    if (d > 1e-5) { tr.dir.x += (dx / d - tr.dir.x) * k; tr.dir.z += (dz / d - tr.dir.z) * k; }
    tr.gone += d; const run = tr.speed > T.runFrom, step = run ? T.bound + tr.speed * T.stretch : T.step;
    if (p.airborne) { tr.gone = Math.min(tr.gone, step * .5); return; }
    if (tr.gone < step || tr.dir.lengthSq() < .2) return;
    const g = groundBelow(this.world, p.head, T.standHeight * S);
    if (!g || g.normal.y < T.flat) { tr.gone = step * .5; return; }          // in the air, or on a trunk
    tr.gone = 0; const dir = V(tr.dir.x, 0, tr.dir.z).normalize();
    if (run) for (const s of [-1, 1]) { this._press(p, clock, g, dir, s, false, .1 * s * S - .12 * S, .09 * S); this._press(p, clock, g, dir, s, true, .22 * S, .19 * S); }
    else { tr.side = -tr.side; this._press(p, clock, g, dir, tr.side, false, .14 * S, .14 * S); this._press(p, clock, g, dir, tr.side, true, -.06 * S, .17 * S); }
  }

  _press(owner, t, g, dir, side, back, ahead, out) {
    const pos = V(g.pos.x + dir.x * ahead - dir.z * out * side, g.pos.y + .1, g.pos.z + dir.z * ahead + dir.x * out * side);
    const under = groundBelow(this.world, pos, .25); if (!under || under.normal.y < TUNE.tracks.flat) return;      // paw hanging over an edge
    const turn = side * (back ? -.2 : -.06), c = Math.cos(turn), s = Math.sin(turn);
    const d = V(dir.x * c + dir.z * s, 0, dir.z * c - dir.x * s); d.addScaledVector(under.normal, -d.dot(under.normal)).normalize();
    this.list.push({ id: this.next++, owner, t, pos: under.pos, normal: under.normal, dir: d, back, side });
  }

  /** Forget the ones that have faded. */
  fade(clock) { const T = TUNE.tracks; let n = 0; while (n < this.list.length && (clock - this.list[n].t > T.lasts || this.list.length - n > T.most)) n++; if (n) this.list.splice(0, n); }
}
