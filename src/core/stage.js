import * as THREE from 'three';
import { TUNE } from '../tuning.js';
import { V, clamp } from './math.js';

/* How each place is lit. Fog is [start, end] in metres. */
const MOODS = {
  yard: { sky: 0x3a4a50, fog: [12, 60], hemi: [0xa9c0c8, 0x54503f, 2.6], moon: [0xe6dcc0, 2.4], torch: 0 },
  lobby: { sky: 0x141d21, fog: [5, 30], hemi: [0xa3b4ba, 0x5c5240, 3], moon: [0x9fb6c8, 1.2], torch: 0 },
  prey: { sky: 0x1b2a30, fog: [3, 30], hemi: [0x86a6b2, 0x3d3c34, 2.5], moon: [0xa9c8d6, 2.6], torch: 16 },
  predator: { sky: 0x2a1a18, fog: [5, 42], hemi: [0xc09a86, 0x4a332b, 3], moon: [0xd8ae98, 2.6], torch: 7 },
  ghost: { sky: 0x24343a, fog: [8, 60], hemi: [0x9fc4cd, 0x45504c, 3.2], moon: [0xa9c6d0, 1.6], torch: 0 },
};

export function makeStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.xr.enabled = true;
  renderer.xr.setFoveation(TUNE.xr.foveation);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;               // nothing that casts a shadow ever moves
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene(); scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 1, 50);
  const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .05, 120);
  const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

  const hemi = new THREE.HemisphereLight(), moon = new THREE.DirectionalLight();
  moon.position.set(18, 30, 12); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.normalBias = .08;
  Object.assign(moon.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 90 });
  const torch = new THREE.SpotLight(0xffe9c4, 0, 22, .8, 1, 1.1);
  const flickers = [0, 1].map(() => new THREE.PointLight(0xffa552, 0, 11, 1.6));
  scene.add(hemi, moon, torch, torch.target, ...flickers);

  const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), new THREE.MeshBasicMaterial({ color: 0xffd28a }), 8); bulbs.frustumCulled = false; scene.add(bulbs);
  let sources = []; const m4 = new THREE.Matrix4(), hot = new THREE.Color();

  return {
    renderer, scene, camera, rig,
    mood(name) {
      const m = MOODS[name]; scene.background.set(m.sky); scene.fog.color.set(m.sky); [scene.fog.near, scene.fog.far] = m.fog;
      hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; moon.color.set(m.moon[0]); moon.intensity = m.moon[1]; torch.intensity = m.torch;
    },
    /** Tell the stage where a map's lamps and fire are. */
    setMap(map) {
      sources = [...(map.lamps || []), map.bulb, map.fire].filter(Boolean).map((p, i) => ({ pos: V(...p), fire: p === map.fire, seed: i * 7.3, level: 1 }));
      for (let i = 0; i < 8; i++) bulbs.setMatrixAt(i, sources[i] ? m4.makeScale(1, sources[i].fire ? 3 : 1, 1).setPosition(sources[i].pos) : m4.makeScale(0, 0, 0));
      bulbs.instanceMatrix.needsUpdate = true; renderer.shadowMap.needsUpdate = true;
    },
    /** Aim the flashlight and make the nearest lamps flicker. */
    light(t, head, dir) {
      torch.position.copy(head); torch.target.position.copy(head).addScaledVector(dir, 4);
      sources.forEach((s, i) => {
        const w = t * 7 + s.seed, n = Math.sin(w) * Math.sin(w * 2.7 + 1) * Math.sin(w * .31);
        s.level = s.fire ? .85 + n * .3 : clamp(n > .32 ? .12 : .8 + Math.sin(w * 5) * .1, .1, 1); bulbs.setColorAt(i, hot.setScalar(s.level));
      });
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
      const near = sources.slice().sort((a, b) => a.pos.distanceToSquared(head) - b.pos.distanceToSquared(head));
      flickers.forEach((l, i) => { const s = near[i]; l.intensity = s ? s.level * (s.fire ? 14 : 9) : 0; if (s) l.position.copy(s.pos); });
    },
    resize() {
      if (renderer.xr.isPresenting) return;
      camera.aspect = innerWidth / innerHeight; camera.fov = 74; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
    },
  };
}
