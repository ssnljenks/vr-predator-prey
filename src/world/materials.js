import * as THREE from 'three';

/* Patterns are worked out from world position, so they line up across any shape and
   give the eye something to judge speed by. */
const GLSL = `
varying vec3 vWP;
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gridLine(vec3 p,vec3 n){vec3 d=max(fwidth(p),vec3(1e-4)),g=(.5-abs(fract(p)-.5))/d,l=clamp(1.6-g,0.,1.)*clamp(1.-d*4.,0.,1.);
  l*=vec3(lessThan(abs(n),vec3(.6)));return max(l.x,max(l.y,l.z));}
`;

function surface(color, { grid = 0, line = .3, scale = [2, 2, 2], rough = .35, emissive = 0, flat = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, emissive, flatShading: flat });
  const f = v => v.toFixed(3);
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vWP*vec3(${scale.map(f).join(',')});
      float nz=vnoise(q)*.6+vnoise(q*3.1+9.)*.4;
      diffuseColor.rgb*=1.+(nz-.5)*2.*${f(rough)};
      ${grid ? `vec3 fn=normalize(cross(dFdx(vWP),dFdy(vWP)));diffuseColor.rgb*=1.-${f(line)}*gridLine(vWP/${f(grid)}+.013,fn);` : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([grid, line, scale, rough]);
  return m;
}

/* Muted and matte on purpose. The mood comes from the lighting in stage.js. */
export const makeMaterials = () => ({
  ground: surface(0x4d5139, { scale: [.9, 1, .9], rough: .55, flat: false }),
  yard: surface(0x5f6648, { grid: 1, line: .22, scale: [1.3, 1, 1.3], rough: .4, flat: false }),
  wall: surface(0x787c7a, { grid: 1, scale: [1, 1, 1], rough: .2 }),
  stone: surface(0x827869, { grid: 1, line: .25, scale: [1.6, 2.6, 1.6], rough: .3 }),
  rock: surface(0x676c6b, { scale: [1.2, 1.2, 1.2], rough: .3 }),
  cliff: surface(0x4c5150, { scale: [.5, .9, .5], rough: .6 }),
  crate: surface(0x7d5b3c, { grid: .5, line: .35, scale: [1, 8, 1], rough: .2 }),
  wood: surface(0x7b5e42, { grid: .3, line: .4, scale: [6, 6, 1.2], rough: .25 }),
  planks: surface(0x5f5346, { grid: .36, line: .45, scale: [1.4, 5, 1.4], rough: .35 }),
  timber: surface(0x5a4836, { scale: [4, 4, 4], rough: .3 }),
  roof: surface(0x3d3a3b, { grid: .5, line: .4, scale: [2, 2, 2], rough: .35 }),
  cloth: surface(0x54534a, { scale: [3, 3, 3], rough: .3 }),
  bark: surface(0x53423a, { scale: [8, 1.6, 8], rough: .4 }),
  vine: surface(0x557a3c, { scale: [6, 6, 6], rough: .2 }),
  metal: surface(0x4d6472, { scale: [2, 2, 2], rough: .15 }),
  hold: surface(0xc9952c, { scale: [8, 8, 8], rough: .1, emissive: 0x1c1202 }),
  leaves: surface(0x33472f, { scale: [2, 2, 2], rough: .35 }),
  needles: surface(0x26392f, { scale: [1.5, 1.5, 1.5], rough: .35 }),
  stain: surface(0x33100f, { scale: [5, 5, 5], rough: .5 }),
  scratch: surface(0x1c1613, { scale: [1, 1, 1], rough: .1 }),
  paint: new THREE.MeshBasicMaterial({ color: 0xb8b3a4 }),
});
