import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Char} from './rig.js';
import {makeBat,poseBatter,swingState,SHOTS} from './bat.js';
import {buildWorld,CAGE} from './world.js';
const easeOut=t=>t<0?0:t>1?1:1-(1-t)*(1-t);
/* ================= shared ================= */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),now=()=>performance.now(),rnd=(a,b)=>a+Math.random()*(b-a);
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
const show=id=>{for(const s of ['menu','scr','pad'])$(s).classList.toggle('hide',s!==id)};
const inClaude=!!(window.claude&&claude.use);
const isTVua=/SmartTV|SMART-TV|Tizen|Web0S|WebOS|NetCast|BRAVIA|GoogleTV|Google TV|Android TV|\bAFT|CrKey|HbbTV|Viera|AQUOS|Roku|VIDAA/i.test(navigator.userAgent);
let tvMode=false;
let room=null,roomTried=false,pendingJoin=null;
if(inClaude){claude.use('room').then(r=>{room=r;roomTried=true;if(!r)$('noRoom').hidden=false;pendingJoin&&pendingJoin()}).catch(()=>{roomTried=true;$('noRoom').hidden=false;pendingJoin&&pendingJoin()})}
else{const sc=document.createElement('script');sc.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';sc.onload=()=>{room=peerRoom();roomTried=true;pendingJoin&&pendingJoin()};sc.onerror=()=>{roomTried=true;$('noRoom').hidden=false;pendingJoin&&pendingJoin()};document.head.appendChild(sc)}
function peerRoom(){const PFX='boxcricket-v1-';
 const mkApi=(send,handlers,peerH,destroy)=>({presence:()=>Promise.resolve(),emit:(t,d)=>{send({t:'e',topic:t,data:d});return Promise.resolve()},on:(t,f)=>{(handlers[t]=handlers[t]||[]).push(f);return()=>{}},onPeers:f=>{peerH.push(f);return()=>{}},leave:()=>{destroy();return Promise.resolve()}});
 return{join:(name,role)=>new Promise((res,rej)=>{const handlers={},peerH=[];
  const fire=(m,from)=>(handlers[m.topic]||[]).forEach(f=>{try{f({topic:m.topic,data:m.data,peer:from})}catch(e){console.error(e)}});
  if(role==='host'){const peer=new Peer(PFX+name),conns=new Map();
   const firePeers=()=>{const peers=[...conns.values()].map(v=>({peer:v.c.peer,presence:v.p}));peerH.forEach(f=>{try{f({peers})}catch(e){}})};
   peer.on('connection',c=>{c.on('open',()=>{if(!conns.has(c))conns.set(c,{c,p:{}});firePeers()});c.on('data',m=>{if(!m||typeof m!=='object')return;if(m.t==='p'){let v=conns.get(c);if(!v){v={c,p:{}};conns.set(c,v)}v.p=Object.assign({},v.p,m.p);firePeers()}else if(m.t==='e')fire(m,c.peer)});c.on('close',()=>{conns.delete(c);firePeers()})});
   peer.on('open',()=>res(mkApi(m=>conns.forEach(v=>{try{v.c.send(m)}catch(e){}}),handlers,peerH,()=>peer.destroy())));
   peer.on('error',e=>rej({code:e.type==='unavailable-id'?'code in use':e.type||'error'}));
   peer.on('disconnected',()=>{try{peer.reconnect()}catch(e){}})}
  else{const peer=new Peer();let c=null,me={},done=false,api=null;
   const send=m=>{if(c&&c.open)try{c.send(m)}catch(e){}};
   const connect=()=>{c=peer.connect(PFX+name,{reliable:true});c.on('open',()=>{send({t:'p',p:me});if(!done){done=true;res(api)}});c.on('data',m=>{if(m&&m.t==='e')fire(m,'screen')});c.on('close',()=>setTimeout(()=>{if(!peer.destroyed)connect()},1500))};
   api=mkApi(send,handlers,peerH,()=>peer.destroy());api.presence=p=>{Object.assign(me,p);send({t:'p',p});return Promise.resolve()};
   peer.on('open',connect);peer.on('error',e=>{if(!done){done=true;try{peer.destroy()}catch(x){}rej({code:e.type==='peer-unavailable'?'no screen with that code':(e.type||'error')})}});
   setTimeout(()=>{if(!done){done=true;peer.destroy();rej({code:'timed out'})}},12000)}
 })}}
const un=m=>m&&m.k?m:(m&&m.data&&m.data.k?m.data:(m||{}));
let wl=null;function wake(){try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>wl=w).catch(()=>{})}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('menu').classList.contains('hide'))wake()});

/* ---------- audio ---------- */
let AC=null,master=null;
function audio(){if(AC){AC.state==='suspended'&&AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=.8;master.connect(AC.destination);ambience()}catch(e){}}
function noiseBuf(sec){const b=AC.createBuffer(1,AC.sampleRate*sec,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
let NB=null;
function nz(dur,freq,q,gain,type='bandpass',when=0){if(!AC)return;NB=NB||noiseBuf(2);const s=AC.createBufferSource();s.buffer=NB;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=AC.createGain();const t=AC.currentTime+when;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.005);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random());s.stop(t+dur+.05);return g}
function tone(f0,f1,dur,gain,type='sine',when=0){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+when;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02)}
const SFX={
 crack(p=1){nz(.12,2400,1.2,.9*p);tone(900,380,.09,.35*p,'triangle');nz(.05,6000,.8,.4*p,'highpass')},
 thud(p=.5){nz(.09,500,1.5,.6*p);tone(160,70,.08,.35*p)},
 stumps(){for(let i=0;i<4;i++){tone(700+i*230,300,.12,.22,'square',i*.04);nz(.08,3200,3,.35,'bandpass',i*.05)}},
 net(){nz(.4,700,.7,.5,'lowpass');nz(.25,2600,2,.18)},
 cheer(big=1){const g=nz(2.6,1100,.6,.25*big);nz(2.2,2400,.9,.12*big,'bandpass',.1);for(let i=0;i<5*big;i++)tone(rnd(600,1100),rnd(700,1300),.25,.03,'sawtooth',rnd(0,1.4))},
 groan(){nz(1.3,500,.8,.18,'lowpass');tone(220,140,.8,.05,'sawtooth')},
 whoosh(){nz(.25,1800,.6,.25,'bandpass')},
 tick(){tone(1200,1200,.04,.08,'square')}
};
function ambience(){NB=NB||noiseBuf(2);const s=AC.createBufferSource();s.buffer=NB;s.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=380;const g=AC.createGain();g.gain.value=.05;s.connect(f);f.connect(g);g.connect(master);s.start()}

/* ================= SCREEN (3D) ================= */
const cv=$('cv');let W=0,H=0;
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
let R=null;// renderer bundle
const OUT={bat:{shirt:0xf3f2ee,pants:0x1b2744,skin:0xa8724c,glove:1},keep:{shirt:0x5aaee0,pants:0x7f868e,skin:0x9b6a45,glove:1},bowl:{shirt:0x1f3558,pants:0x121418,skin:0x8d5e3c},
 f:[{shirt:0x2f9a48,pants:0x22324f,skin:0xa46e48},{shirt:0xc23a32,pants:0x4a2430,skin:0x8c5c3a},{shirt:0xe2792f,pants:0x3d3026,skin:0xb07a52}]};
const BAT_BASE={x:.36,z:1.02},KEEP={x:.05,z:-1.55},FLD=[{x:-3.1,z:9.4},{x:3.0,z:11.6},{x:-3.5,z:3.4}];
const T_REL=1.12,REL={x:-.36,y:2.05,z:17.95},PLANE=1.45;
async function init3D(){if(R)return R;
 const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:!tvMode,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,tvMode?1:1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(15,1,.1,700);
 const world=buildWorld(scene,{low:tvMode});
 $('loadT').textContent='Loading players…';
 const gltf=await new GLTFLoader().loadAsync('vendor/Xbot.json',e=>{if(e.total)$('loadT').textContent=`Loading players… ${Math.round(100*e.loaded/e.total)}%`});
 const mk=o=>{const c=new Char(gltf,o);scene.add(c.root);return c};
 const ch={bat:mk(OUT.bat),keep:mk(OUT.keep),bowl:mk(OUT.bowl),f:OUT.f.map(mk)};
 const bat=makeBat();scene.add(bat);
 const ball=new THREE.Mesh(new THREE.SphereGeometry(.036*1.45,18,12),new THREE.MeshStandardMaterial({color:0xc8ff3d,emissive:0x6a9a10,emissiveIntensity:.6,roughness:.5}));ball.castShadow=true;scene.add(ball);
 const gc=document.createElement('canvas');gc.width=gc.height=64;const gg=gc.getContext('2d');const rg=gg.createRadialGradient(32,32,0,32,32,32);rg.addColorStop(0,'rgba(220,255,120,1)');rg.addColorStop(.35,'rgba(200,255,61,.45)');rg.addColorStop(1,'rgba(200,255,61,0)');gg.fillStyle=rg;gg.fillRect(0,0,64,64);
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(gc),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.set(.42,.42,1);scene.add(glow);
 const TN=18,tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(TN*3),3));const trailL=new THREE.Line(tg,new THREE.LineBasicMaterial({color:0xc8ff3d,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));trailL.frustumCulled=false;scene.add(trailL);
 const blob=new THREE.Mesh(new THREE.CircleGeometry(.07,16),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.45,depthWrite:false}));blob.rotation.x=-Math.PI/2;scene.add(blob);
 // ground plane for clicking
 const gp=new THREE.Plane(V3(0,1,0),0);
 R={renderer,scene,camera,world,ch,bat,ball,glow,trailL,trail:[],blob,gp,ray:new THREE.Raycaster()};
 resize();$('load').classList.add('hide');return R}
function resize(){W=innerWidth;H=innerHeight;if(!R)return;R.renderer.setSize(W,H,false);R.camera.aspect=W/H;R.camera.updateProjectionMatrix()}
addEventListener('resize',()=>{if(!$('scr').classList.contains('hide'))resize()});

// ---------- players & match ----------
const PL=[{pid:null,on:false,seen:0,name:'Player 1',col:'#c8ff3d',cls:''},{pid:null,on:false,seen:0,name:'Player 2',col:'#4ad6ff',cls:'p2'}];
const CPU={name:'Computer',col:'#e9edf0',cls:'cpu'};
const who=r=>r==='cpu'?CPU:PL[r];
let mode="cpu",overs=2,code="",grp=null,M=null,B=null,raf=0,last=0,stT=0,RP=null;
function slotFor(pid){let p=PL.find(p=>p.pid===pid);if(p)return p;p=PL.find(p=>!p.pid||(!p.on&&now()-p.seen>15000));if(p){p.pid=pid}return p}
function byPid(pid){return PL.find(p=>p.pid===pid)}
function newInn(bat,bowl,target){return{bat,bowl,runs:0,wk:0,balls:0,over:[],target,fours:0,sixes:0,dots:0,faced:0,log:[]}}
const WK=o=>o<=1?2:o<=3?3:5;
function startMatch(){const o=overs;M={mode,overs:o,wk:WK(o),inn:[],i:0,over:false};
 if(mode==='cpu')M.inn=[newInn(0,'cpu'),newInn('cpu',0)];
 else if(mode==='2p')M.inn=[newInn(0,1),newInn(1,0)];
 else{const t=Math.round(o*6*rnd(1.45,1.8))+2;M.inn=[newInn(0,'cpu',t)];M.chaseT=t}
 $('lobby').classList.add('hide');$('res').classList.add('hide');$('sb').classList.remove('hide');
 SFX.cheer(.6);newBall();sendState()}
function inn(){return M&&M.inn[M.i]}
function overStr(b){return Math.floor(b/6)+'.'+(b%6)}

// ---------- physics ----------
const G=9.81;
function simDelivery(d){const rel={...REL},v=d.v,tb=(rel.z-d.len)/v,vy=(.5*G*tb*tb-rel.y)/tb,rate=(d.x-rel.x)/(rel.z-PLANE);
 let p={...rel},u={x:rate*v,y:vy,z:-v};const S=[],dt=1/400;let t=0,bounced=false,ev={tb:null,tc:null,ts:null};
 while(t<3&&p.z>-1.15){S.push([t,p.x,p.y,p.z]);const pz=p.z;p.x+=u.x*dt;p.y+=u.y*dt;p.z+=u.z*dt;u.y-=G*dt;
  if(p.y<=.036&&u.y<0){p.y=.036;u.y=-u.y*.6;u.z*=.88;u.x*=.88;if(!bounced){bounced=true;ev.tb=t;ev.bx=p.x;ev.bz=p.z}}
  if(pz>PLANE&&p.z<=PLANE&&ev.tc==null){ev.tc=t;ev.xc=p.x;ev.yc=p.y}
  if(pz>0&&p.z<=0&&ev.ts==null){ev.ts=t;ev.xs=p.x;ev.ys=p.y;if(Math.abs(p.x)<.15&&p.y<.74){S.push([t,p.x,p.y,p.z]);break}}
  t+=dt}
 ev.hitsStumps=ev.ts!=null&&Math.abs(ev.xs)<.15&&ev.ys<.74;ev.wide=Math.abs(ev.xc)>(ev.xc<0?1.05:.9);ev.end=S[S.length-1][0];return{S,ev,d}}
function sampleAt(S,t){if(!S.length)return null;const dt=S.length>1?S[1][0]-S[0][0]:1;let i=Math.floor((t-S[0][0])/dt);i=clamp(i,0,S.length-1);return S[i]}
function simHit(x0,y0,z0,dir,sp,el){let p={x:x0,y:Math.max(.2,y0),z:z0},u={x:Math.sin(dir)*Math.cos(el)*sp,y:Math.sin(el)*sp,z:Math.cos(dir)*Math.cos(el)*sp};
 const S=[],dt=1/240;let t=0,air=true,landed=null,net=null,stop=null;const XN=CAGE.x-.05,ZF=CAGE.z1-.05,ZB=CAGE.z0+.05;
 while(t<7){S.push([t,p.x,p.y,p.z,air?1:0]);const spd=Math.hypot(u.x,u.y,u.z),dr=.006*spd;u.x-=u.x*dr*dt;u.y-=u.y*dr*dt;u.z-=u.z*dr*dt;
  p.x+=u.x*dt;p.y+=u.y*dt;p.z+=u.z*dt;if(p.y>.037||u.y>.4)u.y-=G*dt;
  if(p.y>=CAGE.h-.05&&u.y>0){u.y=-u.y*.3;if(!net)net={t,type:'roof',air:true,x:p.x,y:p.y,z:p.z,sp:spd}}
  if(p.y<=.037&&u.y<=0){p.y=.037;if(air&&!landed)landed={t,x:p.x,z:p.z};air=false;if(Math.abs(u.y)>1.2){u.y=-u.y*.45;u.x*=.8;u.z*=.8}else{u.y=0;const h=Math.hypot(u.x,u.z),nh=Math.max(0,h-2.3*dt);if(h>0){u.x*=nh/h;u.z*=nh/h}}}
  if(Math.abs(p.x)>=XN){if(!net||net.type==='roof')net={t,type:'side',air:p.y>.25,x:Math.sign(p.x)*XN,y:p.y,z:p.z,sp:Math.hypot(u.x,u.z),side:p.x<0?'L':'R'};u.x*=-.12;u.z*=.25;p.x=Math.sign(p.x)*(XN-.01)}
  else if(p.z>=ZF){if(!net||net.type==='roof')net={t,type:'straight',air:p.y>.25&&!landed,x:p.x,y:p.y,z:p.z,sp:spd};u.z*=-.1;u.x*=.2;p.z=ZF-.01}
  else if(p.z<=ZB){if(!net)net={t,type:'back',air:p.y>.25,x:p.x,y:p.y,z:p.z,sp:spd};u.z*=-.1;p.z=ZB+.01}
  if(!air&&Math.hypot(u.x,u.z)<.25&&p.y<=.038){stop={t,x:p.x,z:p.z};S.push([t,p.x,p.y,p.z,0]);break}
  t+=dt}
 return{S,landed,net,stop,end:S[S.length-1][0]}}

// ---------- shots ----------
const SHOTNAME={straight:'Straight drive',cover:'Cover drive',ondrive:'On drive',pull:'Pull shot',cut:'Cut shot',defend:'Solid block',dig:'Dug out',lofted:'Lofted drive',slog:'Slog sweep',insideout:'Inside-out loft'};
function pickShot(ev,d,err,loft,pow){const short=ev.yc>1.0||d.len>6.9,york=d.len<2.1,early=err<-.036,late=err>.036;
 if(pow<.32)return'defend';
 if(york)return loft&&!early&&!late?'lofted':'dig';
 if(short){if(loft&&!early&&!late)return'lofted';return ev.xc<-.3&&!early?'cut':'pull'}
 if(loft)return early?'slog':late?'insideout':'lofted';
 return early?'ondrive':late?'cover':'straight'}

// ---------- ball lifecycle ----------
// B.T is the ball's clock (seconds since the run-up started); everything on screen is a function of it, so replays are exact.
function newBall(){const I=inn();B={T:0,ph:'ready',d:null,sim:null,hit:null,sw:null,res:null,decided:false,ai:null,ev:{},ts:1};RP=null;$('rep').classList.add('hide');hint();updSB();sendState()}
function hint(){const I=inn(),h=$('hint');let t='';if(!B)return;
 if(B.ph==='ready'){if(I.bowl!=='cpu'){const p=PL[I.bowl];t=p.on?`${p.name}: aim and bowl on your phone`:`${p.name}: click a spot on the pitch to bowl`}}
 else if(B.ph==='live'&&!B.hit&&!B.sw){if(I.bat!=='cpu'){const p=PL[I.bat];t=p.on?`${p.name}: swing!`:'Space drive · ↑ loft · ↓ block'}}
 h.innerHTML=t?'<i></i>'+t:'';h.classList.toggle('hide',!t)}
function bowl(d){if(!B||B.ph!=='ready')return;audio();B.d=d;B.sim=simDelivery(d);B.ph='live';B.T=0;hint();sendState();if(inn().bat==='cpu')planAI()}
function aiDelivery(){const r=Math.random();const len=r<.15?rnd(1.4,2.1):r<.3?rnd(7,8.6):rnd(2.6,6.6);const x=clamp(gauss()*.3,-.75,.65)+(Math.random()<.05?(Math.random()<.5?-1.25:1.05):0);return{x,len,v:rnd(22,29.5)}}
function humanDelivery(nx,nl,sp){const scat=.06+.08*sp;return{x:clamp(nx*.95+gauss()*scat,-1.4,1.3),len:clamp(1.4+nl*7.6+gauss()*(.25+.3*sp),1.1,10),v:21+sp*9+rnd(-.8,.8)}}
function planAI(){const ev=B.sim.ev;let sd=.05;if(B.d.len<2.2)sd+=.05;if(B.d.v>27)sd+=.02;if(B.d.len>7)sd+=.025;
 if(ev.wide||(Math.abs(ev.xc)>.62&&Math.random()<.5)){B.ai={leave:1};return}
 const I=inn();let loft=Math.random()<.33;if(I.target){const need=I.target-I.runs,left=M.overs*6-I.balls;if(need/Math.max(1,left)>1.6)loft=Math.random()<.65}
 const pow=Math.random()<.12?.2:rnd(.65,1);B.ai={t:ev.tc+gauss()*sd,loft,pow}}
// a swing at ball-clock time tr (seconds after release)
function swing(tr,loft,pow,src){if(!B||B.sw||B.ph!=='live'||B.decided)return;const ev=B.sim.ev;const lead=src==='motion'?.085:0;tr+=lead;
 const arrive=B.T-T_REL;pow=clamp(pow??.85,.15,1);
 if(tr<-.1){B.sw={miss:1,shot:loft?'lofted':'straight',tcon:Math.max(arrive,0)+.12,ds:.12,early:1};showTiming('Way too early','#ff9a6b');return}
 const err=tr-ev.tc,ae=Math.abs(err),reach=ev.yc<1.95&&ev.xc>-1.0&&ev.xc<.92;
 const shot=pickShot(ev,B.d,err,loft,pow);const ds=clamp(ev.tc-arrive,.07,.17);
 if(ae>.17||!reach){B.sw={miss:1,shot,tcon:Math.max(tr,arrive+.07),ds:clamp(tr-arrive,.07,.17)};showTiming(err<0?'Early':'Late','#ff9a6b',err,shot);SFX.whoosh();return}
 const q=Math.pow(1-ae/.17,1.15),perf=ae<.036,S=SHOTS[shot];
 let dir,sp,el;
 if(shot==='defend'){dir=gauss()*.25;sp=rnd(2.5,5.5);el=-.15}
 else if(shot==='dig'){dir=perf?gauss()*.05:-Math.sign(err)*rnd(.2,.6);sp=rnd(8,14)*(.5+.5*q);el=-.05}
 else if(shot==='pull'){dir=clamp(1.15+err*3+gauss()*.15,.6,1.6);sp=(14+16*pow)*(.5+.5*q);el=loft?.32:.06}
 else if(shot==='cut'){dir=-clamp(1.3-err*2+gauss()*.15,.7,1.9);sp=(14+15*pow)*(.5+.5*q);el=.02}
 else{if(perf)dir=(-err/.036)*.07+gauss()*.014;else dir=-Math.sign(err)*(.12+(ae-.036)/.134*.95)+gauss()*.05;
  if(S.loft){sp=(17+12*pow)*(.5+.5*q);el=.23+rnd(-.03,.04)+(1-q)*.3}else{sp=(13+19*pow)*(.42+.58*q);el=-rnd(.02,.07)}}
 let edge=false;if(q<.18&&err>0&&shot!=='defend'){edge=true;dir=Math.PI+rnd(-.35,.35);sp=rnd(9,15);el=rnd(.05,.25)}
 if(!S.loft&&ev.yc>1.3&&shot!=='pull')el=.12;
 const y0=S.loft||shot==='pull'?ev.yc:Math.min(ev.yc,.45);
 B.hit=simHit(ev.xc,y0,PLANE+.05,dir,sp,el);Object.assign(B.hit,{q,err,shot,edge,loft:!!S.loft});
 B.sw={shot,tcon:Math.max(ev.tc,arrive+.07),ds,adj:clamp(ev.xc+.06,-.45,.45)};B.tHit=T_REL+B.sw.tcon;
 showTiming(edge?'Edged':perf?'Perfect':err<0?'Early':'Late',edge?'#ff9a6b':perf?'#c8ff3d':'#ffd25a',err,shot);
 decideHit()}
function showTiming(t,c,err,shot){const e=$('tim');e.innerHTML=`<span style="color:${c}">${t}</span>${err!=null?`<small style="margin-left:10px;color:#cfd8d2;font-size:.6em;letter-spacing:.06em">${err>0?'+':''}${Math.round(err*1000)} ms</small>`:''}`;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),1500);
 const n=$('shotN');n.textContent=shot?SHOTNAME[shot]||'':'';n.classList.toggle('on',!!shot);clearTimeout(n._t);n._t=setTimeout(()=>n.classList.remove('on'),1600)}
function decideHit(){const h=B.hit,S=h.S;let out=null;
 const catchers=[...FLD.map((f,i)=>({n:'f'+i,x:f.x,z:f.z,spd:5.4,reach:1.05})),{n:'bowl',x:-1.4,z:15.6,spd:3.5,reach:.85},{n:'keep',x:KEEP.x,z:KEEP.z,spd:3,reach:1.3}];
 for(const s of S){if(!s[4])break;const [t,x,y,z]=s;if(h.net&&t>=h.net.t&&h.net.type!=='roof')break;if(y<.25||y>2.6||t<.12)continue;
  for(const c of catchers){const dist=Math.hypot(x-c.x,z-c.z);if(dist<=c.reach+Math.max(0,t-.25)*c.spd){const pc=c.n==='keep'?.55:(y>2.2?.55:.78)*(c.n==='bowl'?.6:1);if(Math.random()<pc){out={t,x,y,z,by:c.n}}else{h.drop={t,by:c.n,x,z,y}}break}}
  if(out||h.drop)break}
 if(out){h.out=out;h.resT=out.t+.05;h.runs=0}
 else if(h.net&&h.net.type==='straight'){h.runs=h.net.air?6:4;h.resT=h.net.t}
 else if(h.net&&h.net.type==='side'){h.runs=h.net.sp>17?2:1;h.resT=h.net.t+.2}
 else if(h.net&&h.net.type==='back'){h.runs=1;h.resT=h.net.t+.1}
 else{const e=h.stop||{z:S[S.length-1][3],t:h.end};h.runs=h.shot==='defend'?0:e.z>10?1:0;h.resT=Math.min(h.end,h.stop?h.stop.t:h.end)}
 h.resT=Math.min(h.resT,5.5);
 // who chases / catches
 const tgt=out?{x:out.x,z:out.z,t:out.t}:h.drop?{x:h.drop.x,z:h.drop.z,t:h.drop.t}:(()=>{const e=h.stop||(h.net?{x:h.net.x,z:h.net.z,t:h.net.t}:{x:S[S.length-1][1],z:S[S.length-1][3],t:h.end});return{x:e.x,z:e.z,t:e.t||h.end}})();
 let best=null,bd=1e9;FLD.forEach((f,i)=>{const d=Math.hypot(f.x-tgt.x,f.z-tgt.z);if(d<bd){bd=d;best=i}});
 h.chase=out&&out.by.startsWith('f')?{i:+out.by[1],...tgt,catch:1}:out?null:(tgt.z>-1&&bd<12?{i:best,...tgt}:null);
 if(h.chase){const f=FLD[h.chase.i];const dist=Math.hypot(f.x-h.chase.x,f.z-h.chase.z);h.chase.dur=clamp(h.chase.catch?h.chase.t-.2:dist/5.4,.3,3.5);h.chase.t0=.2}}
function finishBall(r){const I=inn();if(B.decided)return;B.decided=true;B.res=r;B.resAt=B.T;
 const legal=!r.wide;if(legal){I.balls++;I.faced++}I.runs+=(r.runs||0)+(r.wide?1:0);if(r.wk)I.wk++;
 if(r.runs===4)I.fours++;if(r.runs===6)I.sixes++;if(legal&&!r.runs&&!r.wk)I.dots++;
 I.over.push(r.wide?'wd':r.wk?'W':String(r.runs||0));I.log.push(r);updSB();banner(r);sendState();buzzRes(r);B.ph='post';hint()}
function banner(r){const b=$('ban');let cls='',big='',small='';
 if(r.wk){cls='out';big=r.how==='bowled'?'Bowled':r.how==='caught'?'Caught':'Out';small=r.detail||'';SFX.groan();if(r.how==='caught')SFX.cheer(.5)}
 else if(r.runs===6){cls='six';big='Six';small=r.detail||'Into the straight net';SFX.cheer(1.4)}
 else if(r.runs===4){cls='four';big='Four';small=r.detail||'Along the ground';SFX.cheer(1)}
 else if(r.wide){cls='small';big='Wide';small='+1 extra'}
 else if(r.runs){cls='small';big=r.runs+(r.runs>1?' runs':' run');small=r.detail||''}
 else{cls='small';big='Dot ball';small=r.detail||''}
 b.className='';void b.offsetWidth;b.className=cls+' go';b.innerHTML=`<b>${big}</b>${small?`<small>${small}</small>`:''}`}
function flash(a=.6){const f=$('flash');f.style.transition='none';f.style.opacity=a;requestAnimationFrame(()=>{f.style.transition='opacity .5s';f.style.opacity=0})}
function afterPost(){const I=inn();const done=I.wk>=M.wk||I.balls>=M.overs*6||(I.target&&I.runs>=I.target);
 if(done){endInnings();return}if(I.balls%6===0&&I.balls>0&&!B.res.wide)I.over=[];newBall()}
function endInnings(){const I=inn();B=null;RP=null;$('rep').classList.add('hide');$('hint').classList.add('hide');
 if(M.i===0&&M.inn.length>1){M.inn[1].target=I.runs+1;M.i=1;const nb=who(M.inn[1].bat);
  showRes('Innings break',`${who(I.bat).name} made ${I.runs}/${I.wk} in ${overStr(I.balls)} overs. ${nb.name} needs ${I.runs+1} from ${M.overs*6} balls.`,[I],'Start 2nd innings',()=>{$('res').classList.add('hide');newBall()})}
 else{M.over=true;let t,s;
  if(M.mode==='chase'){const won=I.runs>=I.target;t=won?'Target chased!':'So close';s=won?`${PL[0].name} chased ${I.target} with ${M.overs*6-I.balls} balls to spare.`:`${PL[0].name} made ${I.runs}/${I.wk}. Needed ${I.target}.`;if(won)SFX.cheer(1.5)}
  else{const a=M.inn[0],b=M.inn[1];if(b.runs>=b.target){t=who(b.bat).name+' wins';s=`by ${M.wk-b.wk} wicket${M.wk-b.wk>1?'s':''} with ${M.overs*6-b.balls} balls left.`}else if(b.runs===a.runs){t="It's a tie";s='Both sides finished level.'}else{t=who(a.bat).name+' wins';s=`by ${a.runs-b.runs} run${a.runs-b.runs>1?'s':''}.`}SFX.cheer(1.2)}
  showRes(t,s,M.inn,'Play again',()=>startMatch())}
 sendState()}
function showRes(t,s,list,btn,fn){$('rT').innerHTML=t;$('rS').textContent=s;
 $('rTbl').innerHTML=list.map(I=>{const p=who(I.bat),sr=I.faced?Math.round(100*I.runs/I.faced):0;return`<div class="row" style="--c:${p.col}"><div><b>${p.name}</b><small>${I.fours} fours · ${I.sixes} sixes · strike rate ${sr} · bowled by ${who(I.bowl).name}</small></div><div class="big">${I.runs}/${I.wk}<small style="text-align:right">${overStr(I.balls)} ov</small></div></div>`}).join('');
 $('rBtn').textContent=btn;$('rBtn').onclick=fn;$('res').classList.remove('hide');setTimeout(()=>$('rBtn').focus({preventScroll:true}),80)}
$('rBtn2').onclick=()=>{$('res').classList.add('hide');M=null;B=null;$('sb').classList.add('hide');$('need').classList.add('hide');$('hint').classList.add('hide');$('lobby').classList.remove('hide');sendState();setTimeout(()=>$('startBtn').focus({preventScroll:true}),60)};
function updSB(){const I=inn();if(!I)return;const p=who(I.bat);$('sbT').textContent=p.name;$('sbT').className='tm '+p.cls;$('sbR').textContent=I.runs+'/'+I.wk;$('sbO').textContent=overStr(I.balls);$('sbX').textContent='of '+M.overs;
 const cells=[...I.over];while(cells.length<6)cells.push('');$('sbB').innerHTML=cells.map(c=>`<span class="${c==='4'?'r4':c==='6'?'r6':c==='W'?'w':c==='wd'?'x':''}">${c==='0'?'•':c}</span>`).join('');
 const n=$('need');if(I.target){const need=Math.max(0,I.target-I.runs),left=M.overs*6-I.balls;n.innerHTML=`Need <b>${need}</b> from <b>${left}</b> ball${left===1?'':'s'}`;n.classList.remove('hide')}else n.classList.add('hide')}

// ---------- per-frame logic (live only) ----------
function lat(slot){const p=PL[slot];return p&&p.lat!=null?p.lat:.06}
function step(dt){if(!M||!B)return;const I=inn();
 if(B.ph==='ready'){B.T=0;B.wait=(B.wait||0)+dt;if(I.bowl==='cpu'&&B.wait>1.3)bowl(aiDelivery());return}
 if(B.ph==='post'){B.T+=dt;B.pt=(B.pt||0)+dt;
  if(!RP&&B.pt>1.3&&B.wantReplay&&!B.replayed){startReplay();return}
  if(!RP&&B.pt>(B.replayed?.4:2.3))afterPost();return}
 B.T+=dt*B.ts;const tr=B.T-T_REL,ev=B.sim.ev,E=B.ev;
 if(B.ai&&!B.sw&&!B.ai.leave&&tr>=B.ai.t){swing(B.ai.t,B.ai.loft,B.ai.pow,'ai')}
 if(tr>=0&&!E.rel){E.rel=1;SFX.whoosh()}
 if(!B.hit){if(ev.tb!=null&&!E.b&&tr>=ev.tb){E.b=1;SFX.thud(.35)}
  const human=I.bat!=='cpu'&&PL[I.bat].on,grace=human?.16+clamp(lat(I.bat),0,.14):.05;
  if(ev.hitsStumps&&!E.st&&tr>=ev.ts&&(B.sw&&B.sw.miss||tr>ev.tc+.17+grace)){E.st=1;B.stumpT=B.T;SFX.stumps();shake(.5);B.wantReplay=1;finishBall({wk:1,how:'bowled',detail:B.sw?'Missed it':'Left it'});return}
  if(!B.decided&&tr>ev.tc+.17+grace&&!ev.hitsStumps){if(ev.wide)finishBall({wide:1});else finishBall({runs:0,detail:B.sw?'Beaten':'Left alone'})}
  if(!B.sw&&B.ai&&B.ai.leave&&tr>ev.tc-.3)B.sw={leave:1}}
 else{const h=B.hit,ht=B.T-B.tHit;
  if(!E.c&&ht>=0){E.c=1;SFX.crack(.5+.5*h.q);shake(.15+.35*h.q);if(h.q>.85&&h.loft)flash(.12)}
  if(h.net&&!E.n&&ht>=h.net.t){E.n=1;SFX.net();R.world.netHit(h.net.type==='straight'?'F':h.net.type==='back'?'B':h.net.type==='roof'?'T':h.net.side,V3(h.net.x,h.net.y,h.net.z),clamp(h.net.sp/20,.3,1.4));if(h.net.type==='straight'){flash(h.net.air?.5:.25);shake(h.net.air?.9:.5)}}
  if(h.runs===6&&!B.decided){const tp=h.S.find(s=>s[3]>26);B.ts=tp&&ht>tp[0]-.6&&ht<tp[0]+.2?.38:1}else B.ts=1;
  if(!B.decided&&ht>=h.resT){B.ts=1;B.wantReplay=h.runs>=4||!!h.out;
   if(h.out)finishBall({wk:1,how:'caught',detail:h.out.by==='keep'?'Edged behind':h.out.by==='bowl'?'Caught and bowled':'Taken in the field'});
   else{const dr=h.drop?'Dropped!':'';finishBall({runs:h.runs,detail:h.runs===6?'Into the straight net':h.runs===4?'Along the ground':h.net&&h.net.type==='side'?(dr||'Off the side net'):dr||(h.shot==='defend'?'Solid defence':h.runs?'Pushed for a single':'Straight to the fielder')})}}}}
let shk=0;function shake(a){shk=Math.max(shk,a)}
function startReplay(){B.replayed=1;const end=(B.hit?B.tHit+Math.min(B.hit.resT+.5,4):(B.stumpT||B.T)+.9);RP={T:T_REL-.45,end,start:T_REL-.45};$('rep').classList.remove('hide');$('ban').className='';}
function skipReplay(){if(RP){RP=null;$('rep').classList.add('hide')}}

// ---------- scene from the ball clock ----------
function clip(c,list){c.mixer.stopAllAction();for(const [n,t,w] of list){const a=c.clips[n];if(!a)continue;a.enabled=true;a.setEffectiveWeight(w??1);a.play();a.time=t%a.getClip().duration}c.mixer.update(0)}
function faceTo(c,x,z,tx,tz){c.root.position.set(x,0,z);c.root.rotation.set(0,Math.atan2(tx-x,tz-z),0)}
function ballPos(T){if(!B||!B.sim)return null;const tr=T-T_REL;if(tr<0)return null;
 if(B.hit&&T>=B.tHit){const s=sampleAt(B.hit.S,T-B.tHit);if(B.hit.out&&T-B.tHit>=B.hit.out.t){const c=B.hit.out;return{x:c.x,y:c.y,z:c.z,held:1}}return s&&{x:s[1],y:s[2],z:s[3]}}
 const s=sampleAt(B.sim.S,tr);if(!s)return null;if(tr>B.sim.ev.end+.6)return null;return{x:s[1],y:s[2],z:s[3]}}
function poseScene(T,tclock){const c=R.ch,I=inn();const tr=T-T_REL;
 // bowler
 const bw=c.bowl;const T0=0,TR=T_REL;
 if(!B||B.ph==='ready'){faceTo(bw,-1.05,24.6,0,0);clip(bw,[['idle',tclock]]);bw.root.visible=true}
 else if(T<TR-.14){const k=clamp(T/(TR-.14),0,1),z=lerp(24.6,18.35,k),x=lerp(-1.05,-.6,k);bw.root.position.set(x,0,z);bw.root.rotation.set(0,Math.PI,0);clip(bw,[['run',T*1.35]])}
 else if(T<TR+.42){const k=(T-(TR-.14))/.56;const z=lerp(18.35,17.55,ease(k)),x=-.58;bw.root.position.set(x,Math.max(0,Math.sin(clamp((T-(TR-.2))/.22,0,1)*Math.PI))*.12,z);bw.root.rotation.set(0,Math.PI,0);clip(bw,[['run',(TR-.14)*1.35+(T-(TR-.14))*.5]]);
  const ps=clamp((T-(TR-.14))/.56,0,1),psi=ps<.25?lerp(1.25,Math.PI,ps/.25):lerp(Math.PI,Math.PI*1.78,(ps-.25)/.75);
  const X=V3(1,0,0),Y=V3(0,1,0),Zb=V3(0,0,1);bw.rotW('Spine',X,-.08-.42*ease((ps-.2)/.6));bw.root.updateMatrixWorld(true);
  const sR=bw.wp('RightArm'),sL=bw.wp('LeftArm');bw.ik('RightArm','RightForeArm','RightHand',sR.clone().add(Zb.clone().multiplyScalar(.6*Math.sin(psi))).add(Y.clone().multiplyScalar(-.6*Math.cos(psi))).add(V3(-.05,0,0)),sR.clone().add(V3(.6,0,.2)));
  const psl=lerp(3.75,6.1,ease(ps*1.2));bw.ik('LeftArm','LeftForeArm','LeftHand',sL.clone().add(Zb.clone().multiplyScalar(.55*Math.sin(psl))).add(Y.clone().multiplyScalar(-.55*Math.cos(psl))).add(V3(.12,0,0)),sL.clone().add(V3(-.6,0,0)))}
 else{const k=clamp((T-(TR+.42))/1.1,0,1),z=lerp(17.55,15.6,easeOut(k)),x=lerp(-.58,-1.4,easeOut(k));bw.root.position.set(x,0,z);bw.root.rotation.set(0,Math.PI+.25*k,0);
  if(k<1)clip(bw,[['run',T*1.1,1-k*.6],['walk',T,k*.6]]);else clip(bw,[['idle',tclock]])}
 // batter
 const sw=B&&B.sw;let st;
 if(!B||!B.sim)st=swingState(null,null);
 else if(sw&&sw.leave)st=swingState('stance',tr,null,0,1);
 else st=swingState(sw?sw.shot:null,tr,sw?sw.tcon:null,sw?sw.ds:.17);
 if(sw&&sw.tcon!=null&&!sw.leave&&tr>sw.tcon+1.25){const k=ease((tr-sw.tcon-1.25)/.55);st.th=lerp(st.th,.18,k);st.stride*=1-k;st.tw*=1-k}
 const adj=sw&&sw.adj&&tr>(sw.tcon-sw.ds-.1)?sw.adj*ease((tr-(sw.tcon-sw.ds-.1))/.2)*(sw.tcon!=null&&tr>sw.tcon+1.25?1-ease((tr-sw.tcon-1.25)/.55):1):0;
 const b=ballPos(T);
 poseBatter(c.bat,R.bat,{x:BAT_BASE.x+adj,z:BAT_BASE.z},st,b&&!b.held&&b.z>-.5?V3(b.x,b.y,b.z):V3(0,1.7,18));
 // keeper: crouched, gloves track the ball when it comes through
 const kp=c.keep;kp.resetPose();faceTo(kp,KEEP.x,KEEP.z,KEEP.x,10);kp.root.updateMatrixWorld(true);
 const up=B&&B.decided&&B.res&&B.res.wk?ease((T-(B.resAt||T))/.4):0;
 const kh=lerp(.55,.95,up);kp.setHipsWorldY(kh);kp.rotW('Spine',V3(1,0,0),lerp(.38,.05,up));kp.root.updateMatrixWorld(true);
 kp.ik('LeftUpLeg','LeftLeg','LeftFoot',V3(KEEP.x+.3,.09,KEEP.z),V3(KEEP.x+.8,.6,KEEP.z+1.2));kp.ik('RightUpLeg','RightLeg','RightFoot',V3(KEEP.x-.3,.09,KEEP.z),V3(KEEP.x-.8,.6,KEEP.z+1.2));
 let gl=V3(KEEP.x,.42,KEEP.z+.42);if(b&&!B.hit&&b.z<2.5)gl=V3(clamp(b.x,KEEP.x-.7,KEEP.x+.7),clamp(b.y,.2,1.4),Math.max(b.z,KEEP.z+.4));if(B&&B.hit&&B.hit.out&&B.hit.out.by==='keep'&&T-B.tHit>B.hit.out.t-.3)gl=V3(B.hit.out.x,B.hit.out.y,B.hit.out.z);if(up)gl=V3(KEEP.x,lerp(gl.y,2.1,up),KEEP.z+.1);
 kp.ik('LeftArm','LeftForeArm','LeftHand',gl.clone().add(V3(.07,0,0)),V3(KEEP.x+.9,.2,KEEP.z+.3));kp.ik('RightArm','RightForeArm','RightHand',gl.clone().add(V3(-.07,0,0)),V3(KEEP.x-.9,.2,KEEP.z+.3));
 // fielders
 const h=B&&B.hit,ch=h&&h.chase;
 c.f.forEach((f,i)=>{const F=FLD[i];let x=F.x,z=F.z,run=0;
  if(ch&&ch.i===i&&T>=B.tHit+ch.t0){const k=clamp((T-B.tHit-ch.t0)/ch.dur,0,1);x=lerp(F.x,ch.x,ease(k));z=lerp(F.z,ch.z,ease(k));run=k<1?1:0}
  const look=b?b:{x:BAT_BASE.x,z:BAT_BASE.z};
  if(run){f.root.position.set(x,0,z);f.root.rotation.set(0,Math.atan2(ch.x-F.x,ch.z-F.z),0);clip(f,[['run',T*1.3]])}
  else{faceTo(f,x,z,look.x,look.z);clip(f,[['idle',tclock+i*.7]]);
   const cheer=B&&B.decided&&B.res&&B.res.wk&&T>(B.resAt||0);
   const catching=ch&&ch.i===i&&ch.catch&&T-B.tHit>ch.t-.35;
   if(catching||cheer){f.root.updateMatrixWorld(true);const tgt=catching&&!cheer?V3(ch.x,Math.max(1.2,h.out.y),ch.z):null;const sL=f.wp('LeftArm'),sR=f.wp('RightArm');
    const hl=tgt?tgt.clone().add(V3(.08,0,0)):sL.clone().add(V3(0,.62,0)),hr=tgt?tgt.clone().add(V3(-.08,0,0)):sR.clone().add(V3(0,.62,0));
    if(cheer){const j=Math.abs(Math.sin((T-(B.resAt||0))*7))*.12;f.root.position.y=j}
    f.ik('LeftArm','LeftForeArm','LeftHand',hl,sL.clone().add(V3(0,-.4,-.6)));f.ik('RightArm','RightForeArm','RightHand',hr,sR.clone().add(V3(0,-.4,-.6)))}}});
 // stumps
 for(const s of R.world.stumps.bat){if(B&&B.stumpT&&T>=B.stumpT){const t=T-B.stumpT,k=s.bail?1.6:.6;if(!s.v)s.v=V3(rnd(-1,1)*k,(s.bail?rnd(3,5):rnd(.5,1.5)),-rnd(2,4)*k);s.m.position.set(s.home.x+s.v.x*t,Math.max(s.bail?.02:.2,s.home.y+s.v.y*t-4.9*t*t),s.home.z+s.v.z*t);s.m.rotation.x=-Math.min(1.3,t*(s.bail?14:5));if(s.bail)s.m.rotation.y=t*9}else{s.v=null;s.m.position.copy(s.home);s.m.rotation.set(0,0,s.bail?Math.PI/2:0)}}
 // ball
 const bl=R.ball;if(b&&(T<T_REL+.02?false:true)){bl.visible=R.glow.visible=true;bl.position.set(b.x,b.y,b.z);R.glow.position.copy(bl.position);R.blob.visible=b.y<6;R.blob.position.set(b.x,.006,b.z);R.blob.material.opacity=clamp(.5-b.y*.08,.05,.5);
  if(R.lastT!=null&&(T<R.lastT||T-R.lastT>.25||(B&&B.tHit&&R.lastT<B.tHit&&T>=B.tHit)))R.trail.length=0;R.lastT=T;R.trail.push(bl.position.clone());if(R.trail.length>18)R.trail.shift()}else{bl.visible=R.glow.visible=R.blob.visible=false;R.trail.length=0}
 const pa=R.trailL.geometry.attributes.position;for(let i=0;i<18;i++){const p=R.trail[Math.max(0,R.trail.length-18+i)]||bl.position;pa.setXYZ(i,p.x,p.y,p.z)}pa.needsUpdate=true;R.trailL.visible=R.trail.length>2;
 return b}
// ---------- camera director ----------
const camS={pos:V3(.3,3.9,30.6),tgt:V3(0,.7,6.5),fov:19},camT={pos:V3(),tgt:V3(),fov:16};
function direct(T,b,dt,replay){const tr=T-T_REL;
 if(replay){const h=B.hit;if(B.stumpT&&!h){camT.pos.set(-3.4,.75,.9);camT.tgt.set(0,.42,.1);camT.fov=30}
  else if(h&&T>=B.tHit+.1&&b){camT.pos.set(.9,2.4,-5.3);camT.tgt.set(b.x,clamp(b.y,.6,4.5),b.z);camT.fov=lerp(26,40,clamp((T-B.tHit)/1.2,0,1))}
  else{camT.pos.set(-3.9,1.45,4.6);camT.tgt.set(.3,.95,1.1);camT.fov=26}
  if(RP.cut==null){RP.cut=1;camS.pos.copy(camT.pos);camS.tgt.copy(camT.tgt);camS.fov=camT.fov}}
 else if(!B||!B.sim||tr<-.25){camT.pos.set(.35,3.9,30.6);camT.tgt.set(0,.7,6.5);camT.fov=19}
 else if(!B.hit||T<B.tHit+.05){camT.pos.set(.3,3.8,30.6);camT.tgt.set(.15,.85,1.8);camT.fov=12.5}
 else if(b){const far=b.z>8||Math.abs(b.x)>2.5;camT.pos.set(.3,lerp(3.8,4.2,clamp(b.y/6,0,1)),30.6);camT.tgt.set(lerp(.15,b.x,.75),lerp(1,clamp(b.y,.5,4.5),.7),lerp(1.6,b.z,.65));camT.fov=far?30:20}
 const k=1-Math.exp(-dt*(replay?6:3.2));camS.pos.lerp(camT.pos,k);camS.tgt.lerp(camT.tgt,k);camS.fov+=(camT.fov-camS.fov)*k;
 shk*=Math.exp(-dt*7);const n=shk*.06,hn=.004;const cam=R.camera;cam.position.copy(camS.pos).add(V3((Math.random()-.5)*n+Math.sin(T*1.3)*hn,(Math.random()-.5)*n+Math.sin(T*1.7)*hn,0));cam.lookAt(camS.tgt);if(Math.abs(cam.fov-camS.fov)>.01){cam.fov=camS.fov;cam.updateProjectionMatrix()}}
let tclock=0;
function loop(t){const dt=Math.min(.1,(t-(last||t))/1000);last=t;tclock+=dt;
 if(R){let T;
  if(RP){RP.T+=dt*.42;T=RP.T;if(RP.T>RP.end){RP=null;$('rep').classList.add('hide')}}
  else{step(dt);T=B?B.T:0}
  const b=poseScene(T,tclock);direct(T,b,dt,!!RP);R.world.update(tclock,dt);R.renderer.render(R.scene,R.camera)}
 raf=requestAnimationFrame(loop)}

// ---------- local input (keyboard / mouse / TV remote) ----------
function localSwing(loft,pow){if(!M||!B||B.ph!=='live')return;const I=inn();if(I.bat==='cpu')return;audio();swing(B.T-T_REL,loft,pow??.85,'local')}
function groundAt(cx_,cy_){const r=cv.getBoundingClientRect();const ndc=new THREE.Vector2((cx_-r.left)/r.width*2-1,-(cy_-r.top)/r.height*2+1);R.ray.setFromCamera(ndc,R.camera);const p=V3();return R.ray.ray.intersectPlane(R.gp,p)?p:null}
cv.addEventListener('pointerdown',e=>{audio();if(RP){skipReplay();return}if(!M||!B||!R)return;const I=inn();
 if(B.ph==='ready'&&I.bowl!=='cpu'){const g=groundAt(e.clientX,e.clientY);if(g&&g.z>.3&&g.z<13){bowl(humanDelivery(clamp(g.x/.95,-1.4,1.3),clamp((g.z-1.4)/7.6,0,1.1),.5))}return}
 if(B.ph==='live'&&I.bat!=='cpu')localSwing(e.button===2||e.shiftKey)});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if($('scr').classList.contains('hide'))return;
 const ovl=!$('lobby').classList.contains('hide')||!$('res').classList.contains('hide');if(ovl){navKeys(e);return}
 if(RP&&(e.key===' '||e.key==='Enter')){skipReplay();return}
 if(!M||!B)return;const I=inn();
 if(e.key===' '||e.key==='Enter'){e.preventDefault();if(B.ph==='ready'&&I.bowl!=='cpu'&&!PL[I.bowl].on){bowl(humanDelivery(rnd(-.3,.3),rnd(.2,.7),.5));return}localSwing(false)}
 if(e.key==='ArrowUp'||e.key==='l'||e.key==='L'){e.preventDefault();localSwing(true)}
 if(e.key==='ArrowDown'||e.key==='b'||e.key==='B'){e.preventDefault();localSwing(false,.2)}
 if(e.key==='Escape'||e.key==='Backspace'||e.keyCode===10009||e.keyCode===461){e.preventDefault();quitScreen()}});
function focusables(root){return[...root.querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetParent!==null)}
function navKeys(e){const root=!$('res').classList.contains('hide')?$('res'):$('lobby'),f=focusables(root);if(!f.length)return;let i=f.indexOf(document.activeElement);
 if(['ArrowRight','ArrowDown'].includes(e.key)){e.preventDefault();f[(i+1+f.length)%f.length].focus()}
 else if(['ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();f[(i-1+f.length*2)%f.length].focus()}
 else if(e.keyCode===10009||e.keyCode===461||e.key==='Escape'){e.preventDefault();if(root===$('res'))$('rBtn2').click();else quitScreen()}}

// ---------- room / phones ----------
function sendState(){if(!grp)return;const I=inn();const roles={};
 for(let i=0;i<2;i++){const p=PL[i];if(!p.pid)continue;let r='wait';if(I&&B){if(I.bat===i)r='bat';else if(I.bowl===i)r=B.ph==='ready'?'bowl':'wait'}roles[p.pid]=r}
 const slots={};PL.forEach((p,i)=>{if(p.pid)slots[p.pid]=i});
 const d={k:1,roles,slots,ph:B?B.ph:(M?'break':'lobby'),sc:I?I.runs+'/'+I.wk:'',ov:I?overStr(I.balls):'',need:I&&I.target?`Need ${Math.max(0,I.target-I.runs)} off ${M.overs*6-I.balls}`:'',bat:I?who(I.bat).name:'',last:B&&B.res?(B.res.wk?'Out':B.res.wide?'Wide':B.res.runs===6?'Six!':B.res.runs===4?'Four!':(B.res.runs||0)+''):''};
 try{grp.emit('state',d).catch(()=>{})}catch(e){}}
function buzzRes(r){if(!grp)return;const I=inn();try{grp.emit('res',{k:1,six:r.runs===6,four:r.runs===4,wk:!!r.wk,bat:I.bat,txt:r.wk?'Out!':r.runs===6?'Six!':r.runs===4?'Four!':''}).catch(()=>{})}catch(e){}}
async function startScreen(){show('scr');$('load').classList.remove('hide');code=Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random()*23)]).join('');$('codeOut').textContent=code;showJoinInfo();
 $('lobby').classList.remove('hide');$('res').classList.add('hide');$('sb').classList.add('hide');M=null;B=null;PL.forEach(p=>{p.pid=null;p.on=false});updPL();
 const join=()=>{pendingJoin=null;if(!room){$('joinTxt').textContent='Phone link unavailable here · play with keyboard or mouse';return}
  room.join('boxcricket-'+code.toLowerCase(),'host').then(g=>{grp=g;g.presence&&g.presence({k:1,role:'screen'}).catch(()=>{});
   g.onPeers(ch=>{for(const p of ch.peers){const q=p.presence||{};if(q.role!=='pad'||!q.pid)continue;const pl=slotFor(String(q.pid));if(!pl)continue;const was=pl.on;pl.on=true;pl.seen=now();if(!was){updPL();sendState()}}});
   const P=m=>byPid(String(un(m).pid||''));
   g.on('hello',m=>{const d=un(m),pl=slotFor(String(d.pid||''));if(pl){pl.on=true;pl.seen=now();updPL()}sendState()});
   g.on('ping',m=>{const d=un(m),pl=P(m);if(pl){pl.seen=now();pl.on=true;if(d.rtt)pl.lat=clamp(d.rtt/2000,0,.25)}try{g.emit('pong',{k:1,pid:d.pid,t:d.t}).catch(()=>{})}catch(e){}});
   g.on('swing',m=>{const d=un(m),pl=P(m);if(!pl||!M||!B)return;const I=inn();if(I.bat!==PL.indexOf(pl))return;pl.seen=now();if(RP){skipReplay();return}const back=(d.dt||0)/1000+lat(PL.indexOf(pl));swing(B.T-T_REL-back,!!d.loft,d.pow,d.mo?'motion':'phone')});
   g.on('bowl',m=>{const d=un(m),pl=P(m);if(!pl||!M||!B)return;const I=inn();if(I.bowl!==PL.indexOf(pl)||B.ph!=='ready')return;bowl(humanDelivery(clamp(+d.x||0,-1.4,1.3),clamp(+d.l||.5,0,1.1),clamp(+d.s||.5,0,1)))});
  }).catch(e=>{$('joinTxt').textContent='Could not open the room ('+((e&&e.code)||'error')+')'})};
 if(roomTried)join();else pendingJoin=join;
 clearInterval(stT);stT=setInterval(()=>{let ch=false;for(const p of PL){const on=p.pid&&now()-p.seen<7000;if(p.on!==!!on){p.on=!!on;ch=true}}if(ch)updPL();sendState()},1500);
 cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(loop);
 try{await init3D()}catch(e){console.error(e);$('loadT').textContent='3D could not start on this device ('+(e.message||e)+')';return}
 setTimeout(()=>$('startBtn').focus({preventScroll:true}),80)}
function updPL(){PL.forEach((p,i)=>{const e=$('pl'+i);e.classList.toggle('on',p.on);e.querySelector('em').textContent=p.on?'phone linked':'waiting…'});
 const two=mode==='2p',ok=!two||(PL[0].on&&PL[1].on);$('startBtn').disabled=!ok;$('startNote').textContent=two&&!ok?'2 players needs two phones linked.':(!PL[0].on?'No phone? Use Space / ↑ / ↓ or click.':'')}
function makeQR(text){try{const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true})}catch(e){return''}}
function showJoinInfo(){const url=location.origin+location.pathname+'#join-'+code,shown=(location.host+location.pathname).replace(/\/$/,'');
 if(!inClaude&&typeof qrcode==='function'&&/^https?:/.test(location.protocol)){$('qrImg').innerHTML=makeQR(url);$('qrBox').classList.remove('hide');$('joinTxt').textContent='Scan with a phone, or open '+shown+' → Controller → enter the code.'}
 else{$('qrBox').classList.add('hide');$('joinTxt').textContent='On each phone: open this page → Controller → enter the code.'}}
document.querySelectorAll('#modeSeg button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;document.querySelectorAll('#modeSeg button').forEach(x=>x.classList.toggle('on',x===b));updPL()});
document.querySelectorAll('#ovSeg button').forEach(b=>b.onclick=()=>{overs=+b.dataset.o;document.querySelectorAll('#ovSeg button').forEach(x=>x.classList.toggle('on',x===b))});
$('startBtn').onclick=()=>{audio();if(!R)return;startMatch()};
function quitScreen(){cancelAnimationFrame(raf);clearInterval(stT);try{grp&&grp.leave()}catch(e){}grp=null;M=null;B=null;RP=null;try{document.fullscreenElement&&document.exitFullscreen().catch(()=>{})}catch(e){}if(tvMode&&!inClaude){location.href='../#tv'}else show('menu')}
$('quitS').onclick=quitScreen;
$('fsBtn').onclick=()=>{try{document.fullscreenElement?document.exitFullscreen():$('scr').requestFullscreen()}catch(e){}};
$('pickScreen').onclick=()=>{audio();wake();startScreen()};
$('pickTV').onclick=()=>{tvMode=true;audio();wake();try{document.documentElement.requestFullscreen().catch(()=>{})}catch(e){}startScreen()};
window.__S=()=>({M,B,PL,R,swing,bowl,inn,RP,T_REL,simDelivery});

/* ================= CONTROLLER ================= */
let roleT=0,pg=null,pid='',role='wait',linked=0,linkT=0,motion=true,motionOK=false,loftHeld=false,lastSwing=0,rtt=0,spd=1,tgt={x:0,l:.45},bowled=0;
try{pid=sessionStorage.getItem('bc_pid')||''}catch(e){}if(!pid){pid=Math.random().toString(36).slice(2,10);try{sessionStorage.setItem('bc_pid',pid)}catch(e){}}
function pEmit(t,d){if(!pg)return;try{pg.emit(t,Object.assign({k:1,pid},d||{})).catch(()=>{})}catch(e){}}
function buzz(p){try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
function setLink(t,ok){$('pSt').textContent=t;$('pTop').classList.toggle('ok',!!ok)}
function openPad(){show('pad');$('joinCard').classList.remove('hide');$('gp').classList.add('hide');setTimeout(()=>$('codeIn').focus(),60)}
async function askMotion(){try{if(typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function'){const r=await DeviceMotionEvent.requestPermission();motionOK=r==='granted'}else motionOK='DeviceMotionEvent' in window}catch(e){motionOK=false}}
function joinPad(){const c=$('codeIn').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(c)){$('jErr').textContent='Enter the 4 letters from the screen.';return}
 audio();askMotion();const b=$('joinBtn');b.disabled=true;b.textContent='Joining…';$('jErr').textContent='';
 const go=()=>{pendingJoin=null;if(!room){$('jErr').textContent='The phone link is not available here.';b.disabled=false;b.textContent='Join';return}
  try{pg&&pg.leave()}catch(e){}pg=null;wake();
  room.join('boxcricket-'+c.toLowerCase(),'guest').then(g=>{pg=g;b.disabled=false;b.textContent='Join';$('joinCard').classList.add('hide');$('gp').classList.remove('hide');setLink('Connecting to '+c+'…',0);setRole('wait');
   g.presence({k:1,role:'pad',pid}).catch(()=>{});pEmit('hello');
   g.on('state',m=>{const d=un(m);linked=now();setLink('Linked · room '+c,1);onState(d)});
   g.on('pong',m=>{const d=un(m);if(d.pid===pid&&d.t){rtt=rtt?rtt*.7+(now()-d.t)*.3:now()-d.t}});
   g.on('res',m=>{const d=un(m);if(d.txt){const f=$('pFlash');f.textContent=d.txt;f.className='flashTxt';void f.offsetWidth;f.className='flashTxt go'}if(d.six)buzz([80,60,80,60,200]);else if(d.four)buzz([80,60,120]);else if(d.wk)buzz([300])});
   clearInterval(linkT);linkT=setInterval(()=>{pEmit('ping',{t:now(),rtt:Math.round(rtt)});if(now()-linked>4500){setLink(linked?'Screen lost · reconnecting…':'Looking for screen '+c+'…',0);pEmit('hello')}},1000);
  }).catch(e=>{b.disabled=false;b.textContent='Join';$('jErr').textContent='Could not join ('+((e&&e.code)||'error')+'). Check the code on the screen.'})};
 if(roomTried)go();else pendingJoin=go}
$('joinBtn').onclick=joinPad;$('codeIn').addEventListener('keydown',e=>{if(e.key==='Enter')joinPad()});
$('codeIn').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4)});
$('pickPad').onclick=openPad;
$('quitP').onclick=()=>{clearInterval(linkT);try{pg&&pg.leave()}catch(e){}pg=null;linked=0;show('menu')};
function onState(d){const r=(d.roles||{})[pid]||'wait',slot=(d.slots||{})[pid];
 $('pWho').textContent=slot!=null?'Player '+(slot+1):'Controller';$('pWho').style.color=slot===1?'var(--sky)':'var(--acc)';
 $('pR').textContent=d.sc||'—';$('pO').textContent=d.ov?d.ov+' ov':'';$('pN').textContent=d.need||'';
 if(r!==role)setRole(r,d);
 if(r==='wait'){$('wLast').textContent=d.last||'';$('wT').textContent=d.ph==='lobby'?'Waiting to start':d.ph==='break'?'Innings break':'Watch the screen';$('wS').textContent=d.ph==='lobby'?'The match starts from the big screen.':d.bat?d.bat+' is batting.':''}}
function setRole(r){role=r;roleT=now();$('vBat').classList.toggle('hide',r!=='bat');$('vBowl').classList.toggle('hide',r!=='bowl');$('vWait').classList.toggle('hide',r!=='wait');
 if(r==='bowl'){bowled=0;$('bowlBtn').disabled=false;$('bowlBtn').textContent='Bowl';requestAnimationFrame(drawPitch);buzz(40)}
 if(r==='bat'){updBatUI();buzz(40)}}
function updBatUI(){const useM=motion&&motionOK;$('swZ').classList.toggle('hide',!useM);$('loftBtn').classList.toggle('hide',!useM);$('btnBat').classList.toggle('hide',useM);$('modeT').textContent=useM?'Use buttons instead':(motionOK?'Swing the phone instead':'');$('motTxt').textContent=useM?'':(motionOK?'':'Motion not detected yet: move the phone, or use buttons');$('mMeter').classList.toggle('hide',!motionOK&&!motion)}
$('modeT').onclick=()=>{motion=!motion;updBatUI()};
function doSwing(loft,pow,dt){if(role!=='bat'||!pg)return;const t=now();if(t-lastSwing<650)return;lastSwing=t;pEmit('swing',{loft:!!loft,pow:+pow.toFixed(2),dt:Math.round(dt||0),mo:dt?1:0});buzz(25);const z=$('swZ');z.classList.add('hit');setTimeout(()=>z.classList.remove('hit'),260)}
const hold=(el,fn)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();el.classList.add('on');fn(true)});['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,()=>{el.classList.remove('on');fn(false)}))};
hold($('loftBtn'),v=>loftHeld=v);
$('hitG').addEventListener('pointerdown',e=>{e.preventDefault();doSwing(false,.85,0)});
$('hitL').addEventListener('pointerdown',e=>{e.preventDefault();doSwing(true,.85,0)});
$('hitB').addEventListener('pointerdown',e=>{e.preventDefault();doSwing(false,.2,0)});
$('swZ').addEventListener('pointerdown',e=>{if(!(motion&&motionOK))return;e.preventDefault()});
// swing detection: rotation-rate spike, measured from the moment it crosses the threshold
let sw=null;
let mPeak=0,mT=0;addEventListener('devicemotion',e=>{const r=e.rotationRate;if(!r)return;const mag=Math.hypot(r.alpha||0,r.beta||0,r.gamma||0),t=now();mPeak=Math.max(mPeak*.9,mag);if(t-mT>80){mT=t;const bb=$('mBar');if(bb){bb.style.width=Math.min(100,mPeak/8)+'%';$('mVal').textContent=Math.round(mPeak)+'°/s'}}
 if(mag>30&&!motionOK){motionOK=true;if(role==='bat')updBatUI()}
 if(role==='bat'&&motion){if(!sw&&mag>330&&t-lastSwing>650){sw={t0:t,peak:mag}}
  else if(sw){sw.peak=Math.max(sw.peak,mag);if(t-sw.t0>70){doSwing(loftHeld,clamp((sw.peak-250)/900,.3,1),t-sw.t0);sw=null}}}
 else if(role==='bowl'&&motion&&motionOK&&!bowled&&t-roleT>700){if(!sw&&mag>420){sw={t0:t,peak:mag}}else if(sw){sw.peak=Math.max(sw.peak,mag);if(t-sw.t0>90){const s=clamp((sw.peak-350)/900,0,1);spd=s<.33?0:s<.66?1:2;markSpd();doBowl();sw=null}}}});
// bowling pitch
const pc=$('pitch');let pdrag=false;
function pitchGeom(){const r=pc.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);if(pc.width!==Math.round(r.width*dpr)){pc.width=Math.round(r.width*dpr);pc.height=Math.round(r.height*dpr)}return{w:r.width,h:r.height,dpr,r}}
function drawPitch(){const g=pitchGeom(),c=pc.getContext('2d');c.setTransform(g.dpr,0,0,g.dpr,0,0);const w=g.w,h=g.h;c.clearRect(0,0,w,h);
 const top=h*.1,bot=h*.95,tw=w*.22,bw=w*.5;const X=(nx,ny)=>{const k=ny;const half=(tw+(bw-tw)*k)/2;return w/2+nx*half*1.6};const Y=ny=>top+(bot-top)*ny;
 c.fillStyle='#2f6a2a';c.beginPath();c.moveTo(w/2-tw/2,top);c.lineTo(w/2+tw/2,top);c.lineTo(w/2+bw/2,bot);c.lineTo(w/2-bw/2,bot);c.closePath();c.fill();
 c.strokeStyle='#ffffffaa';c.lineWidth=2;c.beginPath();c.moveTo(w/2-tw/2-6,top+h*.06);c.lineTo(w/2+tw/2+6,top+h*.06);c.stroke();
 // stumps
 c.fillStyle='#e2c08a';for(let i=-1;i<=1;i++)c.fillRect(w/2+i*5-1.5,top-14,3,16);
 // length bands
 const bands=[['Yorker',.0,.12],['Full',.12,.35],['Good',.35,.62],['Short',.62,.9]];c.font='600 11px Barlow';c.fillStyle='#ffffff77';c.textAlign='left';
 bands.forEach(([n,a])=>{const y=Y(.08+a*.85);c.fillText(n,8,y+12);c.strokeStyle='#ffffff18';c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()});
 const ny=.08+tgt.l*.85,px=X(tgt.x*.55,ny),py=Y(ny);c.fillStyle='#c8ff3d';c.shadowColor='#c8ff3d';c.shadowBlur=14;c.beginPath();c.arc(px,py,13,0,7);c.fill();c.shadowBlur=0;c.strokeStyle='#0b1204';c.lineWidth=3;c.beginPath();c.arc(px,py,6,0,7);c.stroke();
 c.fillStyle='#fff';c.font='700 13px Barlow';c.textAlign='center';c.fillText('Batter',w/2,top-20)}
function pitchSet(e){const g=pitchGeom(),x=e.clientX-g.r.left,y=e.clientY-g.r.top,top=g.h*.1,bot=g.h*.95;const ny=clamp((y-top)/(bot-top),0,1);tgt.l=clamp((ny-.08)/.85,0,1);const half=(g.w*.22+(g.w*.5-g.w*.22)*ny)/2;tgt.x=clamp((x-g.w/2)/(half*1.6)/.55,-1.3,1.2);drawPitch()}
pc.addEventListener('pointerdown',e=>{pdrag=true;pc.setPointerCapture(e.pointerId);pitchSet(e)});pc.addEventListener('pointermove',e=>{if(pdrag)pitchSet(e)});pc.addEventListener('pointerup',()=>pdrag=false);
addEventListener('resize',()=>{if(role==='bowl')drawPitch()});
function markSpd(){document.querySelectorAll('#spd button').forEach(b=>b.classList.toggle('on',+b.dataset.s===spd))}
document.querySelectorAll('#spd button').forEach(b=>b.onclick=()=>{spd=+b.dataset.s;markSpd()});
function doBowl(){if(role!=='bowl'||bowled)return;bowled=1;pEmit('bowl',{x:+tgt.x.toFixed(3),l:+tgt.l.toFixed(3),s:[.15,.55,.95][spd]});$('bowlBtn').disabled=true;$('bowlBtn').textContent='Bowled!';buzz(40)}
$('bowlBtn').onclick=doBowl;

/* ---------- boot ---------- */
function boot(){const h=location.hash;
 if(/^#join-[A-Za-z]{4}$/.test(h)){openPad();$('codeIn').value=h.slice(6).toUpperCase();history.replaceState(null,'',location.pathname);setTimeout(()=>{},0);return}
 if(h==='#tv'||isTVua){tvMode=true;history.replaceState(null,'',location.pathname);startScreen();return}
 if(inClaude)$('backLink').hidden=true}
boot();
