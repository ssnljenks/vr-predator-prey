import * as THREE from 'three';

/* Photographed surfaces are from Poly Haven (CC0). CREDITS.md lists each one. */
const GLSL = `
varying vec3 vWP;
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gridLine(vec3 p,vec3 n){vec3 d=max(fwidth(p),vec3(1e-4)),g=(.5-abs(fract(p)-.5))/d,l=clamp(1.6-g,0.,1.)*clamp(1.-d*4.,0.,1.);
  l*=vec3(lessThan(abs(n),vec3(.6)));return max(l.x,max(l.y,l.z));}
`;
const worldPos = s => { s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;'); };

/** A plain colour with some variation, and an optional metre grid to judge speed by. Used in the yard. */
function surface(color, { grid = 0, line = .3, scale = [2, 2, 2], rough = .35, emissive = 0, flat = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, emissive, flatShading: flat }), f = v => v.toFixed(3);
  m.onBeforeCompile = s => {
    worldPos(s);
    s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vWP*vec3(${scale.map(f).join(',')});
      float nz=vnoise(q)*.6+vnoise(q*3.1+9.)*.4;
      diffuseColor.rgb*=1.+(nz-.5)*2.*${f(rough)};
      ${grid ? `vec3 fn=normalize(cross(dFdx(vWP),dFdy(vWP)));diffuseColor.rgb*=1.-${f(line)}*gridLine(vWP/${f(grid)}+.013,fn);` : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([grid, line, scale, rough]);
  return m;
}

const loading = new THREE.LoadingManager(), loader = new THREE.TextureLoader(loading), pictures = {};
let left = 0; const waiting = []; loading.onStart = () => { left = 1; }; loading.onLoad = () => { left = 0; waiting.splice(0).forEach(f => f()); };
export const texturesReady = () => left ? new Promise(r => waiting.push(r)) : Promise.resolve();
/** A picture from public/textures. `data` is for bumps and masks, which aren't colours. */
export function picture(name, data = false) {
  if (pictures[name]) return pictures[name];
  const t = pictures[name] = loader.load(`${import.meta.env.BASE_URL}textures/${name}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!data) t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A photographed surface. Shapes bring their own mapping, and a tint in their vertex colours. */
function photo(name, { bump = 1, vary = .3 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: picture(name), normalMap: picture(`${name}_n`, true), normalScale: new THREE.Vector2(bump, bump), vertexColors: true });
  m.onBeforeCompile = s => { worldPos(s); s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=1.+(vnoise(vWP*.7)-.5)*2.*${vary.toFixed(3)};`); };
  m.customProgramCacheKey = () => `photo${vary}`; return m;
}

/** Forest floor: needles and leaves, worn to dirt where `mask` says, and darker close to things. */
export function forestFloor(mask, half) {
  const m = new THREE.MeshLambertMaterial({ map: picture('leaves'), normalMap: picture('leaves_n', true), normalScale: new THREE.Vector2(.9, .9) });
  m.onBeforeCompile = s => {
    worldPos(s); s.uniforms.dirt = { value: picture('dirt') }; s.uniforms.mask = { value: mask };
    s.fragmentShader = 'uniform sampler2D dirt,mask;\n' + GLSL + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 w=vWP.xz;vec4 k=texture2D(mask,w/${(half * 2).toFixed(1)}+.5);if(abs(w.y)>${half.toFixed(1)})k=vec4(1.,.55,0.,1.);
      vec3 a=texture2D(map,vMapUv).rgb,b=texture2D(dirt,w*.31).rgb;float big=vnoise(vec3(w.x*.35,3.,w.y*.35)),fine=dot(a,vec3(.5));
      float d=smoothstep(.35,.65,k.g+(big-.5)*.5+(.25-fine)*.5);
      a=mix(vec3(dot(a,vec3(.35,.5,.15))),a,.5)*vec3(.66,.7,.58);b=mix(vec3(dot(b,vec3(.35,.5,.15))),b,.7)*vec3(.72,.71,.66);
      diffuseColor.rgb*=mix(a,b,d)*(.7+.6*big)*k.r;`);
  };
  return m;
}

/** Leaves cut out of a picture. They stay full in the distance, and `reach` hides small ones far away. */
export function foliage({ reach = 0, map = picture('plants'), cut = .42, bright = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: cut, alphaToCoverage: cut > 0, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = s => {
    if (reach) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      transformed*=1.-smoothstep(${(reach * .7).toFixed(1)},${reach.toFixed(1)},distance(cameraPosition.xz,(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz));
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {vec2 u=dFdx(vMapUv)*1024.,v=dFdy(vMapUv)*1024.;diffuseColor.a*=1.+max(0.,.5*log2(max(dot(u,u),dot(v,v))+1e-6))*.32;}diffuseColor.rgb*=${bright.toFixed(2)};`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  m.customProgramCacheKey = () => `foliage${reach}${cut}${bright}`; return m;
}

/** A soft-edged splash, drawn once. */
function splash() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let n = 7; const r = () => (n = n * 16807 % 2147483647) / 2147483647;
  const dot = (px, py, s, a) => { const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.65, `rgba(255,255,255,${a * .9})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill(); };
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * 52; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 16 + r() * 26, .8); }
  for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 62 + r() * 58; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5 + r() * 6 * (1.5 - d / 120), .9); }
  return new THREE.CanvasTexture(c);
}

/* What each kind of thing is made of: which surface, how many metres one picture covers, and a tint.
   `lay` is how it's cut: boards side by side, one single board, bark round a trunk, or rock. */
export const KINDS = {
  planks: { on: 'siding', tile: 1.9, lay: 'across', tint: 0xd8c8b4, gain: 1.7 }, boards: { on: 'planks', tile: 1.5, lay: 'along', tint: 0xe6dccb, gain: 1.35 },
  wood: { on: 'planks', tile: 1.5, lay: 'along', tint: 0xf2dcc0, gain: 1.7 }, timber: { on: 'planks', tile: 1.5, lay: 'single', tint: 0xf0dfc8, gain: 1.25 }, crate: { on: 'planks', tile: 1.1, lay: 'along', tint: 0xffd9a8, gain: 1.9 },
  roof: { on: 'roof', tile: 1.7, lay: 'along', tint: 0xd8dcd6, gain: 1.15 }, rock: { on: 'rock', tile: 1.9, lay: 'rock', tint: 0xe6e8ea, gain: 1.5 }, cliff: { on: 'rock', tile: 3.6, lay: 'rock', tint: 0xd2d6da, gain: 1.25 },
  bark: { on: 'bark', tile: 1.15, lay: 'round', tint: 0xe2d6ca, gain: 1.05 },
};

/* Muted and matte on purpose. The mood comes from the lighting in stage.js. */
export const makeMaterials = () => ({
  siding: photo('siding', { bump: 1.2 }), planksPhoto: photo('planks'), roofPhoto: photo('roof'), rockPhoto: photo('rock', { bump: 1.5 }), barkPhoto: photo('bark', { bump: 1.4 }),
  yard: surface(0x5f6648, { grid: 1, line: .22, scale: [1.3, 1, 1.3], rough: .4, flat: false }),
  wall: surface(0x787c7a, { grid: 1, scale: [1, 1, 1], rough: .2 }),
  stone: surface(0x827869, { grid: 1, line: .25, scale: [1.6, 2.6, 1.6], rough: .3 }),
  cloth: surface(0x54534a, { scale: [3, 3, 3], rough: .3 }),
  vine: surface(0x557a3c, { scale: [6, 6, 6], rough: .2 }),
  metal: surface(0x4d6472, { scale: [2, 2, 2], rough: .15 }),
  hold: surface(0xc9952c, { scale: [8, 8, 8], rough: .1, emissive: 0x1c1202 }),
  stain: new THREE.MeshLambertMaterial({ color: 0x3a0f0d, alphaMap: splash(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  scratch: surface(0x1c1613, { scale: [1, 1, 1], rough: .1 }),
  paint: new THREE.MeshBasicMaterial({ color: 0xb8b3a4 }),
  leaves: foliage({ bright: .72 }), grass: foliage({ reach: 15, bright: 1.35 }), fern: foliage({ reach: 22, map: picture('fern'), cut: 0, bright: .55 }),
});
