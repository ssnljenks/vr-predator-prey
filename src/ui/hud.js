import * as THREE from 'three';
import { makePanel } from './panel.js';
import { V } from '../core/math.js';

/** Everything you read while playing: the wrist panel, big messages, and the lobby posts. */
export class Hud {
  constructor(scene, camera) {
    this.panel = makePanel(.13, .1, 256); this.panel.visible = false; scene.add(this.panel);
    this.big = makePanel(.8, .22, 768); this.big.position.set(0, .16, -1.15); this.big.visible = false; camera.add(this.big);
    this.big.material.depthTest = false; this.big.material.transparent = true; this.big.renderOrder = 90; this.left = 0;
    this.text = document.getElementById('message'); this.line = document.getElementById('hud'); this.sign = null;
  }
  say(text, time) { this.big.write(text); this.text.textContent = text; this.left = time; }
  clear() { this.left = 0; this.text.textContent = ''; }

  update(dt, mode) {
    this.left -= dt; const on = this.left > 0;
    this.big.visible = on && mode === 'vr'; this.big.material.opacity = Math.min(1, this.left * 2.5);
    if (!on && this.text.textContent) this.text.textContent = '';
    if (mode !== 'vr') this.panel.visible = false;
  }
  wrist(loco, shown, text) {
    this.panel.visible = shown; this.panel.write(text); this.panel.scale.setScalar(loco.scale);
    this.panel.position.copy(loco.hands[0].pos); this.panel.position.y += .13 * loco.scale; this.panel.lookAt(loco.head);
  }
  screen(text) { const s = text.replace(/\n/g, '    '); if (this.line.textContent !== s) this.line.textContent = s; }

  /** Posts with glowing tops that you touch to choose what to play. */
  pads(list, group) {
    const colors = { mouse: 0xa8967f, random: 0xc9952c, wolf: 0xa8322c, yard: 0x6f9a8c, gore: 0x74090f };
    if (list.length) { this.sign = makePanel(2.2, .8, 768); this.sign.position.set(0, 2, 56.2); group.add(this.sign); this.lobby(''); }
    return list.map(p => {
      const at = V(...p.pos), orb = new THREE.Mesh(new THREE.IcosahedronGeometry(.12, 1), new THREE.MeshLambertMaterial({ color: colors[p.id], emissive: colors[p.id], emissiveIntensity: .35, flatShading: true }));
      orb.position.copy(at); group.add(orb);
      const label = makePanel(.5, .13, 256); label.write(p.label); label.position.copy(at).add(V(0, .28, 0)); group.add(label);
      return { id: p.id, at, label };
    });
  }
  /** The practice yard's tuning buttons and the board that shows the numbers. */
  dials(map, group) {
    if (!map.dials) return null;
    const colors = { animal: 0x6f9a8c, gravity: 0x7a6aa8, speed: 0xc9952c, power: 0xa8322c, reset: 0x8a8f90 }, geo = new THREE.IcosahedronGeometry(.075, 1);
    const board = makePanel(1.9, .84, 1024); board.position.set(...map.board.pos); board.rotation.y = map.board.yaw; group.add(board);
    const list = map.dials.map(d => {
      const at = V(...d.pos), orb = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colors[d.id], emissive: colors[d.id], emissiveIntensity: .4, flatShading: true })); orb.position.copy(at); group.add(orb);
      const label = makePanel(.36, .13, 256); label.write(d.label); label.position.copy(at).add(V(-.14, .2, 0)); label.rotation.y = map.board.yaw; group.add(label); return { ...d, at, orb, down: false };
    });
    return { board, list };
  }
  lobby(result) { this.clear(); this.sign?.write(result ? `${result}\nTouch a post to go again` : 'FERAL\nTouch a post to choose'); }
}
