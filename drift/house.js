// The player's house: clothes, the bedroom, and sleeping.
'use strict';

const SKINS=['#f1cfb0','#e2b08a','#c98a5e','#c08158','#9a6440','#7a4a2e','#5a3522'], HAIRS=['#17110d','#231813','#4a2f1d','#7a5433','#b98a4a','#d9c08a','#8c3a1e','#9a9a9a','#3b6fb0','#c0489a'];
const CLOTHES=['#a83a30','#d9662b','#e2b02c','#4c8a4a','#1d6b66','#2f6fb3','#27406e','#6a4691','#c0567f','#efece4','#8d9296','#27323d','#17191c'];
const defaultOutfit=()=>({top:'tee',shirt:'#a83a30',legs:'long',trousers:'#27323d',shoes:'#efece4',hat:'none',hatColor:'#2f6fb3',glasses:'none',cut:'short',hair:'#231813',skin:'#c08158'});
// [id, name, price]. Colours, hair and skin are always free.
const WEAR={
  top:{name:'Top',color:'shirt',opts:[['tee','T-shirt',0],['hoodie','Hoodie',300],['jacket','Racing jacket',800]]},
  legs:{name:'Bottoms',color:'trousers',opts:[['long','Trousers',0],['shorts','Shorts',0]]},
  shoes:{name:'Shoes',color:'shoes',opts:[]},
  hat:{name:'Hat',color:'hatColor',opts:[['none','None',0],['cap','Cap',200],['beanie','Beanie',200],['helmet','Race helmet',1000]]},
  glasses:{name:'Glasses',opts:[['none','None',0],['round','Round',150],['shades','Shades',300]]},
  cut:{name:'Hair',color:'hair',colors:HAIRS,opts:[['short','Short',0],['long','Long',0],['curly','Curly',0],['bald','Shaved',0]]},
  skin:{name:'Skin',color:'skin',colors:SKINS,opts:[]},
};
const dress=o=>buildPerson(o.shirt,o.trousers,o.skin,o.hair,o);

// ---------- the bedroom ----------
const room=new THREE.Scene(), stand=new THREE.Group();let roomGlass,roomSun,roomLamp,roomHemi;
{ room.background=new THREE.Color('#1b1713');
  const mat=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o}),bx=(w,h,d,x,y,z,m,r=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.y=r;o.castShadow=o.receiveShadow=true;room.add(o);return o;};
  const put=(g,m,x,y,z,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;room.add(o);return o;};
  const boards=texCanvas(512,512,(x,w)=>{const q=rng(8);for(let i=0;i<8;i++)for(let j=0;j<2;j++){const v=q();x.fillStyle=`rgb(${142+v*34},${98+v*26},${62+v*18})`;x.fillRect(i*64,(j*256+i*90)%512-0,64,256);x.fillRect(i*64,(j*256+i*90)%512-512,64,256);}
    for(let i=0;i<900;i++){x.strokeStyle=`rgba(50,28,12,${q()*.16})`;const a=q()*w,b=q()*w;x.beginPath();x.moveTo(a,b);x.lineTo(a+(q()-.5)*4,b+40+q()*90);x.stroke();}x.fillStyle='rgba(30,16,8,.6)';for(let i=0;i<8;i++)x.fillRect(i*64,0,2,w);});boards.repeat.set(4,4);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(12,12).rotateX(-Math.PI/2),mat('#ffffff',{map:boards}));fl.receiveShadow=true;room.add(fl);
  const wall=mat('#93a79f'),trim=mat('#efe9dc'),wood=mat('#7b5233'),dark=mat('#4a3020'),sheet=mat('#efece4'),quilt=mat('#2f5f7a'),metal=mat('#c9a35a');
  bx(12,4,.2,0,2,-2.6,wall);bx(.2,4,12,-4,2,0,wall);bx(.2,4,12,4,2,0,wall);bx(12,.18,.06,0,.09,-2.47,trim);bx(12,.1,.08,0,3.2,-2.47,trim);
  // bed
  bx(1.75,.34,2.25,-2.6,.24,-1.3,wood);bx(1.85,1.15,.12,-2.6,.58,-2.4,dark);put(new THREE.BoxGeometry(1.65,.26,2.12),sheet,-2.6,.52,-1.3);bx(1.72,.2,1.45,-2.6,.6,-.94,quilt);bx(1.73,.05,.22,-2.6,.7,-1.6,sheet);
  for(const x of[-3,-2.2])put(new THREE.SphereGeometry(1,20,12),sheet,x,.74,-2.03,.34,.1,.2);
  // bedside table and lamp
  bx(.5,.55,.45,-1.35,.28,-2.2,wood);bx(.44,.03,.02,-1.35,.34,-1.97,dark);put(new THREE.CylinderGeometry(.03,.09,.28,14),metal,-1.35,.69,-2.2);roomLamp=put(new THREE.CylinderGeometry(.11,.18,.22,20,1,true),new THREE.MeshLambertMaterial({color:'#f2dfb4',emissive:'#ffc877',emissiveIntensity:0,side:THREE.DoubleSide}),-1.35,.92,-2.2);roomLamp.castShadow=false;
  // wardrobe with a mirror door
  bx(1.7,2.3,.62,2.75,1.15,-2.15,wood);bx(.8,2.12,.04,2.33,1.15,-1.82,dark);bx(.8,2.12,.04,3.17,1.15,-1.82,mat('#a9bcc4'));bx(.03,.3,.05,2.68,1.15,-1.78,metal);bx(.03,.3,.05,2.82,1.15,-1.78,metal);
  // window: the glass follows the time of day
  roomGlass=new THREE.MeshBasicMaterial({color:'#bcd6e6'});const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.3),roomGlass);gl.position.set(.35,1.95,-2.48);room.add(gl);
  for(const[w,h,x,y]of[[1.9,.1,.35,2.65],[1.9,.1,.35,1.25],[.1,1.5,-.55,1.95],[.1,1.5,1.25,1.95],[.05,1.3,.35,1.95],[1.7,.05,.35,1.95]])bx(w,h,.08,x,y,-2.45,trim);bx(2.05,.06,.25,.35,1.2,-2.38,trim);
  for(const x of[-.78,1.48])for(let i=0;i<4;i++)put(new THREE.CylinderGeometry(.065,.075,1.9,10),mat('#b4553f'),x+(i-1.5)*.1,1.85,-2.36);bx(2.9,.05,.05,.35,2.84,-2.34,metal);
  // rug, plant, racing poster
  const rug=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,.02,48),mat('#b9a27c'));rug.position.set(.3,.012,.1);rug.receiveShadow=true;room.add(rug);const r2=new THREE.Mesh(new THREE.TorusGeometry(1,.035,6,48),mat('#8a3b2c'));r2.rotation.x=Math.PI/2;r2.scale.z=.3;r2.position.set(.3,.018,.1);room.add(r2);
  put(new THREE.CylinderGeometry(.17,.12,.3,18),mat('#b56a48'),1.62,.15,-2.15);for(let i=0;i<13;i++){const o=put(new THREE.SphereGeometry(1,10,6),mat(i%2?'#4f7a3f':'#5f8b48'),1.62+Math.sin(i*2.4)*.13,.6+(i%4)*.11,-2.13+Math.cos(i*2.4)*.13,.05,.24,.015);o.rotation.set(Math.cos(i*2.4)*.55,i*2.4,-Math.sin(i*2.4)*.55);}
  const po=texCanvas(256,340,(x,w,h)=>{x.fillStyle='#e9dcc0';x.fillRect(0,0,w,h);x.fillStyle='#e4412f';x.beginPath();x.arc(128,140,84,0,7);x.fill();x.fillStyle='#17191c';x.beginPath();x.moveTo(24,190);x.lineTo(66,172);x.lineTo(104,140);x.lineTo(170,140);x.lineTo(206,170);x.lineTo(236,180);x.lineTo(236,206);x.lineTo(24,206);x.fill();for(const a of[72,192]){x.beginPath();x.arc(a,206,20,0,7);x.fill();x.fillStyle='#e9dcc0';x.beginPath();x.arc(a,206,9,0,7);x.fill();x.fillStyle='#17191c';}x.font='800 44px "Saira Condensed",Arial Narrow,sans-serif';x.textAlign='center';x.fillText('DRIFT TOWN',128,290);});
  const pm=new THREE.Mesh(new THREE.PlaneGeometry(.78,1.04),mat('#ffffff',{map:po}));pm.position.set(-2.6,2.1,-2.485);room.add(pm);
  roomSun=new THREE.DirectionalLight('#fff3df',2);roomSun.position.set(2.5,5,5);roomSun.target.position.set(0,.6,-.4);roomSun.castShadow=true;roomSun.shadow.mapSize.set(1024,1024);Object.assign(roomSun.shadow.camera,{left:-5,right:5,top:5,bottom:-5});roomSun.shadow.normalBias=.03;room.add(roomSun,roomSun.target);
  roomHemi=new THREE.HemisphereLight('#e9eef2','#6a5644',1.5);const pt=roomLamp.light=new THREE.PointLight('#ffb968',0,7,1.6);pt.position.set(-1.35,1.25,-1.95);room.add(roomHemi,pt);
  stand.position.set(.3,.03,.1);room.add(stand); }

const HR={tab:'sleep',who:null,asleep:0};
function openHouse(){G.mode='house';clearKeys();P.vx=P.vz=P.v=0;if(G.way===HOUSE)setWay(null);HR.tab='sleep';HR.asleep=0;gYaw=.25;gDrag=1;redress();drawHouse();}
function leaveHouse(){if(HR.who){HR.who.dispose();HR.who=null;}HR.asleep=0;refreshHuman();camera.clearViewOffset();}
function redress(){if(HR.who)HR.who.dispose();HR.who=dress(save.outfit);stand.add(HR.who);}
function drawHouse(){
  const top=document.querySelector('#garage .list'),scroll=top&&HR.last===HR.tab?top.scrollTop:0;HR.last=HR.tab;const o=save.outfit;let list,foot='<button class="go" data-act="resume">Go outside</button>';
  if(HR.tab==='sleep')list=`<p>It's ${dayName()}, ${clock(G.time)}. Sleeping skips ahead, and you wake up rested with a full nitro tank.</p><div class="col"><button data-act="sleep" data-h="7"><b>Sleep until morning</b><small>Wake up at 7:00</small></button><button data-act="sleep" data-h="12"><b>Sleep in</b><small>Wake up at 12:00</small></button><button data-act="sleep" data-h="18"><b>Nap until sunset</b><small>Wake up at 18:00</small></button><button data-act="sleep" data-h="21"><b>Nap until night</b><small>Wake up at 21:00</small></button></div>`;
  else list=Object.entries(WEAR).map(([k,g])=>`<h3>${g.name}</h3>${g.opts.length?`<div class="opts">${g.opts.map(([id,n,p])=>`<button class="${o[k]===id?'sel':''}" aria-pressed="${o[k]===id}" data-act="wear" data-k="${k}" data-v="${id}">${n}<small>${o[k]===id?'Wearing':!p||save.wear[k+':'+id]?'Owned':price(p)}</small></button>`).join('')}</div>`:''}${g.color&&!(k==='hat'&&o.hat==='none')&&!(k==='cut'&&o.cut==='bald')?`<div class="sw" style="margin-top:9px">${(g.colors||CLOTHES).map((h,i)=>`<button class="${o[g.color]===h?'sel':''}" style="background-color:${h}" data-act="wearColor" data-k="${g.color}" data-v="${h}" aria-label="${g.name} colour ${i+1}"></button>`).join('')}</div>`:''}`).join('');
  screen(`<div id="gname" class="small"><h2>Your house</h2><p><b id="hTime">${clock(G.time)}</b></p></div><section id="garage" class="house"><header><div class="top"><div class="plate"><i class="coin"></i>${fmt(save.bucks)}</div><button data-act="resume">Leave</button></div>
    <div class="tabs" role="tablist">${[['sleep','Sleep'],['clothes','Clothes']].map(([i,n])=>`<button role="tab" aria-selected="${HR.tab===i}" data-act="hTab" data-id="${i}">${n}</button>`).join('')}</div></header><div class="list">${list}</div><footer>${foot}</footer></section>`);
  document.querySelector('#garage .list').scrollTop=scroll;}
function sleepUntil(h){if(HR.asleep)return;HR.asleep=.001;HR.wake=h;screen(`<div id="nap"><p>Good night</p></div>`);audio.tune([523,440,349]);}
function wakeUp(){const paid=setClock(HR.wake);P.nitro=1;HR.asleep=0;applyTime(true);persist();HR.who.rotation.set(0,0,0);HR.who.position.set(0,0,0);HR.who.pose(0,0);stand.position.set(.3,.03,.1);audio.tune([523,659,784]);drawHouse();toast(paid||`Good ${G.time<12?'morning':G.time<18?'afternoon':'evening'}! It's ${dayName()}, ${clock(G.time)}. Nitro is full.`);}
const ROOM_ACT={
  hTab(d){HR.tab=d.id;drawHouse();}, sleep(d){sleepUntil(+d.h);},
  wear(d){const p=WEAR[d.k].opts.find(x=>x[0]===d.v)[2],id=d.k+':'+d.v;if(p&&!save.wear[id]){if(!pay(p))return;save.wear[id]=1;}save.outfit[d.k]=d.v;persist();redress();drawHouse();},
  wearColor(d){save.outfit[d.k]=d.v;persist();redress();drawHouse();},
};
function renderHouse(dt){
  G.t+=dt;const el=$('garage'),w=innerWidth,h=innerHeight,k=world.dark,sleeping=HR.asleep>0;
  roomGlass.color.copy(world.skyMat.uniforms.hor.value).lerp(world.skyMat.uniforms.top.value,.35);roomSun.color.copy(world.sun.color);roomSun.intensity=lerp(2.1,1.1,k);roomHemi.intensity=lerp(1.5,1,k)*(sleeping?.55:1);roomLamp.material.emissiveIntensity=sleeping?0:k*1.4;roomLamp.light.intensity=sleeping?0:k*9;
  if(sleeping){HR.asleep+=dt;stand.position.set(-2.6,.74,-1.95);stand.rotation.y=0;HR.who.rotation.x=-Math.PI/2;HR.who.position.set(0,.06,1.62);HR.who.pose(0,0);HR.who.rotation.y=0;
    camera.fov=38;if(camera.view)camera.clearViewOffset();camera.position.set(-.1,2.1,2.2-HR.asleep*.15);camera.lookAt(-2.4,.7,-1.4);const n=$('nap');if(n)n.style.opacity=smooth(1,2.1,HR.asleep);if(HR.asleep>3.1){wakeUp();return;}}
  else{gDrag-=dt;if(gDrag<0)gYaw=lerp(gYaw,.25+Math.sin(G.t*.4)*.35,Math.min(1,dt*2));stand.rotation.y=gYaw;HR.who.arms.forEach((a,i)=>a.rotation.x=Math.sin(G.t*1.3+i)*.03);
    const r=el.getBoundingClientRect(),side=r.left>20,fw=side?r.left:w,fh=side?h:r.top;camera.fov=36;const d=Math.max(4.1,3.9*Math.max(1,.62/(fw/fh)))*(side?1:(h/fh)**.92);camera.position.set(.3,1.35,.1+d);camera.lookAt(.3,1,0);camera.setViewOffset(w,h,side?(w-fw)/2:0,side?0:(h-fh)/2-fh*.03,w,h);}
  renderer.render(room,camera);}
