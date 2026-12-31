import { V } from '../core/math.js';

const CELL = .5;
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const _p = V();

/** Where one size of animal can walk on a map, and the shortest ways around it. */
export class Nav {
  constructor(world, half, { radius, heights }) {
    this.half = half; this.n = Math.round(half * 2 / CELL);
    const n = this.n; this.walk = new Uint8Array(n * n);
    this.steps = new Int16Array(n * n); this.from = new Int32Array(n * n); this.queue = new Int32Array(n * n); this.found = 0;
    for (let i = 0; i < n * n; i++) {
      this.point(i, _p);
      this.walk[i] = heights.every(y => { _p.y = y; return world.dist(_p) >= Math.min(radius, y - .01); }) ? 1 : 0;
    }
  }
  point(i, out) { return out.set((i % this.n + .5) * CELL - this.half, 0, (Math.floor(i / this.n) + .5) * CELL - this.half); }
  cell(p) {
    const c = v => Math.min(this.n - 1, Math.max(0, Math.floor((v + this.half) / CELL)));
    return c(p.x) + this.n * c(p.z);
  }
  /** The nearest walkable cell to a point. */
  nearest(p) {
    const c = this.cell(p), n = this.n, x = c % n, z = Math.floor(c / n);
    for (let r = 0; r < n; r++) {
      let best = -1, bd = Infinity;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const X = x + i, Z = z + j; if (X < 0 || Z < 0 || X >= n || Z >= n || !this.walk[X + Z * n]) continue;
        const d = i * i + j * j; if (d < bd) { bd = d; best = X + Z * n; }
      }
      if (best >= 0) return best;
    }
    return c;
  }
  /** Works out the way to every cell within `max` steps. Read the answer with `reach` and `path`. */
  explore(p, max = 400) {
    const { n, walk, steps, from, queue } = this; steps.fill(-1);
    let head = 0, tail = 0; const s = this.nearest(p); queue[tail++] = s; steps[s] = 0; from[s] = -1;
    while (head < tail) {
      const c = queue[head++], d = steps[c]; if (d >= max) continue;
      const x = c % n, z = (c - x) / n;
      for (const [i, j] of NEAR) {
        const X = x + i, Z = z + j; if (X < 0 || Z < 0 || X >= n || Z >= n) continue;
        const o = X + Z * n; if (!walk[o] || steps[o] >= 0) continue;
        if (i && j && !(walk[X + z * n] && walk[x + Z * n])) continue;
        steps[o] = d + 1; from[o] = c; queue[tail++] = o;
      }
    }
    this.found = tail;
  }
  path(cell) {
    const out = []; if (this.steps[cell] < 0) return out;
    for (let c = cell; c >= 0; c = this.from[c]) out.push(this.point(c, V()));
    return out.reverse();
  }
  /** True if you can walk straight there, with a little room either side. */
  straight(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.ceil(d / .2), sx = -dz / d * .16, sz = dx / d * .16;
    for (let i = 1; i <= k; i++) for (let s = -1; s <= 1; s += 2) {
      _p.set(a.x + dx * i / k + sx * s, 0, a.z + dz * i / k + sz * s); if (!this.walk[this.cell(_p)]) return false;
    }
    return true;
  }
}
