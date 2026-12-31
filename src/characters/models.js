import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, UP } from '../core/math.js';
import { PARTS } from '../game/anatomy.js';
import { RiggedAnimal } from './riggedModel.js';

/*
 * Placeholder animals made of simple flat-coloured shapes. Each one is a head, a body,
 * one arm segment and a paw. Sizes are for a person-sized body: the head is at 0,0,0
 * looking down -Z, and the game scales the whole animal.
 */
const ball = (d = 1) => new THREE.IcosahedronGeometry(1, d);
const cone = (n = 5) => new THREE.ConeGeometry(1, 1, n);
const tube = (a, b, n = 7) => new THREE.CylinderGeometry(a, b, 1, n);

function build(parts) {
  return mergeGeometries(parts.map(([geo, color, pos, scale, rot = [0, 0, 0]]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale)));
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
  }));
}
const both = f => [...f(-1), ...f(1)];

function paw({ fur, pad, claw, size = 1, clawLength = .05 }) {
  const parts = [[ball(), fur, [0, .005, 0], [.075 * size, .05 * size, .085 * size]], [ball(0), pad, [0, -.03 * size, 0], [.05 * size, .025 * size, .055 * size]]];
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) / 1.5, x = u * .055 * size, z = (-.075 + u * u * .02) * size;
    parts.push([ball(0), fur, [x, -.008, z], [.026 * size, .028 * size, .038 * size]]);
    parts.push([cone(4), claw, [x * 1.1, -.016, z - .035 * size - clawLength * .4], [.011 * size, clawLength, .011 * size], [-Math.PI / 2 - .35, 0, 0]]);
  }
  return build(parts);
}

/** The mouse in the lumps it tears into, matching game/anatomy.js, plus the whole body while it's alive. */
function mousePieces(fur, light, pink, white) {
  const lumps = {
    chest: [[ball(), fur, [0, 0, 0], [.2, .17, .185]], [ball(), light, [0, -.01, -.065], [.145, .13, .135]]],
    belly: [[ball(), fur, [0, 0, 0], [.235, .19, .225]], [ball(), light, [0, .01, -.075], [.175, .165, .165]]],
    leg: [[ball(), fur, [0, .03, 0], [.08, .085, .095]], [ball(0), pink, [0, -.05, -.09], [.055, .028, .11]],
      ...[-1, 0, 1].map(i => [ball(0), pink, [i * .032, -.055, -.19], [.018, .018, .03]])],
    tail: [[tube(.55, 1, 5), pink, [0, -.05, -.13], [.035, .24, .035], [1.4, 0, 0]], [tube(.6, .95, 5), pink, [.015, .0, .06], [.023, .2, .023], [1.05, 0, -.15]], [cone(5), pink, [.05, .1, .19], [.014, .2, .014], [.6, 0, -.3]]],
  };
  const moved = (list, [x, y, z], flip = 1) => list.map(([g, c, p, sc, r]) => [g.clone(), c, [p[0] * flip + x, p[1] + y, p[2] + z], sc, r]);
  const whole = [...moved(lumps.chest, PARTS.chest.at), ...moved(lumps.belly, PARTS.belly.at), ...moved(lumps.leg, PARTS.legL.at), ...moved(lumps.leg, PARTS.legR.at), ...moved(lumps.tail, PARTS.tail.at)];
  return {
    body: build(whole),
    pieces: {
      chest: build(lumps.chest), belly: build(lumps.belly), leg: build(lumps.leg), tail: build(lumps.tail),
      arm: build([[tube(1, .85), fur, [0, -.0, 0], [.047, .44, .047]], [ball(), fur, [0, .19, 0], [.058, .06, .058]], [ball(), pink, [0, -.27, -.01], [.07, .05, .08]],
        ...[-1, 0, 1].flatMap(i => [[ball(0), pink, [i * .042, -.29, -.075], [.024, .026, .035]], [cone(4), white, [i * .045, -.298, -.12], [.009, .03, .009], [-Math.PI / 2 - .35, 0, 0]]])]),
    },
    arm: build([[tube(.8, 1.1), fur, [0, .5, 0], [.045, 1, .045]]]),
  };
}

function mouse() {
  const fur = 0x7d6f62, light = 0xa8967f, pink = 0xa56b66, dark = 0x17130f, white = 0xd9d2c0;
  return {
    head: build([
      [ball(), fur, [0, 0, .02], [.21, .2, .21]], [cone(7), fur, [0, -.045, -.24], [.13, .26, .11], [-Math.PI / 2, 0, 0]],
      [ball(0), pink, [0, -.04, -.37], [.038, .033, .033]],
      ...both(s => [
        [new THREE.CylinderGeometry(1, 1, 1, 10), fur, [s * .22, .21, .04], [.17, .045, .17], [Math.PI / 2, 0, s * -.3]],
        [new THREE.CylinderGeometry(1, 1, 1, 10), pink, [s * .22, .21, .012], [.12, .03, .12], [Math.PI / 2, 0, s * -.3]],
        [ball(), white, [s * .1, .07, -.15], [.06, .07, .05]], [ball(0), dark, [s * .105, .072, -.192], [.03, .036, .02]],
        [cone(3), dark, [s * .12, -.05, -.27], [.004, .24, .004], [0, 0, s * -1.35]], [cone(3), dark, [s * .12, -.075, -.26], [.004, .22, .004], [0, 0, s * -1.65]],
        [new THREE.BoxGeometry(1, 1, 1), white, [s * .017, -.125, -.3], [.028, .06, .014]]]),
    ]),
    ...mousePieces(fur, light, pink, white),
    paw: paw({ fur: pink, pad: 0x8a5551, claw: white, size: .9, clawLength: .028 }),
  };
}

function wolf() {
  const fur = 0x3d4247, ruff = 0x565c60, light = 0x7c7d78, dark = 0x15171a, tooth = 0xd8cfb4, red = 0x5e1a1c;
  const spikes = (n, rad, y, z, len, color) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cone(4), color, [Math.sin(a) * rad, y + Math.cos(a) * rad * .8, z], [.07, len, .05], [1.9, 0, -a]]; });
  const teeth = [-.055, -.025, .025, .055].flatMap((x, i) => { const k = i % 3 ? .035 : .07; return [[cone(4), tooth, [x, -.12 - k * .3, -.4], [.012, k, .012], [Math.PI, 0, 0]]]; });
  return {
    head: build([
      [ball(), fur, [0, .02, .02], [.21, .19, .22]], [new THREE.BoxGeometry(1, 1, 1), light, [0, -.055, -.29], [.15, .11, .28]],
      [new THREE.BoxGeometry(1, 1, 1), fur, [0, .015, -.25], [.12, .07, .26], [.12, 0, 0]], [ball(0), dark, [0, .005, -.44], [.045, .035, .035]],
      [new THREE.BoxGeometry(1, 1, 1), red, [0, -.125, -.25], [.11, .03, .24]], [new THREE.BoxGeometry(1, 1, 1), light, [0, -.185, -.22], [.12, .045, .27], [.22, 0, 0]], ...teeth,
      ...both(s => [
        [cone(4), fur, [s * .13, .27, .06], [.085, .27, .05], [-.12, 0, s * -.2]], [cone(4), red, [s * .13, .25, .032], [.05, .18, .03], [-.12, 0, s * -.2]],
        [new THREE.BoxGeometry(1, 1, 1), dark, [s * .1, .125, -.17], [.12, .035, .07], [0, 0, s * .45]], [cone(4), light, [s * .2, -.05, -.02], [.09, .2, .06], [0, 0, s * -2.1]]]),
    ]),
    eyes: build(both(s => [[ball(0), 0xffc31f, [s * .1, .075, -.175], [.034, .022, .03], [0, 0, s * .45]]])),
    body: build([
      [ball(), fur, [0, -.36, .08], [.27, .28, .28]], [ball(), light, [0, -.36, -.06], [.17, .22, .18]], ...spikes(9, .2, -.2, .03, .24, ruff), ...spikes(7, .17, -.36, .2, .22, fur),
      [ball(0), fur, [0, -.4, .47], [.09, .1, .22], [.35, 0, 0]], [cone(5), light, [0, -.5, .72], [.07, .22, .07], [2, 0, 0]],
    ]),
    arm: build([[tube(.75, 1.2), fur, [0, .5, 0], [.058, 1, .058]]]),
    paw: paw({ fur, pad: dark, claw: tooth, size: 1.3, clawLength: .075 }),
  };
}
const MODELS = { mouse, wolf };

/** The separate parts of a prey animal, for bodies. */
export function pieceModels(species) { const m = MODELS[species](); return { head: m.head, ...m.pieces }; }

/** A torn end: skin rim, raw muscle and a bone sticking out along +Y. Radius 1. */
export const stumpModel = () => build([
  [tube(1, 1.02, 9), 0x4a1214, [0, -.06, 0], [1, .16, 1]], [tube(.6, .86, 8), 0x9c2a2c, [0, .1, 0], [1, .22, 1]], [ball(0), 0xb5423d, [.42, .16, .2], [.26, .16, .24]], [ball(0), 0x7c1a1e, [-.36, .16, -.28], [.28, .15, .26]],
  [tube(.75, 1, 6), 0xd8cba6, [0, .3, 0], [.24, .6, .24]], [ball(0), 0x9a4a3c, [0, .6, 0], [.17, .08, .17]],
]);
/** What spills out of a torso. */
export const gutsModel = () => build([[0, .2, .1, 0], [.3, .12, -.2, 1.2], [-.28, .25, 0, 2.2], [.05, .55, .1, .6], [-.1, .85, -.05, 1.7]].map(([x, y, z, t], i) =>
  [new THREE.TorusGeometry(.27, .1, 5, 8, 4.6), i % 2 ? 0xa8625c : 0x8c3f42, [x, y, z], [1, 1, 1], [t, t * 1.7, t * .6]]));

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V(), _p = V(), _x = V(), _y = V(), _z = V();
const _sh = V(), _el = V(), _d = V(), _h = V(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Draws every animal of one species in a handful of draw calls, however many there are. */
export class AnimalPool {
  constructor(species, max, scene) {
    const model = MODELS[species](), solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const make = (geo, mat, n) => { const i = new THREE.InstancedMesh(geo, mat, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, HIDE); scene.add(i); return i; };
    this.max = max;
    this.parts = { head: make(model.head, solid, max), body: make(model.body, solid, max), arm: make(model.arm, solid, max * 4), paw: make(model.paw, solid, max * 2) };
    if (model.eyes) this.parts.eyes = make(model.eyes, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), max);
    this.ghost = make(mergeGeometries([model.head, model.body]), new THREE.MeshBasicMaterial({ color: 0xff3528, transparent: true, opacity: .8, depthTest: false, depthWrite: false, fog: false }), max);
    this.ghost.renderOrder = 50; this.ghost.visible = false;
    this.shade = make(new THREE.CircleGeometry(.3, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .45, depthWrite: false }), max);
    this.all = [...Object.values(this.parts), this.ghost, this.shade];
  }

  /** Swap the placeholder for a loaded model. The outline and shadow stay as they are. */
  useModel(rig, scene) {
    this.rigged?.forEach(r => r.root.removeFromParent()); this.rigged = Array.from({ length: this.max }, () => new RiggedAnimal(rig, scene));
    for (const m of Object.values(this.parts)) m.visible = false;
  }

  hide(i) {
    this.rigged?.[i].hide();
    for (const k of ['head', 'body', 'eyes']) this.parts[k]?.setMatrixAt(i, HIDE);
    for (let k = 0; k < 4; k++) this.parts.arm.setMatrixAt(i * 4 + k, HIDE);
    for (let k = 0; k < 2; k++) this.parts.paw.setMatrixAt(i * 2 + k, HIDE);
    this.ghost.setMatrixAt(i, HIDE); this.shade.setMatrixAt(i, HIDE);
  }

  /** `p` is a player from round.js. firstPerson hides the head and body so you only see your arms. */
  pose(i, p, { firstPerson = false, eye = null } = {}) {
    const S = p.scale; _q.setFromAxisAngle(UP, p.yaw);
    if (firstPerson) for (const k of ['head', 'body', 'eyes']) this.parts[k]?.setMatrixAt(i, HIDE);
    else { _m.compose(p.head, _q, _s.setScalar(S)); for (const k of ['head', 'body', 'eyes']) this.parts[k]?.setMatrixAt(i, _m); }
    // Far-off outlines are drawn bigger so a mouse across the map is still easy to spot.
    if (eye) this.ghost.setMatrixAt(i, _m.compose(p.head, _q, _s.setScalar(S * Math.max(1, eye.distanceTo(p.head) / 11))));
    if (this.rigged) this.rigged[i].pose(p, firstPerson);
    this.shade.setMatrixAt(i, p.head.y < 1.6 * S ? _m.compose(_p.set(p.head.x, .02, p.head.z), _q2.identity(), _s.setScalar(S)) : HIDE);

    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1, hand = p.hands[k], L = .4 * S;
      _sh.set(side * .19, -.27, .04).multiplyScalar(S).applyQuaternion(_q).add(p.head);
      // Bend the elbow out and down, stretching the arm if the hand is too far away.
      _d.copy(hand).sub(_sh); const reach = _d.length() || .001, bend = Math.sqrt(Math.max(0, L * L - reach * reach / 4)); _d.divideScalar(reach);
      _h.set(side * .7, -.5, .5).applyQuaternion(_q); _h.addScaledVector(_d, -_h.dot(_d)).normalize();
      _el.lerpVectors(_sh, hand, .5).addScaledVector(_h, bend);
      this._limb(i * 4 + k * 2, _sh, _el, S * 1.1); this._limb(i * 4 + k * 2 + 1, _el, hand, S);
      const turn = p.grips?.[k];
      if (!turn) _q2.copy(_q);
      this.parts.paw.setMatrixAt(i * 2 + k, _m.compose(hand, turn || _q2, _s.setScalar(S)));
    }
  }
  _limb(i, a, b, S) {
    _p.copy(b).sub(a); const len = _p.length() || .001;
    this.parts.arm.setMatrixAt(i, _m.compose(a, _q2.setFromUnitVectors(UP, _p.divideScalar(len)), _s.set(S, len, S)));
  }
  flush() { for (const m of this.all) m.instanceMatrix.needsUpdate = true; }
}

/**
 * Which way a real player's paw should face. Palms face inward when held out, like your
 * own hands, and flatten onto whatever they touch.
 */
export function pawTurn(out, hand, aim, yaw, right, dt) {
  _q.setFromAxisAngle(UP, yaw).multiply(aim); _z.set(0, 0, -1).applyQuaternion(_q);
  if (hand.touch || hand.slide) _y.copy(hand.normal); else _y.set(right ? .8 : -.8, .6, 0).applyQuaternion(_q);
  const into = Math.min(.4, Math.max(0, -_z.dot(_y)));                      // reaching straight at a wall points the claws up it
  _z.addScaledVector(_x.set(0, 1, 0).applyQuaternion(_q), into).addScaledVector(_y, -_z.dot(_y));
  if (_z.lengthSq() < 1e-6) return;
  _z.normalize().multiplyScalar(Math.sqrt(1 - into * into)).addScaledVector(_y, -into);
  _y.addScaledVector(_z, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z.negate()).normalize(); _y.crossVectors(_z, _x);
  out.slerp(_q2.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)), 1 - Math.exp(-30 * dt));
}
