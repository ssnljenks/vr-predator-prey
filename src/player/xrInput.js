import * as THREE from 'three';
import { V } from '../core/math.js';

const newHand = () => ({ tracked: false, pos: V(), grip: 0, aim: new THREE.Quaternion(), pad: null });

/** Reads the headset and controllers into the plain input that Locomotion takes. */
export class XRInput {
  constructor(renderer) { this.xr = renderer.xr; this.state = { head: V(), hands: [newHand(), newHand()], turn: 0, reset: false }; }

  /** Returns null when the headset has no position this frame. */
  read() {
    const frame = this.xr.getFrame(), space = this.xr.getReferenceSpace(), s = this.state;
    const viewer = frame && space && frame.getViewerPose(space);
    if (!viewer) return null;
    s.head.copy(viewer.transform.position); s.turn = 0; s.reset = false;
    for (const h of s.hands) { h.tracked = false; h.grip = 0; h.pad = null; }
    for (const src of frame.session.inputSources) {
      const h = s.hands[['left', 'right'].indexOf(src.handedness)];
      const grip = h && src.gripSpace && frame.getPose(src.gripSpace, space);
      if (!grip) continue;
      const aim = frame.getPose(src.targetRaySpace, space), pad = src.gamepad;
      h.tracked = true; h.pos.copy(grip.transform.position); h.aim.copy((aim || grip).transform.orientation);
      h.pad = pad; h.grip = pad?.buttons[1]?.value || 0;
      if (src.handedness === 'right') s.turn = pad?.axes[2] || 0;
      if (pad?.buttons[4]?.pressed) s.reset = true;      // A or X
    }
    return s;
  }

  buzz(i, strength, ms) { try { this.state.hands[i].pad?.hapticActuators?.[0]?.pulse(strength, ms); } catch { /* no motor */ } }
}
