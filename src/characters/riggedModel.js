import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { V, UP } from '../core/math.js';
import { MODEL_SETUP } from './modelSetup.js';

const ARM = .82, FORWARD = V(0, 0, -1);      // arm length and facing of the placeholder animals, before scaling
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _h = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Quaternion();
const worldPos = (o, out) => out.setFromMatrixPosition(o.matrixWorld);

/** Works out which bone is which from the names used by Meshy, Mixamo, Blender and similar. */
export function findBones(bones, by = {}) {
  const words = b => b.name.replace(/^.*[:|]/, '').replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/[^A-Za-z0-9]+/g, ' ').toLowerCase().trim();
  const list = bones.map(b => ({ b, w: words(b) })), side = (w, s) => s === 'L' ? /\bleft\b|\bl\b/.test(w) : /\bright\b|\br\b/.test(w);
  const pick = (test, s) => list.find(({ w }) => test.test(w) && (!s || side(w, s)))?.b;
  const chain = (upper, lower, end, s) => {
    const start = pick(upper, s); if (!start) return null;
    const inside = []; start.traverse(o => { if (o !== start && o.isBone) inside.push({ b: o, w: words(o) }); });
    const get = (t, from) => from.find(({ w }) => t.test(w))?.b, mid = get(lower, inside) || start.children.find(c => c.isBone); if (!mid) return null;
    const tip = get(end, inside.filter(x => x.b !== mid)) || mid.children.find(c => c.isBone); return tip ? [start, mid, tip] : null;
  };
  const out = { head: pick(/^(?!.*(end|front|top|nub)).*\bhead\b/), hips: pick(/\b(hips?|pelvis|root)\b/) };
  for (const s of ['L', 'R']) {
    out[`arm${s}`] = chain(/^(?!.*(fore ?arm|lower|hind|back|rear)).*(\bupper ?arm\b|\barm\b|\bfront ?(upper )?leg\b|\bfore ?leg\b|\bhumerus\b|\bfront\b.*\bupper\b|\bupper\b.*\bfront\b)/, /fore ?arm|lower|elbow|knee|calf|radius|\b(2|02|002)\b/, /hand|wrist|paw|foot|\b(3|03|003)\b/, s);
    out[`leg${s}`] = chain(/^(?!.*(fore|front|lower)).*(\bup ?leg\b|\bupper ?leg\b|\bthigh\b|\b(hind|back|rear) ?(upper )?leg\b|\b(hind|back|rear)\b.*\bupper\b|\bupper\b.*\b(hind|back|rear)\b)/, /lower|knee|calf|shin|\bleg\b|\b(2|02|002)\b/, /foot|ankle|paw|\b(3|03|003)\b/, s);
  }
  for (const [k, v] of Object.entries(by)) out[k] = Array.isArray(v) ? v.map(n => bones.find(b => b.name === n)) : bones.find(b => b.name === v);
  return out;
}

/** For rigs with unhelpful names: finds the four legs by where their tips touch the ground. */
export function findLegsBySpot(bones, box, head) {
  const at = b => worldPos(b, V()), low = box.min.y + (box.max.y - box.min.y) * .3, mid = box.getCenter(V()), tips = bones.filter(b => !b.children.some(c => c.isBone) && at(b).y < low && b.parent?.isBone && b.parent.parent?.isBone);
  const top = head || bones.reduce((m, b) => at(b).y > at(m).y ? b : m, bones[0]); if (!top || tips.length < 4) return {};
  const ahead = at(top).sub(mid).setY(0).normalize(), left = V(ahead.z, 0, -ahead.x), out = { head: top };
  // A limb runs up from its tip for as long as the bones don't branch.
  const limb = tip => { const c = [tip]; while (c.at(-1).parent?.isBone && c.at(-1).parent.children.filter(x => x.isBone).length === 1) c.push(c.at(-1).parent); c.reverse(); return c.length < 3 ? null : [c[0], c[Math.floor((c.length - 1) / 2)], c.at(-1)]; };
  for (const t of tips) { const p = at(t).sub(mid), k = (p.dot(ahead) > 0 ? 'arm' : 'leg') + (p.dot(left) > 0 ? 'L' : 'R'), l = limb(t); if (l) out[k] ||= l; }
  return out;
}

/** Points a bone so that its child ends up in the direction `to`. */
function aim(bone, child, to) {
  worldPos(bone, _e); worldPos(child, _f).sub(_e).normalize(); _q.setFromUnitVectors(_f, _d.copy(to).normalize());
  bone.getWorldQuaternion(_q2).premultiply(_q); bone.quaternion.copy(bone.parent.getWorldQuaternion(_p).invert().multiply(_q2)); bone.updateWorldMatrix(false, true);
}

/** Bends a three-bone limb so its tip reaches a point, stretching if it's too far. */
export function reachFor([upper, lower, tip], target, bend) {
  worldPos(upper, _a); const l1 = worldPos(lower, _b).distanceTo(_a), l2 = worldPos(tip, _c).distanceTo(_b), d = Math.max(.001, _a.distanceTo(target)), more = Math.max(1, d / ((l1 + l2) * .999));
  if (more > 1) { lower.position.multiplyScalar(more); tip.position.multiplyScalar(more); upper.updateWorldMatrix(false, true); }
  const A = l1 * more, B = l2 * more, along = Math.min(A, Math.max(-A, (A * A - B * B + d * d) / (2 * d))), out = Math.sqrt(Math.max(0, A * A - along * along));
  const dir = _h.copy(target).sub(_a).divideScalar(d), side = _c.copy(bend).addScaledVector(dir, -bend.dot(dir)); if (side.lengthSq() < 1e-6) side.set(0, 0, 1).addScaledVector(dir, -dir.z); side.normalize();
  const toElbow = V().copy(dir).multiplyScalar(along).addScaledVector(side, out); aim(upper, lower, toElbow);
  worldPos(lower, _b); aim(lower, tip, _c.copy(target).sub(_b));
}

/** Only the triangles that move with the arms, for looking out of the animal's own eyes. */
export function armsOnly(mesh, arms) {
  const g = mesh.geometry, S = g.attributes.skinIndex, W = g.attributes.skinWeight, idx = g.index, n = idx ? idx.count : g.attributes.position.count, keep = [];
  const mine = new Set(); for (const a of arms) a[0].traverse(o => { const i = mesh.skeleton.bones.indexOf(o); if (i >= 0) mine.add(i); });
  const at = i => idx ? idx.getX(i) : i, arm = v => { let w = 0; for (let k = 0; k < 4; k++) if (mine.has(S.getComponent(v, k))) w += W.getComponent(v, k); return w > .5; };
  for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (t.every(arm)) keep.push(...t); }
  const out = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) out.setAttribute(k, v); out.setIndex(keep); return out;
}

/** Loads one GLB and works out its size, facing and bones. */
export async function loadRig(species, url) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const setup = MODEL_SETUP[species], model = (await loader.loadAsync(url)).scene, meshes = [], bones = []; model.updateWorldMatrix(true, true);
  model.traverse(o => { if (o.isMesh) meshes.push(o); if (o.isBone) bones.push(o); });
  if (!meshes.length) throw new Error('there is no mesh in it');
  const made = new Map(), dull = m => { if (!made.has(m)) made.set(m, new THREE.MeshLambertMaterial({ name: m.name, map: m.map || null, color: m.color, vertexColors: m.vertexColors, normalMap: m.normalMap || null, emissive: m.emissive, emissiveMap: m.emissiveMap || null, emissiveIntensity: m.emissiveIntensity, alphaTest: m.alphaTest, side: m.side })); return made.get(m); };
  let triangles = 0;
  for (const m of meshes) { m.material = Array.isArray(m.material) ? m.material.map(dull) : dull(m.material); triangles += (m.geometry.index || m.geometry.attributes.position).count / 3; }

  const box = new THREE.Box3().setFromObject(model), P = b => worldPos(b, V()); let B = findBones(bones, setup.bones);
  if (!B.armL || !B.armR) { const found = findLegsBySpot(bones, box, B.head); if (found.armL && found.armR) B = { ...B, ...found }; }
  const arms = B.armL && B.armR, rig = { species, model, bones: B, armed: !!arms, triangles };
  let right = V(-1, 0, 0), size = .56 / Math.max(.01, box.max.y - box.min.y), centre = B.head ? P(B.head) : V((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);     // GLBs face +Z unless the bones say otherwise
  let upright = false;
  if (arms) {
    right = P(B.armR[0]).sub(P(B.armL[0])).setY(0).normalize();
    const long = a => P(a[0]).distanceTo(P(a[1])) + P(a[1]).distanceTo(P(a[2])); size = ARM / ((long(B.armL) + long(B.armR)) / 2);
    if (B.hips) { const spine = P(B.armL[0]).lerp(P(B.armR[0]), .5).sub(P(B.hips)); upright = spine.y > Math.hypot(spine.x, spine.z); }
  }
  rig.fit = { turn: Math.atan2(right.z, right.x) + setup.turn * Math.PI / 180, lean: upright ? -.85 : 0, size: size * setup.size, centre, lift: setup.lift }; rig.upright = upright;
  if (arms) rig.arms = meshes.filter(m => m.isSkinnedMesh).map(m => ({ name: m.name, geometry: armsOnly(m, [B.armL, B.armR]) }));
  const say = k => `${k}: ${B[k] ? [].concat(B[k]).map(b => b?.name).join(' > ') : 'not found'}`;
  console.info(`${species}.glb: ${Math.round(triangles)} triangles. ${['head', 'hips', 'armL', 'armR', 'legL', 'legR'].map(say).join('; ')}`);
  return rig;
}

/** One animal on screen, drawn with a loaded model. */
export class RiggedAnimal {
  constructor(rig, scene) {
    this.rig = rig; this.root = new THREE.Group(); const lean = new THREE.Group(), fit = new THREE.Group(), model = cloneRig(rig.model), F = rig.fit;
    lean.rotation.x = F.lean; lean.position.set(0, -.1 + F.lift, .05); fit.rotation.y = F.turn; fit.scale.setScalar(F.size); model.position.sub(F.centre); fit.add(model); lean.add(fit); this.root.add(lean); scene.add(this.root);
    const all = []; model.traverse(o => { if (o.isBone) all.push(o); }); const same = b => all.find(o => o.name === b?.name), map = {};
    for (const [k, v] of Object.entries(rig.bones)) map[k] = Array.isArray(v) ? v.map(same) : v && same(v); this.bones = map;
    this.rest = all.map(b => [b, b.position.clone(), b.quaternion.clone()]); this.meshes = []; this.own = [];
    model.traverse(o => { if (o.isMesh) this.meshes.push(o); }); for (const m of this.meshes) m.frustumCulled = false;
    for (const m of this.meshes) {                                                                      // a second copy with just the arms
      const only = rig.arms?.find(a => a.name === m.name); if (!only || !m.isSkinnedMesh) continue;
      const own = new THREE.SkinnedMesh(only.geometry, m.material); own.bind(m.skeleton, m.bindMatrix); own.position.copy(m.position); own.quaternion.copy(m.quaternion); own.scale.copy(m.scale); own.frustumCulled = false; own.visible = false; m.parent.add(own); this.own.push(own);
    }
    this.root.updateWorldMatrix(true, true); this.hands = ['armL', 'armR'].map(k => {                   // how each paw sits at rest, with its toes pointing forward
      const c = map[k]; if (!c || !rig.armed) return null; const q = c[2].getWorldQuaternion(new THREE.Quaternion()), toes = worldPos(c[2], V()).sub(worldPos(c[1], V())).normalize();
      return rig.upright ? new THREE.Quaternion().setFromUnitVectors(toes, FORWARD).multiply(q) : q;
    });
    this.hide();
  }
  hide() { this.root.visible = false; }

  pose(p, firstPerson) {
    const R = this.root, S = p.scale, B = this.bones; R.visible = true; R.position.copy(p.head); R.quaternion.setFromAxisAngle(UP, p.yaw); R.scale.setScalar(S);
    for (const m of this.meshes) m.visible = !firstPerson; for (const m of this.own) m.visible = firstPerson;
    if (!this.rig.armed) { R.position.y += Math.abs(Math.sin(p.phase)) * .04 * S; return; }
    for (const [b, pos, q] of this.rest) { b.position.copy(pos); b.quaternion.copy(q); } R.updateWorldMatrix(true, true);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, arm = i ? B.armR : B.armL, leg = i ? B.legR : B.legL, turn = R.quaternion;
      reachFor(arm, p.hands[i], V(side * .7, -.5, .5).applyQuaternion(turn));
      _q2.copy(p.grips?.[i] || turn).multiply(this.hands[i]); arm[2].quaternion.copy(arm[1].getWorldQuaternion(_p).invert().multiply(_q2)); arm[2].updateWorldMatrix(false, true);
      if (leg && !firstPerson) { const a = p.phase + (i ? 0 : Math.PI * .8); reachFor(leg, V(side * .17, -.53 + Math.max(0, Math.sin(a)) * .07, .32 - Math.cos(a) * .1).multiplyScalar(S).applyQuaternion(turn).add(p.head), V(side * .3, .3, -1).applyQuaternion(turn)); }
    }
  }
}
