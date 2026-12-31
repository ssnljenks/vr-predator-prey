import { V, UP } from '../core/math.js';

const _f = V();
/**
 * Hand positions for a body running on its arms, used for computer players and the
 * on-screen preview. Real players' hands come from their controllers instead.
 */
export function gait(p, amount) {
  const S = p.scale;
  p.hands.forEach((h, i) => {
    const s = i ? 1 : -1, a = p.phase + (i ? .9 : 0);
    _f.set(s * .3, -.44 + Math.max(0, Math.sin(a)) * .24 * amount, -.24 - Math.cos(a) * .32 * amount).applyAxisAngle(UP, p.yaw);
    h.copy(p.head).addScaledVector(_f, S);
    if (p.head.y < 1.2 * S) h.y = Math.max(h.y, .05 * S);
  });
}
