import { TUNE } from '../tuning.js';

/*
 * The practice yard's gravity and speed controls. Changes apply to real rounds too, and
 * are remembered on this device until they're reset or the game's own numbers change.
 */
export const DIALS = {
  gravity: { label: 'GRAVITY', step: .5, min: 3, max: 20, at: () => [TUNE.move, 'gravity'] },
  speed: { label: 'TOP SPEED', step: .2, min: 2, max: 14, at: animal => [TUNE.animals[animal], 'topSpeed'] },
  power: { label: 'LAUNCH POWER', step: .04, min: .3, max: 5, at: animal => [TUNE.animals[animal], 'power'] },
};
const SPOTS = [['gravity', null], ...['mouse', 'wolf'].flatMap(a => [['speed', a], ['power', a]])];
const read = ([dial, animal]) => { const [o, k] = DIALS[dial].at(animal); return o[k]; };
const write = ([dial, animal], v) => { const [o, k] = DIALS[dial].at(animal); o[k] = v; };
const same = (a, b) => a?.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

export class Tuner {
  constructor(store = null) {
    this.store = store; this.base = SPOTS.map(read);
    try { const s = JSON.parse(store?.getItem('feral.tune')); if (s && same(s.base, this.base) && s.now.length === SPOTS.length && s.now.every(Number.isFinite)) s.now.forEach((v, i) => write(SPOTS[i], v)); } catch { /* start from the game's own numbers */ }
  }
  get changed() { return !same(SPOTS.map(read), this.base); }
  _save() { try { if (this.changed) this.store?.setItem('feral.tune', JSON.stringify({ base: this.base, now: SPOTS.map(read) })); else this.store?.removeItem('feral.tune'); } catch { /* fine */ } }

  nudge(dial, animal, way) {
    const D = DIALS[dial], spot = [dial, animal]; write(spot, Math.round(Math.min(D.max, Math.max(D.min, read(spot) + D.step * way)) * 1000) / 1000); this._save();
  }
  reset() { this.base.forEach((v, i) => write(SPOTS[i], v)); this._save(); }

  /** The numbers for one animal, with the game's own value beside any that changed. */
  lines(animal) {
    return Object.keys(DIALS).map(dial => {
      const i = SPOTS.findIndex(([d, a]) => d === dial && (!a || a === animal)), v = read(SPOTS[i]), f = x => +x.toFixed(2), was = this.base[i];
      return `${DIALS[dial].label[0]}${DIALS[dial].label.slice(1).toLowerCase()} ${f(v)}${Math.abs(v - was) > 1e-9 ? ` (was ${f(was)})` : ''}`;
    });
  }
  summary() { return ['mouse', 'wolf'].map(a => `${TUNE.animals[a].name}: ${this.lines(a).join(', ')}`).join('. '); }
}
