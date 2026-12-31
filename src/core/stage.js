import * as THREE from 'three';
import { TUNE } from '../tuning.js';
import { V, clamp } from './math.js';

/** The night sky: lighter at the horizon where it meets the mist, with a moon and a few stars. */
function makeSky(toMoon) {
  const u = { low: { value: new THREE.Color() }, high: { value: new THREE.Color() }, moon: { value: new THREE.Color() }, to: { value: toMoon } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position*50.,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 low,high,moon,to;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      void main(){vec3 n=normalize(d);float up=smoothstep(.12,.75,n.y);vec3 c=mix(low,high,up);float m=dot(n,to);
      c+=moon*(smoothstep(.99935,.9995,m)*.9+pow(max(m,0.),220.)*.16+pow(max(m,0.),14.)*.07);vec3 q=n*90.,f=fract(q)-.5;float s=h(floor(q));c+=vec3(.5)*step(.993,s)*smoothstep(.22,.0,length(f))*up;
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` }));
  sky.frustumCulled = false; sky.renderOrder = -10; return { sky, u };
}

/** Two crossed sheets of flame for the campfire. */
function makeFlame() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.globalCompositeOperation = 'lighter';
  for (const [px, w, h, a] of [[32, 20, 118, .5], [22, 13, 78, .5], [43, 12, 88, .45], [32, 11, 70, .9]]) { x.save(); x.translate(px, 124); x.scale(w / 50, h / 100); const g = x.createRadialGradient(0, -26, 2, 0, -34, 64); g.addColorStop(0, `rgba(255,225,150,${a})`); g.addColorStop(.4, `rgba(255,130,35,${a * .7})`); g.addColorStop(1, 'rgba(160,20,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -100); x.bezierCurveTo(14, -66, 50, -42, 42, -14); x.quadraticCurveTo(30, 2, 0, 0); x.quadraticCurveTo(-30, 2, -42, -14); x.bezierCurveTo(-50, -42, -10, -60, 0, -100); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .62).translate(0, .29, 0), mat); m.rotation.y = i * 1.047; g.add(m); } g.visible = false; return g;
}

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
  const { sky, u: skyLook } = makeSky(moon.position.clone().normalize()), flame = makeFlame(); scene.add(sky, flame);
  let sources = []; const m4 = new THREE.Matrix4(), hot = new THREE.Color();

  return {
    renderer, scene, camera, rig,
    mood(name) {
      const m = MOODS[name]; scene.background.set(m.sky); scene.fog.color.set(m.sky); [scene.fog.near, scene.fog.far] = m.fog;
      hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; moon.color.set(m.moon[0]); moon.intensity = m.moon[1]; torch.intensity = m.torch;
      skyLook.low.value.set(m.sky); skyLook.high.value.set(m.sky).multiplyScalar(.22); skyLook.moon.value.set(m.moon[0]);
    },
    /** Tell the stage where a map's lamps and fire are. */
    setMap(map) {
      sources = [...(map.lamps || []), map.bulb, map.fire].filter(Boolean).map((p, i) => ({ pos: V(...p), fire: p === map.fire, seed: i * 7.3, level: 1 }));
      for (let i = 0; i < 8; i++) bulbs.setMatrixAt(i, sources[i] && !sources[i].fire ? m4.makeScale(1, 1, 1).setPosition(sources[i].pos) : m4.makeScale(0, 0, 0));
      flame.visible = !!map.fire; if (map.fire) flame.position.set(...map.fire);
      bulbs.instanceMatrix.needsUpdate = true; renderer.shadowMap.needsUpdate = true;
    },
    /** Redraw the still shadows, once everything has arrived. */
    refresh() { renderer.shadowMap.needsUpdate = true; },
    /** Aim the flashlight and make the nearest lamps flicker. */
    light(t, head, dir) {
      torch.position.copy(head); torch.target.position.copy(head).addScaledVector(dir, 4);
      sources.forEach((s, i) => {
        const w = t * 7 + s.seed, n = Math.sin(w) * Math.sin(w * 2.7 + 1) * Math.sin(w * .31);
        s.level = s.fire ? .85 + n * .3 : clamp(n > .32 ? .12 : .8 + Math.sin(w * 5) * .1, .1, 1); bulbs.setColorAt(i, hot.setScalar(s.level));
      });
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
      const near = sources.slice().sort((a, b) => a.pos.distanceToSquared(head) - b.pos.distanceToSquared(head));
      flickers.forEach((l, i) => { const s = near[i]; l.intensity = s ? s.level * (s.fire ? 14 : 9) : 0; if (s) { l.position.copy(s.pos); if (s.fire) { l.position.y += .45; flame.scale.set(.9 + s.level * .15, .55 + s.level * .55, .9 + s.level * .15); flame.rotation.y = Math.sin(t * 1.7) * .3; } } });
    },
    resize() {
      if (renderer.xr.isPresenting) return;
      camera.aspect = innerWidth / innerHeight; camera.fov = 74; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
    },
  };
}
