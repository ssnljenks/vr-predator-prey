import * as THREE from 'three';
import { TUNE } from '../tuning.js';

/** One small front paw and one longer back paw, both for the left side, toes up the page. */
function drawPaws() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const blob = (cx, cy, rx, ry, a = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, 7); x.fill(); };
  const claw = (cx, cy, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.moveTo(-2.6, 0); x.lineTo(0, -9); x.lineTo(2.6, 0); x.fill(); x.restore(); };
  const paw = () => {
    for (const [i, a] of [[-1.5, -.75], [-.5, -.25], [.5, .22], [1.5, .75]]) { const px = 64 + Math.sin(a) * 40, py = 82 - Math.cos(a) * 42; blob(px, py, 7.5, 12, a); claw(px + Math.sin(a) * 14, py - Math.cos(a) * 14, a); }
    blob(64, 72, 10, 8); blob(50, 82, 8, 8); blob(78, 82, 8, 8); blob(53, 97, 7, 8); blob(75, 97, 7, 8);                       // front: four toes, five pads
    for (const [a, r] of [[-.62, 34], [-.27, 43], [.02, 46], [.3, 43], [.72, 31]]) { const px = 192 + Math.sin(a) * r * .82, py = 58 - Math.cos(a) * r * .8; blob(px, py, 6, 10, a); claw(px + Math.sin(a) * 12, py - Math.cos(a) * 12, a); }
    blob(192, 50, 9, 7); blob(178, 58, 7, 7); blob(206, 58, 7, 7); blob(181, 73, 7, 8); blob(203, 73, 7, 8); blob(193, 94, 10, 20);  // back: five toes and a long heel
  };
  x.fillStyle = x.shadowColor = 'rgba(255,214,150,.5)'; x.shadowBlur = 7; paw();                                               // pushed-up rim
  x.shadowBlur = 1.5; x.fillStyle = x.shadowColor = '#1a0d06'; paw();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();

/** Draws every footprint in one go. Fading happens on the graphics chip, so old prints cost nothing. */
export class Footprints {
  constructor(scene) {
    const n = TUNE.tracks.most, geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('info', this.info);      // when it was made, and which paw
    this.clock = { value: 0 };
    const mat = new THREE.MeshLambertMaterial({ map: drawPaws(), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = s => {
      s.uniforms.clock = this.clock;
      s.vertexShader = 'attribute vec2 info;uniform float clock;varying float vFresh;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv.x=vMapUv.x*.5+info.y*.5;float age=clamp((clock-info.x)/${TUNE.tracks.lasts.toFixed(1)},0.,1.);vFresh=1.-smoothstep(0.,1.,age);`);
      s.fragmentShader = 'varying float vFresh;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=vFresh;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.25+.9*vFresh*vFresh);');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
    this.tracks = null; this.drawn = 0;
  }

  /** `tracks` is null when nobody should see them. */
  update(tracks, clock) {
    this.mesh.visible = !!tracks; if (!tracks) return;
    this.clock.value = clock; const n = TUNE.tracks.most, T = TUNE.tracks;
    if (tracks !== this.tracks) { this.tracks = tracks; this.drawn = tracks.list[0]?.id || 0; for (let i = 0; i < n; i++) this.info.setXY(i, -1e3, 0); this.info.needsUpdate = true; }
    if (this.drawn >= tracks.next) return;
    for (const p of tracks.list) {
      if (p.id < this.drawn) continue; const i = p.id % n, w = p.back ? T.back : T.front;
      _x.crossVectors(p.dir, p.normal).normalize().multiplyScalar(-p.side * w); _z.copy(p.dir).multiplyScalar(-w);
      _m.makeBasis(_x, p.normal, _z).setPosition(p.pos.x + p.normal.x * .011, p.pos.y + p.normal.y * .011, p.pos.z + p.normal.z * .011);
      this.mesh.setMatrixAt(i, _m); this.info.setXY(i, p.t, p.back ? 1 : 0);
    }
    this.drawn = tracks.next; this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = true;
  }
}
