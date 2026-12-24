// Life on the island: the week, jobs and paychecks, the Ferris wheel, and flying. Loaded before game.js, which calls into it.
'use strict';

// ---------- the week ----------
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const dayName=()=>DAYS[save.day%7], weekNo=()=>Math.floor(save.day/7)+1;
// Moves on to the next day. When Sunday ends the week's paycheck arrives; returns what to tell the player, if anything.
function nextDay(){save.day++;let msg='';
  if(save.day%7===0){if(save.earned>0){msg=`Payday! Your paycheck is ${fmt(save.earned)} Drift Bucks.`;save.bucks+=save.earned;}save.earned=0;save.worked=[];}
  persist();return msg;}
function setClock(h){const msg=h<=G.time?nextDay():'';G.time=h;return msg;} // skip forward to the next time it is h o'clock

// ---------- jobs ----------
const JOBS={
  pizza:{name:'Pizza delivery',week:2000,go:'Deliver three hot pizzas to people around the island.',sign:['PIZZA','#d8402f']},
  taxi:{name:'Taxi driver',week:4000,go:'Pick up three passengers and drive each one where they want to go.',sign:['TAXI','#f0b51f']},
};
const FULL=5, STOPS=3, shiftPay=id=>JOBS[id].week/FULL; // five shifts make a full week's pay
const FOLK=['Ana','Theo','Mina','Rafi','Lulu','Omar','Greta','Kofi','Yuki','Pablo'];
let folk=null,carSign=null;
function openJob(p){const j=JOBS[p.job],done=save.worked.includes(save.day),full=save.worked.length>=FULL,today=save.day%7,first=save.day-today;G.mode='prompt';clearKeys();P.vx=P.vz=P.v=0;
  screen(`<div class="shade"><div class="card"><h2>${j.name}</h2><p>${j.go}</p><p class="win"><i class="coin"></i>${fmt(j.week)} a week</p>
  <div class="week">${DAYS.map((d,i)=>`<div class="${i===today?'now':''} ${save.worked.includes(first+i)?'on':''}"><span>${d.slice(0,3)}</span><b>${save.worked.includes(first+i)?'✓':'·'}</b></div>`).join('')}</div>
  <p>Work one shift a day. ${FULL} shifts earn the full paycheck, and each shift adds ${fmt(shiftPay(p.job))}. Payday is when Sunday ends.</p><p><b>This week: ${save.worked.length} of ${FULL} shifts, ${fmt(save.earned)} earned so far.</b></p>
  <div class="row">${full?`<button aria-disabled="true">You've worked a full week</button>`:done?`<button aria-disabled="true">Done for ${dayName()}. Come back tomorrow</button>`:`<button class="go" data-act="shift" data-id="${p.id}">Start ${dayName()}'s shift</button>`}<button data-act="resume">Not now</button></div></div></div>`);}
function startShift(p){closeScreen();if(!G.inCar)getIn();warp(p.road.x,p.road.z,p.road.h);save.job=p.job;persist();G.shift={job:p.job,n:0,riding:false,wait:0,from:p.road};putSign();nextStop();toast(p.job==='pizza'?'Three pizzas on board. Follow the pink beam.':'A passenger is waiting. Follow the pink beam.');}
function pickStop(from){const home=ROADS.filter(r=>r.race&&!onIsle(r.x[0]));let best=null;for(let k=0;k<80;k++){const R=home[Math.floor(Math.random()*home.length)],s=Math.random()*R.len,side=Math.random()<.5?1:-1,p=roadPoint(R,s,side*4.6),q=roadPoint(R,s,side*9),d=Math.hypot(p.x-from.x,p.z-from.z),n=roadNear(q.x,q.z);
    if(blocked(q.x,q.z,.7)||n&&n.d<HALF+1)continue;const o={x:p.x,z:p.z,px:q.x,pz:q.z,h:Math.atan2(p.x-q.x,p.z-q.z)};if(d>160&&d<430)return o;best=best||o;}return best;}
function folkAt(on,t){if(folk){folk.dispose();folk=null;}if(!on)return;const r=()=>Math.random(),pk=a=>a[Math.floor(r()*a.length)];folk=dress({...defaultOutfit(),shirt:pk(CLOTHES),trousers:pk(CLOTHES),skin:pk(SKINS),hair:pk(HAIRS),cut:pk(['short','long','curly'])});folk.position.set(t.px,height(t.px,t.pz)+.08,t.pz);folk.rotation.y=t.h;scene.add(folk);}
function nextStop(){const s=G.shift,taxi=s.job==='taxi';s.to=pickStop(s.to||s.from);s.wait=0;if(!taxi||!s.riding)s.who=FOLK[Math.floor(Math.random()*FOLK.length)];
  folkAt(!s.riding,s.to);s.to.name=taxi?s.riding?`Take ${s.who} here`:`Pick up ${s.who}`:`Pizza for ${s.who}`;s.to.job=true;setWay(s.to);}
function shiftStep(dt){const s=G.shift;if(!s)return;if(G.way!==s.to)setWay(s.to);const d=Math.hypot(s.to.x-P.x,s.to.z-P.z);
  if(folk)folk.pose(G.t*3,.12);
  if(!G.inCar||d>9||Math.abs(P.v)>3){s.wait=0;if(G.inCar&&d<=9&&!s.told){s.told=true;toast('Stop here');}return;}
  s.wait+=dt;if(s.wait<.5)return;s.told=false;audio.tune([660,880]);
  if(s.job==='taxi'&&!s.riding){s.riding=true;nextStop();toast(`${s.who} is in. Drive to the pink beam.`);return;}
  const who=s.who;s.riding=false;s.n++;if(s.n>=STOPS){endShift(true);return;}
  nextStop();toast(s.job==='taxi'?`${who} says thanks! ${s.n} of ${STOPS} done.`:`${who} got their pizza! ${s.n} of ${STOPS} done.`);}
function endShift(done){const s=G.shift;if(!s)return;G.shift=null;folkAt(false);setWay(null);putSign();if(!done){toast('Shift ended early. No pay for it.');return;}
  if(!save.worked.includes(save.day)&&save.worked.length<FULL){save.worked.push(save.day);save.earned+=shiftPay(s.job);}persist();audio.tune([523,659,784,1047]);
  toast(`Shift done! ${fmt(shiftPay(s.job))} added to your paycheck. Payday is when Sunday ends.`);}
function putSign(){if(carSign){carSign.removeFromParent();carSign.geometry.dispose();carSign.material.forEach(m=>{if(m.map)m.map.dispose();m.dispose();});carSign=null;}if(!G.shift||!carMesh)return;
  const[t,col]=JOBS[G.shift.job].sign,z=carById(save.cur).b.cab[0]-1.25;carMesh.updateMatrixWorld();const top=new THREE.Raycaster(v3.set(0,4,z).applyMatrix4(carMesh.matrixWorld).clone(),new THREE.Vector3(0,-1,0)).intersectObject(carMesh,true)[0],y=top?4-top.distance:1.35;
  const tex=canvasTex(256,96,(x,w,h)=>{x.fillStyle=col;x.fillRect(0,0,w,h);x.fillStyle=G.shift.job==='taxi'?'#17191c':'#fff';x.font='800 74px "Saira Condensed",Arial Narrow,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,w/2,h/2+5);});tex.colorSpace=THREE.SRGBColorSpace;
  const f=new THREE.MeshBasicMaterial({map:tex}),e=new THREE.MeshBasicMaterial({color:col});carSign=new THREE.Mesh(new THREE.BoxGeometry(.8,.27,.24),[e,e,e,e,f,f]);carSign.position.set(0,y+.13,z);carMesh.body.add(carSign);}

// ---------- Ferris wheel ----------
const wheelAt=i=>{const w=world.ferris,a=i/12*6.283+w.wheel.rotation.z;return{x:w.wheel.position.x+Math.cos(a)*16,y:w.wheel.position.y+Math.sin(a)*16,z:w.wheel.position.z,s:Math.sin(a)};};
function startRide(){let i=0;for(let k=1;k<12;k++)if(wheelAt(k).s<wheelAt(i).s)i=k;P.vx=P.vz=P.v=P.yaw=0;G.inCar=false;human.visible=false;G.ride={i,t:0};world.ferris.speed=.17;cam.yaw=-2.4;cam.pitch=.2;cam.orbit=0;uiFoot();rideStep(0);audio.tune([523,659,784]);toast('Enjoy the view! Drag to look around.');}
function rideStep(dt){const r=G.ride,p=wheelAt(r.i);r.t+=dt;H.x=p.x;H.y=p.y-1.3;H.z=p.z;if(cam.idle>2)cam.yaw+=dt*.06;if(p.s>.99&&!r.top){r.top=true;toast(`${Math.round(p.y-height(p.x,p.z))} metres up. You can see the whole town!`);}}
function endRide(){if(!G.ride)return;G.ride=null;world.ferris.speed=.12;const p=PLACES.find(p=>p.type==='ferris'),q=freeSpot(p.x+2,p.z+1,.5);Object.assign(H,{x:q.x,z:q.z,y:height(q.x,q.z)+.1,th:0,vy:0,sp:0,ground:true});human.visible=true;cam.yaw=Math.PI;cam.pitch=.2;snapCam=true;uiFoot();}

// ---------- the airplane ----------
const PLANE_PRICE=3000;
let plane=null;
function buildPlane(){const b=new Bucket(),g=new Bucket(),white='#f3f1ea',red='#d8402f',navy='#1f4f7f',dark='#22282c';
  const prof=[[0,-4.4],[.16,-4.3],[.3,-3],[.62,-.9],[.8,.6],[.8,1.7],[.66,2.6],[.5,3],[0,3.05]].map(p=>new THREE.Vector2(p[0],p[1]));b.add(new THREE.LatheGeometry(prof,28).rotateX(Math.PI/2),M4(0,1.35,0,0,0,0,.92,1,1),white);
  b.add(new THREE.CylinderGeometry(.605,.735,.7,28,1,true).rotateX(Math.PI/2),M4(0,1.35,2.35,0,0,0,.935,1.01,1),red);
  g.add(new THREE.SphereGeometry(.78,24,14),M4(0,1.86,.85,0,0,0,.86,.72,1.5),'#ffffff');b.box(1.3,.1,1.5,0,2.42,.45,white);
  const wing=(span,ch,th)=>{const s=new THREE.Shape();s.moveTo(ch*.5,0);s.quadraticCurveTo(ch*.42,th,0,th);s.lineTo(-ch*.5,.02);s.lineTo(-ch*.5,-.02);s.quadraticCurveTo(ch*.3,-th*.3,ch*.5,0);return new THREE.ExtrudeGeometry(s,{depth:span,bevelEnabled:false,curveSegments:8}).translate(0,0,-span/2).rotateY(-Math.PI/2);};
  b.add(wing(10.4,1.6,.17),M4(0,2.45,.55),white);for(const s of[-1,1]){b.add(wing(1.3,1.62,.185),M4(s*4.6,2.45,.55),red);b.box(.07,2.05,.13,s*1.45,1.75,.65,'#c9c7bf',0,0,-s*.98);}
  b.add(wing(3.5,.95,.09),M4(0,1.55,-3.75),white);for(const s of[-1,1])b.add(wing(.5,.97,.1),M4(s*1.55,1.55,-3.75),red);
  b.add(new THREE.ExtrudeGeometry(poly([[0,0],[1.7,0],[.45,1.55],[-.15,1.55]]),{depth:.1,bevelEnabled:false}).translate(0,0,-.05).rotateY(-Math.PI/2),M4(0,1.5,-4.25),red);
  for(const s of[-1,1]){b.box(.04,.13,5,s*.71,1.42,-.6,navy,s*.085);b.box(.1,.95,.16,s*.85,.72,.5,'#c9c7bf',0,0,s*.55);b.add(new THREE.CylinderGeometry(.3,.3,.17,18).rotateZ(Math.PI/2),M4(s*1.1,.3,.5),dark);}
  b.box(.09,.8,.1,0,.65,2.25,'#c9c7bf');b.add(new THREE.CylinderGeometry(.24,.24,.15,18).rotateZ(Math.PI/2),M4(0,.24,2.25),dark);
  const root=new THREE.Group(),m=new THREE.Mesh(b.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.05,side:THREE.DoubleSide})),w=new THREE.Mesh(g.geo(),new THREE.MeshStandardMaterial({color:'#1b2b34',roughness:.08,metalness:.4}));m.castShadow=true;root.add(m,w);
  const p=new THREE.Group(),pb=new Bucket();pb.box(.17,2.1,.05,0,0,0,dark).box(.172,.24,.055,0,.95,0,'#f0b51f').box(.172,.24,.055,0,-.95,0,'#f0b51f');pb.add(new THREE.ConeGeometry(.2,.45,18).rotateX(Math.PI/2),M4(0,0,.14),red);const pm=new THREE.Mesh(pb.geo(),m.material);p.position.set(0,1.35,3.1);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(1.06,32),new THREE.MeshBasicMaterial({color:'#5c666b',transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));p.add(pm);root.add(p);disc.position.copy(p.position);root.add(disc);
  root.prop=p;root.disc=disc;root.rotation.order='YXZ';return root;}
const nearField=(x,z)=>FIELDS.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
const planeBody={x:0,z:0,th:0,v:0,solid:true};
function initLife(){plane=buildPlane();scene.add(plane);planeBody.mesh=plane;others.push(planeBody);setEnv();parkPlane();}
function parkPlane(){const q=G.inCar?P:H,f=nearField(q.x,q.z),x=f.x+f.dir*33,z=f.az-11,th=-f.dir*Math.PI/2;if(planeBody.x===x&&planeBody.solid)return;Object.assign(planeBody,{x,z,th,solid:true});plane.position.set(x,FLAT+.09,z);plane.rotation.set(0,th,0);plane.disc.material.opacity=0;}
function openAir(p){if(save.plane){startFly(p.f);return;}G.mode='prompt';clearKeys();P.vx=P.vz=P.v=0;const short=PLANE_PRICE-save.bucks;
  screen(`<div class="shade"><div class="card"><h2>Buy an airplane</h2><p>Fly over the sea to Volcano Island, where a smoking volcano and a new race are waiting. Pay once, then fly as often as you like.</p><p class="win" style="margin-top:14px"><i class="coin"></i>${fmt(PLANE_PRICE)}</p>
  <p>You have ${fmt(save.bucks)} Drift Bucks.${short>0?` Win ${fmt(short)} more in races, or earn a paycheck from a job in town.`:''}</p>
  <div class="row">${short>0?`<button aria-disabled="true">You need ${fmt(short)} more</button>`:`<button class="go" data-act="buyPlane" data-id="${p.id}">Buy airplane</button>`}<button data-act="resume">Not now</button></div></div></div>`);}
function startFly(f){P.vx=P.vz=P.v=P.yaw=0;P.score=0;G.inCar=false;human.visible=false;planeBody.solid=false;G.fly={x:f.x,z:f.z-RUN+22,y:FLAT+.09,th:0,v:0,vy:0,roll:0,pitch:0,turn:0,ground:true,from:f,auto:null};H.x=f.x;H.z=G.fly.z;H.y=G.fly.y;
  cam.yaw=0;cam.orbit=0;cam.pitch=.16;snapCam=true;uiFoot();const o=FIELDS.find(q=>q!==f);setWay({x:o.x,z:o.z,name:o.name,air:true});toast(isT()?'Hold Gas to speed up, then push the stick up to climb.':'Hold W to speed up, then hold Space to climb. Shift goes down.');}
function crashPlane(msg){const f=G.fly.from;audio.thud(1);startFly(f);G.shake=.5;toast(msg+' You get a fresh airplane.');}
// Steers for the player: out to a point in line with the runway, then down the slope to it.
function autoPilot(F){const a=F.auto,f=a.f,s=a.s;let tx=f.x,tz,want;const out=(F.z-f.z)*s-(RUN-30);
  if(F.ground)return{steer:0,lift:0,brake:true};
  if(!a.final){tz=f.z+s*(RUN+360);let g=0;for(let k=0;k<=320;k+=40)g=Math.max(g,height(F.x+Math.sin(F.th)*k,F.z+Math.cos(F.th)*k));want=Math.max(60,g+40,Math.hypot(F.x,F.z-70)<330?100:0);if(Math.hypot(F.x-tx,F.z-tz)<130)a.final=true;}
  else{tz=F.z-s*90;want=FLAT+Math.max(0,out*.15);if(out<120&&Math.abs(F.x-f.x)>22||out<-RUN){a.s=-s;a.final=false;}}
  const e=wrapA(Math.atan2(tx-F.x,tz-F.z)-F.th);return{steer:clamp(e*2,-1,1),lift:clamp((want-F.y)/7-F.vy*.03,-1,1),brake:a.final};}
function flyStep(dt,inp){const F=G.fly;let c={steer:inp.steer,lift:clamp((inp.hand?1:0)-(inp.nitro?1:0)-(Math.abs(touch.y)>.25?touch.y:0),-1,1),gas:inp.gas,brake:inp.brake};
  if(F.auto){if(Math.abs(c.steer)>.4||Math.abs(c.lift)>.4){F.auto=null;toast('You have control');}else c=autoPilot(F);}
  const f=nearField(F.x,F.z),dx=f.x-F.x,along=Math.abs(F.z-f.z),lined=Math.abs(dx)<45&&along<RUN+280,over=Math.abs(dx)<14&&along<RUN-5,g=Math.max(height(F.x,F.z),lined?FLAT:SEA);
  if(Math.hypot(F.x+850,F.z+50)>2300){c.steer=clamp(wrapA(Math.atan2(-850-F.x,-50-F.z)-F.th)*2,-1,1);if(!F.far)toast('Nothing but sea out here. Turning back.');F.far=true;}else F.far=false;
  // a light hand on the controls to line up with the runway
  if(!c.steer&&(lined&&!F.ground&&c.lift<=0||F.ground&&F.v>8)){const up=Math.cos(F.th)>=0?1:-1,e=wrapA(Math.atan2(dx,up*70)-F.th);if(Math.abs(e)<.6)F.th+=e*Math.min(1,dt*1.6);}
  F.turn+=(c.steer*(F.ground?Math.min(1,F.v/12)*.7:.72)-F.turn)*Math.min(1,dt*3);F.th=wrapA(F.th+F.turn*dt);
  if(F.ground){F.v+=(c.gas&&!c.brake?11*(1-F.v/75):c.brake?-24:-3)*dt;F.v=Math.max(0,F.v);F.vy=0;F.y=height(F.x,F.z)+.09;
    if(F.v>34&&(c.lift>.1||along>RUN-45&&Math.cos(F.th)*(F.z-f.z)>0)){F.ground=false;F.vy=2;F.far=false;}}
  else{F.v+=((c.gas?95:c.brake?42:64)-F.v)*Math.min(1,dt*.6);let vy=c.lift*24;const alt=F.y-g,floor=lined?over?0:3.5:g>SEA+.2?17:7;
    if(over&&lined)vy=Math.max(vy,-(alt*.7+1.4));else vy=Math.max(vy,(floor-alt)*(alt<floor?2.2:.9));vy=Math.min(vy,(270-F.y)*.5);
    F.vy+=(vy-F.vy)*Math.min(1,dt*2.6);F.y+=F.vy*dt;
    if(over&&F.y<=g+.1&&F.vy<=0){F.ground=true;F.y=g+.09;audio.thud(.25);for(const s of[-1,1])puff(F.x+s*1.1,F.y+.2,F.z,0,0);toast(F.auto?'Landed. Slowing down.':isT()?'Nice landing! Hold Brake to stop.':'Nice landing! Hold S to stop.');}}
  F.x+=Math.sin(F.th)*F.v*dt;F.z+=Math.cos(F.th)*F.v*dt;H.x=F.x;H.y=F.y;H.z=F.z;H.th=F.th;
  const ng=height(F.x,F.z);let hit=false;collide(F.x,F.z,2.2,(a,b,d,o)=>{if(F.y<height(o.x,o.z)+(o.h||(o.r>2?30:7)))hit=true;});
  if(F.ground?ng<FLAT-1:F.y<ng+.6&&!(Math.abs(f.x-F.x)<16&&Math.abs(F.z-f.z)<RUN)||F.y<SEA+.3)hit=true;
  if(hit){if(F.v<14&&F.ground){F.v=0;F.x-=Math.sin(F.th);F.z-=Math.cos(F.th);}else{crashPlane('Crash!');return;}}
  if(F.auto&&F.ground&&F.v<1)F.auto=null;
  if(!save.flown&&onIsle(F.x)&&F.ground){save.flown=true;persist();}}
// The airfield being flown to: near counts, and so does heading for it.
function landingAt(){const F=G.fly,sc=f=>{const x=f.x-F.x,z=f.z-F.z,d=Math.hypot(x,z)||1;return d*(1-.6*(x*Math.sin(F.th)+z*Math.cos(F.th))/d);};return FIELDS.reduce((a,b)=>sc(a)<=sc(b)?a:b);}
function landForMe(){const F=G.fly,f=landingAt();F.auto={f,s:F.z>=f.z?1:-1,final:false};toast(`Landing at ${f.name}`);}
function endFly(){const F=G.fly;if(!F)return;const f=nearField(F.x,F.z);G.fly=null;setWay(null);warp(f.x+f.dir*58,f.az+1,f.dir*Math.PI/2);
  Object.assign(H,{x:f.x+f.dir*55,z:f.az+4.5,y:FLAT+.1,th:-f.dir*Math.PI/2,vy:0,sp:0,ground:true});human.visible=true;cam.yaw=f.dir*Math.PI/2;cam.pitch=.2;snapCam=true;parkPlane();uiFoot();
  toast(f.isle?'Welcome to Volcano Island! Your car came over on the ferry.':'Welcome home! Your car is waiting.');}
const lifeOnFoot=()=>!G.inCar&&!G.fly&&!G.ride;

// ---------- hooks used by the game loop ----------
function lifePrompts(){ // the only choices while riding, flying or on a shift; null means the usual ones
  if(G.ride)return[{key:'F',label:'Get off the wheel',fn:endRide}];
  if(G.fly){const F=G.fly;return F.ground?F.v<3?[{key:'F',label:'Get out',fn:endFly}]:[]:F.auto?[]:[{key:'L',label:`Land at ${landingAt().isle?'Volcano Island':'DriftTown'}`,fn:landForMe}];}
  return null;}
function lifePrompt(p){return p.type==='job'?{key:'E',label:JOBS[p.job].name,fn:()=>openJob(p)}:p.type==='ferris'?{key:'E',label:'Ride the wheel',fn:startRide}:p.type==='air'?{key:'E',label:save.plane?'Fly the airplane':'Airplane',fn:()=>openAir(p)}:null;}
function lifeCamera(dt){
  if(G.ride){const p=wheelAt(G.ride.i),t=cam.pitch-.12,k=Math.cos(t);if(camera.near!==.1)camera.near=.1;camera.position.set(p.x,p.y-.12,p.z);camera.lookAt(p.x+Math.sin(cam.yaw)*k,p.y-.12-Math.sin(t),p.z+Math.cos(cam.yaw)*k);cam.fov=camera.fov=66;camera.updateProjectionMatrix();snapCam=true;return true;}
  if(G.fly){const F=G.fly;if(cam.idle>1.6){cam.orbit*=Math.exp(-2.5*dt);cam.pitch+=(.16-cam.pitch)*Math.min(1,dt*2);}cam.yaw+=wrapA(F.th-cam.yaw)*(snapCam?1:Math.min(1,dt*3.2));const y=cam.yaw+cam.orbit,d=13.5+F.v*.03,cp=Math.cos(cam.pitch);if(camera.near!==.4)camera.near=.4;
    camera.position.set(F.x-Math.sin(y)*d*cp,F.y+2.6+Math.sin(cam.pitch)*d-F.vy*.05,F.z-Math.cos(y)*d*cp);camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+1,SEA+1);if(G.shake>0){G.shake=Math.max(0,G.shake-dt*1.5);camera.position.y+=(Math.random()-.5)*G.shake;}
    camera.lookAt(F.x+Math.sin(F.th)*3,F.y+2.1,F.z+Math.cos(F.th)*3);const f=60+F.v*.14;cam.fov+=(f-cam.fov)*Math.min(1,dt*3);camera.fov=cam.fov;camera.updateProjectionMatrix();snapCam=false;return true;}
  return false;}
function lifeVisuals(dt){const F=G.fly;if(!plane)return;world.seaMat.normalScale.setScalar(F?.55-.42*smooth(10,110,F.y):.55);if(!F){parkPlane();return;}
  F.roll+=(-F.turn*(F.ground?0:.85)-F.roll)*Math.min(1,dt*4);F.pitch+=((F.ground?0:-F.vy*.013)-F.pitch)*Math.min(1,dt*4);plane.position.set(F.x,F.y,F.z);plane.rotation.set(F.pitch,F.th,F.roll);plane.prop.rotation.z+=dt*(9+F.v);plane.disc.material.opacity=.28;}
const LIFE_ACT={
  shift(d){startShift(PLACES.find(p=>p.id===d.id));}, endShift(){closeScreen();endShift(false);},
  buyPlane(d){if(save.plane||save.bucks<PLANE_PRICE)return;save.bucks-=PLANE_PRICE;save.plane=true;persist();audio.tune([523,659,784,1047]);closeScreen();startFly(PLACES.find(p=>p.id===d.id).f);},
  isleMap(d){openMap(d.id==='isle');},
};
