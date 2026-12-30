import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = Object.freeze(V(0, 1, 0));
export const clamp = THREE.MathUtils.clamp;

/** Repeatable random numbers, so a map is the same for everyone. */
export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return a + (b - a) * (s / 2147483647);
  };
}
