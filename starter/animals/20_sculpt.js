/* =====================================================================
   SCULPTING: animals are smooth blends of simple shapes, turned into a
   skinned mesh. Every triangle knows which body piece it belongs to, so
   any piece can be torn off the living mesh.
   ===================================================================== */
const PIECES=['chest','belly','head','armL','armR','legL','legR','tail'];
const EDGE={head:'chest',armL:'chest',armR:'chest',belly:'chest',legL:'belly',legR:'belly',tail:'belly'};   // child -> parent
const BONES=['root','chest','neck','head','jaw','aLu','aLl','aLf','aRu','aRl','aRf','lLu','lLl','lLf','lRu','lRl','lRf','t1','t2'];
const BPAR={chest:'root',neck:'chest',head:'neck',jaw:'head',aLu:'chest',aLl:'aLu',aLf:'aLl',aRu:'chest',aRl:'aRu',aRf:'aRl',lLu:'root',lLl:'lLu',lLf:'lLl',lRu:'root',lRl:'lRu',lRf:'lRl',t1:'root',t2:'t1'};
const BI=Object.fromEntries(BONES.map((b,i)=>[b,i]));

class Sculpt{
  constructor(){this.layers=[[]];this.res=[.02];this.L=0;this.hard=[];this.joint={};this.cut={};}
  layer(res){this.layers.push([]);this.res.push(res);this.L=this.layers.length-1;return this;}
  base(){this.L=0;return this;}
  cone(bone,piece,a,b,ra,rb=ra,k=.06){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];this.layers[this.L].push({t:0,a,d:[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ra,rb,k,bone:BI[bone],piece:PIECES.indexOf(piece),m,br:Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/2+Math.max(ra,rb)});return this;}
  ell(bone,piece,c,r,rot=null,k=.06,sub=false){const e=rot&&new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))).transpose().elements;
    this.layers[this.L].push({t:1,m:c,r,rot:e,k,sub,bone:BI[bone],piece:PIECES.indexOf(piece),br:Math.max(...r)});return this;}
  dig(c,r,rot,k=.02){return this.ell('head','head',c,r,rot,k,true);}
  /* crisp details: eyes, teeth, claws, antlers, quills */
  add(g,bone,piece,color){if(color)paint(g,color);this.hard.push({g,bone:BI[bone],piece:PIECES.indexOf(piece)});return this;}
  spike(bone,piece,p,dir,len,r,color,seg=6){const g=new THREE.ConeGeometry(r,len,seg,1,true);g.translate(0,len/2,0);xf(g,V(...p),aim(V(...dir)));return this.add(g,bone,piece,color);}
  eye(p,dir,r,iris,slit=1,shine){const g=new THREE.SphereGeometry(r,18,14);g.rotateX(PI/2);const ic=rgb(iris),n=g.attributes.position;
    paint(g,(x,y,z)=>{const f=y/r,a=Math.hypot(x/r/slit,z/r);return f<.25?[.012,.008,.006]:a<.38?[.004,.004,.005]:a<.8?mix3(ic,[ic[0]*.35,ic[1]*.3,ic[2]*.25],smooth(.45,.8,a)):[.03,.02,.015];});
    xf(g,V(...p),aim(V(...dir)));this.add(g,'head','head');{const L=new THREE.TorusGeometry(r*.93,r*.2,7,20);L.scale(1.08,.86,1);const q=new THREE.Quaternion().setFromUnitVectors(V(0,0,1),V(...dir).normalize());xf(L,V(...p).addScaledVector(V(...dir).normalize(),r*.3),q);this.add(L,'head','head',[.012,.008,.007]);}const d=V(...dir).normalize();const w=V(p[0]+d.x*r*.86+r*.1,p[1]+d.y*r*.86+r*.38,p[2]+d.z*r*.86);return this.add(xf(new THREE.SphereGeometry(r*.17,6,5),w),'head','head',[1.6,1.6,1.6]);}
}
function pd(o,x,y,z){
  if(o.t===0){const X=x-o.a[0],Y=y-o.a[1],Z=z-o.a[2],d=o.d;let h=(X*d[0]+Y*d[1]+Z*d[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);h=h<0?0:h>1?1:h;return Math.hypot(X-d[0]*h,Y-d[1]*h,Z-d[2]*h)-(o.ra+(o.rb-o.ra)*h);}
  let X=x-o.m[0],Y=y-o.m[1],Z=z-o.m[2];const e=o.rot;if(e){const a=e[0]*X+e[3]*Y+e[6]*Z,b=e[1]*X+e[4]*Y+e[7]*Z;Z=e[2]*X+e[5]*Y+e[8]*Z;X=a;Y=b;}
  const r=o.r,k0=Math.hypot(X/r[0],Y/r[1],Z/r[2]),k1=Math.hypot(X/(r[0]*r[0]),Y/(r[1]*r[1]),Z/(r[2]*r[2]));return k1<1e-6?-Math.min(...r):k0*(k0-1)/k1;}
function sdf(L,x,y,z){let d=9;
  for(const o of L){const far=Math.hypot(x-o.m[0],y-o.m[1],z-o.m[2])-o.br;
    if(o.sub){if(far>o.k-d&&far>.03)continue;const e=-pd(o,x,y,z),h=Math.max(o.k-Math.abs(d-e),0)/o.k;d=Math.max(d,e)+h*h*o.k*.25;continue;}
    if(far>d+o.k)continue;const e=pd(o,x,y,z),h=Math.max(o.k-Math.abs(d-e),0)/o.k;d=Math.min(d,e)-h*h*o.k*.25;}
  return d;}

/* surface nets: field -> smooth mesh */
function polygonise(f,lo,hi,res,proj=true){
  const nx=Math.ceil((hi[0]-lo[0])/res)+1,ny=Math.ceil((hi[1]-lo[1])/res)+1,nz=Math.ceil((hi[2]-lo[2])/res)+1,F=new Float32Array(nx*ny*nz).fill(1),B=4,lim=res*B*1.05;
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const c=f(lo[0]+(i+1.5)*res,lo[1]+(j+1.5)*res,lo[2]+(k+1.5)*res),near=Math.abs(c)<lim;
    for(let c2=k;c2<Math.min(k+B,nz);c2++)for(let b=j;b<Math.min(j+B,ny);b++)for(let a=i;a<Math.min(i+B,nx);a++)F[a+nx*(b+ny*c2)]=near?f(lo[0]+a*res,lo[1]+b*res,lo[2]+c2*res):c;}
  const id=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[],S=[1,nx,nx*ny];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o=i+nx*(j+ny*k);let m=0,sx=0,sy=0,sz=0;
    const v=[F[o],F[o+1],F[o+nx],F[o+nx+1],F[o+S[2]],F[o+S[2]+1],F[o+S[2]+nx],F[o+S[2]+nx+1]];
    let neg=0;for(const q of v)if(q<0)neg++;if(!neg||neg===8)continue;
    for(let a=0;a<8;a++)for(let b=1;b<8;b<<=1){if(a&b)continue;const c=a|b;if((v[a]<0)===(v[c]<0))continue;const t=v[a]/(v[a]-v[c]);sx+=(a&1)+(b===1?t:0);sy+=((a>>1)&1)+(b===2?t:0);sz+=((a>>2)&1)+(b===4?t:0);m++;}
    id[o]=P.length/3;P.push(lo[0]+(i+sx/m)*res,lo[1]+(j+sy/m)*res,lo[2]+(k+sz/m)*res);}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=i+nx*(j+ny*k);
    for(let ax=0;ax<3;ax++){const s=F[o]<0;if(s===(F[o+S[ax]]<0))continue;const u=S[(ax+1)%3],w=S[(ax+2)%3],a=id[o],b=id[o-u],c=id[o-u-w],d=id[o-w];if(a<0||b<0||c<0||d<0)continue;s?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c);}}
  const N=new Float32Array(P.length),e=res*.35;
  for(let i=0;i<P.length;i+=3){let x=P[i],y=P[i+1],z=P[i+2];
    for(let it=0;it<(proj?3:1);it++){let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;N[i]=gx;N[i+1]=gy;N[i+2]=gz;if(proj&&it<2){const d=clamp(f(x,y,z),-res*.4,res*.4)*.8;x-=gx*d;y-=gy*d;z-=gz*d;}}
    P[i]=x;P[i+1]=y;P[i+2]=z;}
  return {P:new Float32Array(P),N,I};}

/* turn a finished sculpt into shared geometry */
function bake(sp){
  const s=new Sculpt();sp.build(s);
  const P=[],N=[],C=[],SI=[],SW=[],FU=[],tri=PIECES.map(()=>[]);let base=0;
  s.layers.forEach((L,li)=>{ if(!L.length)return;const lo=[9,9,9],hi=[-9,-9,-9];for(const o of L)if(!o.sub)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],o.m[a]-o.br);hi[a]=Math.max(hi[a],o.m[a]+o.br);}
    const res=s.res[li],f=(x,y,z)=>sdf(L,x,y,z),m=polygonise(f,lo.map(v=>v-res*2.5),hi.map(v=>v+res*2.5),res),n=m.P.length/3,own=new Uint8Array(n);
    for(let i=0;i<n;i++){const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2],nx=m.N[i*3],ny=m.N[i*3+1],nz=m.N[i*3+2],w={};let bd=9,bp=0;
      for(const o of L){if(o.sub)continue;const d=pd(o,x,y,z);if(d<bd){bd=d;bp=o.piece;}const q=Math.exp(-Math.max(d,0)*(sp.stiff||26));if(q>(w[o.bone]||0))w[o.bone]=q;}
      own[i]=bp;const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4);while(top.length<4)top.push([0,0]);const t=top.reduce((a,b)=>a+b[1],0)||1;for(const q of top){SI.push(+q[0]);SW.push(q[1]/t);}
      let ao=0;for(let k=1;k<=4;k++){const h=.035*k*(sp.aoS||1);ao+=clamp((h-f(x+nx*h,y+ny*h,z+nz*h))/h,0,1)/(k+.5);}ao=clamp(1-ao*.62,.25,1);
      const c=sp.color(x,y,z,ny,PIECES[bp],li,nx,nz);P.push(x,y,z);N.push(nx,ny,nz);C.push(c[0]*ao,c[1]*ao,c[2]*ao);FU.push(c[3]===undefined?1:c[3]);}
    for(let i=0;i<m.I.length;i+=3){const a=m.I[i],b=m.I[i+1],c=m.I[i+2],p=own[a]===own[b]||own[a]===own[c]?own[a]:own[b];tri[p].push(a+base,b+base,c+base);}base+=n;});
  // crisp details, one bone each
  const hg=s.hard.length?merge(s.hard.map(h=>h.g)):null,htri=PIECES.map(()=>[]);
  if(hg){const n=hg.attributes.position.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4);let o=0,q=0;for(const h of s.hard){const k=h.g.attributes.position.count,ic=h.g.index?h.g.index.count:k;for(let i=0;i<k;i++){si[(o+i)*4]=h.bone;sw[(o+i)*4]=1;}for(let i=0;i<ic;i++)htri[h.piece].push(hg.index.array[q++]);o+=k;}
    hg.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));hg.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));}
  const at=(a,n,T=Float32Array)=>new THREE.BufferAttribute(new T(a),n);
  const com=PIECES.map((_,p)=>{const v=V();let k=0;for(const i of tri[p]){v.x+=P[i*3];v.y+=P[i*3+1];v.z+=P[i*3+2];k++;}return v.divideScalar(k||1);});
  const cutR=Object.fromEntries(PIECES.map((p,k)=>{let q=0,n=0;for(const i of tri[k]){q+=Math.hypot(P[i*3]-com[k].x,P[i*3+1]-com[k].y,P[i*3+2]-com[k].z);n++;}return [p,n?q/n:.05];}));
  return {cutR,attr:{position:at(P,3),normal:at(N,3),color:at(C,3),skinIndex:at(SI,4,Uint16Array),skinWeight:at(SW,4),fur:at(FU,1)},tri,hg,htri,joint:s.joint,cut:s.cut,com,count:tri.reduce((a,t)=>a+t.length/3,0)};}

/* ---------- Fur and skin material ---------- */
const GLSL_N=`float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function hideMaterial(sp){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:sp.rough||.85,metalness:0});
  const u={uFur:{value:sp.fur||0},uW:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,-99,0,0))},uGlow:{value:0},uHurt:{value:0}};m.userData.u=u;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=`attribute float fur;attribute float aShell;uniform float uFur;varying vec3 vR;varying vec3 vRN;varying float vS;varying float vF;\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vR=position;vRN=normal;vS=aShell;vF=fur;float L=aShell*uFur*fur;transformed+=normal*L;transformed+=vec3(0.,-.35,-.75)*L*aShell;`);
    s.fragmentShader=`varying vec3 vR;varying vec3 vRN;varying float vS;varying float vF;uniform float uFur;uniform vec4 uW[4];uniform float uGlow;\n${GLSL_N}\nvec3 pat(vec3 c,vec3 p,vec3 n){${sp.pattern||''}return c;}\n`+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 q=vR*${(sp.furDens||95).toFixed(1)};float px=length(fwidth(q));float hh=h31(floor(q)+3.);
      if(vS>.01){if(vF<.05)discard;vec3 fq=fract(q)-.5;if(hh<vS*.92||dot(fq,fq)>.5*(1.05-vS))discard;}
      diffuseColor.rgb=pat(diffuseColor.rgb,vR,vRN);
      float det=1.-smoothstep(.5,1.6,px);
      ${sp.fur?`diffuseColor.rgb*=mix(1.,mix(.62,1.18,vS)*(.86+.28*hh),det*vF);diffuseColor.rgb*=.86+.28*vn(vR*vec3(38.,38.,14.));`:''}
      for(int i=0;i<4;i++){float w=length(vR-uW[i].xyz)/max(uW[i].w,1e-4)+vn(vR*40.)*.7-.35;diffuseColor.rgb=mix(vec3(.22,.004,.006)*(.6+.7*hh),diffuseColor.rgb,smoothstep(.75,1.25,w));}`)
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=diffuseColor.rgb*rim*.35+vec3(1.,.08,.05)*uGlow*(.25+rim);`);};
  m.customProgramCacheKey=()=>'hide-'+sp.id;return m;}
const hardMat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:90,specular:0x666666});
const goreMat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:120,specular:0xaa7777,side:THREE.DoubleSide});
const shellAttr=n=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=i/n;return new THREE.InstancedBufferAttribute(a,1);};

/* torn ends: wet muscle, fat rim, splintered bone, and guts for the torso */
function stumpGeo(r,torso){
  const L=[],rag=new THREE.SphereGeometry(r,20,8,0,PI*2,0,PI/2);rag.scale(1,.3,1);const p=rag.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),q=Math.hypot(x,z)/r,k=1+(noise(Math.cos(a)*3+5,Math.sin(a)*3+5)-.5)*.3*q;p.setXYZ(i,x*k,y+(noise(x/r*5+9,z/r*5+9)-.35)*r*.4,z*k);}
  rag.computeVertexNormals();paint(rag,(x,y,z)=>{const q=Math.hypot(x,z)/r,m=noise(x/r*9,z/r*9,3);return q>.86?mix3([.75,.55,.38],[.4,.05,.04],m):mix3([.17,.004,.008],[.5,.03,.035],m);});L.push(rag);
  const bone=(x,z,br,h)=>{const g=new THREE.CylinderGeometry(br*.8,br,h,9,1);g.translate(0,h/2,0);const q=g.attributes.position;for(let i=0;i<q.count;i++)if(q.getY(i)>h*.6)q.setY(i,h*(.72+.5*hash3(i,3,7)));g.computeVertexNormals();paint(g,(a,b,c)=>b>h*.6&&Math.hypot(a,c)<br*.4?[.3,.02,.02]:[.82,.74,.58]);L.push(xf(g,V(x,0,z),[hash3(9*x+1,2,1)*.3,0,0]));};
  bone(0,torso?-r*.55:0,r*(torso?.2:.28),r*(torso?.75:.8));
  const cord=(pts,cr,c)=>{const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a=>V(...a))),18,cr,6);paint(g,c);L.push(g);};
  for(let i=0;i<(torso?5:4);i++){const a=i*2.4,q=r*.6,d=r*(.6+hash3(i,5,5)*.7);cord([[Math.cos(a)*q,0,Math.sin(a)*q],[Math.cos(a)*q*1.1,d*.5,Math.sin(a)*q],[Math.cos(a)*q*1.3,d*.8,Math.sin(a)*q+d*.3]],r*.045,[.42,.015,.02]);}
  if(torso){for(const s of [-1,1])for(let i=0;i<3;i++)cord([[s*r*.12,.02,-r*.55],[s*r*(.6+i*.12),r*(.12+i*.12),-r*.35],[s*r*.88,r*(.15+i*.1),r*(.1+i*.08)],[s*r*.6,r*.12,r*.65]],r*.045,[.78,.62,.5]);
    let pts=[];for(let i=0;i<13;i++){const a=i*1.15;pts.push([Math.cos(a)*r*.34,r*(.12+i*.1),Math.sin(a)*r*.3+r*.18+i*r*.035]);}cord(pts,r*.12,(x,y,z)=>mix3([.62,.25,.22],[.45,.08,.09],noise(x/r*8,y/r*8,z/r*8)));}
  return merge(L);}
const stumps=[stumpGeo(1,false),stumpGeo(1,true)];

/* ---------- Body: any connected set of pieces of one animal ---------- */
class Body{
  constructor(sp,pieces=PIECES,src=null){
    this.sp=sp;const M=this.M=sp.model||(sp.model=bake(sp));this.pieces=new Set(pieces);this.group=new THREE.Group();this.scale=sp.scale;this.group.scale.setScalar(sp.scale);
    this.b={};const list=BONES.map(n=>{const o=new THREE.Bone();o.name=n;this.b[n]=o;return o;});
    BONES.forEach((n,i)=>{const p=BPAR[n],a=M.joint[n],q=p?M.joint[p]:[0,0,0];list[i].position.set(a[0]-q[0],a[1]-q[1],a[2]-q[2]);if(p)this.b[p].add(list[i]);});
    this.group.add(this.b.root);this.group.updateMatrixWorld(true);
    const inv=BONES.map(n=>new THREE.Matrix4().makeTranslation(-M.joint[n][0],-M.joint[n][1],-M.joint[n][2]));this.skel=new THREE.Skeleton(list,inv);
    this.shells=new THREE.InstancedBufferGeometry();for(const k in M.attr)this.shells.setAttribute(k,M.attr[k]);this.shells.instanceCount=1;
    this.mat=hideMaterial(sp);this.mesh=new THREE.SkinnedMesh(this.shells,this.mat);this.mesh.frustumCulled=false;this.mesh.bind(this.skel,new THREE.Matrix4());this.mesh.bindMode='attached';this.group.add(this.mesh);
    if(M.hg){this.hg=new THREE.BufferGeometry();for(const k in M.hg.attributes)this.hg.setAttribute(k,M.hg.attributes[k]);this.hardM=new THREE.SkinnedMesh(this.hg,hardMat);this.hardM.frustumCulled=false;this.hardM.bind(this.skel,new THREE.Matrix4());this.group.add(this.hardM);}
    this.caps=[];this.wounds=0;this.setShells(1);this.refresh();
    if(src){this.group.position.copy(src.group.position);this.group.quaternion.copy(src.group.quaternion);this.setScale(src.scale);for(const n of BONES)this.b[n].quaternion.copy(src.b[n].quaternion);this.b.root.position.copy(src.b.root.position);
      for(const c of src.caps)if(this.pieces.has(c.piece))this.cap(c.edge,c.side,c.piece,false);}
  }
  setScale(s){this.scale=s;this.group.scale.setScalar(s);}
  setShells(n){n=this.sp.fur?n:1;if(n===this.nShell)return;this.nShell=n;this.shells.setAttribute('aShell',shellCache[n]||(shellCache[n]=shellAttr(n)));this.shells.instanceCount=n;}
  refresh(){const cat=(T)=>{const a=[];for(const p of this.pieces){const t=T[PIECES.indexOf(p)];for(let i=0;i<t.length;i++)a.push(t[i]);}return new THREE.BufferAttribute(new Uint32Array(a),1);};
    this.shells.setIndex(cat(this.M.tri));if(this.hg){this.hg.setIndex(cat(this.M.htri));this.hardM.visible=this.hg.index.count>0;}
    this.com=V();for(const p of this.pieces)this.com.add(this.M.com[PIECES.indexOf(p)]);this.com.divideScalar(this.pieces.size);}
  cap(edge,side,piece,blood=true){const c=this.M.cut[edge],m=new THREE.Mesh(stumps[edge==='belly'?1:0],goreMat),bn=side?c.bone:c.pbone,j=this.M.joint[bn],d=V(...c.n).normalize().multiplyScalar(side?-1:1);
    m.position.set(c.p[0]-j[0],c.p[1]-j[1],c.p[2]-j[2]).addScaledVector(d,-c.r*.12);m.quaternion.copy(aim(d));m.scale.setScalar(c.r);this.b[bn].add(m);this.caps.push({m,edge,side,piece,bone:bn});
    this.mat.userData.u.uW.value[this.wounds++%4].set(...c.p,c.r*1.45);}
  /* tear `edge` (named after its outer piece). Returns the part that came off. */
  tear(edge){const far=new Set(),grow=p=>{far.add(p);for(const k in EDGE)if(EDGE[k]===p&&this.pieces.has(k))grow(k);};grow(edge);
    const par=EDGE[edge],off=new Body(this.sp,[...far],this);for(const p of far)this.pieces.delete(p);
    this.caps=this.caps.filter(c=>{if(far.has(c.piece)){c.m.removeFromParent();return false;}return true;});this.refresh();
    this.cap(edge,0,par);off.cap(edge,1,edge);if(this.group.parent)this.group.parent.add(off.group);off.group.updateMatrixWorld(true);return off;}
  canTear(edge){return this.pieces.has(edge)&&this.pieces.has(EDGE[edge])&&!!this.M.cut[edge];}
  pieceAt(w,max){let best=null,bd=max;for(const p of this.pieces){const c=this.piecePos(p,_pp),d=c.distanceTo(w)-this.M.cutR[p]*this.scale;if(d<bd){bd=d;best=p;}}return best&&{piece:best,d:bd};}
  piecePos(p,out){const c=this.M.com[PIECES.indexOf(p)],bn=PBONE[p],j=this.M.joint[bn];return out.set(c.x-j[0],c.y-j[1],c.z-j[2]).applyMatrix4(this.b[bn].matrixWorld);}
  glow(v){this.mat.userData.u.uGlow.value=v;}
  dispose(){this.group.removeFromParent();this.mat.dispose();this.shells.dispose();this.hg?.dispose();}
}
const shellCache={},_pp=V(),PBONE={chest:'chest',belly:'root',head:'head',armL:'aLu',armR:'aRu',legL:'lLu',legR:'lRu',tail:'t1'};

/* ---------- Animation ---------- */
function pose(B,s){                 // s: speed (m/s), ph: stride phase, fear, bite, rear, limp, look, crouch, curl, t
  const b=B.b,j=B.M.joint,sp=B.sp,v=s.speed||0,run=smooth(2,5,v),mv=smooth(.05,1,v),ph=s.ph||0,t=s.t||0,limp=s.limp||0;
  const br=Math.sin(t*(2+run*6)+(s.seed||0)),A=lerp(.42,.95,run)*mv*(sp.stride||1);
  const off=run>.5?[0,.5,PI-.2,PI+.35]:[0,PI,PI,0],legs=[['aL',0,1],['aR',1,1],['lL',2,0],['lR',3,0]];
  for(const [n,i,fore] of legs){const q=ph+off[i],sw=Math.sin(q),lift=Math.max(0,Math.cos(q))*mv,u=b[n+'u'],l=b[n+'l'],f=b[n+'f'];
    let a=-sw*A,k=fore?-lift*.7*(.6+run*.6):lift*.9*(.6+run*.7),w=fore?lift*1.5:-lift*.9;
    a+=(s.crouch||0)*(fore?.35:-.5);k+=(s.crouch||0)*(fore?-.8:1.1);w+=(s.crouch||0)*(fore?.45:-.6);
    if(s.rear&&fore){a=lerp(a,-1.5+Math.sin(t*9+i*2)*.35,s.rear);k=lerp(k,-.35,s.rear);w=lerp(w,-.2,s.rear);}
    if(limp){const z=Math.sin((s.seed||0)+i*2.1);a=lerp(a,z*.45+(s.kick||0)*Math.sin(t*22+i*1.7)*.7,limp);k=lerp(k,fore?-.45:.6,limp);w=lerp(w,fore?.5:-.4,limp);}
    if(s.curl){a=lerp(a,fore?-.9:.7,s.curl);k=lerp(k,fore?-1.6:1.7,s.curl);w=lerp(w,fore?1.3:-1.2,s.curl);}
    u.rotation.set(a,0,limp*Math.sin(i*3+(s.seed||0))*.25);l.rotation.x=k;f.rotation.x=w;}
  const gal=Math.sin(ph+.6)*run*mv;
  b.root.position.set(j.root[0],j.root[1]+(Math.abs(Math.sin(ph))*.05*run+Math.sin(ph*2)*.012*mv)*(sp.bounce||1)-(s.crouch||0)*j.root[1]*.28,j.root[2]);
  b.root.rotation.set(gal*.12-(s.rear||0)*.75+(s.curl||0)*.6,0,0);b.chest.rotation.set(-gal*.2+br*.012-(s.curl||0)*1.3,limp*Math.sin(t*1.3)*.1,limp*.12);
  b.neck.rotation.set(gal*.12+(s.rear||0)*.4+(s.crouch||0)*.35+limp*.4+(s.neck||0)+br*.02+(s.curl?-s.curl*-.9:0),(s.look||0)*.5,0);b.head.rotation.set((s.rear||0)*.3-(s.bite||0)*.3+limp*.25-(s.neck||0)*.7-gal*.06,(s.look||0)*.5,limp*.2);
  b.jaw.rotation.x=(s.bite||0)*.62+limp*.2;const tw=sp.tailUp||0;b.t1.rotation.set(-tw*mv+(s.fear||0)*-.2+Math.sin(ph)*.1*mv,Math.sin(t*1.7+(s.seed||0))*.22+Math.sin(ph)*.15*mv,0);b.t2.rotation.set(-tw*.5*mv,Math.sin(t*1.7-.9+(s.seed||0))*.3,0);}
