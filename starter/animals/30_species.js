/* =====================================================================
   THE ANIMALS. Sculpted from real proportions, each with a passive and an
   ability taken from what the real animal does.
   ===================================================================== */
function quad(s,o){
  const j=s.joint,zs=o.split,T=o.torso;
  j.root=[0,o.hind.p[0][1]+.02,o.hind.p[0][2]];j.chest=[0,o.midY,zs];j.neck=o.neck[0];j.head=o.neck[1];j.jaw=o.jaw||[0,o.neck[1][1]-.03,o.neck[1][2]+.05];
  for(const [z,y,rx,ry,rz,k] of T){const f=z>zs;s.ell(f?'chest':'root',f?'chest':'belly',[0,y,z],[rx,ry,rz],null,k||.1);}
  s.cone('neck','head',o.neck[0],o.neck[1],o.neck[2],o.neck[3],.1);
  for(const [n,P,L] of [['a','arm',o.fore],['l','leg',o.hind]])for(const sd of ['L','R']){const m=sd==='L'?1:-1,q=n+sd,pc=P+sd,p=L.p.map(a=>[a[0]*m,a[1],a[2]]),r=L.r;
    j[q+'u']=p[0];j[q+'l']=p[1];j[q+'f']=p[2];const f=n==='a';
    s.ell(q+'u',pc,[p[0][0]*(f?.95:.9),lerp(p[0][1],p[1][1],.18),lerp(p[0][2],p[1][2],.1)],[r[0]*.72,r[0]*1.35,r[0]*(f?1.05:1.3)],null,.09);
    s.cone(q+'u',pc,p[0],p[1],r[0]*.8,r[1],.07);s.cone(q+'l',pc,p[1],p[2],r[1]*1.02,r[2],.04);s.cone(q+'f',pc,p[2],p[3],r[2],r[3],.03);
    const toe=L.toe||.05,w=L.w||r[3]*1.25;
    if(!L.hoof){s.ell(q+'f',pc,[p[3][0],p[3][1],p[3][2]+toe*.5],[w,r[3]*.85,w*1.25],null,.03);for(let i=0;i<4;i++){const u=(i-1.5)/1.5;s.ell(q+'f',pc,[p[3][0]+u*w*.68,p[3][1]-r[3]*.12,p[3][2]+toe+w*(.75-.28*u*u)],[w*.3,r[3]*.62,w*.52],null,.012);
        if(o.claw)s.spike(q+'f',pc,[p[3][0]+u*w*.68,p[3][1]-r[3]*.1,p[3][2]+toe+w*(1.12-.28*u*u)],[u*.15,-.32,1],o.claw,o.claw*.17,o.clawC||rgb(0xe6dcc4));}}
    else for(const u of [-1,1]){const g=new THREE.CylinderGeometry(r[3]*.5,r[3]*.72,.1,8);xf(g,V(p[3][0]+u*r[3]*.5,p[3][1]-.03,p[3][2]+.035),[-.35,0,0]);s.add(g,q+'f',pc,[.035,.03,.028]);}
    const ed=pc,out=V(m*.55,-.8,f?.05:-.05).normalize();s.cut[ed]={p:[p[0][0]*1.02,lerp(p[0][1],p[1][1],.12),lerp(p[0][2],p[1][2],.12)],n:out.toArray(),r:r[0]*.98,bone:q+'u',pbone:f?'chest':'root'};}
  if(o.tail){const t=o.tail;j.t1=t[0];j.t2=t[1];s.cone('t1','tail',t[0],t[1],t[3],t[4],.05);s.cone('t2','tail',t[1],t[2],t[4],t[5],.05);const d=V(...t[1]).sub(V(...t[0])).normalize();s.cut.tail={p:t[0],n:d.toArray(),r:t[3]*1.05,bone:'t1',pbone:'root'};}
  else{j.t1=j.root;j.t2=j.root;}
  const nd=V(...o.neck[1]).sub(V(...o.neck[0])).normalize(),np=V(...o.neck[0]).addScaledVector(nd,o.cutN===undefined?.06:o.cutN);s.cut.head={p:np.toArray(),n:nd.toArray(),r:o.neck[2]*.92,bone:'neck',pbone:'chest'};
  const mid=T.reduce((a,b)=>Math.abs(b[0]-zs)<Math.abs(a[0]-zs)?b:a);s.cut.belly={p:[0,mid[1],zs],n:[0,0,-1],r:Math.min(mid[2],mid[3])*1.02,bone:'root',pbone:'chest'};
}
const both=f=>{f(1);f(-1);};
function teeth(s,h,k,o){                    // h: head centre, k: size, o: row z start/end, width, y
  const c=rgb(0xeee2c2);both(m=>{s.spike('head','head',h(m*o.w*.8,o.y,o.z1),[0,-1,.08],k*o.fang,k*o.fang*.2,c,7);s.spike('jaw','head',h(m*o.w*.62,o.y-.18,o.z1+.05),[0,1,.05],k*o.fang*.8,k*o.fang*.18,c,7);
    for(let i=0;i<5;i++){const z=lerp(o.z1-.14,o.z0,i/4);s.spike('head','head',h(m*o.w*(.92+i*.05),o.y+.02,z),[0,-1,0],k*.13,k*.042,c,5);s.spike('jaw','head',h(m*o.w*(.78+i*.05),o.y-.2,z),[0,1,0],k*.12,k*.04,c,5);}});
  for(let i=-2;i<=2;i++){s.spike('head','head',h(i*o.w*.2,o.y+.02,o.z1+.09),[0,-1,0],k*.07,k*.035,c,5);s.spike('jaw','head',h(i*o.w*.17,o.y-.17,o.z1+.1),[0,1,0],k*.06,k*.03,c,5);}
  s.add(xf(new THREE.SphereGeometry(1,12,10),V(...h(0,o.y-.02,(o.z0+o.z1)/2-.05)),null,V(k*o.w*.78,k*.12,k*(o.z1-o.z0)*.62)),'head','head',[.16,.015,.02]);
  s.add(xf(new THREE.SphereGeometry(1,12,10),V(...h(0,o.y-.2,(o.z0+o.z1)/2+.06)),[-.08,0,0],V(k*o.w*.5,k*.06,k*(o.z1-o.z0)*.55)),'jaw','head',[.62,.16,.17]);}
const whisk=(s,h,k,y,z,w,c=[.9,.88,.82])=>both(m=>{for(let i=0;i<5;i++)s.spike('head','head',h(m*w,y-(i%3)*.07,z-i*.03),[m,.12-(i*.09),-.18],k*(1.1+i*.12),k*.008,c,3);});

/* cat head: s=scale unit k (skull radius) */
function catHead(s,p,k,o){const h=(x,y,z)=>[p[0]+x*k,p[1]+y*k,p[2]+z*k],e=(x,y,z,a,b,c,r,q=.35)=>s.ell('head','head',h(x,y,z),[a*k,b*k,c*k],r,q*k);
  e(0,.12,0,.92,.9,1.02);e(0,.42,.42,.55,.4,.5);e(0,.04,.9,.42,.36,.66);both(m=>{e(m*.55,-.12,.32,.42,.5,.5);e(m*.23,-.15,1.24,.27,.24,.32,null,.12);e(m*.46,.5,.62,.24,.14,.24,null,.2);s.dig(h(m*.5,.28,.84),[.2*k,.15*k,.16*k],[0,m*.5,0],.1*k);});
  e(0,.16,1.26,.22,.16,.26,[.5,0,0],.16);s.cone('head','head',h(0,.42,.6),h(0,.2,1.32),.25*k,.19*k,.2*k);
  both(m=>s.eye(h(m*.44,.27,.83),[m*.5,.05,1],.128*k,o.iris,o.slit||1));
  s.add(xf(new THREE.SphereGeometry(1,12,8),V(...h(0,.13,1.53)),[.5,0,0],V(.19*k,.1*k,.09*k)),'head','head',o.nose||[.32,.1,.09]);
  teeth(s,h,k,{w:.32,y:-.27,z0:.6,z1:1.32,fang:.42});whisk(s,h,k,-.1,1.15,.4);
  s.layer(.0125);s.ell('jaw','head',h(0,-.47,.76),[.38*k,.16*k,.66*k],[-.06,0,0],.1*k);s.ell('jaw','head',h(0,-.43,1.22),[.23*k,.15*k,.22*k],null,.1*k);s.ell('jaw','head',h(0,-.38,.2),[.5*k,.26*k,.4*k],null,.15*k);s.ell('jaw','head',h(0,-.27,.85),[.22*k,.12*k,.55*k],null,.04*k,true);
  s.layer(.011);both(m=>{s.ell('head','head',h(m*.66,.98,-.12),[.34*k,.42*k,.16*k],[-.1,m*.35,-m*.42],.03);s.ell('head','head',h(m*.68,1.0,.02),[.22*k,.32*k,.12*k],[-.1,m*.35,-m*.42],.02,true);});s.base();
  return h;}
/* dog / bear / deer / rodent style: snout defined by length and thickness */
function snoutHead(s,p,k,o){const h=(x,y,z)=>[p[0]+x*k,p[1]+y*k,p[2]+z*k],e=(x,y,z,a,b,c,r,q=.35)=>s.ell('head','head',h(x,y,z),[a*k,b*k,c*k],r,q*k),L=o.len,W=o.sw,Ht=o.sh,yo=o.sy||-.1;
  e(0,.1,0,o.w||.86,o.h||.84,1);e(0,.32,.5,.5,.36,.48);both(m=>{e(m*(o.cheek||.45),-.1,.28,.42,.46,.5);e(m*(o.ex||.44),(o.ey||.3)+.18,.6,.22,.13,.24,null,.18);s.dig(h(m*(o.ex||.44)*1.05,o.ey||.3,.72+(o.ez||0)),[.19*k,.14*k,.17*k],[0,m*.7,0],.1*k);});
  s.cone('head','head',h(0,yo+.18,.55),h(0,yo,.7+L),W*1.35*k,W*.82*k,.3*k);e(0,yo-.02,.74+L,W*.82,Ht,W*.8,null,.15);
  both(m=>s.eye(h(m*(o.ex||.44),o.ey||.3,.7+(o.ez||0)),o.side?[m,.12,o.side]:[m*.62,.1,1],(o.er||.15)*k,o.iris,o.slit||1));
  s.add(xf(new THREE.SphereGeometry(1,14,10),V(...h(0,yo+Ht*.52,.74+L+W*.66)),[.3,0,0],V(o.nr*k,o.nr*.72*k,o.nr*.62*k)),'head','head',o.nose||[.018,.016,.016]);
  both(m=>s.add(xf(new THREE.SphereGeometry(1,8,6),V(...h(m*o.nr*.45,yo+Ht*.5,.74+L+W*.66+o.nr*.5)),null,o.nr*.24*k),'head','head',[.001,.001,.001]));
  const JL=.62+L;s.layer(.0125);s.cone('jaw','head',h(0,yo-Ht-.02,.3),h(0,yo-Ht*.95,.42+JL*.92),W*.72*k,W*.46*k,.1*k);s.ell('jaw','head',h(0,yo-Ht*.7,.12),[(o.cheek||.45)*k,.28*k,.4*k],null,.15*k);s.base();
  if(o.teeth)teeth(s,h,k,{w:W*.72,y:yo-Ht*.72,z0:.55,z1:.55+L,fang:o.teeth});
  return h;}
const ear=(s,h,k,c,r,rot,hollow=.72)=>both(m=>{const R=[rot[0],m*rot[1],-m*rot[2]];s.ell('head','head',h(m*c[0],c[1],c[2]),r.map(v=>v*k),R,.03);const f=V(0,-.04*r[1],r[2]*.95).applyEuler(new THREE.Euler(...R));s.ell('head','head',[h(m*c[0],c[1],c[2])[0]+f.x*k,h(m*c[0],c[1],c[2])[1]+f.y*k,h(m*c[0],c[1],c[2])[2]+f.z*k],[r[0]*hollow*k,r[1]*.82*k,r[2]*.95*k],R,.012,true);});

const SPECIES=[
/* ---------------------------- PREDATORS ---------------------------- */
{id:'tiger',name:'Tiger',side:'pred',scale:1.3,view:1.65,fur:.022,furDens:125,tailUp:.3,passive:['Stripes','Move slowly and prey only notice you up close.'],ability:['Pounce','A huge leap where you look.',6],
 build(s){quad(s,{split:.02,midY:.86,claw:.055,
   torso:[[.42,.83,.19,.27,.3],[.12,.82,.185,.25,.34],[-.14,.83,.165,.21,.32],[-.42,.86,.185,.23,.26],[.4,.99,.1,.1,.26],[-.4,1.0,.09,.07,.24]],
   neck:[[0,.95,.56],[0,1.05,.86],.185,.155],cutN:.08,jaw:[0,1.0,.9],
   fore:{p:[[.15,.8,.48],[.155,.5,.4],[.15,.19,.43],[.15,.065,.45]],r:[.12,.085,.062,.056],w:.085,toe:.03},hind:{p:[[.13,.86,-.46],[.15,.55,-.34],[.14,.27,-.58],[.14,.06,-.52]],r:[.14,.095,.052,.052],w:.078,toe:.04},
   tail:[[0,.92,-.66],[0,.62,-.98],[0,.5,-1.42],.05,.042,.038]});
   catHead(s,[0,1.09,.93],.16,{iris:0xd9a520});both(m=>s.ell('head','head',[m*.13,.99,.86],[.07,.13,.09],[0,0,m*.2],.05));},
 color(x,y,z,ny,p,l){const w=smooth(.1,-.65,ny)*(p==='tail'?.3:1),o=rgb(0xc96a14),c=rgb(0xf0e6d4);let k=w;if(p==='head'){const hy=(y-1.09)/.16,hz=(z-.93)/.16;if(l===1||(hy<-.05&&hz>.75)||(hy>.42&&hy<.72&&Math.abs(x/.16)>.3&&hz>.45)||(hy<-.1&&hy>-1.2&&hz>-.25&&Math.abs(x/.16)>.5))k=1;}if(p.length===4&&Math.abs(x)<.12&&y<.66)k=Math.max(k,.7);return [...mix3(mix3(o,rgb(0x9c4a0e),smooth(.8,1.1,y)*.5),c,k),p==='head'&&z>.99?(z>1.06||l===1?.12:.4):1];},
 pattern:`float hd=step(.74,p.z)*step(.9,p.y);float w=vn(p*vec3(5.,7.,5.))*.16+vn(p*16.)*.035;float a=(p.z+w+abs(p.x)*.12*sin(p.z*7.))*7.2;float leg=smoothstep(.62,.5,p.y);a=mix(a,(p.y+w*.6)*11.,leg);a=mix(a,(length(vec3(p.x*1.2,p.y-1.16,p.z-1.06))+w*.35)*17.,hd);float tl=smoothstep(-.72,-.8,p.z);a=mix(a,length(p.yz-vec2(.92,-.66))*9.,tl);float s=abs(fract(a)-.5)*2.;float th=mix(.63,.7,hd)+vn(p*9.)*.16+smoothstep(.2,-.9,n.y)*.1;float m=smoothstep(th,th+.07,s)*step(p.z,1.05+.0*p.x);c=mix(c,vec3(.012,.01,.009),m*.96);`},
{id:'wolf',name:'Grey wolf',side:'pred',scale:1.3,furDens:115,view:1.45,fur:.045,tailUp:.5,passive:['Endurance','The longer you keep running, the faster you get.'],ability:['Howl','Shows every animal through the trees.',14],
 build(s){quad(s,{split:0,midY:.84,claw:.035,clawC:[.06,.05,.045],
   torso:[[.36,.8,.155,.25,.25],[.1,.81,.15,.22,.3],[-.14,.85,.125,.165,.28],[-.38,.86,.145,.185,.22],[.38,.96,.09,.1,.2]],
   neck:[[0,.94,.46],[0,1.1,.7],.165,.135],cutN:.08,jaw:[0,1.08,.78],
   fore:{p:[[.12,.78,.4],[.125,.5,.33],[.115,.2,.36],[.115,.05,.39]],r:[.092,.062,.042,.042],w:.055,toe:.025},hind:{p:[[.11,.86,-.4],[.125,.55,-.3],[.115,.29,-.52],[.115,.05,-.45]],r:[.115,.075,.038,.04],w:.052,toe:.03},
   tail:[[0,.92,-.56],[0,.68,-.78],[0,.42,-.94],.05,.075,.03]});
   const h=snoutHead(s,[0,1.17,.77],.125,{len:.95,sw:.3,sh:.24,iris:0xe0b030,nr:.14,teeth:.36,sy:-.12});s.layer(.011);ear(s,h,.125,[.5,1.12,-.15],[.28,.62,.14],[-.12,.3,.22]);s.base();both(m=>s.ell('head','head',[m*.11,1.09,.72],[.07,.12,.09],null,.05));},
 color(x,y,z,ny,p,l){const g=rgb(0x7d7468),d=rgb(0x2f2a27),c=rgb(0xd5c9b4),n=noise(x*14,y*14,z*8);let k=mix3(mix3(g,d,smooth(.35,.95,ny)*.75+(n-.5)*.3),c,smooth(.05,-.7,ny));if(p.length===4)k=mix3(k,rgb(0xb79f80),smooth(.75,.5,y));if(p==='tail')k=mix3(k,d,smooth(-.84,-.92,z));if(p==='head'){const hy=(y-1.17)/.125;if(l===1||(z>.86&&hy<-.12)||(hy<0&&hy>-1.1&&z>.72&&Math.abs(x)>.07))k=c;else if(z>.88&&ny>.3)k=mix3(k,d,.35);}return [...k,l===1?.1:p==='head'&&z>.82?.16:p.length===4&&y<.45?.35:1];}},
{id:'bear',name:'Grizzly bear',side:'pred',scale:1.5,view:1.9,fur:.055,passive:['Raw power','Tears things apart twice as easily, and one swipe can kill.'],ability:['Roar','Prey close to you freeze in fear.',14],stride:.8,
 build(s){quad(s,{split:.02,midY:.8,claw:.085,clawC:rgb(0xb9a888),
   torso:[[.4,.78,.25,.31,.3],[.1,.76,.27,.31,.36],[-.18,.77,.26,.3,.34],[-.44,.8,.24,.27,.24],[.34,1.05,.14,.13,.22]],
   neck:[[0,.92,.54],[0,.98,.82],.23,.185],cutN:.09,jaw:[0,.93,.9],
   fore:{p:[[.19,.78,.44],[.2,.48,.38],[.19,.2,.42],[.19,.075,.44]],r:[.145,.11,.088,.075],w:.105,toe:.03},hind:{p:[[.17,.76,-.44],[.19,.46,-.36],[.18,.2,-.5],[.18,.07,-.46]],r:[.17,.125,.085,.075],w:.1,toe:.06},
   tail:[[0,.92,-.64],[0,.88,-.7],[0,.84,-.74],.05,.045,.035]});
   const h=snoutHead(s,[0,1.02,.9],.17,{len:.55,sw:.36,sh:.29,w:.95,h:.88,iris:0x5a3416,er:.1,nr:.17,teeth:.36,sy:-.14,cheek:.5,ex:.4});s.layer(.013);ear(s,h,.17,[.68,.82,-.2],[.27,.29,.13],[-.1,.3,.3]);s.base();},
 color(x,y,z,ny,p,l){const n=noise(x*10,y*10,z*6);let k=mix3(rgb(0x4e3018),rgb(0x23140b),smooth(.6,.2,y)*.9);k=mix3(k,rgb(0x9a7040),clamp(smooth(.1,.9,ny)*.55*(y>.75?1:0)+(n-.5)*.4,0,1));if(p==='head'&&(z>1.02||l===1))k=mix3(k,rgb(0x8f6b45),.7);return [...k,l===1?.08:p==='head'&&z>.99?.15:1];}},
{id:'cheetah',name:'Cheetah',side:'pred',scale:1.25,furDens:140,view:1.5,fur:.014,tailUp:.4,stride:1.2,passive:['Built to sprint','Every push off the ground launches you further.'],ability:['Sprint','Four seconds of extreme speed, then you need to recover.',11],
 build(s){quad(s,{split:.02,midY:.9,claw:.03,clawC:[.09,.08,.07],
   torso:[[.4,.88,.145,.24,.26],[.12,.89,.14,.215,.3],[-.14,.94,.115,.15,.28],[-.4,.93,.135,.175,.22],[.38,1.04,.075,.07,.2]],
   neck:[[0,1.0,.5],[0,1.13,.72],.12,.1],cutN:.06,jaw:[0,1.12,.76],
   fore:{p:[[.11,.86,.43],[.115,.55,.35],[.105,.2,.39],[.105,.05,.42]],r:[.085,.055,.037,.038],w:.052,toe:.02},hind:{p:[[.105,.92,-.42],[.12,.58,-.31],[.11,.29,-.56],[.11,.05,-.49]],r:[.115,.072,.034,.037],w:.05,toe:.03},
   tail:[[0,.98,-.58],[0,.7,-.88],[0,.6,-1.32],.034,.03,.036]});catHead(s,[0,1.18,.77],.115,{iris:0xc98a1c,nose:[.02,.016,.015]});},
 color(x,y,z,ny,p,l){const w=smooth(.0,-.7,ny);let k=mix3(rgb(0xc9964e),rgb(0xeee2c8),w);if(p==='head'&&(l===1||(y<1.16&&z>.86)))k=rgb(0xeee2c8);if(p==='tail'&&z<-1.24)k=rgb(0xeee2c8);return [...k,p==='head'&&z>.85?.2:1];},
 pattern:`float hd=step(.66,p.z)*step(1.02,p.y);vec3 q=p*mix(17.,30.,hd);vec3 i=floor(q);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int e=-1;e<=1;e++){vec3 g=i+vec3(a,b,e);vec3 o=vec3(h31(g),h31(g+7.),h31(g+13.))*.55+.22;d=min(d,length(g+o-q)*(1.+h31(g+3.)*.35));}float lim=mix(.36,.27,hd)*smoothstep(1.4,.2,-n.y+.6);c=mix(c,vec3(.018,.013,.01),(1.-smoothstep(lim,lim+.1,d))*step(p.z,mix(9.,.87,hd)));float tl=smoothstep(-1.05,-1.1,p.z);c=mix(c,vec3(.018,.013,.01),tl*step(.55,fract(p.z*11.))*step(-1.26,p.z));if(hd>.5){float tx=abs(p.x);float yy=p.y-1.2;float lx=.036+smoothstep(0.,-.09,yy)*.012;c=mix(c,vec3(.012,.01,.008),(1.-smoothstep(.006,.011,abs(tx-lx)))*step(-.11,yy)*step(yy,.005)*step(.83,p.z));}`},
{id:'komodo',name:'Komodo dragon',side:'pred',scale:1.35,view:1.35,fur:0,rough:.62,stiff:30,stride:.8,passive:['Venom','Any scratch poisons. Bitten prey slow down and collapse.'],ability:['Tongue flick','Taste the air and see where prey have walked.',12],
 build(s){quad(s,{split:.0,midY:.42,claw:.07,clawC:[.07,.06,.05],
   torso:[[.36,.42,.17,.155,.26],[.1,.4,.215,.175,.32],[-.16,.4,.215,.175,.32],[-.42,.42,.16,.145,.24]],
   neck:[[0,.47,.52],[0,.56,.84],.125,.095],cutN:.08,jaw:[0,.55,.88],
   fore:{p:[[.17,.42,.38],[.3,.31,.32],[.29,.12,.4],[.3,.045,.43]],r:[.085,.062,.05,.042],w:.066,toe:.04},hind:{p:[[.15,.42,-.42],[.29,.34,-.32],[.27,.13,-.5],[.28,.045,-.44]],r:[.105,.075,.05,.044],w:.07,toe:.05},
   tail:[[0,.42,-.6],[0,.3,-1.05],[0,.09,-1.75],.12,.075,.016]});
   const h=snoutHead(s,[0,.6,.9],.11,{len:1.15,sw:.4,sh:.23,w:.8,h:.6,iris:0x8a6a2a,er:.11,nr:.05,side:.35,ex:.5,ey:.24,sy:-.12,cheek:.4,teeth:.2});
   for(let i=0;i<2;i++)s.spike('jaw','head',h(i?.05:-.05,-.32,2.0),[i?.3:-.3,-.12,1],.13,.006,[.75,.5,.42],4);s.spike('jaw','head',h(0,-.32,1.3),[0,0,1],.09,.011,[.75,.5,.42],5);
   for(let i=0;i<5;i++)both(m=>s.ell('neck','head',[m*.09,.44+i*.012,.55+i*.055],[.035,.018,.03],[0,0,m*.6],.03));},
 color(x,y,z,ny,p,l){const n=fbm(x*6,y*6,z*6);let k=mix3(rgb(0x4a4537),rgb(0x6e5b40),n);k=mix3(k,rgb(0x8d7a58),smooth(-.1,-.8,ny));if(p==='head'&&z>.95)k=mix3(k,rgb(0x9a8a58),.35);return [...k,0];},
 pattern:`vec3 q=p*62.;vec3 i=floor(q);float d=9.,d2=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int e=-1;e<=1;e++){vec3 g=i+vec3(a,b,e);float l=length(g+vec3(h31(g),h31(g+7.),h31(g+13.))*.5+.25-q);if(l<d){d2=d;d=l;}else d2=min(d2,l);}float px=length(fwidth(q));float e=smoothstep(.02,.28,d2-d);c*=mix(1.,mix(.35,1.25,e),1.-smoothstep(.5,1.5,px));float fold=sin(p.z*46.+vn(p*8.)*5.);c*=1.+.13*fold*smoothstep(.25,.4,p.y);`},
/* ------------------------------ PREY ------------------------------- */
{id:'rabbit',name:'Rabbit',side:'prey',scale:.8,view:1,fur:.035,bounce:3,stride:1.15,speed:4.6,passive:['Big ears','You always hear which way the predator is.'],ability:['Zigzag','A sudden sideways burst.',4],
 build(s){quad(s,{split:.06,midY:.42,torso:[[.24,.38,.15,.18,.2],[.04,.43,.18,.22,.24],[-.18,.44,.21,.26,.25]],neck:[[0,.5,.36],[0,.62,.46],.125,.11],cutN:.04,jaw:[0,.6,.5],
   fore:{p:[[.09,.36,.28],[.095,.22,.25],[.085,.1,.29],[.085,.035,.31]],r:[.07,.048,.034,.034],w:.04,toe:.02},hind:{p:[[.13,.36,-.18],[.16,.2,-.02],[.15,.09,-.24],[.15,.035,-.14]],r:[.15,.08,.042,.04],w:.05,toe:.12},
   tail:[[0,.46,-.4],[0,.5,-.45],[0,.53,-.47],.07,.075,.05]});
   const h=snoutHead(s,[0,.69,.48],.13,{len:.12,sw:.36,sh:.3,w:.78,h:.86,iris:0x4a2410,er:.21,nr:.09,nose:[.5,.24,.22],side:.25,ex:.56,ey:.24,ez:-.2,cheek:.42});
   both(m=>s.add(xf(new THREE.BoxGeometry(.018,.05,.01),V(...h(m*.07,-.46,1.03))),'head','head',[.85,.8,.66]));whisk(s,h,.13,-.1,.95,.24);
   s.layer(.0105);ear(s,h,.13,[.36,1.75,-.28],[.27,1.15,.13],[-.3,.35,.16]);s.base();},
 color(x,y,z,ny,p,l,nx,nz){const n=noise(x*22,y*22,z*16);let k=mix3(rgb(0x8c6e4e),rgb(0x5a4430),n*.8);k=mix3(k,rgb(0xe6dac4),smooth(-.05,-.7,ny));if(p==='tail')k=ny>.2&&nz>0?k:rgb(0xf4ede0);if(p==='head'&&l===2&&nz>.35)k=rgb(0xd09a86);if(p==='head'&&l===1)k=rgb(0xe6dac4);return [...k,l===2?.3:p==='head'&&z>.57?.35:1];}},
{id:'deer',name:'White-tailed deer',side:'prey',scale:1.05,view:1.25,fur:.02,bounce:1.8,stride:1.2,speed:5,passive:['Spring legs','Your jumps carry you much further.'],ability:['Bound','One enormous leap over anything.',7],
 build(s){quad(s,{split:.02,midY:.98,torso:[[.34,.96,.14,.21,.24],[.08,.96,.155,.21,.3],[-.18,.98,.15,.19,.28],[-.4,1.0,.14,.18,.2]],neck:[[0,1.08,.46],[0,1.42,.66],.125,.078],cutN:.12,jaw:[0,1.42,.7],
   fore:{hoof:1,p:[[.1,.92,.38],[.105,.64,.34],[.09,.33,.38],[.09,.07,.4]],r:[.08,.05,.027,.028]},hind:{hoof:1,p:[[.1,.98,-.4],[.115,.68,-.3],[.095,.42,-.54],[.095,.07,-.48]],r:[.115,.065,.028,.028]},
   tail:[[0,1.06,-.58],[0,.96,-.68],[0,.84,-.73],.035,.045,.02]});
   const h=snoutHead(s,[0,1.49,.71],.105,{len:1.05,sw:.27,sh:.24,w:.74,h:.8,iris:0x3a1e0c,er:.19,nr:.17,side:.3,ex:.56,ey:.26,ez:-.12,cheek:.4,sy:-.2});s.layer(.011);ear(s,h,.105,[1.05,.62,-.3],[.32,.8,.13],[-.2,.45,1.05]);s.base();
   const A=rgb(0x9b7d58),T=rgb(0xd8c6a2);both(m=>{const C=new THREE.CatmullRomCurve3([[.35,.7,-.15],[.7,1.5,-.5],[1.35,2.3,-.35],[1.55,3.0,.35],[1.3,3.4,1.0]].map(a=>V(...h(m*a[0],a[1],a[2])))),g=new THREE.TubeGeometry(C,22,.021,7);const q=g.attributes.position,n=g.attributes.normal;for(let i=0;i<q.count;i++){const t=Math.floor(i/8)/22,r=.021*(1-t*.75)-.021;q.setXYZ(i,q.getX(i)+n.getX(i)*r,q.getY(i)+n.getY(i)*r,q.getZ(i)+n.getZ(i)*r);}s.add(g,'head','head',(x,y,z)=>mix3(A,T,smooth(1.65,1.85,y)));
     for(const [t,d,l] of [[.22,[.1,.5,1],.09],[.45,[-.15,1,.35],.17],[.64,[-.2,1,.1],.16],[.82,[-.3,1,-.1],.1]]){const p=C.getPoint(t);s.spike('head','head',p.toArray(),[d[0]*m,d[1],d[2]],l,.014,T,7);}});},
 color(x,y,z,ny,p,l,nx,nz){const w=rgb(0xf0e8da);let k=mix3(rgb(0x9a6236),rgb(0x6f4524),smooth(.3,1,ny)*.6+noise(x*12,y*12,z*8)*.25);k=mix3(k,w,smooth(-.35,-.8,ny));if(p==='tail'&&(nz<.2||y<.92))k=w;if(p==='belly'&&z<-.55&&nz<-.6)k=w;if(p==='head'){if(l===1)k=w;if(l===2&&nz>.3)k=rgb(0xe8d3c0);if(z>.86&&z<.89&&l===0)k=w;if(y<1.36&&nz>.65)k=mix3(k,w,.8);}if(p.length===4&&Math.abs(x)<.09&&nx*x<0)k=mix3(k,w,.6);return [...k,p==='head'&&z>.75?.25:1];}},
{id:'porcupine',name:'Porcupine',side:'prey',scale:.85,view:.95,fur:.035,speed:3.1,passive:['Quills','The first thing to grab you gets a face full of quills.'],ability:['Bristle','Raise your quills. Anything that touches you is stunned.',12],
 build(s){quad(s,{split:.04,midY:.4,claw:.05,clawC:[.12,.1,.08],torso:[[.26,.36,.17,.19,.22],[.04,.4,.24,.25,.27],[-.18,.4,.25,.25,.24]],neck:[[0,.4,.4],[0,.42,.5],.145,.125],cutN:.03,jaw:[0,.38,.54],
   fore:{p:[[.12,.32,.27],[.14,.2,.24],[.13,.1,.29],[.13,.045,.31]],r:[.08,.06,.048,.044],w:.05,toe:.02},hind:{p:[[.14,.33,-.2],[.17,.2,-.12],[.16,.1,-.26],[.16,.045,-.22]],r:[.11,.075,.05,.046],w:.055,toe:.04},
   tail:[[0,.34,-.4],[0,.24,-.58],[0,.17,-.74],.09,.08,.05]});
   const h=snoutHead(s,[0,.44,.52],.12,{len:.28,sw:.42,sh:.34,w:.88,h:.84,iris:0x2a1608,er:.13,nr:.2,side:.35,ex:.5,ey:.24,ez:-.06,nose:[.05,.035,.03]});
   both(m=>s.add(xf(new THREE.BoxGeometry(.016,.045,.01),V(...h(m*.075,-.5,1.12))),'head','head',[.8,.42,.08]));s.layer(.012);ear(s,h,.12,[.72,.55,-.2],[.2,.22,.1],[0,.4,.3]);s.base();
   const D=[.05,.035,.03],W=[.92,.86,.7];reseed(5);for(let i=0;i<520;i++){const a=sr(-1.45,1.45),z=sr(-.74,.42),tl=z<-.42,cz=(z+.1)/.44,r=tl?.085:.235*Math.sqrt(Math.max(.12,1-cz*cz*.8)),cy=tl?lerp(.34,.17,(-z-.4)/.34):.41,p=[Math.sin(a)*r,cy+Math.cos(a)*r,z],l=(tl?.13:.27)*sr(.65,1.1)*(1-Math.max(0,z-.2)*1.4),d=V(Math.sin(a)*.85,Math.cos(a)*.75+.05,-.95+sr(-.15,.2)),g=new THREE.ConeGeometry(.0078,l,4,3,true);g.translate(0,l/2,0);paint(g,(x,y)=>y/l<.3?W:y/l<.4?D:y/l<.72?W:D);xf(g,V(...p),aim(d));s.add(g,tl?'t1':z>.04?'chest':'root',tl?'tail':z>.04?'chest':'belly');}},
 color(x,y,z,ny,p,l){const n=noise(x*20,y*20,z*14);let k=mix3(rgb(0x2a2019),rgb(0x5d4a37),n);if(p==='head'&&z>.62)k=mix3(k,rgb(0x6a5644),.6);return [...k,p==='head'&&z>.62?.3:1];}},
{id:'skunk',name:'Skunk',side:'prey',scale:.8,view:.95,fur:.05,speed:3.6,tailUp:-1.2,passive:['Warning stripes','Predators hesitate before they attack you.'],ability:['Spray','A stinking cloud that blinds anything in it.',14],
 build(s){quad(s,{split:.05,midY:.36,claw:.05,clawC:[.5,.45,.38],torso:[[.26,.33,.13,.15,.2],[.05,.36,.165,.18,.25],[-.18,.38,.19,.2,.23]],neck:[[0,.38,.38],[0,.41,.5],.115,.098],cutN:.04,jaw:[0,.39,.53],
   fore:{p:[[.09,.3,.28],[.1,.19,.25],[.095,.09,.29],[.095,.035,.31]],r:[.065,.045,.034,.034],w:.04,toe:.02},hind:{p:[[.11,.32,-.2],[.13,.19,-.12],[.12,.1,-.26],[.12,.035,-.21]],r:[.09,.058,.036,.035],w:.042,toe:.04},
   tail:[[0,.42,-.38],[0,.62,-.66],[0,.82,-.9],.065,.13,.1]});
   const h=snoutHead(s,[0,.43,.51],.1,{len:.72,sw:.27,sh:.23,w:.8,h:.76,iris:0x1a0e06,er:.12,nr:.14,side:.5,ex:.4,ey:.22,teeth:.14});s.layer(.011);ear(s,h,.1,[.68,.5,-.15],[.2,.22,.1],[0,.4,.4]);s.base();},
 color(x,y,z,ny,p,l){return [.016,.014,.016,p==='head'&&z>.57?.3:1];},
 pattern:`float ax=abs(p.x)+vn(p*18.)*.018;float up=smoothstep(.15,.45,n.y);float st=smoothstep(.035,.05,ax)*(1.-smoothstep(.105,.125,ax));st*=up*step(p.z,.36);float nk=(1.-smoothstep(.06,.075,ax))*up*step(.3,p.z)*step(p.z,.52);float bl=(1.-smoothstep(.008,.014,abs(p.x)))*step(.5,p.z)*up;float tl=smoothstep(-.4,-.46,p.z)*smoothstep(.35,.65,vn(p*vec3(22.,9.,9.))+smoothstep(.0,.5,n.y)*.35);c=mix(c,vec3(.86,.84,.78),clamp(max(max(st*step(-.44,p.z),nk),max(bl,tl)),0.,1.));`},
{id:'armadillo',name:'Armadillo',side:'prey',scale:.9,view:.95,fur:0,rough:.48,speed:3.4,passive:['Armour','Shrugs off the first two hits.'],ability:['Curl up','Roll into an armoured ball that nothing can bite.',12],
 build(s){quad(s,{split:.03,midY:.36,claw:.06,clawC:[.62,.54,.4],torso:[[.24,.36,.19,.2,.2],[.04,.38,.225,.235,.26],[-.17,.38,.22,.23,.24]],neck:[[0,.33,.38],[0,.35,.48],.085,.075],cutN:.03,jaw:[0,.33,.5],
   fore:{p:[[.12,.26,.25],[.13,.17,.23],[.12,.09,.27],[.12,.035,.29]],r:[.06,.045,.036,.034],w:.042,toe:.02},hind:{p:[[.13,.27,-.18],[.15,.17,-.12],[.14,.09,-.24],[.14,.035,-.19]],r:[.075,.054,.038,.036],w:.046,toe:.04},
   tail:[[0,.32,-.38],[0,.16,-.64],[0,.08,-.98],.055,.034,.01]});
   const h=snoutHead(s,[0,.38,.49],.085,{len:1.25,sw:.29,sh:.22,w:.78,h:.72,iris:0x140a04,er:.13,nr:.13,side:.35,ex:.48,ey:.22,nose:[.3,.16,.13],sy:-.2});s.layer(.0105);ear(s,h,.085,[.42,1.2,-.35],[.24,.62,.11],[-.25,.3,.2]);
   s.layer(.014);both(m=>0);s.ell('chest','chest',[0,.385,.2],[.225,.235,.17],null,.03);s.ell('root','belly',[0,.41,-.21],[.255,.265,.25],null,.03);for(let i=0;i<8;i++){const z=.115-i*.035,f=z>.03;s.ell(f?'chest':'root',f?'chest':'belly',[0,.4,z],[.257,.268,.026],null,.006);}
   s.ell('root','belly',[0,.12,-.05],[.3,.17,.6],null,.02,true);s.ell('head','head',h(0,.42,.42),[.066,.05,.095],[-.25,0,0],.02);s.base();},
 color(x,y,z,ny,p,l){const shell=l===3;let k=shell?mix3(rgb(0x7f6d58),rgb(0x5a4a3c),noise(x*9,y*9,z*9)):mix3(rgb(0xb08e78),rgb(0x8d6f5e),noise(x*12,y*12,z*12));if(shell&&y<.3)k=mix3(k,rgb(0xb79c7e),.5);return [...k,0];},
 pattern:`float sh=smoothstep(.2,.25,length(p.xy-vec2(0.,.37)));vec3 q=p*58.;vec3 i=floor(q);float d=9.,d2=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int e=-1;e<=1;e++){vec3 g=i+vec3(a,b,e);float l=length(g+vec3(h31(g),h31(g+7.),h31(g+13.))*.35+.32-q);if(l<d){d2=d;d=l;}else d2=min(d2,l);}float px=length(fwidth(q));c*=mix(1.,mix(.42,1.2,smoothstep(.03,.22,d2-d)),1.-smoothstep(.5,1.5,px));float rg=step(p.z,-.4);c*=1.-.45*rg*step(.7,fract(p.z*22.));`},
{id:'squirrel',name:'Flying squirrel',side:'prey',scale:.8,view:.9,fur:.03,bounce:2.4,speed:4.1,climb:true,passive:['Glider','Hold grip to climb any tree. Spread your arms in the air to glide.'],ability:['Launch','Spring high into the air, ready to glide.',6],
 build(s){quad(s,{split:.04,midY:.36,claw:.03,clawC:[.1,.08,.07],torso:[[.24,.34,.115,.13,.19],[.03,.36,.13,.15,.24],[-.18,.37,.145,.16,.2]],neck:[[0,.42,.35],[0,.48,.44],.095,.088],cutN:.03,jaw:[0,.45,.48],
   fore:{p:[[.1,.32,.27],[.13,.19,.26],[.125,.1,.31],[.125,.032,.33]],r:[.055,.036,.026,.026],w:.032,toe:.015},hind:{p:[[.11,.33,-.19],[.15,.2,-.08],[.14,.1,-.24],[.14,.032,-.18]],r:[.08,.048,.028,.028],w:.034,toe:.05},
   tail:[[0,.38,-.36],[0,.44,-.66],[0,.52,-1.0],.05,.085,.055]});
   for(const m of [1,-1]){s.layer(.0135);s.ell('chest','armL'==='x'?'chest':'chest',[m*.13,.29,.12],[.045,.1,.2],[0,0,m*.55],.05);s.ell('root','belly',[m*.14,.28,-.06],[.045,.1,.2],[0,0,m*.55],.05);}s.base();
   const h=snoutHead(s,[0,.55,.47],.115,{len:.16,sw:.3,sh:.25,w:.84,h:.84,iris:0x0a0402,er:.29,nr:.1,nose:[.45,.22,.2],side:.62,ex:.54,ey:.18,ez:-.14,cheek:.36});whisk(s,h,.115,-.12,.92,.2,[.1,.08,.07]);s.layer(.0105);ear(s,h,.115,[.58,.92,-.25],[.27,.42,.12],[-.1,.35,.3]);s.base();},
 color(x,y,z,ny,p,l,nx,nz){const w=rgb(0xf0e6d4);let k=mix3(rgb(0x8e7355),rgb(0x5f4a36),noise(x*18,y*18,z*12));k=mix3(k,w,smooth(-.05,-.55,ny));if(p!=='head'&&l>0&&l<3)k=mix3(k,rgb(0x2e2119),smooth(.2,-.1,ny)*.7);if(p==='head'){const e=Math.hypot(Math.abs(x)-.062,y-.572,z-.535);if(e<.05)k=mix3(rgb(0x2a1c14),k,smooth(.036,.05,e));if(y<.52&&z>.5)k=w;if(l>=4&&nz>.3)k=rgb(0xd8ac98);}return [...k,p==='head'&&z>.54?.4:p==='tail'?1.3:l>=4?.3:1];}}
];
const byId=Object.fromEntries(SPECIES.map(s=>[s.id,s])),PRED=SPECIES.filter(s=>s.side==='pred'),PREY=SPECIES.filter(s=>s.side==='prey');
