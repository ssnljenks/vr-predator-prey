import * as THREE from 'three';
import { TUNE } from '../tuning.js';

export function makeStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.xr.enabled = true;
  renderer.xr.setFoveation(TUNE.xr.foveation);
  renderer.shadowMap.enabled = true;
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene(), sky = new THREE.Color(0xb9cdd0);
  scene.background = sky; scene.fog = new THREE.Fog(sky, 18, 75);
  const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .05, 120);
  const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

  scene.add(new THREE.HemisphereLight(0xdcecf2, 0x7a7058, 2.4));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
  sun.position.set(18, 30, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 80 });
  scene.add(sun);
  // The yard never moves, so its shadows are drawn once.
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  const resize = () => {
    if (renderer.xr.isPresenting) return;
    camera.aspect = innerWidth / innerHeight; camera.fov = 74; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);
  return { renderer, scene, camera, rig, resize };
}
