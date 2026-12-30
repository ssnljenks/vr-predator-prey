scene.background=new THREE.Color(0x6b7470);scene.fog=null;hemi.intensity=1.6;hemi.color.set(0xdfeaff);hemi.groundColor.set(0x554a40);sun.position.set(4,7,6);sun.intensity=3;
const fl=new THREE.Mesh(new THREE.CircleGeometry(6,40),new THREE.MeshLambertMaterial({color:0x59605a}));fl.rotation.x=-PI/2;scene.add(fl);
window.studio=(id,yaw,o={})=>{window.cur?.forEach(b=>b.dispose());const t0=performance.now(),sp=byId[id],B=new Body(sp),ms=performance.now()-t0;window.cur=[B];scene.add(B.group);B.setScale(1);B.setShells(o.sh||7);pose(B,{t:.4,...(o.pose||{})});
 let info=[ms|0,B.M.count|0,B.hg?B.hg.index.count/3|0:0];
 if(o.rip){B.group.updateMatrixWorld(true);const off=[];for(const [e,d] of o.rip){const q=B.tear(e);q.setScale(1);q.group.position.add(V(...d));cur.push(q);}}
 const L=o.d||2.6,c=o.c||[0,.6,.1];camera.fov=32;camera.updateProjectionMatrix();rig.position.set(0,0,0);camera.position.set(c[0]+Math.sin(yaw)*L,c[1]+(o.h??.5),c[2]+Math.cos(yaw)*L);camera.lookAt(...c);renderer.render(scene,camera);return info;};
window.ready=1;
