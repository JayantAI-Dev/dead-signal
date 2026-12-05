// Batting: bat mesh, shot library and full-body batting pose (right-handed, side-on, facing -x; bowler at +z)
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),N=(x,y,z)=>V(x,y,z).normalize();
export const SHOTS={
  stance:{c:N(-.12,-1,-.05),t:N(0,0,1),b:0,th:[.18,.18,.18],stride:0,twist:[0,0]},
  straight:{c:N(-.12,-1,.32),t:N(0,0,1),b:.05,th:[2.05,0,-2.25],stride:.5,twist:[.1,.45],dir:0},
  cover:{c:N(-.42,-1,.32),t:N(-.62,0,.78),b:.15,th:[2.05,0,-2.0],stride:.5,lat:-.18,twist:[-.05,.35],dir:-.55},
  ondrive:{c:N(.05,-1,.36),t:N(.55,0,.83),b:.12,th:[2.0,0,-2.0],stride:.42,lat:.05,twist:[.25,.7],dir:.5},
  pull:{c:N(-.15,-.32,1),t:N(.97,.05,.22),b:1.25,th:[1.9,0,-1.9],stride:-.25,lat:.05,twist:[.4,1.25],dir:1.2,back:1},
  cut:{c:N(-.7,-.45,.55),t:N(-.8,.05,-.6),b:1.0,th:[1.9,0,-1.5],stride:-.22,lat:-.2,twist:[-.2,.1],dir:-1.35,back:1},
  defend:{c:N(-.08,-1,.5),t:N(0,0,1),b:0,th:[1.2,.05,.05],stride:.38,twist:[0,.05],dir:0,block:1},
  dig:{c:N(-.1,-1,.18),t:N(0,0,1),b:0,th:[1.6,0,-.7],stride:.15,twist:[0,.1],dir:0},
  lofted:{c:N(-.12,-.88,.55),t:N(0,.25,1),b:.1,th:[2.15,0,-2.6],stride:.5,twist:[.15,.6],dir:0,loft:1},
  slog:{c:N(.08,-.75,.75),t:N(.72,.32,.6),b:.35,th:[2.2,0,-2.4],stride:.4,lat:.08,twist:[.45,1.2],dir:.75,loft:1},
  insideout:{c:N(-.45,-.85,.45),t:N(-.62,.28,.72),b:.2,th:[2.1,0,-2.3],stride:.45,lat:-.22,twist:[-.1,.4],dir:-.6,loft:1},
};
export function makeBat(){const g=new THREE.Group();
  const wood=new THREE.MeshStandardMaterial({color:0xdcb98a,roughness:.55}),grip=new THREE.MeshStandardMaterial({color:0x1d1f24,roughness:.9}),sticker=new THREE.MeshStandardMaterial({color:0xc8ff3d,roughness:.5});
  const h=new THREE.Mesh(new THREE.CylinderGeometry(.017,.017,.3,10),grip);h.position.y=.15;g.add(h);
  const bl=new THREE.Mesh(new THREE.BoxGeometry(.108,.56,.042),wood);bl.position.set(0,.58,-.006);g.add(bl);
  const sp=new THREE.Mesh(new THREE.BoxGeometry(.05,.44,.03),wood);sp.position.set(0,.6,-.03);g.add(sp);
  const st=new THREE.Mesh(new THREE.BoxGeometry(.09,.1,.002),sticker);st.position.set(0,.42,.0155);g.add(st);
  g.traverse(m=>{if(m.isMesh){m.castShadow=true}});return g}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t),easeIn=t=>t<0?0:t>1?1:t*t,easeOut=t=>t<0?0:t>1?1:1-(1-t)*(1-t);
// pose state from time: tr = time since ball release (s), tc = contact time relative to release, shot key (null = no swing yet)
export function swingState(shot,tr,tcon,ds,leaveIt){
  const S=SHOTS[shot]||SHOTS.straight,st=SHOTS.stance;ds=ds||.17;
  if(tr==null)return{s:st,th:.18,stride:0,tw:0};
  const back=ease((tr+.05)/.36);
  if(leaveIt){const lt=ease((tr-.2)/.3);return{s:st,th:.18+(1.5-.18)*back*(1-lt*.85),stride:0,tw:0}}
  if(!shot)return{s:S.th?{...SHOTS.straight}:st,th:.18+(2.0-.18)*back,stride:0,tw:0};
  let th=.18+(S.th[0]-.18)*back,stride=0,tw=S.twist[0]*back;
  if(tcon!=null){const d=tr-tcon;const ds0=(d+ds)/ds;if(ds0>0){const e=easeIn(Math.min(1,ds0));th=S.th[0]+(S.th[1]-S.th[0])*e}
    if(d>0){const f=easeOut(Math.min(1,d/.32));th=S.th[1]+(S.th[2]-S.th[1])*f;tw=S.twist[0]+(S.twist[1]-S.twist[0])*f}
    stride=S.stride*ease((d+ds+.2)/.26)}
  return{s:S,th,stride,tw}}
const _t=V();
export function poseBatter(ch,bat,base,sw,lookAt){
  const S=sw.s,front=S.stride>=0;
  ch.resetPose();ch.root.position.set(base.x,0,base.z);ch.root.rotation.set(0,-Math.PI/2,0);ch.root.updateMatrixWorld(true);
  const stride=sw.stride,lat=(S.lat||0)*Math.abs(stride/(S.stride||1));
  const fz=1.32+(front?stride:0),bz=.86+(front?0:stride*.8),fx=base.x+(front?lat:0),bx=base.x+(front?0:lat*.6);
  const hipZ=(fz+bz)/2,hipX=(fx+bx)/2-.04,hipY=.9-Math.abs(stride)*.12-.02;
  ch.setHipsWorldY(hipY);ch.moveHipsWorld(hipX-ch.wp('Hips').x,hipZ-ch.wp('Hips').z);
  const Y=V(0,1,0),Z=V(0,0,1);
  ch.rotW('Spine',Z,.22+(front?stride*.25:0));ch.rotW('Spine1',Y,sw.tw*.45);ch.rotW('Spine2',Y,sw.tw*.55);
  ch.root.updateMatrixWorld(true);
  // legs
  ch.ik('RightUpLeg','RightLeg','RightFoot',V(bx,.09,bz),V(bx-1.2,.7,bz-.2));
  ch.ik('LeftUpLeg','LeftLeg','LeftFoot',V(fx,.09,fz),V(fx-1.2,.7,fz+.3));
  // bat swing
  const piv=ch.wp('Spine2').add(V(-.16,.12,.04));
  const c=S.c,t=S.t.clone().sub(c.clone().multiplyScalar(S.t.dot(c))).normalize(),th=sw.th;
  const r=c.clone().multiplyScalar(Math.cos(th)).sub(t.clone().multiplyScalar(Math.sin(th))).normalize();
  const tang=c.clone().multiplyScalar(Math.sin(th)).add(t.clone().multiplyScalar(Math.cos(th))).normalize(); // direction of motion
  const beta=S.b*(1-Math.min(1,Math.abs(th)/2.6)*.35);
  const D=r.clone().multiplyScalar(Math.cos(beta)).sub(tang.clone().multiplyScalar(Math.sin(beta))).normalize();
  const top=piv.clone().add(r.clone().multiplyScalar(.36));
  const Nf=tang.clone().sub(D.clone().multiplyScalar(tang.dot(D))).normalize();
  const X=new THREE.Vector3().crossVectors(D,Nf);const m=new THREE.Matrix4().makeBasis(X,D,Nf);bat.quaternion.setFromRotationMatrix(m);bat.position.copy(top);
  const g1=top.clone().add(D.clone().multiplyScalar(.04)),g2=top.clone().add(D.clone().multiplyScalar(.15));
  ch.ik('LeftArm','LeftForeArm','LeftHand',g1,piv.clone().add(V(-.1,-.3,.9)));
  ch.ik('RightArm','RightForeArm','RightHand',g2,piv.clone().add(V(.25,-.8,-.4)));
  // head looks at the bowler / ball
  const hp=ch.wp('Head'),la=(lookAt||V(0,1.6,18)).clone().sub(hp);const yaw=Math.atan2(la.x,la.z);
  // character forward is -x => yaw needed relative to forward
  const rel=Math.atan2(-la.z,-la.x)*-1;
  const want=Math.atan2(la.z,-la.x);ch.rotW('Neck',Y,want*.5-sw.tw*.3);ch.rotW('Head',Y,want*.5);
  return{bat:{top,D,Nf,toe:top.clone().add(D.clone().multiplyScalar(.86))}}
}
