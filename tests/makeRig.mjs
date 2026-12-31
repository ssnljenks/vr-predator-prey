/* Builds small rigged GLB files that stand in for Meshy's, to test that the game can load them. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

globalThis.FileReader ||= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); }); } };

/** Joints as { name: [parent, x, y, z] } in world space. A box of skin is wrapped round every bone. */
async function build(joints, { size = 1, turn = 0 } = {}) {
  const names = Object.keys(joints), bones = Object.fromEntries(names.map(n => [n, Object.assign(new THREE.Bone(), { name: n })])), at = n => new THREE.Vector3(...joints[n].slice(1)).multiplyScalar(size), parts = [];
  names.forEach((n, i) => {
    const parent = joints[n][0], p = at(n); bones[n].position.copy(parent ? p.clone().sub(at(parent)) : p); if (parent) bones[parent].add(bones[n]);
    const kids = names.filter(k => joints[k][0] === n);
    for (const k of kids.length ? kids : [null]) {
      const q = k ? at(k) : p.clone().add(new THREE.Vector3(0, .02 * size, .1 * size)), len = Math.max(.03 * size, p.distanceTo(q)), g = new THREE.BoxGeometry(.09 * size, len, .09 * size), c = g.attributes.position.count;
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())); g.translate(...p.clone().lerp(q, .5).toArray());
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: c * 4 }, (_, j) => j % 4 ? 0 : i), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: c * 4 }, (_, j) => j % 4 ? 0 : 1), 4)); parts.push(g);
    }
  });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0x8899aa, metalness: 1 })), scene = new THREE.Scene(), hold = new THREE.Group();
  mesh.name = 'char1'; mesh.add(bones[names[0]]); hold.add(mesh); hold.rotation.y = turn; scene.add(hold); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(Object.values(bones)));
  return Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true }));
}

/** A person-shaped rig in a T-pose with Meshy's bone names, facing +Z, 1.7 m tall. */
export const standing = opts => build({
  Hips: [null, 0, .95, 0], Spine: ['Hips', 0, 1.1, 0], neck: ['Spine', 0, 1.42, 0], Head: ['neck', 0, 1.52, .02], head_end: ['Head', 0, 1.72, .02],
  LeftShoulder: ['Spine', .05, 1.38, 0], LeftArm: ['LeftShoulder', .18, 1.38, 0], LeftForeArm: ['LeftArm', .45, 1.38, 0], LeftHand: ['LeftForeArm', .7, 1.38, 0],
  RightShoulder: ['Spine', -.05, 1.38, 0], RightArm: ['RightShoulder', -.18, 1.38, 0], RightForeArm: ['RightArm', -.45, 1.38, 0], RightHand: ['RightForeArm', -.7, 1.38, 0],
  LeftUpLeg: ['Hips', .1, .9, 0], LeftLeg: ['LeftUpLeg', .1, .5, .02], LeftFoot: ['LeftLeg', .1, .08, 0], LeftToeBase: ['LeftFoot', .1, .02, .12],
  RightUpLeg: ['Hips', -.1, .9, 0], RightLeg: ['RightUpLeg', -.1, .5, .02], RightFoot: ['RightLeg', -.1, .08, 0], RightToeBase: ['RightFoot', -.1, .02, .12],
}, opts);

/** An animal on four legs. `plain` gives the bones names that say nothing. */
export const fourLegs = ({ plain = false, ...opts } = {}) => {
  const J = { Root: [null, 0, .6, -.3], Chest: ['Root', 0, .62, .3], Neck: ['Chest', 0, .75, .42], Head: ['Neck', 0, .88, .55], Tail: ['Root', 0, .6, -.6] };
  for (const [s, x] of [['L', .13], ['R', -.13]]) for (const [f, z, up] of [['Front', .3, 'Chest'], ['Back', -.3, 'Root']]) { J[`${f}Leg_Upper_${s}`] = [up, x, .55, z]; J[`${f}Leg_Lower_${s}`] = [`${f}Leg_Upper_${s}`, x, .3, z - .03]; J[`${f}Foot_${s}`] = [`${f}Leg_Lower_${s}`, x, .05, z]; }
  if (!plain) return build(J, opts);
  const ids = Object.fromEntries(Object.keys(J).map((n, i) => [n, `Bone_${String(i * 7 + 3).padStart(3, '0')}`]));
  return build(Object.fromEntries(Object.entries(J).map(([n, [p, ...at]]) => [ids[n], [p && ids[p], ...at]])), opts);
};
