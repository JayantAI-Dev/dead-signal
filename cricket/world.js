// Rooftop box-cricket arena: cage, nets, turf, floodlights, city skyline
import * as THREE from 'three';
const rnd=(a,b)=>a+Math.random()*(b-a);
export const CAGE={x:4.6,z0:-6,z1:31.5,h:5.6};
function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
function noise(g,w,h,n,a,col){for(let i=0;i<n;i++){g.fillStyle=col(Math.random());g.globalAlpha=a*Math.random();g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}g.globalAlpha=1}
export function buildWorld(scene,opts={}){
  const W={nets:[],stumps:{},lights:[]};const hi=!opts.low;
  scene.fog=new THREE.FogExp2(0x0a1120,.016);
  // sky dome
  const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{},vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 p;void main(){float h=normalize(p).y;vec3 top=vec3(.012,.02,.05),mid=vec3(.05,.07,.13),hor=vec3(.34,.2,.14);vec3 c=mix(hor,mid,smoothstep(-.02,.12,h));c=mix(c,top,smoothstep(.12,.6,h));gl_FragColor=vec4(c,1.);}`}));scene.add(sky);
  const sg=new THREE.BufferGeometry(),sp=[];for(let i=0;i<500;i++){const a=Math.random()*Math.PI*2,e=rnd(.15,1.3),r=380;sp.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r)}sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xcfd8ff,size:1.2,sizeAttenuation:false,fog:false,transparent:true,opacity:.7})));
  // city
  const winTex=[0,1,2].map(k=>canvasTex(128,256,(g,w,h)=>{g.fillStyle='#05070b';g.fillRect(0,0,w,h);const pal=[['#ffd89a','#ffc46b','#fff1cf'],['#9fd3ff','#cfe9ff','#ffe2a8'],['#ffb070','#ffd0a0','#a8f0ff']][k];for(let y=4;y<h;y+=10)for(let x=4;x<w;x+=8){if(Math.random()<.38){g.fillStyle=pal[Math.random()*3|0];g.globalAlpha=rnd(.35,1);g.fillRect(x,y,5,6)}}g.globalAlpha=1}));
  const bGeo=new THREE.BoxGeometry(1,1,1);bGeo.translate(0,.5,0);
  const cityMats=winTex.map(t=>new THREE.MeshStandardMaterial({color:0x10151d,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.9,roughness:.9}));
  const groups=cityMats.map(m=>[]);
  for(let i=0;i<190;i++){const a=Math.random()*Math.PI*2,r=rnd(62,200);const x=Math.cos(a)*r,z=12+Math.sin(a)*r*1.1;if(Math.abs(x)<22&&z>-25&&z<50)continue;
    const w=rnd(10,26),d=rnd(10,26),h=rnd(18,95)*(r<80?.7:1);groups[i%3].push({x,z,w,d,h,y:-42})}
  groups.forEach((list,k)=>{const im=new THREE.InstancedMesh(bGeo,cityMats[k],list.length);const m=new THREE.Matrix4();list.forEach((b,i)=>{m.compose(new THREE.Vector3(b.x,b.y,b.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),rnd(-.3,.3)),new THREE.Vector3(b.w,b.h,b.d));im.setMatrixAt(i,m)});scene.add(im)});
  // billboards / neon
  const neon=(txt,col,x,y,z,ry,s)=>{const t=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#0b0b12';g.fillRect(0,0,w,h);g.font='900 78px Arial Black,Arial';g.textAlign='center';g.textBaseline='middle';g.shadowColor=col;g.shadowBlur=24;g.fillStyle=col;g.fillText(txt,w/2,h/2+4)});const m=new THREE.Mesh(new THREE.PlaneGeometry(4*s,1*s),new THREE.MeshBasicMaterial({map:t,fog:true}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m)};
  neon('CHAI · SAMOSA','#ff5aa8',-38,10,-30,.7,5);neon('BOX CRICKET','#c8ff3d',36,14,-24,-.6,6);neon('24×7 MEDICAL','#59e3ff',-44,6,52,2.2,4);neon('GOLD LOAN','#ffcf4a',52,18,40,-2.1,5);
  // aviation lights
  W.blink=[];for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,r=rnd(60,170);const s=new THREE.Mesh(new THREE.SphereGeometry(.6,8,6),new THREE.MeshBasicMaterial({color:0xff2a2a}));s.position.set(Math.cos(a)*r,rnd(20,58),12+Math.sin(a)*r);scene.add(s);W.blink.push(s)}
  // rooftop slab + parapet
  const conc=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#57524b';g.fillRect(0,0,w,h);noise(g,w,h,9000,.35,v=>v<.5?'#3a3631':'#7a736a');g.strokeStyle='#00000033';for(let i=0;i<w;i+=128){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke()}},[8,12]);
  const roof=new THREE.Mesh(new THREE.PlaneGeometry(26,64),new THREE.MeshStandardMaterial({map:conc,roughness:.95}));roof.rotation.x=-Math.PI/2;roof.position.set(0,-.02,12);roof.receiveShadow=true;scene.add(roof);
  const wallM=new THREE.MeshStandardMaterial({map:conc,color:0xbdb4a8,roughness:.95});
  for(const [x,z,w,d] of [[-13,12,.35,64],[13,12,.35,64],[0,-20,26,.35],[0,44,26,.35]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,1.1,d),wallM);m.position.set(x,.55,z);m.receiveShadow=true;m.castShadow=hi;scene.add(m)}
  // props: water tanks, AC units
  const tankM=new THREE.MeshStandardMaterial({color:0x22262b,roughness:.6});
  for(const [x,z] of [[-9.5,-12],[-7.4,-13.6],[9.8,34]]){const t=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,2.2,20),tankM);t.position.set(x,1.1,z);t.castShadow=hi;scene.add(t)}
  const acM=new THREE.MeshStandardMaterial({color:0x9aa1a6,roughness:.7});for(let i=0;i<5;i++){const a=new THREE.Mesh(new THREE.BoxGeometry(1.2,.8,.7),acM);a.position.set(rnd(7,11)*(i%2?1:-1),.4,rnd(-14,36));a.castShadow=hi;scene.add(a)}
  // turf inside the cage
  const turf=canvasTex(512,1024,(g,w,h)=>{g.fillStyle='#235a29';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=64){g.fillStyle=(y/64)%2?'#205527':'#28632d';g.fillRect(0,y,w,64)}noise(g,w,h,26000,.25,v=>v<.5?'#173f1c':'#3f7c3a')},[3,4]);
  const tf=new THREE.Mesh(new THREE.PlaneGeometry(CAGE.x*2,CAGE.z1-CAGE.z0),new THREE.MeshStandardMaterial({map:turf,roughness:.92}));tf.rotation.x=-Math.PI/2;tf.position.set(0,0,(CAGE.z0+CAGE.z1)/2);tf.receiveShadow=true;scene.add(tf);
  // pitch strip with creases (stumps at z=0 and z=19)
  const PL=19;const pitch=canvasTex(256,2048,(g,w,h)=>{g.fillStyle='#3d7438';g.fillRect(0,0,w,h);noise(g,w,h,30000,.2,v=>v<.5?'#2e5e2b':'#5d9452');
    const zf=z=>h*(1-(z+2)/(PL+4));g.fillStyle='#f2f2ec';const line=(z,x0,x1)=>g.fillRect(w*x0,zf(z)-3,w*(x1-x0),6);
    line(0,.05,.95);line(1.22,0,1);line(PL,.05,.95);line(PL-1.22,0,1);for(const x of [.16,.84]){g.fillRect(w*x-3,zf(1.22),6,zf(-1.2)-zf(1.22));g.fillRect(w*x-3,zf(PL+1.2),6,zf(PL-1.22)-zf(PL+1.2))}
    // footmarks
    g.fillStyle='#6b6a3a55';for(let i=0;i<40;i++){g.beginPath();g.ellipse(w*rnd(.3,.7),zf(rnd(.6,2.2)),rnd(4,9),rnd(8,16),0,0,7);g.fill()}});
  const pm=new THREE.Mesh(new THREE.PlaneGeometry(3.05,PL+4),new THREE.MeshStandardMaterial({map:pitch,roughness:.85}));pm.rotation.x=-Math.PI/2;pm.position.set(0,.004,PL/2);pm.receiveShadow=true;scene.add(pm);
  // cage frame
  const steel=new THREE.MeshStandardMaterial({color:0x2a2e33,roughness:.5,metalness:.6});
  const post=(x,z)=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,CAGE.h,8),steel);p.position.set(x,CAGE.h/2,z);p.castShadow=hi;scene.add(p)};
  for(let z=CAGE.z0;z<=CAGE.z1+.01;z+=(CAGE.z1-CAGE.z0)/8){post(-CAGE.x,z);post(CAGE.x,z)}
  const rail=(x0,z0,x1,z1,y)=>{const l=Math.hypot(x1-x0,z1-z0);const r=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,l),steel);r.position.set((x0+x1)/2,y,(z0+z1)/2);r.rotation.y=Math.atan2(x1-x0,z1-z0);scene.add(r)};
  rail(-CAGE.x,CAGE.z0,-CAGE.x,CAGE.z1,CAGE.h);rail(CAGE.x,CAGE.z0,CAGE.x,CAGE.z1,CAGE.h);for(let z=CAGE.z0;z<=CAGE.z1+.01;z+=(CAGE.z1-CAGE.z0)/4)rail(-CAGE.x,z,CAGE.x,z,CAGE.h);
  // nets (with a ripple when the ball hits)
  const netTex=canvasTex(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#ffffff';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke()},[1,1]);
  const mkNet=(w,h,pos,ry,rx,name)=>{const geo=new THREE.PlaneGeometry(w,h,Math.round(w*3),Math.round(h*3));const tex=netTex.clone();tex.needsUpdate=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(w/.11,h/.11);
    const m=new THREE.MeshBasicMaterial({map:tex,color:0x1a1d21,transparent:true,alphaTest:.25,side:THREE.DoubleSide,depthWrite:true});
    const u={uHit:{value:new THREE.Vector3(0,0,-99)},uT:{value:9},uA:{value:0}};
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uHit;uniform float uT,uA;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat dd=distance(position.xy,uHit.xy);transformed.z+=uA*exp(-dd*dd/1.2)*exp(-uT*3.)*cos(uT*14.-dd*3.);')};
    const mesh=new THREE.Mesh(geo,m);mesh.position.copy(pos);mesh.rotation.set(rx||0,ry||0,0);mesh.userData.u=u;mesh.userData.name=name;scene.add(mesh);W.nets.push(mesh);return mesh};
  const L=CAGE.z1-CAGE.z0,cz=(CAGE.z0+CAGE.z1)/2;
  mkNet(L,CAGE.h,new THREE.Vector3(-CAGE.x,CAGE.h/2,cz),Math.PI/2,0,'L');mkNet(L,CAGE.h,new THREE.Vector3(CAGE.x,CAGE.h/2,cz),-Math.PI/2,0,'R');
  mkNet(CAGE.x*2,CAGE.h,new THREE.Vector3(0,CAGE.h/2,CAGE.z0),0,0,'B');mkNet(CAGE.x*2,CAGE.h,new THREE.Vector3(0,CAGE.h/2,CAGE.z1),Math.PI,0,'F');
  mkNet(CAGE.x*2,L,new THREE.Vector3(0,CAGE.h,cz),0,-Math.PI/2,'T');
  W.netHit=(name,wp,power)=>{const n=W.nets.find(n=>n.userData.name===name);if(!n)return;const lp=n.worldToLocal(wp.clone());n.userData.u.uHit.value.copy(lp);n.userData.u.uT.value=0;n.userData.u.uA.value=.35*power};
  // floodlights
  const glowTex=canvasTex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,250,235,1)');r.addColorStop(.25,'rgba(255,235,190,.55)');r.addColorStop(1,'rgba(255,220,160,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
  const lampM=new THREE.MeshBasicMaterial({color:0xfff6e0});
  const towers=[[-6.6,-3.5],[6.6,-3.5],[-6.6,21],[6.6,21]];
  for(const [x,z] of towers){const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,10.5,8),steel);p.position.set(x,5.25,z);p.castShadow=hi;scene.add(p);
    const head=new THREE.Group();head.position.set(x*.92,10.6,z);head.lookAt(0,0,z+(z<5?6:-6));scene.add(head);
    const frame=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.1,.25),steel);head.add(frame);
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){const l=new THREE.Mesh(new THREE.PlaneGeometry(.42,.42),lampM);l.position.set(-.5+i*.5,-.25+j*.5,.14);head.add(l)}
    const gs=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xfff1d6,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));gs.scale.set(7,7,1);gs.position.copy(head.position);scene.add(gs);
    const sl=new THREE.SpotLight(0xfff0d8,hi?150:110,46,.55,.6,1.7);sl.position.copy(head.position);sl.target.position.set(0,0,z<5?5:13);scene.add(sl,sl.target);W.lights.push(sl);
  }
  scene.add(new THREE.HemisphereLight(0x7088c0,0x1a2014,.28));
  const key=new THREE.DirectionalLight(0xfff1dc,1.0);key.position.set(-6,14,18);key.target.position.set(0,0,8);key.castShadow=true;key.shadow.mapSize.set(hi?2048:1024,hi?2048:1024);
  Object.assign(key.shadow.camera,{left:-8,right:8,top:20,bottom:-20,near:1,far:50});key.shadow.bias=-.0004;key.shadow.normalBias=.02;scene.add(key,key.target);W.key=key;
  // stumps at both ends
  const wood=new THREE.MeshStandardMaterial({color:0xe3c58e,roughness:.6});
  const mkStumps=z=>{const g=[];for(const x of [-.114,0,.114]){const s=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.71,10),wood);s.position.set(x,.355,z);s.castShadow=true;scene.add(s);g.push({m:s,home:s.position.clone()})}
    for(const x of [-.057,.057]){const b=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,.11,6),wood);b.rotation.z=Math.PI/2;b.position.set(x,.72,z);scene.add(b);g.push({m:b,home:b.position.clone(),bail:1})}return g};
  W.stumps.bat=mkStumps(0);W.stumps.bowl=mkStumps(19);
  W.update=(t,dt)=>{for(const n of W.nets){const u=n.userData.u;u.uT.value+=dt}W.blink.forEach((b,i)=>b.visible=Math.sin(t*2+i)>.2)};
  return W}
