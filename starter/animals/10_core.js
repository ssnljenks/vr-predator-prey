import * as THREE from 'three';

/* =====================================================================
   TUNING: change these numbers to alter the feel
   ===================================================================== */
const TUNE = {
  gore: 1,                 // 0 = none, 1 = normal, 2 = ridiculous
  gravity: 9, launch: 1.2, maxSpeed: 8,
  ripDistance: 0.32,       // metres you must pull apart (in VR) before something tears
  huntTime: 180, preyCount: 6,
  food: 8, lives: 3,
  micSensitivity: 1, brightness: 1,
  furLayers: 7, furLayersVR: 5,
  snapTurn: Math.PI / 6
};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp, UP=V(0,1,0), PI=Math.PI;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const rnd=(a=0,b=1)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];
let _seed=1;const sr=(a=0,b=1)=>{_seed=(_seed*16807)%2147483647;return a+(b-a)*(_seed/2147483647);},reseed=s=>{_seed=s;};
const rgb=h=>{const c=new THREE.Color(h);return [c.r,c.g,c.b];}, mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const hash3=(x,y,z)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(z|0,2147483629);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
function noise(x,y,z=0){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
  const L=(p,q,t)=>p+(q-p)*t;return L(L(L(hash3(X,Y,Z),hash3(X+1,Y,Z),a),L(hash3(X,Y+1,Z),hash3(X+1,Y+1,Z),a),b),L(L(hash3(X,Y,Z+1),hash3(X+1,Y,Z+1),a),L(hash3(X,Y+1,Z+1),hash3(X+1,Y+1,Z+1),a),b),c);}
const fbm=(x,y,z=0)=>noise(x,y,z)*.55+noise(x*2.1,y*2.1,z*2.1+7)*.3+noise(x*4.3,y*4.3,z*4.3+13)*.15;

/* merge plain geometries (position, normal, uv, color) into one */
function merge(list){
  let nv=0,ni=0;for(const g of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count;}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),C=new Float32Array(nv*3).fill(1),I=new Uint32Array(ni);let o=0,q=0;
  for(const g of list){const k=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);if(g.attributes.color)C.set(g.attributes.color.array,o*3);
    if(g.index)for(let i=0;i<g.index.count;i++)I[q++]=g.index.array[i]+o;else for(let i=0;i<k;i++)I[q++]=i+o;o+=k;}
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(P,3));r.setAttribute('normal',new THREE.BufferAttribute(N,3));r.setAttribute('uv',new THREE.BufferAttribute(U,2));r.setAttribute('color',new THREE.BufferAttribute(C,3));r.setIndex(new THREE.BufferAttribute(I,1));return r;}
function paint(g,f){const n=g.attributes.position.count,c=new Float32Array(n*3),p=g.attributes.position.array;for(let i=0;i<n;i++){const k=typeof f==='function'?f(p[i*3],p[i*3+1],p[i*3+2],i):f;c.set(k,i*3);}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;}
const xf=(g,p,r,s)=>{const m=new THREE.Matrix4().compose(p||V(),r instanceof THREE.Quaternion?r:new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r||[0,0,0]))),s?(typeof s==='number'?V(s,s,s):s):V(1,1,1));return g.applyMatrix4(m);};
const aim=(d)=>new THREE.Quaternion().setFromUnitVectors(UP,d.clone().normalize());

/* ---------- Renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.xr.enabled=true;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x0b0d0c,6,40);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.05,160),rig=new THREE.Group();rig.add(camera);scene.add(rig);
const hemi=new THREE.HemisphereLight(0xffffff,0x444444,1),sun=new THREE.DirectionalLight(0xffffff,2);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:130});sun.shadow.autoUpdate=false;
const torch=new THREE.SpotLight(0xfff0cf,0,22,.6,.7,1.4);scene.add(hemi,sun,sun.target,torch,torch.target);
