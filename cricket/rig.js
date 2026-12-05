// Procedural rig helpers for the Mixamo "Xbot" skeleton: outfit shader, world-space bone rotation, two-bone IK.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const V = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_v1=V(),_v2=V(),_v3=V(),_v4=V(),_m=new THREE.Matrix4();

export function outfitMaterial(src,o){
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.72,metalness:0});
  m.userData.o=o;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uShirt={value:new THREE.Color(o.shirt)};sh.uniforms.uPants={value:new THREE.Color(o.pants)};
    sh.uniforms.uSkin={value:new THREE.Color(o.skin)};sh.uniforms.uHair={value:new THREE.Color(o.hair||0x15100c)};
    sh.uniforms.uShoe={value:new THREE.Color(o.shoe||0xe8e8e8)};sh.uniforms.uB={value:new THREE.Vector4(o.minY,o.maxY,o.sleeve??.17,o.glove?1:0)};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vRest;uniform vec3 uShirt,uPants,uSkin,uHair,uShoe;uniform vec4 uB;`).replace('vec4 diffuseColor = vec4( diffuse, opacity );',`
float H=uB.y-uB.x;float h=(vRest.y-uB.x)/H;float ax=abs(vRest.x)/H;
vec3 col=uShirt;
if(h<.045)col=uShoe;else if(h<.545)col=uPants;
else if(h>.955)col=uHair;else if(h>.858)col=uSkin;
else if(ax>uB.z){col=uSkin;if(uB.w>.5&&ax>.36)col=vec3(.93);}
if(h>.535&&h<.56&&ax<.12)col*=.7;
vec4 diffuseColor=vec4(col,opacity);`);
  };
  m.customProgramCacheKey=()=>'outfit';
  return m;
}

export class Char{
  constructor(gltf,o){
    this.root=skClone(gltf.scene);this.o=o;
    let minY=1e9,maxY=-1e9;
    this.root.traverse(n=>{if(n.isSkinnedMesh){n.geometry.computeBoundingBox();minY=Math.min(minY,n.geometry.boundingBox.min.y);maxY=Math.max(maxY,n.geometry.boundingBox.max.y)}});
    this.root.traverse(n=>{if(n.isSkinnedMesh){n.material=outfitMaterial(n.material,{...o,minY,maxY});n.castShadow=true;n.receiveShadow=false;n.frustumCulled=false}});
    this.b={};this.root.traverse(n=>{if(n.isBone)this.b[n.name.replace(/^mixamorig:?/,'')]=n});
    this.rest={};for(const k in this.b){this.rest[k]={q:this.b[k].quaternion.clone(),p:this.b[k].position.clone()}}
    this.mixer=new THREE.AnimationMixer(this.root);this.clips={};
    for(const c of gltf.animations)this.clips[c.name]=this.mixer.clipAction(c);
    this.cur=null;this.root.updateMatrixWorld(true);
    // world scale of the hips' local units
    const hp=this.b.Hips;this.unit=hp.parent?hp.parent.getWorldScale(V()).y:1;
  }
  play(name,fade=.2,speed=1){const a=this.clips[name];if(!a){this.stop();return}if(this.cur===a){a.timeScale=speed;return}a.reset().setEffectiveWeight(1).fadeIn(fade).play();a.timeScale=speed;if(this.cur)this.cur.fadeOut(fade);this.cur=a}
  stop(){if(this.cur){this.cur.stop();this.cur=null}}
  resetPose(){for(const k in this.rest){this.b[k].quaternion.copy(this.rest[k].q);this.b[k].position.copy(this.rest[k].p)}}
  wp(name,out=V()){return this.b[name].getWorldPosition(out)}
  // rotate a bone by a world-space rotation
  rotW(name,axis,ang){const b=this.b[name];if(!ang)return;b.parent.updateWorldMatrix(true,false);b.updateWorldMatrix(false,false);
    _q.setFromAxisAngle(axis,ang);const pw=b.parent.getWorldQuaternion(_q2.clone());const bw=b.getWorldQuaternion(new THREE.Quaternion());
    const nw=_q.clone().multiply(bw);b.quaternion.copy(pw.invert().multiply(nw));b.updateMatrixWorld(true)}
  // aim bone so that its child sits on target
  aim(name,child,target){const b=this.b[name],c=this.b[child];b.updateWorldMatrix(true,true);
    const bp=b.getWorldPosition(V()),cp=c.getWorldPosition(V());const d1=cp.sub(bp).normalize(),d2=target.clone().sub(bp).normalize();
    if(d1.lengthSq()<1e-8||d2.lengthSq()<1e-8)return;_q.setFromUnitVectors(d1,d2);
    const pw=b.parent.getWorldQuaternion(new THREE.Quaternion()),bw=b.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pw.invert().multiply(_q.clone().multiply(bw)));b.updateMatrixWorld(true)}
  ik(a,b,c,target,pole){this.root.updateMatrixWorld(true);
    const A=this.wp(a),Bp=this.wp(b),C=this.wp(c);const la=A.distanceTo(Bp),lb=Bp.distanceTo(C);
    const toT=target.clone().sub(A);let d=toT.length();d=Math.min(Math.max(d,Math.abs(la-lb)+1e-3),la+lb-1e-4);const dir=toT.normalize();
    const cosA=(la*la+d*d-lb*lb)/(2*la*d),sinA=Math.sqrt(Math.max(0,1-cosA*cosA));
    const pv=pole.clone().sub(A);pv.sub(dir.clone().multiplyScalar(pv.dot(dir)));if(pv.lengthSq()<1e-8)pv.set(0,1,0);pv.normalize();
    const elbow=A.clone().add(dir.clone().multiplyScalar(la*cosA)).add(pv.multiplyScalar(la*sinA));
    this.aim(a,b,elbow);this.aim(b,c,A.clone().add(dir.multiplyScalar(d)))}
  setHipsWorldY(y){const h=this.b.Hips;this.root.updateMatrixWorld(true);const cur=h.getWorldPosition(V()).y;h.position.y+=(y-cur)/this.unit;h.updateMatrixWorld(true)}
  moveHipsWorld(dx,dz){const h=this.b.Hips;const inv=new THREE.Matrix4().copy(h.parent.matrixWorld).invert();const wp=h.getWorldPosition(V()).add(V(dx,0,dz));h.position.copy(wp.applyMatrix4(inv));h.updateMatrixWorld(true)}
}
