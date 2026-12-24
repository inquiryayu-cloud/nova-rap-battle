// Game loop: driving, walking, races, garage, tutorial, UI.
'use strict';
const $=id=>document.getElementById(id), fmt=n=>Math.round(n).toLocaleString('en-US');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const SAVE_KEY='driftbay.v1', // the game's first name; changing it would wipe players' saves
   KMH=3.6; // metres per second to true km/h

// ---------- save ----------
const save=(()=>{
  const d={bucks:0,cur:'pebble',cars:{},parts:{},cans:[],tut:false,losses:0,diff:'easy',wins:0,races:0,best:{},bestDrift:0,muted:false,fast:false,time:null,outfit:null,wear:{},view:'chase',day:0,job:null,worked:[],earned:0,plane:false,flown:false};
  try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&typeof s==='object')Object.assign(d,s);}catch(e){}
  if(!d.cars.pebble)d.cars.pebble={up:{},look:defaultLook(CARS[0])};
  if(!d.cars[d.cur])d.cur='pebble';
  // one time only: saves that raced before prizes went up are topped up to 2,000
  if(!d.toppedUp){if(d.races>0)d.bucks=Math.max(d.bucks,2000);d.toppedUp=true;}
  if(!['easy','medium','hard'].includes(d.diff))d.diff='easy';
  if(typeof d.time!=='number')d.time=d.night?22:9;delete d.night; // older saves only knew day or night
  d.outfit={...defaultOutfit(),...d.outfit};d.wear=d.wear||{};
  return d;
})();
const persist=()=>{if(typeof G!=='undefined')save.time=+G.time.toFixed(2);try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}};
if(save.races)try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}
// Another tab may have saved since this one last looked. Pick that up, so an old tab can't overwrite newer progress.
function syncSave(){let n=null;try{n=localStorage.getItem(SAVE_KEY);}catch(e){}if(!n||n===JSON.stringify(save))return;
  try{const s=JSON.parse(n);if(!s||!s.cars||!s.cars[s.cur])return;Object.assign(save,s);}catch(e){return;}
  cans.forEach(c=>c.g.visible=!save.cans.includes(c.i));refreshCar();if(G.mode==='garage'){GR.sel=save.cur;drawGarage(true);}else if(G.mode==='house'&&!HR.asleep){redress();drawHouse();}refreshHuman();}
// Gift codes: only the SHA-256 of each code is kept here, so reading this file doesn't give the code away.
const GIFTS={'cedeafd285dc7ac6e21661d6c1f605127ca334d781cc14957785368e5344fdd4':'monarch'};
const isNew=()=>!save.tut&&!save.races;
function statsOf(car,up={}){const e=up.engine||0,t=up.tires||0,s=up.steer||0,n=up.nitro||0;
  return{hp:Math.round(car.hp*(1+.1*e)),top:car.top*(1+.03*e),acc:car.acc*(1+.07*e),grip:car.grip*(1+.05*t),steer:1+.08*s,nitro:1+.3*n};}

// ---------- renderer ----------
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(62,1,.4,3600);
const world=buildWorld(scene), mapPic=drawMap(),islePic=drawMap(ISLE.x,ISLE.z);
{ // soft studio reflections for paint and glass
  const s=new THREE.Scene(),b=(c,i,w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i)}));m.position.set(x,y,z);s.add(m);};
  s.background=new THREE.Color('#9cc4d6');b('#8a8168',.6,60,1,60,0,-6,0);b('#ffffff',5,14,.5,5,0,12,0);b('#fff1d6',3,.5,8,22,14,5,0);b('#bfe4ff',2.4,.5,6,22,-14,5,0);b('#ffdcb0',2,20,5,.5,0,3,16);
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(s,.03).texture;
}
const studioEnv=scene.environment;
let envI=.55;
let dayEnv=null,nightEnv=null;
function bakeReflections(){ // photograph the island once from the city streets, for paint and glass to reflect
  const p=scene.position.clone(),hide=scene.children.filter(o=>o.isSprite||o===carMesh);const vis=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);
  world.bakeSky(renderer);const shot=h=>{world.setTime(h);const pm=new THREE.PMREMGenerator(renderer);scene.environment=studioEnv;const e=pm.fromScene(scene,.012,.5,2600).texture;pm.dispose();return e;};
  scene.position.set(20,-height(-20,168)-2.2,-168);scene.updateMatrixWorld(true);world.sky.position.set(-20,0,168);
  dayEnv=shot(12);nightEnv=shot(0);
  scene.position.copy(p);scene.updateMatrixWorld(true);hide.forEach((o,i)=>o.visible=vis[i]);}
const setEnv=()=>{envI=world.env;scene.traverse(o=>{if(o.material&&o.material.isMeshStandardMaterial)o.material.envMapIntensity=envI*(o.material===world.seaMat?.8:o.material.metalness>.2?1:.6);});};
// showroom: polished concrete, dark walls
const studio=new THREE.Scene();studio.environment=scene.environment;studio.background=new THREE.Color('#15181a');
{ const conc=texCanvas(512,512,(x,w)=>{x.fillStyle='#6d6f70';x.fillRect(0,0,w,w);const q=rng(4);for(let i=0;i<5000;i++){const v=q()*255|0;x.fillStyle=`rgba(${v},${v},${v},${q()*.07})`;const r=1+q()*q()*26;x.beginPath();x.arc(q()*w,q()*w,r,0,7);x.fill();}x.strokeStyle='rgba(20,20,20,.55)';x.lineWidth=2;x.strokeRect(0,0,w,w);});conc.repeat.set(9,9);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(44,44).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:conc,roughness:.34,metalness:.05,envMapIntensity:.4}));fl.receiveShadow=true;studio.add(fl);
  const wall=new THREE.MeshStandardMaterial({color:'#4d5255',roughness:.9,envMapIntensity:.35}),dark=new THREE.MeshStandardMaterial({color:'#1f2224',roughness:.7,envMapIntensity:.3}),red=new THREE.MeshStandardMaterial({color:'#b3261e',roughness:.45,metalness:.3,envMapIntensity:.4});
  const bx=(w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);studio.add(o);};
  bx(44,9,.4,0,4.5,-9,wall);for(const s of[-1,1])bx(.4,9,44,s*15,4.5,0,wall);
  for(let i=-3;i<=3;i++){bx(.3,9,.3,i*4.4+2.2,4.5,-8.7,dark);}
  for(const x of[-7,7]){bx(3,1.05,.8,x,.55,-8,red);for(let k=0;k<4;k++)bx(2.8,.02,.05,x,.25+k*.23,-7.58,dark);bx(3.05,.06,.85,x,1.1,-8,dark);}
  for(let k=0;k<4;k++)for(let q=0;q<3;q++){const t=new THREE.Mesh(new THREE.TorusGeometry(.27,.1,10,24),dark);t.rotation.x=Math.PI/2;t.position.set(-2.4+q*.85,.11+k*.21,-8);studio.add(t);}
  const tt=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.25,.16,72),new THREE.MeshStandardMaterial({color:'#26292b',roughness:.32,metalness:.5,envMapIntensity:.5}));tt.position.y=.08;tt.receiveShadow=true;studio.add(tt);
  const k=new THREE.DirectionalLight('#fffaf0',2.4);k.position.set(4,9,6);k.castShadow=true;k.shadow.mapSize.set(1024,1024);Object.assign(k.shadow.camera,{left:-5,right:5,top:5,bottom:-5});k.shadow.normalBias=.03;studio.add(k,new THREE.HemisphereLight('#dfe8ee','#55504a',.9)); }
const turntable=new THREE.Group();turntable.position.y=.16;studio.add(turntable);

function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,quality));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
// Sharpness steps down (and shadows switch off last) until the game holds 60 fps.
const LEVELS=[1.5,1.25,1,.85,.7,.6];let level=1,quality=LEVELS[1];
function setLevel(l){level=clamp(l,0,LEVELS.length-1);quality=LEVELS[level];const sh=level<4;if(world.sun.castShadow!==sh)world.sun.castShadow=sh;resize();}
addEventListener('resize',resize);

// ---------- state ----------
const G={time:save.time,mode:'title',inCar:true,race:null,t:0,shake:0,way:null,tut:-1,fly:null,ride:null,shift:null};
const P={x:0,z:0,y:0,th:0,vx:0,vz:0,steer:0,yaw:0,drift:false,driftT:0,nitro:.5,boost:false,slip:0,v:0,road:true,score:0,scoreT:0,spin:0,crash:0};
const H={x:0,z:0,y:0,th:0,vy:0,ph:0,sp:0,ground:true};
let ST=statsOf(CARS[0]), carMesh=null;
let human=dress(save.outfit);human.visible=false;scene.add(human);
function refreshHuman(){human.dispose();human=dress(save.outfit);human.visible=lifeOnFoot();scene.add(human);human.position.set(H.x,H.y,H.z);human.rotation.y=H.th;}
const head=new THREE.SpotLight('#fff1cf',0,95,.42,.7,.7);scene.add(head,head.target);

function refreshCar(){const o=save.cars[save.cur];ST=statsOf(carById(save.cur),o.up);if(carMesh)carMesh.dispose();carMesh=buildCar(carById(save.cur),o.look,true);scene.add(carMesh);setEnv();placeCar(carMesh,P,0);putSign();}
function placeCar(m,c,dt){
  const f=1.35,s=Math.sin(c.th),k=Math.cos(c.th),hf=height(c.x+s*f,c.z+k*f),hb=height(c.x-s*f,c.z-k*f),hl=height(c.x+k*.8,c.z-s*.8),hr=height(c.x-k*.8,c.z+s*.8);
  const y=(hf+hb+hl+hr)/4+.1;c.y=y;m.position.set(c.x,y,c.z);m.rotation.set(-Math.atan2(hf-hb,2*f),c.th,Math.atan2(hl-hr,1.6),'YXZ');
  c.spin=(c.spin||0)+(c.v||0)*dt/m.r;for(const w of m.wheels){w.spin.rotation.x=c.spin;if(w.front)w.steer.rotation.y=c.wheel||0;}
}

// ---------- input ----------
const keys={}, touch={x:0,y:0,gas:false,brake:false,hand:false,nitro:false};
let forced=null; // the tests drive the car through this
const typed=e=>e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
addEventListener('keydown',e=>{ if(typed(e))return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&G.mode==='play')e.preventDefault();
  if(e.repeat)return; keys[e.code]=true; audio.start();
  if(e.code==='Escape'||e.code==='KeyP'){if(G.mode==='play')openPause();else if(['pause','map','prompt','garage'].concat(HR.asleep?[]:'house').includes(G.mode))closeScreen();}
  if(G.mode==='play'){ if(e.code==='KeyM')openMap(); if(e.code==='KeyR')resetCar(); if(e.code==='KeyC')ACT.view(); if(e.code==='KeyN')toggleNight();
    const p=prompts.find(p=>'Key'+p.key===e.code);if(p)p.fn(); if(e.code==='Space'&&!G.inCar)jump(); }
  else if(G.mode==='map'&&e.code==='KeyM')closeScreen();
});
addEventListener('keyup',e=>keys[e.code]=false);
const clearKeys=()=>{for(const k in keys)keys[k]=false;Object.assign(touch,{x:0,y:0,gas:false,brake:false,hand:false,nitro:false});document.querySelectorAll('#pads .on').forEach(b=>b.classList.remove('on'));};
addEventListener('blur',clearKeys);
addEventListener('storage',e=>{if(e.key===SAVE_KEY)syncSave();});addEventListener('pageshow',e=>{if(e.persisted)syncSave();});addEventListener('focus',syncSave);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSave();if(document.hidden&&G.mode==='play'&&!isTest)openPause();});
const isTest=location.hash==='#test';
function readInput(){ if(forced)return forced; const k=(...a)=>a.some(c=>keys[c]);
  return{gas:k('KeyW','ArrowUp')||touch.gas,brake:k('KeyS','ArrowDown')||touch.brake,hand:k('Space')||touch.hand,nitro:k('ShiftLeft','ShiftRight')||touch.nitro,
    steer:clamp((k('KeyA','ArrowLeft')?1:0)-(k('KeyD','ArrowRight')?1:0)-touch.x*1.15,-1,1),
    fwd:clamp((k('KeyW','ArrowUp')?1:0)-(k('KeyS','ArrowDown')?1:0)-touch.y,-1,1)};}

// camera drag
const cam={yaw:0,pitch:.16,orbit:0,idle:9,pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:62}, drag=new Map();
let gYaw=.7,gDrag=0;
$('view').addEventListener('pointerdown',e=>{drag.set(e.pointerId,[e.clientX,e.clientY]);audio.start();try{$('view').setPointerCapture(e.pointerId);}catch(_){}});
$('view').addEventListener('pointermove',e=>{const l=drag.get(e.pointerId);if(!l)return;const dx=e.clientX-l[0],dy=e.clientY-l[1];l[0]=e.clientX;l[1]=e.clientY;
  if(G.mode==='garage'||G.mode==='house'){gYaw+=dx*.01;gDrag=2;return;}
  if(G.inCar||G.fly)cam.orbit-=dx*.006;else cam.yaw-=dx*.006;cam.pitch=clamp(cam.pitch+dy*.004,-.05,1.1);cam.idle=0;});
for(const t of['pointerup','pointercancel'])$('view').addEventListener(t,e=>drag.delete(e.pointerId));

// touch controls
function enableTouch(){if($('touch').hidden){$('touch').hidden=false;document.body.classList.add('touch');uiFoot();}}
if(matchMedia('(pointer:coarse)').matches)enableTouch();addEventListener('touchstart',enableTouch,{once:true,passive:true});
{ const st=$('stick'),nub=st.firstElementChild;let id=null;const mv=e=>{const r=st.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/48,y=(e.clientY-r.top-r.height/2)/48;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}touch.x=Math.abs(x)<.12?0:x;touch.y=Math.abs(y)<.12?0:y;nub.style.transform=`translate(${x*36}px,${y*36}px)`;};
  st.addEventListener('pointerdown',e=>{id=e.pointerId;st.setPointerCapture(id);audio.start();mv(e);});st.addEventListener('pointermove',e=>e.pointerId===id&&mv(e));
  for(const t of['pointerup','pointercancel'])st.addEventListener(t,()=>{id=null;touch.x=touch.y=0;nub.style.transform='';});
  document.querySelectorAll('[data-hold]').forEach(b=>{b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);touch[b.dataset.hold]=true;b.classList.add('on');audio.start();if(!G.inCar&&b.dataset.hold==='hand')jump();});for(const t of['pointerup','pointercancel'])b.addEventListener(t,()=>{touch[b.dataset.hold]=false;b.classList.remove('on');});b.addEventListener('contextmenu',e=>e.preventDefault());}); }
function uiFoot(){const f=!G.inCar,a=!!G.fly;$('tGas').hidden=$('tBrake').hidden=f&&!a;$('tHand').hidden=$('tNitro').hidden=!!G.ride;$('tHand').textContent=a?'Up':f?'Jump':'Drift';$('tNitro').textContent=a?'Down':f?'Run':'Nitro';$('dash').hidden=f&&!a;$('dash').classList.toggle('air',a);}

// ---------- audio ----------
const audio={ctx:null,start(){ if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC||isTest)return; let c;try{c=this.ctx=new AC();}catch(e){return;}
    this.master=c.createGain();this.master.gain.value=save.muted?0:.5;this.master.connect(c.destination);
    const lp=this.lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=500;this.eg=c.createGain();this.eg.gain.value=0;lp.connect(this.eg).connect(this.master);
    this.osc=['sawtooth','square','sawtooth'].map((t,i)=>{const o=c.createOscillator(),g=c.createGain();o.type=t;g.gain.value=[.5,.3,.25][i];o.connect(g).connect(lp);o.start();return o;});
    const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noise=b;
    const n=c.createBufferSource();n.buffer=b;n.loop=true;const bp=this.bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1100;bp.Q.value=3;this.sg=c.createGain();this.sg.gain.value=0;n.connect(bp).connect(this.sg).connect(this.master);
    const w=c.createBiquadFilter();w.type='highpass';w.frequency.value=2500;this.ng=c.createGain();this.ng.gain.value=0;n.connect(w).connect(this.ng).connect(this.master);
    const rl=this.rl=c.createBiquadFilter();rl.type='lowpass';rl.frequency.value=200;this.rg=c.createGain();this.rg.gain.value=0;n.connect(rl).connect(this.rg).connect(this.master);n.start(); }, // the low-pass branch is tyre and wind noise
  engine(on,v,gas,skid,boost){ if(!this.ctx)return;const t=this.ctx.currentTime,g=ST.top/5,r=(v%g)/g*.6+.4*Math.min(1,v/ST.top)+.12,base=42+carById(save.cur).hp*.012,f=base+r*(gas?125:100);
    this.osc[0].frequency.setTargetAtTime(f,t,.05);this.osc[1].frequency.setTargetAtTime(f/2,t,.05);this.osc[2].frequency.setTargetAtTime(f*1.505,t,.05);
    this.lp.frequency.setTargetAtTime(gas?500+r*1500:380+r*500,t,.08);this.eg.gain.setTargetAtTime(on?(gas?.2:.11):0,t,.1);this.sg.gain.setTargetAtTime(on?skid*.45:0,t,.06);this.bp.frequency.setTargetAtTime(850+v*9,t,.1);this.rg.gain.setTargetAtTime(on?Math.min(.42,Math.sqrt(v/60)*.32):0,t,.12);this.rl.frequency.setTargetAtTime(180+v*22,t,.12);this.ng.gain.setTargetAtTime(on&&boost?.16:0,t,.06); },
  beep(f,len=.15,type='triangle',vol=.35){ if(!this.ctx)return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(this.master);o.start(t);o.stop(t+len); },
  tune(n){n.forEach((f,i)=>setTimeout(()=>this.beep(f,.28),i*110));},
  thud(v){ if(!this.ctx)return;const c=this.ctx,t=c.currentTime,s=c.createBufferSource(),g=c.createGain(),l=c.createBiquadFilter();s.buffer=this.noise;l.type='lowpass';l.frequency.value=320;g.gain.setValueAtTime(Math.min(1,v),t);g.gain.exponentialRampToValueAtTime(.001,t+.25);s.connect(l).connect(g).connect(this.master);s.start(t,Math.random(),.3); } };

// ---------- effects ----------
const smoke=[];for(let i=0;i<70;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT_TEX,transparent:true,opacity:0,depthWrite:false}));s.visible=false;scene.add(s);smoke.push({s,t:9,vx:0,vz:0});}
let smokeI=0;
function puff(x,y,z,vx,vz,col='#f4f1ea',size=1){const p=smoke[smokeI=(smokeI+1)%smoke.length];p.t=0;p.vx=vx;p.vz=vz;p.k=size;p.s.position.set(x,y,z);p.s.material.color.set(col);p.s.visible=true;}
const SK=1400,skidGeo=new THREE.BufferGeometry(),skidPos=new Float32Array(SK*18);let skidI=0;
skidGeo.setAttribute('position',new THREE.BufferAttribute(skidPos,3).setUsage(THREE.DynamicDrawUsage));
{const m=new THREE.Mesh(skidGeo,new THREE.MeshBasicMaterial({color:'#111',transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-24}));m.frustumCulled=false;scene.add(m);}
function skid(c,on){ if(!on){c.sk=null;return;}
  const s=Math.sin(c.th),k=Math.cos(c.th),now=[1,-1].map(q=>{const x=c.x-s*1.3+k*.75*q,z=c.z-k*1.3-s*.75*q;return[x,z];});
  if(!c.sk){c.sk=now;return;} if(Math.hypot(now[0][0]-c.sk[0][0],now[0][1]-c.sk[0][1])<.5)return;
  for(let q=0;q<2;q++){const a=c.sk[q],b=now[q],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*.12,nz=dx/l*.12,V=(x,z)=>[x,height(x,z)+.17,z],A=V(a[0]+nx,a[1]+nz),B=V(a[0]-nx,a[1]-nz),C=V(b[0]-nx,b[1]-nz),D=V(b[0]+nx,b[1]+nz);
    skidPos.set([...A,...B,...C,...A,...C,...D],skidI*18);skidI=(skidI+1)%SK;}
  skidGeo.attributes.position.needsUpdate=true;c.sk=now; }
const flames=[0,1].map(()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:radialTexture([[0,'#fff'],[.3,'rgba(130,220,255,.9)'],[1,'rgba(40,110,255,0)']]),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));s.visible=false;scene.add(s);return s;});

// cones on the practice pad
const cones=[];{const g=new Bucket().add(new THREE.ConeGeometry(.22,.75,12),M4(0,.4,0),'#ff6a1f').add(new THREE.CylinderGeometry(.115,.155,.16,12),M4(0,.44,0),'#ffffff').box(.55,.06,.55,0,.03,0,'#ff6a1f').geo(),m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7});
  for(let i=0;i<18;i++){const a=i/12*6.283,r=i<12?14:27,b=i<12?a:i/6*6.283,o=new THREE.Mesh(g,m);o.castShadow=true;const c={o,hx:PAD.x+Math.cos(b)*r,hz:PAD.z+Math.sin(b)*r,t:0};c.reset=()=>{c.x=c.hx;c.z=c.hz;c.y=height(c.x,c.z)+.1;c.v=null;o.rotation.set(0,0,0);o.position.set(c.x,c.y,c.z);};c.reset();scene.add(o);cones.push(c);}}
// spray cans to find on foot
const cans=CANS.map((c,i)=>{const p=freeSpot(c[0],c[1],1.4),col=RARE_PAINTS[i].hex,g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:col,metalness:.6,roughness:.25,emissive:col,emissiveIntensity:.25});
  const a=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.6,16),m),b=new THREE.Mesh(new THREE.CylinderGeometry(.09,.14,.14,12),MAT.chrome);b.position.y=.37;g.add(a,b);
  const h=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT_TEX,color:col,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));h.scale.setScalar(2.6);g.add(h);
  g.position.set(p.x,height(p.x,p.z)+1,p.z);g.visible=!save.cans.includes(i);scene.add(g);return{g,i,...p};});
// place markers
for(const p of PLACES){const col=p.type==='garage'?'#00d1bb':p.type==='house'||p.type==='air'?'#5ab0dd':p.type==='job'?'#ff8a3d':p.type==='ferris'?'#ff6fb0':'#ffc21a',g=new THREE.CylinderGeometry(p.r,p.r,2.4,40,1,true),c=canvasTex(4,64,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(255,255,255,.85)');x.fillStyle=q;x.fillRect(0,0,w,h);});
  p.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:c,color:col,transparent:true,side:THREE.DoubleSide,depthWrite:false}));p.mesh.position.set(p.x,height(p.x,p.z)+1.1,p.z);scene.add(p.mesh);}
const beacon=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,120,20,1,true),new THREE.MeshBasicMaterial({color:'#ff3fa4',transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false,fog:false}));beacon.visible=false;scene.add(beacon);
// arrows on the road during a race
const CH=26,chev=(()=>{const s=poly([[-1.5,-.7],[0,.5],[1.5,-.7],[1.5,.15],[0,1.35],[-1.5,.15]]),g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.rotateY(Math.PI);const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-30}),CH);m.frustumCulled=false;m.visible=false;for(let i=0;i<CH;i++)m.setColorAt(i,new THREE.Color('#fff'));scene.add(m);return m;})();

// ---------- other cars and people ----------
const others=[]; // everything solid that moves: {x,z,th,v,mesh}
const randLook=(car,r)=>({...defaultLook(car),paint:PAINTS[Math.floor(r()*PAINTS.length)].hex,accent:ACCENTS[Math.floor(r()*ACCENTS.length)],spoiler:['none','lip','duck','gt','double'][Math.floor(r()*5)],livery:['none','single','twin','offset'][Math.floor(r()*4)],rims:['five','mesh','dish','blade'][Math.floor(r()*4)]});
const traffic=[];{const r=rng(9);[['coast',4],['town',2],['harbor',2],['hill',1],['volcano',2]].forEach(([id,n])=>{const R=roadById(id);for(let i=0;i<n;i++){const car=CARS[Math.floor(r()*4)],m=buildCar(car,{...defaultLook(car),paint:PAINTS[Math.floor(r()*PAINTS.length)].hex});scene.add(m);const c={R,s:R.len*(i+.45)/n,off:3.4,mesh:m,v:0,cruise:10+r()*3,x:0,z:0,th:0};traffic.push(c);others.push(c);}});}
const peds=[];{const r=rng(21),T=roadById('town');for(let i=0;i<14;i++){const m=buildPerson(...[['#c08a3a','#2d2f33','#8a5a3c','#17110d'],['#4a6a86','#9c9078','#e2b08a','#7a5433'],['#d9d6cc','#39453c','#5d3b28','#0f0c0a'],['#8a4a5c','#2a3a48','#c98a5e','#3a2417']][i%4]);scene.add(m);peds.push({m,s:T.len*i/14,off:(i%2?1:-1)*8.7,dir:r()<.5?1:-1,sp:1.1+r()*.6,ph:r()*6,hop:0});}}
function tickTraffic(dt){
  for(const c of traffic){ const show=!G.race;c.mesh.visible=show&&Math.hypot(c.x-P.x,c.z-P.z)<330;c.solid=show;if(!show)continue;
    let want=c.cruise;const a=roadPoint(c.R,c.s+9,c.off),q=G.inCar?P:H;if(Math.hypot(a.x-q.x,a.z-q.z)<6||Math.hypot(a.x-P.x,a.z-P.z)<6)want=0;
    for(const o of traffic)if(o!==c&&Math.hypot(a.x-o.x,a.z-o.z)<5)want=Math.min(want,o.s>c.s||o.R!==c.R&&traffic.indexOf(o)<traffic.indexOf(c)?0:want);
    c.v+=clamp(want-c.v,-14*dt,4*dt);c.s+=c.v*dt;const p=roadPoint(c.R,c.s,c.off);c.x=p.x;c.z=p.z;c.th=p.h;c.wheel=clamp(c.R.k[p.i]*3,-.4,.4);placeCar(c.mesh,c,dt);}
  for(const p of peds){const R=roadById('town');const near=G.inCar&&Math.abs(P.v)>4&&Math.hypot(P.x-p.m.position.x,P.z-p.m.position.z)<7;p.hop+=((near?1:0)-p.hop)*Math.min(1,dt*7);
    p.s+=p.dir*p.sp*(1+p.hop*2)*dt;const q=roadPoint(R,p.s,p.off+Math.sign(p.off)*p.hop*2.2);p.ph+=dt*p.sp*(5+p.hop*8);p.m.position.set(q.x,height(q.x,q.z)+.08+p.hop*.25*Math.abs(Math.sin(G.t*9)),q.z);p.m.rotation.y=q.h+(p.dir<0?Math.PI:0);p.m.pose(p.ph,.5+p.hop*.5);}
}

// ---------- driving ----------
function driveStep(dt,inp){
  const c=P,sn=Math.sin(c.th),cs=Math.cos(c.th);let vf=c.vx*sn+c.vz*cs,vl=-c.vx*cs+c.vz*sn;const sp0=Math.hypot(vf,vl);
  c.road=onTarmac(c.x,c.z);const top=ST.top*(c.road?1:.74),grip=ST.grip*(c.road?1:.72);
  c.steer+=(inp.steer-c.steer)*Math.min(1,dt*9);
  c.boost=!!(inp.nitro&&c.nitro>0&&vf>1&&!inp.brake);if(c.boost){c.nitro=Math.max(0,c.nitro-dt/(2.2*ST.nitro));if(!c.nitro)c.boost=false;}
  const T=top*(c.boost?1.22:1),A=ST.acc*(c.boost?1.9:1);
  if(inp.gas){ if(vf<0)vf+=20*dt;else vf+=A*(1-(vf/T)**2)*dt*(vf>T?.6:1); }
  else vf-=Math.sign(vf)*Math.min(Math.abs(vf),(1.8+Math.abs(vf)*.05)*dt);
  if(vf>top&&!c.boost)vf-=(vf-top)*.6*dt;
  if(inp.brake){ if(vf>.5)vf-=Math.min(vf,(20+ST.grip*5)*dt);else if(!inp.gas)vf-=8*(1-Math.min(1,-vf/11))*dt; }
  if(inp.hand)vf-=Math.sign(vf)*Math.min(Math.abs(vf),(inp.gas?3:9)*dt);
  vf-=(height(c.x+sn*2,c.z+cs*2)-height(c.x-sn*2,c.z-cs*2))/4*5*dt;
  if(inp.hand&&vf>8&&Math.abs(c.steer)>.2&&!c.drift){c.drift=true;c.driftT=0;}
  c.slip=sp0>3?Math.atan2(Math.abs(vl),Math.abs(vf)):0;
  if(c.drift){c.driftT+=dt;if((c.driftT>.35&&c.slip<.1&&Math.abs(c.steer)<.35)||vf<5)c.drift=false;}
  const av=Math.max(1,Math.abs(vf));let g,yt;
  if(c.drift){g=(inp.hand?1.25:inp.gas?1.75:3)*clamp(28/av,.6,1.1)*grip;yt=c.steer*Math.min(2.1,36*grip*ST.steer/av);}
  else{const down=1+clamp((av-32)/50,0,.6); // downforce: air presses the car onto the road at speed
    g=(inp.hand?3:9)*grip*down;yt=c.steer*Math.min(av/6.5,22*grip*down*ST.steer/av,2)*(vf<-.3?-1:vf<.6?vf/.6:1);}
  c.yaw+=(yt-c.yaw)*Math.min(1,dt*(c.drift?5.5:10));
  const nl=vl*Math.exp(-g*dt),keep=Math.sqrt(Math.max(0,vf*vf+vl*vl-nl*nl));vf=Math.sign(vf||1)*lerp(Math.abs(vf),keep,.86);vl=nl;
  c.vx=vf*sn-vl*cs;c.vz=vf*cs+vl*sn;c.th=wrapA(c.th+c.yaw*dt);c.v=vf;
  c.x+=c.vx*dt;c.z+=c.vz*dt;c.crash=Math.max(0,c.crash-dt);
  // walls, trees, posts
  for(const q of[1.2,-1.2]){const s=Math.sin(c.th)*q,k=Math.cos(c.th)*q;collide(c.x+s,c.z+k,.95,(nx,nz,d)=>{c.x+=nx*d;c.z+=nz*d;const vn=c.vx*nx+c.vz*nz;if(vn<0){c.vx-=nx*vn*1.35;c.vz-=nz*vn*1.35;if(vn<-3)bump(-vn);c.vx*=.985;c.vz*=.985;c.yaw+=clamp((k*nx-s*nz)*.25*-vn*.12,-1.5,1.5);}});}
  // other cars: two circles each
  for(const o of others){ if(o.solid===false||Math.abs(o.x-c.x)>6||Math.abs(o.z-c.z)>6)continue;
    for(const a of[1.15,-1.15])for(const b of[1.15,-1.15]){const dx=c.x+Math.sin(c.th)*a-o.x-Math.sin(o.th)*b,dz=c.z+Math.cos(c.th)*a-o.z-Math.cos(o.th)*b,d=Math.hypot(dx,dz);if(d<1.9&&d>.01){const nx=dx/d,nz=dz/d,m=1.9-d;c.x+=nx*m*.7;c.z+=nz*m*.7;
      const ovx=Math.sin(o.th)*o.v,ovz=Math.cos(o.th)*o.v,vn=(c.vx-ovx)*nx+(c.vz-ovz)*nz;if(vn<0){const soft=G.race&&G.race.D.yield?.35:.75;c.vx-=nx*vn*soft;c.vz-=nz*vn*soft;o.v=Math.max(0,o.v+(nx*Math.sin(o.th)+nz*Math.cos(o.th))*vn*.5);if(o.push!==undefined)o.push+=(-nx*-Math.cos(o.th)-nz*Math.sin(o.th))*Math.min(4,-vn)*.35;if(vn<-3)bump(-vn);}}}}
  for(const k of cones){if(k.v)continue;if(Math.hypot(k.x-c.x,k.z-c.z)<1.7&&sp0>2){k.v=[c.vx*.9+(Math.random()-.5)*4,3+sp0*.16,c.vz*.9+(Math.random()-.5)*4];k.t=0;audio.beep(180,.08,'square',.12);}}
  if(height(c.x,c.z)<SEA+.35){toast('Splash! Back to the road.');resetCar();return;}
  // drift score fills nitro
  const sliding=c.slip>.2&&sp0>9;
  if(sliding&&(c.drift||c.slip>.35)){const pt=sp0*c.slip*dt*13;c.score+=pt;c.scoreT=1.1;c.nitro=Math.min(1,c.nitro+pt*.00042*ST.nitro);}
  else if(c.score>0){c.scoreT-=dt;if(c.scoreT<=0||c.crash>.2){if(c.score>save.bestDrift&&c.score>300){save.bestDrift=Math.round(c.score);persist();toast('New best drift: '+fmt(c.score));}c.score=0;}}
  c.sliding=sliding;c.smoke=(c.smoke||0)+dt;
  skid(c,(sliding||(inp.hand&&sp0>6))&&c.road);
  if((sliding||(inp.gas&&sp0<6&&sp0>.5&&c.road))&&c.smoke>.028){c.smoke=0;const q=Math.random()<.5?.75:-.75;puff(c.x-Math.sin(c.th)*1.3+Math.cos(c.th)*q,c.y+.25,c.z-Math.cos(c.th)*1.3-Math.sin(c.th)*q,c.vx*.25,c.vz*.25,c.road?'#f4f1ea':'#c9b27c',c.slip>.4?1.4:1);}
  c.wheel=clamp(c.drift?c.steer*.25-Math.sign(vl)*-.0-Math.atan2(vl,Math.max(5,vf))*.0:c.steer*.5,-.6,.6);
}
function bump(v){if(P.crash>0)return;P.crash=.3;G.shake=Math.min(.6,v*.03);audio.thud(v*.06);if(v>9&&P.score>0){P.score=0;toast('Drift lost');}}
function resetCar(){ if(!G.inCar)return;let p;
  if(G.race)p=roadPoint(G.race.R,G.race.ps);
  else{let b=1e9;for(const R of ROADS)for(let i=0;i<R.N;i+=2){const d=(R.x[i]-P.x)**2+(R.z[i]-P.z)**2;if(d<b){b=d;p={x:R.x[i],z:R.z[i],h:headingAt(R,i)};}}if(Math.abs(wrapA(p.h-P.th))>Math.PI/2)p.h+=Math.PI;}
  warp(p.x,p.z,p.h);}
function warp(x,z,h){Object.assign(P,{x,z,th:wrapA(h),vx:0,vz:0,v:0,yaw:0,drift:false,slip:0,score:0,sk:null});placeCar(carMesh,P,0);cam.yaw=P.th;cam.orbit=0;snapCam=true;}

// ---------- on foot ----------
function getOut(){ if(G.race||Math.abs(P.v)>7){toast(G.race?'Finish the race first':'Slow down to get out');return;}
  P.vx=P.vz=P.v=P.yaw=0;P.drift=false;P.score=0;G.inCar=false;let sx=P.x+Math.cos(P.th)*1.9,sz=P.z-Math.sin(P.th)*1.9;if(blocked(sx,sz,.4)){sx=P.x-Math.cos(P.th)*1.9;sz=P.z+Math.sin(P.th)*1.9;if(blocked(sx,sz,.4))({x:sx,z:sz}=freeSpot(P.x+3,P.z,.5));}
  Object.assign(H,{x:sx,z:sz,th:P.th,vy:0,y:height(sx,sz)+.1,ground:true,sp:0});human.visible=true;cam.yaw=P.th+cam.orbit;cam.orbit=0;cam.pitch=.3;audio.beep(220,.07,'square',.15);uiFoot();placeCar(carMesh,P,0);}
function getIn(){G.inCar=true;human.visible=false;cam.orbit=0;cam.pitch=.16;audio.beep(330,.07,'square',.15);uiFoot();}
function jump(){if(lifeOnFoot()&&H.ground){H.vy=5.4;H.ground=false;}}
function walkStep(dt,inp){
  const mag=Math.min(1,Math.hypot(inp.fwd,inp.steer)),run=inp.nitro?8.5:4.2;H.sp+=(mag*run-H.sp)*Math.min(1,dt*10);
  if(mag>.1){const want=cam.yaw+Math.atan2(inp.steer,inp.fwd);H.th=wrapA(H.th+wrapA(want-H.th)*Math.min(1,dt*12));if(cam.idle>.6)cam.yaw+=inp.steer*dt*1.1;}
  let nx=H.x+Math.sin(H.th)*H.sp*dt,nz=H.z+Math.cos(H.th)*H.sp*dt;
  const push=()=>collide(nx,nz,.38,(a,b,d)=>{nx+=a*d;nz+=b*d;});push();push();
  for(const o of[P,...others]){if(o.solid===false)continue;for(const q of[1.2,0,-1.2]){const dx=nx-o.x-Math.sin(o.th)*q,dz=nz-o.z-Math.cos(o.th)*q,d=Math.hypot(dx,dz);if(d<1.35&&d>.01){nx+=dx/d*(1.35-d);nz+=dz/d*(1.35-d);}}}
  if(height(nx,nz)>SEA-.5){H.x=nx;H.z=nz;}
  const gy=height(H.x,H.z)+(onTarmac(H.x,H.z)?.1:.05);H.vy-=15*dt;H.y+=H.vy*dt;if(H.y<=gy){H.y=gy;H.vy=0;H.ground=true;}else if(H.vy<=0&&H.y-gy<.15&&H.ground)H.y=gy;
  H.ph+=dt*(3+H.sp*1.55);human.position.set(H.x,H.y,H.z);human.rotation.y=H.th;if(H.ground)human.pose(H.ph,Math.min(1.05,H.sp*.17));else human.pose(1.2,.9);
  for(const c of cans)if(c.g.visible&&Math.hypot(c.x-H.x,c.z-H.z)<1.7){c.g.visible=false;save.cans.push(c.i);persist();audio.tune([660,880,1100]);toast(`Spray can ${save.cans.length} of ${CANS.length}: ${RARE_PAINTS[c.i].name} paint unlocked`);}
}

// ---------- races ----------
// prize: Drift Bucks for first place. ease: how much slower bots drive. wait: how far they back off when you fall behind. chase: how hard they push when you lead.
const DIFF={easy:{name:'Easy',prize:1000,ease:.42,wait:.6,chase:-.08,yield:true},medium:{name:'Medium',prize:2000,ease:.2,wait:.3,chase:0,yield:true},hard:{name:'Hard',prize:3000,ease:.08,wait:.1,chase:.06}};
const BOTS=['Moss','Juno','Tully','Pike','Wren','Dash','Oslo','Kit','Bram','Sable'];
// Fastest sensible speed at each metre of the circuit: corner limit, then braking and acceleration passes.
function speedPlan(R,top,acc,lat){const v=new Float32Array(R.N);for(let i=0;i<R.N;i++){let k=0;for(let j=-3;j<4;j++)k+=Math.abs(R.k[R.at(i+j)])/7;v[i]=Math.min(top,Math.sqrt(lat/Math.max(k,.0004)));}
  for(let q=0;q<2;q++){for(let i=R.N-1;i>=0;i--){const n=v[R.at(i+1)];v[i]=Math.min(v[i],Math.sqrt(n*n+2*17*R.ds));}for(let i=0;i<R.N;i++){const n=v[R.at(i-1)];v[i]=Math.min(v[i],Math.sqrt(n*n+2*acc*.8*(1-(n/(top*1.02))**2+.02)*R.ds));}}return v;}
const grid=i=>[-9-Math.floor(i/2)*9-(i%2)*4,i%2?3:-3];
function startRace(R){
  endRace();const car=carById(save.cur),tier=CARS.indexOf(car),r=rng(Date.now()&0xffff),names=[...BOTS].sort(()=>r()-.5);
  // rivals are matched to the car you brought, before upgrades, so upgrades are a real edge
  const D=DIFF[save.diff],ease=D.ease+Math.min(.12,.04*save.losses); // each loss in a row makes the next grid a little kinder
  const plan=speedPlan(R,car.top*.965,car.acc,17.5*car.grip), race=G.race={R,plan,D,bots:[],t:-3.6,s:0,ps:0,beep:4,L:R.len*R.laps,wrong:0};
  for(let i=0;i<5;i++){const cb=CARS[clamp(tier+Math.floor(r()*3)-1,0,CARS.length-1)],m=buildCar(cb,randLook(cb,r));scene.add(m);const[s,off]=grid(i);
    const b={mesh:m,name:names[i],s,off,base:off,push:0,v:0,skill:[.985,.965,.945,.925,.9][i]-ease+(r()-.5)*.015,x:0,z:0,th:0,solid:true,react:.15+r()*.4,wob:r()*9};race.bots.push(b);others.push(b);botPlace(b,0);}
  setEnv();const[s,off]=grid(5),p=roadPoint(R,s,off);if(!G.inCar)getIn();warp(p.x,p.z,p.h);race.s=s;race.idx=Math.round(s/R.ds);P.nitro=.5;chev.visible=true;PLACES.forEach(q=>q.mesh.visible=false);closeScreen();
}
function botPlace(b,dt){const R=G.race.R,p=roadPoint(R,b.s,b.off),k=R.k[p.i];b.x=p.x;b.z=p.z;const ang=clamp(k*b.v*1.1,-.55,.55)*smooth(12,20,b.v);b.da=(b.da||0)+(ang-(b.da||0))*Math.min(1,dt*4);b.th=p.h+b.da;b.wheel=clamp(k*4-b.da*.7,-.5,.5);placeCar(b.mesh,b,dt);b.mesh.body.rotation.z=clamp(k*b.v*.06,-.06,.06);}
function raceStep(dt){ const r=G.race,R=r.R;const before=r.t;r.t+=dt;
  if(r.t<0){const n=Math.ceil(r.t);const c=-n+1<=3?Math.ceil(-r.t):0;if(c<r.beep&&c<=3&&c>0){r.beep=c;big(c);audio.beep(440,.2);}}
  if(before<0&&r.t>=0){big('Go!',900);audio.beep(880,.5);}
  if(r.t<0)return;
  // player progress: only counts when moving along the circuit, so corners can't be cut
  let bi=r.idx,bd=1e9;for(let d=-8;d<=10;d++){const a=R.at(r.idx+d),q=Math.hypot(R.x[a]-P.x,R.z[a]-P.z);if(q<bd){bd=q;bi=r.idx+d;}}
  r.off=bd;if(bd<HALF+13){const a=R.at(bi);r.wrong=(P.vx*R.tx[a]+P.vz*R.tz[a])<-4?r.wrong+dt:0;r.idx=bi;r.s=bi*R.ds;r.ps=r.s;r.lost=0;}else{r.lost=(r.lost||0)+dt;if(r.lost>3){r.lost=0;resetCar();toast('Back on track');}}
  if(r.lost>1.2&&G.t%2<dt*1.5)toast('Off the circuit. Use Back to track.');else if(r.wrong>1&&G.t%2<dt*1.5)toast('Wrong way! Follow the arrows.');
  for(const b of r.bots){ if(r.t<b.react)continue;const i=R.at(Math.floor(b.s/R.ds)),gap=r.s-b.s,rub=1+(gap<0?Math.max(gap/160,-r.D.wait):Math.min(1,gap/40)*r.D.chase),want=r.plan[i]*b.skill*rub;
    b.v+=clamp(want-b.v,-19*dt,carById(save.cur).acc*1.02*dt*Math.max(.12,1-(b.v/(carById(save.cur).top*1.05))**2));
    let to=b.base*.55+Math.sin(b.s/70+b.wob)*1.4-clamp(R.k[R.at(i+8)]*70,-2.5,2.5);
    for(const o of[...r.bots,null]){if(o===b)continue;const os=o?o.s:r.s,oo=o?o.off:(P.x-R.x[i])*-R.tz[i]+(P.z-R.z[i])*R.tx[i],ds=os-b.s;if(ds>-3&&ds<11&&Math.abs(oo-b.off)<2.5){to=b.off+(b.off>=oo?3:-3);if(ds>0&&ds<6)b.v=Math.min(b.v,Math.max(4,(o?o.v:Math.max(0,P.v))+1));}}
    if(r.D.yield&&gap<0&&gap>-22){const po=(P.x-R.x[i])*-R.tz[i]+(P.z-R.z[i])*R.tx[i];to=po>0?-4.6:4.6;} // pull over and let the player by
    b.push*=Math.exp(-3*dt);b.off=clamp(b.off+clamp((to-b.off)*1.2,-4,4)*dt+b.push*dt,-HALF+1.3,HALF-1.3);b.s+=b.v*dt;if(b.s>=r.L&&!b.fin)b.fin=r.t;botPlace(b,dt);
    const lat=Math.abs(R.k[i])*b.v*b.v;if(lat>9&&Math.random()<dt*16)puff(b.x-Math.sin(b.th)*1.3,b.mesh.position.y+.25,b.z-Math.cos(b.th)*1.3,0,0);skid(b,Math.abs(b.da)>.22&&b.v>10); }
  r.pos=1+r.bots.filter(b=>b.s>r.s||b.fin).length;
  if(r.s>=r.L)finishRace();
}
function finishRace(){const r=G.race,win=r.pos===1,time=r.t;save.races++;if(win){save.wins++;save.losses=0;save.bucks+=r.D.prize;}else save.losses++;
  const old=save.best[r.R.id],rec=!old||time<old;if(rec)save.best[r.R.id]=+time.toFixed(2);persist();
  const list=[...r.bots].sort((a,b)=>(a.fin||1e6-a.s)-(b.fin||1e6-b.s)).map(b=>({n:b.name}));list.splice(r.pos-1,0,{n:'You',me:1});
  audio.tune(win?[523,659,784,1047]:[440,392,330]);G.mode='results';clearKeys();
  screen(`<div class="shade"><div class="card"><h2>${win?'You won':'You finished '+ord(r.pos)}</h2>${win?`<p class="win"><i class="coin"></i>+${fmt(r.D.prize)} Drift Bucks</p>`:'<p>Only first place pays. Drift through corners to fill your nitro, then use it on the straights.</p>'}
    <ol>${list.map((x,i)=>`<li class="${x.me?'me':''}"><b>${i+1}</b>${esc(x.n)}</li>`).join('')}</ol>
    <p style="margin-top:12px">Your time ${time2(time)}${rec?', a personal best':`. Personal best ${time2(old)}`}</p>
    <div class="row"><button class="go" data-act="again">Race again</button><button data-act="toGarage">Go to garage</button><button data-act="leave">Free roam</button></div></div></div>`);
  tutEvent('race');}
function endRace(){const r=G.race;if(!r)return;r.bots.forEach(b=>{b.mesh.dispose();others.splice(others.indexOf(b),1);});G.race=null;chev.visible=false;PLACES.forEach(q=>q.mesh.visible=true);}
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th'), time2=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
let bigT=0;function big(s,ms=800){$('big').textContent=s;clearTimeout(bigT);bigT=setTimeout(()=>$('big').textContent='',ms);}
let toastT=0;function toast(s){const e=$('toast');e.textContent=s;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3000);}

// ---------- tutorial ----------
const isT=()=>!$('touch').hidden, K=(k,t)=>isT()?`<b>${t}</b>`:k.split(' ').map(x=>`<kbd>${x}</kbd>`).join('');
const TUT=[
  {h:'Hit the gas',t:()=>`Hold ${K('W','Gas')} to drive. ${K('S','Brake')} brakes, then reverses.`,p:s=>s.dist/45},
  {h:'Steer around the cones',t:()=>`Turn with ${isT()?'the <b>stick</b>':K('A D')}. Knocking cones over is fine.`,p:s=>s.turn/2.2},
  {h:'Now drift',t:()=>`At speed, turn and hold ${K('Space','Drift')} while staying on the gas. Steer the other way to straighten up.`,p:s=>s.drift/700},
  {h:'Use your nitro',t:()=>`Drifting fills the nitro bar. Hold ${K('Shift','Nitro')} to boost.`,p:s=>s.nos/.7},
  {h:'Get out and walk',t:()=>`Stop the car, then press ${K('F','Get out')}.`,p:()=>G.inCar?0:1},
  {h:'Explore on foot',t:()=>`Walk with ${isT()?'the <b>stick</b>':K('W A S D')}, run with ${K('Shift','Run')}, jump with ${K('Space','Jump')}. Drag to look around. Glowing spray cans around the island unlock rare paint.`,p:s=>s.walk/18},
  {h:'Back in the car',t:()=>`Stand next to your car and press ${K('F','Get in')}.`,p:()=>G.inCar?1:0},
  {h:'Visit the garage',t:()=>`Follow the pink beam to the garage and press ${K('E','Open garage')}. In a hurry? Open the ${K('M','Map')} and travel there.`,p:()=>G.mode==='garage'?1:0,on:()=>setWay(GARAGE)},
  {h:'Enter a race',t:()=>`Drive to the pink beam and press ${K('E','Race')}. First place pays <b>1,000 to 3,000 Drift Bucks</b>, and harder bots pay more.`,p:s=>s.race?1:0,on:()=>setWay(PLACES.find(p=>p.id==='race-town'))},
];
let ts={};
function setTut(i){ts={dist:0,turn:0,drift:0,nos:0,walk:0,race:0};G.tut=i;const s=TUT[i];$('tut').hidden=!s;if(!s){G.tut=-1;return;}$('tutStep').textContent=`Lesson ${i+1} of ${TUT.length}`;$('tutHead').textContent=s.h;$('tutText').innerHTML=s.t();$('tutBar').style.width='0';s.on&&s.on();if(i===3)P.nitro=1;}
function tutEvent(e){if(G.tut>=0)ts[e]=1;}
function tutTick(dt){if(G.tut<0)return;const v=Math.abs(P.v);if(G.inCar){ts.dist+=v*dt;ts.turn+=v>4?Math.abs(P.yaw)*dt:0;if(P.boost)ts.nos+=dt;if(P.sliding)ts.drift+=v*P.slip*dt*15;}else ts.walk+=H.sp*dt;
  const p=clamp(TUT[G.tut].p(ts),0,1);$('tutBar').style.width=p*100+'%';if(p>=1){const last=G.tut===TUT.length-1;audio.tune([660,880]);if(last){endTut();toast('Tutorial done. The island is yours.');}else setTut(G.tut+1);}}
function endTut(){save.tut=true;persist();setTut(-1);}
function beginTut(){endRace();if(G.shift)endShift(false);if(G.fly)endFly();endRide();if(!G.inCar)getIn();closeScreen();const r=.2;warp(PAD.x+22,PAD.z-22,Math.PI*1.75-r);P.nitro=0;cones.forEach(c=>c.reset());setTut(0);}
function setWay(p){G.way=p;beacon.visible=!!p;if(p)beacon.position.set(p.x,height(p.x,p.z)+58,p.z);}

// ---------- prompts ----------
let prompts=[],promptKey='';
function tickPrompts(){let l=lifePrompts();if(l);else if(l=[],!G.race){const q=G.inCar?P:H;
    if(!G.shift)for(const p of PLACES)if(Math.hypot(p.x-q.x,p.z-q.z)<p.r+(G.inCar?1:0)&&(!G.inCar||Math.abs(P.v)<22))l.push(lifePrompt(p)||(p.type==='garage'?{key:'E',label:'Open garage',fn:openGarage}:p.type==='house'?{key:'E',label:'Go inside',fn:openHouse}:{key:'E',label:'Race: '+p.name,fn:()=>openRace(p.R)}));
    if(G.inCar){if(Math.abs(P.v)<7)l.push({key:'F',label:'Get out',fn:getOut});}else if(Math.hypot(P.x-H.x,P.z-H.z)<4)l.push({key:'F',label:'Get in',fn:getIn});
  }else if((G.race.lost||0)>1)l.push({key:'R',label:'Back to track',fn:resetCar});
  prompts=l;const k=l.map(p=>p.key+p.label).join('|')+isT();if(k!==promptKey){promptKey=k;$('prompts').innerHTML=l.map((p,i)=>`<button data-prompt="${i}">${isT()?'':`<kbd>${p.key}</kbd>`}${esc(p.label)}</button>`).join('');}}

// ---------- screens ----------
function screen(html){$('screen').innerHTML=html;$('hud').hidden=['title','garage','house'].includes(G.mode)||!!html&&G.mode!=='results';}
function closeScreen(){ if(G.mode==='garage')leaveGarage();if(G.mode==='house')leaveHouse();G.mode='play';clearKeys();screen('');}
function openTitle(){G.mode='title';screen(`<div class="title"><div><h1>Drift<br>Town</h1><p>Race bots for Drift Bucks, build your dream car, and explore the island on wheels or on foot.</p></div><div class="row">${isNew()?'<button class="go" data-act="tutorial">Start with the tutorial</button><button data-act="play">Skip to free roam</button>':'<button class="go" data-act="play">Continue</button><button data-act="tutorial">Replay tutorial</button>'}</div></div>`);}
function openPause(){G.mode='pause';clearKeys();screen(`<div class="shade"><div class="card menu"><h2>Paused</h2><p><b>${dayName()}, week ${weekNo()}.</b> ${save.worked.length?`${save.worked.length} of ${FULL} shifts worked, paycheck ${fmt(save.earned)}.`:'No shifts worked this week.'} ${save.wins} ${save.wins===1?'win':'wins'} from ${save.races} ${save.races===1?'race':'races'}. Best drift ${fmt(save.bestDrift)}. Spray cans ${save.cans.length} of ${CANS.length}.</p>
  <div class="col"><button class="go" data-act="resume">Resume</button>${G.race?'<button data-act="restart">Restart race</button><button data-act="leave">Leave race</button>':(G.shift?'<button data-act="endShift">End shift early</button>':'')+'<button data-act="map">Map and fast travel</button><button data-act="tutorial">Replay tutorial</button>'}
  <button data-act="night">Skip to ${world.dark>.5?'day':'night'}</button><button data-act="fast">Graphics: ${save.fast?'fastest':'automatic'}</button><button data-act="mute">Sound: ${save.muted?'off':'on'}</button><button data-act="code">Enter a code</button></div>
  <div class="keys">${[['W A S D','Drive or walk'],['Space','Drift, or jump on foot'],['Shift','Nitro, or run on foot'],['F','Get in or out'],['E','Garage, races, jobs'],['R','Reset the car'],['M','Map'],['C','Driver view'],['N','Day or night']].map(([k,t])=>`<kbd>${k}</kbd><span>${t}</span>`).join('')}</div></div></div>`);}
function openRace(R){G.mode='prompt';clearKeys();P.vx=P.vz=P.v=0;const c=carById(save.cur);screen(`<div class="shade"><div class="card"><h2>${R.name}</h2><p>${R.desc}</p><div class="facts"><div><span>Distance</span><b>${(R.len*R.laps/1000).toFixed(1)} km</b></div><div><span>Laps</span><b>${R.laps}</b></div><div><span>Rivals</span><b>5 bots</b></div><div><span>Your best</span><b>${save.best[R.id]?time2(save.best[R.id]):'None yet'}</b></div></div>
  <p class="win" style="margin-top:18px"><i class="coin"></i>${fmt(DIFF[save.diff].prize)} for first place</p><p>You're driving the ${c.name}. Rivals are matched to your car.</p><h3 style="margin:16px 0 8px">Bot difficulty</h3><div class="opts">${Object.entries(DIFF).map(([k,d])=>`<button class="${save.diff===k?'sel':''}" aria-pressed="${save.diff===k}" data-act="diff" data-v="${k}" data-id="${R.id}">${d.name}<small>${price(d.prize)}</small></button>`).join('')}</div><div class="row"><button class="go" data-act="race" data-id="${R.id}">Start race</button><button data-act="resume">Not now</button></div></div></div>`);}
const mark=p=>p.type==='race'?PLACES.filter(q=>q.type==='race').indexOf(p)+1:{garage:'G',house:'H',air:'A',ferris:'F'}[p.type]||(p.job==='taxi'?'T':'P');
const about=p=>({garage:'Buy cars, upgrade and customise.',house:'Sleep, or change your clothes.',ferris:'Ride it for a view over the town.',air:p.isle?'Fly home from here.':'Buy an airplane and fly to Volcano Island.'})[p.type]||(p.job?`${JOBS[p.job].name}, ${fmt(JOBS[p.job].week)} a week.`:p.R.desc);
function openMap(isle){ if(G.race){toast('No map during a race. Follow the arrows.');return;}G.mode='map';clearKeys();const q=G.inCar?P:H;if(typeof isle!=='boolean')isle=onIsle(q.x);const ox=isle?ISLE.x:0,oz=isle?ISLE.z:0,at=(x,z)=>`left:${(x-ox+MAP/2)/MAP*100}%;top:${(z-oz+MAP/2)/MAP*100}%`,list=PLACES.filter(p=>!!p.isle===isle),far=isle&&!save.flown;
  screen(`<div class="shade"><div class="card mapcard"><div class="mapbox"><span id="mapHere"></span>${list.map(p=>`<button class="pin ${p.type}" style="${at(p.x,p.z)}" data-act="travel" data-id="${p.id}" aria-label="Travel to ${p.name}">${mark(p)}</button>`).join('')}${onIsle(q.x)===isle?`<i class="pin you" style="${at(q.x,q.z)}" title="You"></i>`:''}</div>
  <div class="places"><h2>${isle?'Volcano Island':'Island map'}</h2><button data-act="isleMap" data-id="${isle?'home':'isle'}">Show ${isle?'DriftTown':'Volcano Island'}</button>${far?'<p>Fly here once in your airplane to unlock fast travel.</p>':''}${list.map(p=>`<div><div><h3>${mark(p)}. ${p.name}</h3><p>${about(p)}</p></div><div class="row"><button data-act="travel" data-id="${p.id}" ${far?'aria-disabled="true"':''}>Travel</button><button data-act="way" data-id="${p.id}">${G.way===p?'Clear pin':'Set pin'}</button></div></div>`).join('')}<div class="row"><button class="go" data-act="resume">Close map</button></div></div></div></div>`);
  $('mapHere').replaceWith(isle?islePic:mapPic);}
function travel(p){if(p.isle&&!save.flown)return;const stop=G.shift?'Finish your shift first, or end it from the menu':G.fly?'Land first, then you can travel':'';if(stop){closeScreen();toast(stop);return;}endRide();if(!G.inCar)getIn();closeScreen();const t=p.type==='garage'?{x:p.x,z:p.z,h:p.road.h}:p.type==='house'||p.type==='job'?p.road:p;warp(t.x,t.z,t.h);if(G.way===p)setWay(null);}
function toggleNight(){const paid=setClock(world.dark>.5?9:21);applyTime(true);persist();if(paid)toast(paid);}
// A full day lasts about 13 minutes: 40 seconds for each hour of daylight, 25 for each hour of night.
const clock=t=>{const m=Math.floor(t*60+1e-6)%1440;return`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`;};
let envT=0;
function applyTime(now,dt=0){world.setTime(G.time);envT-=dt;if(now||envT<=0){envT=.5;scene.environment=world.dark>.5?nightEnv:dayEnv;setEnv();}}
function passTime(dt){G.time+=dt/(G.time>=6&&G.time<18?40:25);if(G.time>=24){G.time-=24;toast(nextDay()||`It's ${dayName()}`);}applyTime(false,dt);}

// ---------- garage ----------
const GR={tab:'cars',sel:null,mesh:null};
function openGarage(){tutTickGarage();G.mode='garage';clearKeys();P.vx=P.vz=P.v=0;if(G.way===GARAGE)setWay(null);GR.tab='cars';GR.sel=save.cur;drawGarage(true);}
function tutTickGarage(){if(G.tut===7){setTut(8);audio.tune([660,880]);}}
function leaveGarage(){if(GR.mesh){GR.mesh.dispose();GR.mesh=null;}refreshCar();camera.clearViewOffset();}
function showCar(){if(GR.mesh)GR.mesh.dispose();const c=carById(GR.sel),o=save.cars[GR.sel];GR.mesh=buildCar(c,o?o.look:defaultLook(c),true);GR.mesh.traverse(m=>{if(m.material&&m.material.isMeshStandardMaterial)m.material.envMapIntensity=.9;});turntable.add(GR.mesh);}
const price=n=>n?`<i class="coin"></i>${fmt(n)}`:'Free';
function drawGarage(mesh){ if(mesh)showCar();const top=document.querySelector('#garage .list'),scroll=top&&GR.last===GR.tab?top.scrollTop:0;GR.last=GR.tab;
  const c=carById(GR.sel),own=save.cars[GR.sel],s=statsOf(c,own&&own.up),look=own&&own.look;let list='',foot='';
  if(GR.tab==='cars'){list=CARS.map(k=>`<button class="car ${k.id===GR.sel?'sel':''}" data-act="pick" data-id="${k.id}"><b>${k.name}</b><b class="r">${k.hp} hp</b><span>${k.blurb}</span><span class="r">${k.id===save.cur?'Driving':save.cars[k.id]?'Owned':price(k.price)}</span></button>`).join('');
    foot=own?(c.id===save.cur?'<button class="go" data-act="resume">Drive out</button>':`<button class="go" data-act="use">Switch to ${c.name}</button>`):save.bucks>=c.price?`<button class="go" data-act="buy">Buy ${c.name} for ${fmt(c.price)}</button>`:`<button aria-disabled="true" data-act="poor" data-n="${c.price-save.bucks}">Win ${fmt(c.price-save.bucks)} more to buy</button>`;}
  else if(!own){list=`<p>You don't own the ${c.name} yet. Buy it first, then come back here.</p>`;foot='<button data-act="tab" data-id="cars">Back to cars</button>';}
  else if(GR.tab==='upgrades'){list=UPGRADES.map(u=>{const l=own.up[u.id]||0,p=UP_COST[l];return`<div class="up"><div><h3>${u.name}</h3><p>${u.desc}</p><div class="pips">${[0,1,2].map(i=>`<i class="${i<l?'on':''}"></i>`).join('')}</div></div>${l>2?'<b>Maxed</b>':`<button data-act="up" data-id="${u.id}" ${save.bucks<p?'aria-disabled="true"':''}>${price(p)}</button>`}</div>`;}).join('');foot='<button class="go" data-act="resume">Drive out</button>';}
  else{const sw=(k,v,sel,label,cls='',extra='')=>`<button class="${cls} ${sel?'sel':''}" style="background-color:${v}" data-act="paint" data-k="${k}" data-v="${v}" ${extra} aria-label="${label}" title="${label}"></button>`;
    list=`<h3>Paint</h3><div class="sw">${PAINTS.map(p=>sw('paint',p.hex,look.paint===p.hex&&!look.metal,p.name)).join('')}</div>
     <h3>Rare paint, ${save.cans.length} of ${CANS.length} found on foot</h3><div class="sw">${RARE_PAINTS.map((p,i)=>{const has=save.cans.includes(i);return sw('paint',p.hex,look.paint===p.hex&&look.metal,has?p.name:'Locked: find its spray can','rare'+(has?'':' lock'),`data-metal="${has?1:'x'}"`);}).join('')}</div>`
     +Object.entries(PARTS).map(([k,g])=>`<h3>${g.name}</h3><div class="opts">${g.opts.map(([id,n,p])=>`<button class="${look[k]===id?'sel':''}" data-act="part" data-k="${k}" data-v="${id}">${n}<small>${look[k]===id?'Fitted':!p||save.parts[k+':'+id]?'Owned':price(p)}</small></button>`).join('')}</div>${k==='rims'?`<h3>Wheel colour</h3><div class="sw">${RIM_COLORS.map(h=>sw('rimColor',h,look.rimColor===h,'Wheel colour')).join('')}</div>`:''}${k==='spoiler'?`<h3>Accent colour for spoiler and stripes</h3><div class="sw">${ACCENTS.map(h=>sw('accent',h,look.accent===h,'Accent colour')).join('')}</div>`:''}`).join('');foot='<button class="go" data-act="resume">Drive out</button>';}
  const bar=(n,v)=>`<div class="stat"><span>${n}</span><div><i style="width:${clamp(v,0,1)*100}%"></i></div></div>`;
  screen(`<div id="gname"><h2>${c.name}</h2><p><b>${fmt(s.hp)} hp</b></p></div><section id="garage"><header><div class="top"><div class="plate"><i class="coin"></i>${fmt(save.bucks)}</div><button data-act="resume">Leave</button></div>
   <div style="margin-top:12px">${bar('Top speed',(s.top-32)/69)}${bar('Acceleration',(s.acc-4.5)/19)}${bar('Grip',(s.grip-.7)/.85)}${bar('Nitro',(s.nitro-.2)/1.8)}</div>
   <div class="tabs" role="tablist">${[['cars','Cars'],['upgrades','Upgrades'],['style','Style']].map(([i,n])=>`<button role="tab" aria-selected="${GR.tab===i}" data-act="tab" data-id="${i}">${n}</button>`).join('')}</div></header><div class="list">${list}</div><footer>${foot}</footer><div id="gtoast"></div></section>`);
  document.querySelector('#garage .list').scrollTop=scroll;}
function pay(n){if(save.bucks<n){noMoney(n-save.bucks);return false;}save.bucks-=n;audio.tune([880,1175]);return true;}
function noMoney(n){const f=document.querySelector('#garage footer');audio.beep(160,.2,'square',.15);if(f)f.innerHTML=`<button aria-disabled="true">You need ${fmt(n)} more Drift Bucks</button>`;}

const ACT={...ROOM_ACT,...LIFE_ACT,
  play(){if(!save.tut&&isNew()){save.tut=true;persist();}closeScreen();}, resume:closeScreen, pause:openPause, map(){if(G.mode==='pause'||G.mode==='play')openMap();}, tutorial:beginTut, skipTut(){endTut();setWay(null);toast('Tutorial skipped. Replay it any time from the menu.');},
  fast(){save.fast=!save.fast;persist();setLevel(save.fast?4:1);openPause();},
  night(){toggleNight();openPause();}, mute(){save.muted=!save.muted;persist();if(audio.master)audio.master.gain.value=save.muted?0:.5;openPause();},
  view(){if(!G.inCar){toast('Get in the car first');return;}save.view=save.view==='driver'?'chase':'driver';persist();cam.orbit=0;cam.pitch=.16;snapCam=true;toast(save.view==='driver'?'Driver view':'Outside view');},
  code(){screen(`<div class="shade"><div class="card menu"><h2>Enter a code</h2><p id="codeMsg" aria-live="polite">Type your code, then press Use code.</p><input id="code" aria-label="Code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"><div class="row"><button class="go" data-act="useCode">Use code</button><button data-act="pause">Back</button></div></div></div>`);$('code').focus();$('code').onkeydown=e=>{if(e.key==='Enter')ACT.useCode();};},
  async useCode(){const say=t=>{const m=$('codeMsg');if(m)m.textContent=t;},t=$('code').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(!t)return say('Type your code first.');
    let id;try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));id=GIFTS[[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')];}catch(e){return say("This browser can't check codes.");}
    if(!id)return say("That code didn't work. Check each letter and try again.");const c=carById(id),had=save.cars[id];
    if(!had)save.cars[id]={up:{},look:defaultLook(c)};save.cur=id;persist();refreshCar();audio.tune([660,880,1175]);say(had?`You already own the ${c.name}. You're driving it now.`:`The ${c.name} is yours, and you're driving it now.`);},
  diff(d){save.diff=d.v;persist();openRace(roadById(d.id));},
  race(d){startRace(roadById(d.id));if(G.way&&G.way.R===G.race.R)setWay(null);}, again(){startRace(G.race.R);}, restart(){startRace(G.race.R);}, leave(){const R=G.race.R;endRace();closeScreen();const p=roadPoint(R,12,3);warp(p.x,p.z,p.h);}, toGarage(){endRace();travel(GARAGE);openGarage();},
  travel(d){travel(PLACES.find(p=>p.id===d.id));}, way(d){const p=PLACES.find(p=>p.id===d.id);setWay(G.way===p?null:p);closeScreen();},
  tab(d){GR.tab=d.id;drawGarage();}, pick(d){GR.sel=d.id;drawGarage(true);}, poor(d){noMoney(+d.n);},
  use(){save.cur=GR.sel;persist();drawGarage();},
  buy(){const c=carById(GR.sel);if(save.cars[c.id]||!pay(c.price))return;save.cars[c.id]={up:{},look:defaultLook(c)};save.cur=c.id;persist();drawGarage(true);},
  up(d){const o=save.cars[GR.sel],l=o.up[d.id]||0;if(l>2||!pay(UP_COST[l]))return;o.up[d.id]=l+1;persist();drawGarage();},
  paint(d){const o=save.cars[GR.sel].look;if(d.metal==='x'){const f=document.querySelector('#garage footer');f.innerHTML='<button aria-disabled="true">Find this spray can on foot</button>';return;}o[d.k]=d.v;if(d.k==='paint')o.metal=d.metal==='1';persist();drawGarage(true);},
  part(d){const o=save.cars[GR.sel].look,p=PARTS[d.k].opts.find(x=>x[0]===d.v)[2],id=d.k+':'+d.v;if(p&&!save.parts[id]){if(!pay(p))return;save.parts[id]=1;}o[d.k]=d.v;persist();drawGarage(true);},
};
document.addEventListener('click',e=>{const p=e.target.closest('[data-prompt]');if(p){const q=prompts[+p.dataset.prompt];p.blur();if(q&&G.mode==='play')q.fn();return;}const b=e.target.closest('[data-act]');if(!b)return;audio.start();b.blur();ACT[b.dataset.act](b.dataset);});

// ---------- frame ----------
let snapCam=true;const v3=new THREE.Vector3(),want=new THREE.Vector3(),mm=new THREE.Matrix4(),cc=new THREE.Color();
function step(dt){ G.t+=dt;const inp=readInput();
  if(G.race)raceStep(dt); if(G.mode!=='play')return;
  const hold=G.race&&G.race.t<0;
  if(G.fly)flyStep(dt,inp);else if(G.ride)rideStep(dt);else if(G.inCar)driveStep(dt,hold?{steer:inp.steer,gas:false,brake:false,hand:false,nitro:false,fwd:0}:inp);else walkStep(dt,inp);
  tickTraffic(dt);
  for(const c of cones)if(c.v){c.t+=dt;c.v[1]-=16*dt;c.x+=c.v[0]*dt;c.z+=c.v[2]*dt;c.y+=c.v[1]*dt;const g=height(c.x,c.z)+.12;if(c.y<g){c.y=g;c.v[1]*=-.35;c.v[0]*=.7;c.v[2]*=.7;}else{c.o.rotation.x+=c.v[2]*dt*.6;c.o.rotation.z-=c.v[0]*dt*.6;}c.o.position.set(c.x,c.y,c.z);if(c.t>9&&Math.hypot(P.x-c.hx,P.z-c.hz)>12)c.reset();}
  shiftStep(dt);tutTick(dt);
}
function updateCamera(dt){
  cam.idle+=dt;let tx,ty,tz,yaw,dist,h;
  if(G.mode==='title'){const a=G.t*.12+2.2;camera.position.set(P.x+Math.sin(a)*7.2,P.y+1.7,P.z+Math.cos(a)*7.2);camera.lookAt(P.x,P.y+.95,P.z);camera.fov=50;const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,w>h?-w*.2:0,w>h?0:-h*.12,w,h);snapCam=true;return;}
  if(camera.view&&camera.view.enabled)camera.clearViewOffset();
  if(lifeCamera(dt))return;
  if(G.inCar){ if(cam.idle>1.4&&Math.abs(P.v)>3){cam.orbit*=Math.exp(-3*dt);cam.pitch+=(.16-cam.pitch)*Math.min(1,dt*2);}
    if(save.view==='driver'){ // eyes at the base of the windscreen, about as high off the road as in a real car
      const b=carById(save.cur).b,v=Math.hypot(P.vx,P.vz);placeCar(carMesh,P,0);carMesh.updateMatrixWorld();camera.near=.1; // move the car first, or it runs ahead of the camera
      camera.position.copy(v3.set(0,b.belt+.32,b.cab[0]+.1).applyMatrix4(carMesh.matrixWorld));
      const a=cam.orbit+(P.drift?clamp(wrapA(Math.atan2(P.vx,P.vz)-P.th),-.5,.5)*.5:0);camera.lookAt(v3.set(Math.sin(a)*20,b.belt-.2,b.cab[0]+Math.cos(a)*20).applyMatrix4(carMesh.matrixWorld));
      if(G.shake>0){G.shake=Math.max(0,G.shake-dt*1.5);camera.position.y+=(Math.random()-.5)*G.shake*.4;}
      cam.yaw=P.th;snapCam=true;const f=70+Math.min(14,v*.2)+(P.boost?7:0);cam.fov+=(f-cam.fov)*Math.min(1,dt*4);camera.fov=cam.fov;camera.updateProjectionMatrix();return;}
    if(camera.near!==.4){camera.near=.4;camera.updateProjectionMatrix();}
    const sp=Math.hypot(P.vx,P.vz),dir=sp>4&&P.v>0?P.th+wrapA(Math.atan2(P.vx,P.vz)-P.th)*.6:P.th;cam.yaw+=wrapA(dir-cam.yaw)*(snapCam?1:Math.min(1,dt*5.5));yaw=cam.yaw+cam.orbit;dist=5.5+sp*.02;h=1.1;tx=P.x;ty=P.y+h;tz=P.z;
    cam.fov+=((66+Math.min(20,sp*.34)+(P.boost?9:0))-cam.fov)*Math.min(1,dt*4);}
  else{if(camera.near!==.4){camera.near=.4;camera.updateProjectionMatrix();}yaw=cam.yaw;dist=4.6;tx=H.x;ty=H.y+1.55;tz=H.z;cam.fov+=(60-cam.fov)*Math.min(1,dt*5);}
  // pull in if a building is in the way
  const cp=Math.cos(cam.pitch);let d=dist;for(let k=1;k<=dist;k+=.7){let hit=false;collide(tx-Math.sin(yaw)*k*cp,tz-Math.cos(yaw)*k*cp,.3,(a,b,q)=>{if(q>.25)hit=true;});if(hit&&k>1.2){d=Math.max(1.8,k-.7);break;}}
  want.set(tx-Math.sin(yaw)*d*cp,ty+Math.sin(cam.pitch)*d+.25,tz-Math.cos(yaw)*d*cp);want.y=Math.max(want.y,height(want.x,want.z)+.5);
  const e=snapCam?1:Math.min(1,dt*(G.inCar?16:14));cam.pos.x=want.x;cam.pos.z=want.z;cam.pos.y+=(want.y-cam.pos.y)*e;snapCam=false;camera.position.copy(cam.pos);
  if(G.shake>0){G.shake=Math.max(0,G.shake-dt*1.5);camera.position.x+=(Math.random()-.5)*G.shake;camera.position.y+=(Math.random()-.5)*G.shake;}
  camera.lookAt(tx,ty+.15,tz);if(Math.abs(camera.fov-cam.fov)>.05){camera.fov=cam.fov;camera.updateProjectionMatrix();}
}
const mini=$('mini').getContext('2d');
function drawMini(){const q=G.inCar?P:H,th=G.inCar?P.th:G.fly?G.fly.th:cam.yaw,S=360,zoom=G.inCar?1.5:G.fly?.55:2.4,c=mini;c.setTransform(1,0,0,1,0,0);c.fillStyle='#1b9aa6';c.fillRect(0,0,S,S);c.translate(S/2,S*.58);c.rotate(th-Math.PI);c.scale(zoom,zoom);c.translate(-q.x,-q.z);if(q.x>-1150)c.drawImage(mapPic,-MAP/2,-MAP/2);if(q.x<-550)c.drawImage(islePic,ISLE.x-MAP/2,ISLE.z-MAP/2);
  if(G.race){const R=G.race.R;c.strokeStyle='#ffc21a';c.lineWidth=5;c.beginPath();for(let i=0;i<=R.N;i+=3){const a=R.at(i);i?c.lineTo(R.x[a],R.z[a]):c.moveTo(R.x[a],R.z[a]);}c.closePath();c.stroke();}
  const dot=(x,z,r,f)=>{c.fillStyle='#fff';c.beginPath();c.arc(x,z,(r+2)/zoom*1.5,0,7);c.fill();c.fillStyle=f;c.beginPath();c.arc(x,z,r/zoom*1.5,0,7);c.fill();};
  if(G.race)G.race.bots.forEach(b=>dot(b.x,b.z,6,'#e4412f'));else{PLACES.forEach(p=>dot(p.x,p.z,8,p.type==='garage'?'#00897f':p.type==='house'||p.type==='air'?'#2f6f8f':p.type==='job'?'#e07a1f':p.type==='ferris'?'#d8488c':'#e4412f'));if(lifeOnFoot()){dot(P.x,P.z,7,'#1f7fd1');cans.forEach(k=>k.g.visible&&dot(k.x,k.z,5,'#ff3fa4'));}
    if(G.way){let dx=G.way.x-q.x,dz=G.way.z-q.z;const l=Math.hypot(dx,dz),m=95/zoom*1.5;if(l>m){dx*=m/l;dz*=m/l;}dot(q.x+dx,q.z+dz,10,'#ff3fa4');}}
  c.setTransform(1,0,0,1,S/2,S*.58);c.fillStyle='#fff';c.strokeStyle='#12292c';c.lineWidth=5;c.beginPath();c.moveTo(0,-20);c.lineTo(14,15);c.lineTo(0,7);c.lineTo(-14,15);c.closePath();c.stroke();c.fill();}
let shown=save.bucks,hudT=0;const setT=(id,t)=>{const e=$(id);if(e.textContent!==String(t))e.textContent=t;};
function drawHud(dt){shown=Math.abs(save.bucks-shown)<4?save.bucks:lerp(shown,save.bucks,Math.min(1,dt*6));setT('bucksN',fmt(shown));setT('clock',dayName().slice(0,3)+' '+clock(Math.floor(G.time*12)/12));setT('spd',Math.round((G.fly?G.fly.v:Math.hypot(P.vx,P.vz))*KMH));setT('gear',G.fly?Math.round(Math.max(0,G.fly.y-Math.max(SEA,height(G.fly.x,G.fly.z))))+' m up':P.v<-.5?'R':Math.hypot(P.vx,P.vz)<.4?'N':Math.min(5,1+Math.floor(Math.abs(P.v)/(ST.top/5))));$('nos').style.width=P.nitro*100+'%';
  const d=P.score>60&&G.inCar;$('drift').hidden=!d;if(d){setT('driftN',fmt(P.score));setT('driftL',P.score>4000?'Unreal drift':P.score>2000?'Huge drift':P.score>900?'Great drift':'Drift');}
  $('raceHud').hidden=!G.race;$('tut').hidden=!!G.race||G.tut<0;document.querySelector('#tr [data-act=map]').hidden=!!G.race;if(G.race){const r=G.race;setT('rPos',r.pos||6);setT('rLap',clamp(Math.floor(r.s/r.R.len)+1,1,r.R.laps)+'/'+r.R.laps);setT('rTime',time2(Math.max(0,r.t)));}
  const w=G.way&&!G.race;$('way').hidden=!w;if(w){const q=G.inCar?P:H,l=Math.hypot(G.way.x-q.x,G.way.z-q.z);setT('way',`${G.way.name}, ${Math.round(l)} m`);if(l<(G.way.air?200:6)&&G.tut<0&&!G.way.job)setWay(null);}
  hudT-=dt;if(hudT<=0){hudT=.033;drawMini();}tickPrompts();}
function visuals(dt){
  if(carMesh&&G.inCar){placeCar(carMesh,P,dt);const b=carMesh.body,inp=readInput();const pull=clamp((P.v-(P.pv||0))/Math.max(dt,.004),-30,18);P.pv=P.v;P.sq=lerp(P.sq||0,pull,Math.min(1,dt*9)); // body rolls, dives and squats on its springs
    const sp=(k,v,to)=>{P[v]=(P[v]||0)+((to-b.rotation[k])*120-(P[v]||0)*13)*dt;b.rotation[k]+=P[v]*dt;};sp('z','sz',clamp(P.yaw*P.v*.0024,-.06,.06));sp('x','sx',clamp(-P.sq*.0016,-.025,.045));
    b.position.y=(P.road?.0025:.012)*Math.sin(G.t*(P.road?38:27))*Math.min(1,Math.abs(P.v)/12);carMesh.tailMat.emissiveIntensity=inp.brake||inp.hand?3:.5+world.dark*.7;
    if(P.drift)carMesh.wheels.forEach(w=>{if(w.front)w.steer.rotation.y=clamp(wrapA(Math.atan2(P.vx,P.vz)-P.th)*.8,-.6,.6);});}
  const s=Math.sin(P.th),c=Math.cos(P.th),b=carById(save.cur).b;flames.forEach((f,i)=>{f.visible=P.boost&&G.inCar&&G.mode==='play';if(f.visible){const q=(i?1:-1)*b.W*.26,l=b.L/2+.25;f.position.set(P.x-s*l+c*q,P.y+.3,P.z-c*l-s*q);f.scale.setScalar(.6+Math.random()*.5);}});
  head.intensity=G.inCar?70*world.dark:0;head.position.set(P.x+s*1.5,P.y+2,P.z+c*1.5);head.target.position.set(P.x+s*24,P.y-.5,P.z+c*24);
  for(const p of smoke)if(p.t<9){p.t+=dt;const k=p.t/1.1;if(k>=1){p.t=9;p.s.visible=false;continue;}p.s.position.x+=p.vx*dt;p.s.position.z+=p.vz*dt;p.s.position.y+=dt*.9;p.s.scale.setScalar((.7+k*3)*p.k);p.s.material.opacity=.4*(1-k);}
  for(const k of cans)if(k.g.visible){k.g.rotation.y+=dt*1.6;k.g.position.y=height(k.x,k.z)+1+Math.sin(G.t*2+k.i)*.12;}
  PLACES.forEach(p=>p.mesh.scale.y=1+.15*Math.sin(G.t*2.4));
  if(G.race){const R=G.race.R,base=Math.ceil(G.race.s/12)*12;for(let i=0;i<CH;i++){const p=roadPoint(R,base+6+i*12);mm.makeRotationY(p.h);mm.setPosition(p.x,height(p.x,p.z)+.2,p.z);chev.setMatrixAt(i,mm);const o=Math.hypot(P.vx,P.vz)/Math.max(8,G.race.plan[p.i]*1.12);chev.setColorAt(i,cc.set(o>1.25?'#ff2a1a':o>1.03?'#ffb400':'#ffffff'));}chev.instanceMatrix.needsUpdate=chev.instanceColor.needsUpdate=true;}
  lifeVisuals(dt);const f=G.inCar||G.mode==='title'?P:H;world.follow(f.x,f.y,f.z);world.tick(dt,G.t);
}
function renderGarage(dt){gDrag-=dt;if(gDrag<0)gYaw+=dt*.35;turntable.rotation.y=gYaw;const w=innerWidth,h=innerHeight,el=$('garage'),r=el.getBoundingClientRect(),side=r.left>20;
  camera.fov=36;const fw=side?r.left:w,fh=side?h:r.top;const d=Math.max(7.2,8.2*Math.max(1,1.25/(fw/fh)))*(h/fh)**.9;camera.position.set(0,2.1+d*.12,d);camera.lookAt(0,.75,0);camera.setViewOffset(w,h,side?(w-fw)/2:0,side?0:(h-fh)/2-fh*.08,w,h);renderer.render(studio,camera);}
let last=0,sdt=1/60,times=[];
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000||0,dt=Math.min(.1,raw);last=now;
  // even out small timing wobbles between frames; jump straight to the truth after a real pause
  sdt=Math.abs(dt-sdt)>.012?dt:lerp(sdt,dt,.15);
  // drop resolution if the machine can't keep up
  if(G.mode==='play'&&!isTest&&raw<.25){times.push(raw);if(times.length===45){const avg=times.reduce((a,b)=>a+b)/45;times=[];if(avg>.0195&&level<LEVELS.length-1){while(level<LEVELS.length-1&&LEVELS[level+1]>=(devicePixelRatio||1))level++;setLevel(Math.min(LEVELS.length-1,level+(avg>.035?2:1)));}}}
  render(sdt);}
function render(dt){
  if(G.mode==='garage'){audio.engine(false,0);renderGarage(dt);return;}
  if(G.mode==='house'){audio.engine(false,0);applyTime(false,dt);renderHouse(dt);return;}
  if(G.mode==='play'){passTime(dt);const n=Math.max(1,Math.ceil(dt*90-.01));for(let i=0;i<n&&G.mode==='play';i++)step(dt/n);} // whole steps that always add up to exactly one frame
  else if(G.mode==='title'){G.t+=dt;tickTraffic(dt);}
  if(G.mode==='garage'||G.mode==='house')return;
  if(G.mode==='play'||G.mode==='title'){updateCamera(dt);visuals(dt);}
  if(!$('hud').hidden)drawHud(dt);
  const inp=readInput();audio.engine(G.mode==='play'&&(G.inCar||!!G.fly),G.fly?20+G.fly.v*.5:Math.abs(P.v),inp.gas,P.sliding?clamp(P.slip*1.4,0,1):0,P.boost);
  renderer.render(scene,camera);
}

// ---------- go ----------
{const g=GARAGE.road;P.x=g.x;P.z=g.z;P.th=g.h;}
bakeReflections();applyTime(true);refreshCar();initLife();uiFoot();setLevel(save.fast?4:1);openTitle();renderer.compile(scene,camera);requestAnimationFrame(frame);
