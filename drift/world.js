// The island: terrain, roads, buildings, scenery, collision, and lighting.
'use strict';

const rng = seed => () => { seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrapA=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;};

const SEA=-1.5, HALF=7; // road half width
// The second island sits out west. Each island has an airfield: a flat runway pushed out into the sea, dir says which way the land is.
const ISLE={x:-1700,z:-60,r:290};
const FIELDS=[{name:'DriftTown Airport',x:-480,z:-30,dir:1},{name:'Volcano Airstrip',x:-1350,z:-60,dir:-1,isle:true}];
const FLAT=5, RUN=185; // height of the airfields, half the length of a runway
for(const f of FIELDS){f.az=f.z-45;f.ax=f.x+f.dir*40;} // middle of the apron, where planes park
const fieldMask=(x,z)=>{let m=0;for(const f of FIELDS){const a=(x-f.x)*f.dir,d=Math.max(-32-a,a-80,Math.abs(z-f.z)-RUN);if(d<14)m=Math.max(m,1-smooth(0,14,d));}return m;};
const onIsle=x=>x<-900;
function isleHeight(x,z){const u=x-ISLE.x,v=z-ISLE.z,d=Math.hypot(u,v);
  let h=4.5+1.6*Math.sin(u/47+1)*Math.cos(v/52);if(d<230){const c=128*Math.pow(1-d/230,2.1);h+=d<27?Math.min(c,82-(27-d)*1.1):c;}
  return lerp(h,-7,smooth(ISLE.r,350,d));}
function height(x,z) {
  const m=fieldMask(x,z);if(m>=1)return FLAT;const h=onIsle(x)?isleHeight(x,z):homeHeight(x,z);return m?lerp(h,FLAT,m):h;
}
function homeHeight(x,z) {
  const r=Math.hypot(x,z), city=.25+.75*smooth(170,330,Math.hypot(x,z-60));
  let h=5+city*(3.4*Math.sin(x/88+1)*Math.cos(z/97)+1.6*Math.sin(z/61+x/140))+8*Math.exp(-((x+40)**2+(z+240)**2)/(120*120));
  return lerp(h,-7,smooth(424,500,r));
}

// ---------- roads ----------
const polar=(deg,r)=>[Math.cos(deg*Math.PI/180)*r,Math.sin(deg*Math.PI/180)*r];
// Each circuit starts on a straight; the start line sits at the first point.
const ROADS=[
  { id:'coast', name:'Coast Ring', race:true, laps:1, desc:'One long lap around the whole island. Fast sweepers, sea views.',
    pts:[[15,392],[30,360],[60,396],[90,352],[120,388],[150,340],[180,378],[210,396],[240,345],[270,388],[300,352],[330,396]].map(([d,r])=>polar(d+92,r)) },
  { id:'town', name:'Downtown Dash', race:true, laps:2, walk:true, desc:'Two laps of tight city corners between the towers.',
    pts:[[-20,168],[-90,170],[-138,158],[-152,115],[-150,40],[-140,-8],[-100,-24],[-20,-22],[15,-4],[50,8],[90,-14],[130,-18],[156,10],[156,80],[140,112],[104,124],[92,150],[62,170]] },
  { id:'hill', name:'Hilltop Hairpins', race:true, laps:1, desc:'Climb to the lookout and slide back down.',
    pts:[[-75,-60],[-105,-100],[-165,-118],[-222,-150],[-215,-212],[-160,-226],[-118,-196],[-78,-160],[-28,-168],[-12,-215],[-22,-275],[10,-325],[62,-345],[112,-318],[118,-265],[98,-215],[128,-172],[158,-130],[140,-84],[96,-62],[72,-20],[66,40],[40,74],[-10,72],[-58,60],[-72,10]] },
  { id:'harbor', name:'Harbor Run', race:true, laps:2, desc:'Two laps past the ferris wheel and the docks.',
    pts:[[262,20],[318,18],[352,50],[336,98],[290,120],[274,160],[290,205],[270,248],[222,262],[180,240],[168,196],[138,172],[122,128],[126,70],[158,34],[205,24]] },
  { id:'volcano', name:'Volcano Loop', race:true, laps:1, desc:'Round the foot of a smoking volcano, on an island you can only fly to.',
    pts:[[0,250],[30,215],[60,248],[90,208],[120,245],[150,222],[180,252],[210,206],[240,246],[270,212],[300,250],[330,226]].map(([d,r])=>{const p=polar(d+100,r);return[p[0]+ISLE.x,p[1]+ISLE.z];}) },
  { id:'west', name:'West Road', open:true, pts:[[-150,70],[-200,66],[-260,72],[-320,64],[-372,60]] },
  { id:'south', name:'South Road', open:true, pts:[[-60,168],[-66,220],[-50,280],[-62,372]] },
];
const PAD={x:-236,z:128,r:44};           // open tarmac for practising
for (const R of ROADS) {
  const c=new THREE.CatmullRomCurve3(R.pts.map(p=>new THREE.Vector3(p[0],0,p[1])),!R.open,'centripetal');
  c.arcLengthDivisions=1600; R.len=c.getLength(); R.n=Math.round(R.len/2); R.ds=R.len/R.n;
  const pts=c.getSpacedPoints(R.n), N=R.open?R.n+1:R.n; R.N=N;
  R.x=new Float32Array(N);R.z=new Float32Array(N);R.tx=new Float32Array(N);R.tz=new Float32Array(N);R.k=new Float32Array(N);
  for (let i=0;i<N;i++){R.x[i]=pts[i].x;R.z[i]=pts[i].z;}
  R.at=i=>R.open?clamp(i,0,N-1):((i%N)+N)%N;
  for (let i=0;i<N;i++){const a=R.at(i-1),b=R.at(i+1),dx=R.x[b]-R.x[a],dz=R.z[b]-R.z[a],l=Math.hypot(dx,dz)||1;R.tx[i]=dx/l;R.tz[i]=dz/l;}
  for (let i=0;i<N;i++){const a=R.at(i-4),b=R.at(i+4);R.k[i]=wrapA(Math.atan2(R.tx[b],R.tz[b])-Math.atan2(R.tx[a],R.tz[a]))/(8*R.ds);}
}
const roadById=id=>ROADS.find(r=>r.id===id);
const RH=new Map(), rkey=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
ROADS.forEach(R=>{for(let i=0;i<R.N;i++){const k=rkey(R.x[i],R.z[i]);(RH.get(k)||RH.set(k,[]).get(k)).push(R,i);}});
// nearest road sample within ~16 m, or null
function roadNear(x,z,skip) {
  let best=null,bd=1e9;
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const l=RH.get(rkey(x+a*16,z+b*16));if(l)for(let j=0;j<l.length;j+=2){const R=l[j],i=l[j+1];if(R===skip)continue;const d=(R.x[i]-x)**2+(R.z[i]-z)**2;if(d<bd){bd=d;best={R,i};}}}
  if(best)best.d=Math.sqrt(bd); return best;
}
// flat rectangles of tarmac: runway, apron, and the link to the nearest road
const STRIPS=[];
for(const f of FIELDS){const R=roadById(f.isle?'volcano':'coast');let e=0,b=1e9;for(let i=0;i<R.N;i++){const d=Math.abs(R.z[i]-f.az)+Math.abs(R.x[i]-f.x)*.02;if(d<b){b=d;e=R.x[i];}}
  const add=(a,b,z,hd)=>STRIPS.push({x:(a+b)/2,z,hw:Math.abs(a-b)/2,hd});add(f.x-13,f.x+13,f.z,RUN-4);add(f.x+f.dir*13,f.x+f.dir*67,f.az,30);add(f.x+f.dir*67,e,f.az,6);}
const inStrip=(x,z,m=0)=>STRIPS.some(s=>Math.abs(x-s.x)<s.hw+m&&Math.abs(z-s.z)<s.hd+m);
const onTarmac=(x,z)=>{const n=roadNear(x,z);return(n&&n.d<HALF+.8)||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r||inStrip(x,z);};
const headingAt=(R,i)=>Math.atan2(R.tx[i],R.tz[i]);
// point on a road: arc length s from the start line, lateral offset (positive = right of travel)
function roadPoint(R,s,off=0){const f=s/R.ds,i=Math.floor(f),t=f-i,a=R.at(i),b=R.at(i+1);
  const tx=lerp(R.tx[a],R.tx[b],t),tz=lerp(R.tz[a],R.tz[b],t);return{x:lerp(R.x[a],R.x[b],t)-tz*off,z:lerp(R.z[a],R.z[b],t)+tx*off,h:Math.atan2(tx,tz),i:a};}

// ---------- collision ----------
const OB=new Map(), OC=20;
function addObstacle(o){const r=o.r||Math.hypot(o.hw,o.hd);for(let a=Math.floor((o.x-r-3)/OC);a<=Math.floor((o.x+r+3)/OC);a++)for(let b=Math.floor((o.z-r-3)/OC);b<=Math.floor((o.z+r+3)/OC);b++){const k=a*4096+b;(OB.get(k)||OB.set(k,[]).get(k)).push(o);}}
// calls hit(nx,nz,depth) for a circle against nearby obstacles
function collide(x,z,r,hit){
  const l=OB.get(Math.floor(x/OC)*4096+Math.floor(z/OC)); if(!l)return;
  for(const o of l){
    const dx=x-o.x,dz=z-o.z;
    if(o.r){const d=Math.hypot(dx,dz),m=o.r+r;if(d<m&&d>1e-4)hit(dx/d,dz/d,m-d,o);continue;}
    const lx=dx*o.c-dz*o.s,lz=dx*o.s+dz*o.c,qx=clamp(lx,-o.hw,o.hw),qz=clamp(lz,-o.hd,o.hd);
    let nx=lx-qx,nz=lz-qz,d=Math.hypot(nx,nz),dep;
    if(d>=r)continue;
    if(d>1e-4){nx/=d;nz/=d;dep=r-d;}
    else{const ex=o.hw-Math.abs(lx),ez=o.hd-Math.abs(lz);if(ex<ez){nx=Math.sign(lx)||1;nz=0;dep=ex+r;}else{nx=0;nz=Math.sign(lz)||1;dep=ez+r;}}
    hit(nx*o.c+nz*o.s,-nx*o.s+nz*o.c,dep,o);
  }
}
const boxOb=(x,z,w,d,ry,h=99)=>addObstacle({x,z,hw:w/2,hd:d/2,c:Math.cos(ry),s:Math.sin(ry),h});
const blocked=(x,z,r)=>{let b=false;collide(x,z,r,()=>b=true);return b;};
function freeSpot(x,z,r=1.2){for(let k=0;k<60;k++){const a=k*2.4,d=k*.6,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(!blocked(px,pz,r)&&height(px,pz)>SEA+.6)return{x:px,z:pz};}return{x,z};}

// ---------- places ----------
const PLACES=[];
{
  const T=roadById('town'), g=roadPoint(T,T.len*.115,0), side=roadPoint(T,T.len*.115,21);
  PLACES.push({id:'garage',type:'garage',name:'Garage',x:side.x,z:side.z,h:g.h,road:g,r:7});
  for(const R of ROADS)if(R.race){const p=roadPoint(R,-14);PLACES.push({id:'race-'+R.id,type:'race',name:R.name,x:p.x,z:p.z,h:p.h,R,r:6.5,isle:onIsle(p.x)});}
}
const GARAGE=PLACES[0];
const FERRIS={x:228,z:140}, LIGHT={x:409,z:-60};
const CANS=[[-60,-236],[232,172],[404,-48],[-398,20],[8,44],[-262,240],[60,-268],[120,398]];

function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=1;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
function textSprite(text,bg,fg,scale=1){
  const t=canvasTex(512,128,(x,w,h)=>{x.font='700 60px "Saira Condensed",Arial Narrow,sans-serif';const tw=Math.min(480,x.measureText(text).width+56),l=(w-tw)/2;x.fillStyle=bg;x.beginPath();x.roundRect(l,18,tw,92,20);x.fill();x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,67,440);});
  t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,fog:false,depthWrite:false})); s.scale.set(8*scale,2*scale,1); return s;
}

// The player's house: the nearest open plot to the garage that faces a road. Found after the scenery is placed, so nothing else moves.
let HOUSE=null;
function buildHouse(W,add){
  let best=null,bd=1e9;
  for(const R of ROADS)for(let i=0;i<R.N;i+=3)for(const s of[1,-1]){const off=s*(HALF+15),x=R.x[i]-R.tz[i]*off,z=R.z[i]+R.tx[i]*off,n=roadNear(x,z),d=Math.hypot(x-GARAGE.x,z-GARAGE.z);
    if(d>=bd||d<45||n&&n.d<HALF+12||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r+16||height(x,z)<2||blocked(x,z,8.2)||PLACES.some(p=>Math.hypot(p.x-x,p.z-z)<20))continue;best={R,i,s,x,z};bd=d;}
  const{R,i,s,x,z}=best,ry=Math.atan2(R.tz[i]*s,-R.tx[i]*s),c=Math.cos(ry),k=Math.sin(ry),L=(a,b)=>[x+a*c+b*k,z-a*k+b*c],y=Math.max(...[[-5,-4],[5,-4],[-5,4],[5,4]].map(q=>height(...L(...q)))),b=new Bucket(),g=new Bucket();
  const bx=(w,h,d,a,yy,q,col,to=b)=>{const p=L(a,q);to.box(w,h,d,p[0],y+yy,p[1],col,ry);},wall='#e6dfd0',trim='#f6f3ec',stone='#8b8780',wood='#7a4a2b';
  bx(10.6,2.6,8.6,0,-1.05,0,stone);bx(10,3.1,8,0,1.75,0,wall);bx(6.2,2.6,8,-1.9,4.6,0,wall); // two floors, the upper one narrower
  const roof=(w,len,a,yy,h)=>{const e=new THREE.ExtrudeGeometry(poly([[-w/2,0],[w/2,0],[0,h]]),{depth:len,bevelEnabled:false}).translate(0,0,-len/2),p=L(a,0);b.add(e,M4(p[0],y+yy,p[1],0,ry),'#8d4634');};
  roof(7.4,9.2,-1.9,5.9,2.1);const p=L(3.6,0);b.add(new THREE.ExtrudeGeometry(poly([[-2.6,0],[2.4,0],[-2.6,1.5]]),{depth:9,bevelEnabled:false}).translate(0,0,-4.5),M4(p[0]+.2*c,y+3.3,p[1]-.2*k,0,ry),'#8d4634');
  bx(.9,2.4,.9,-3.6,7.4,-1.6,stone);
  bx(1.3,2.25,.14,-1.2,1.38,4.02,wood);bx(1.6,.14,.2,-1.2,2.55,4.06,trim);for(const q of[-1.95,-.45])bx(.14,2.4,.2,q,1.4,4.06,trim);bx(.07,.07,.12,-.75,1.35,4.13,'#d8b45a');
  bx(3.6,.22,2,-1.2,.14,4.9,stone);bx(3.8,.16,2.2,-1.2,2.95,4.95,'#8d4634');for(const q of[-2.8,.4])bx(.16,2.8,.16,q,1.5,5.75,trim);
  bx(2.9,2.4,.12,3.1,1.45,4.02,'#c9c5ba');for(let q=0;q<4;q++)bx(2.8,.05,.05,3.1,.75+q*.55,4.1,'#9d998f'); // car port door
  const win=(w,h,a,yy,q)=>{const f=Math.sign(q);bx(w+.24,h+.24,.1,a,yy,q,trim);bx(w,h,.06,a,yy,q+.05*f,'#ffffff',g);bx(.06,h,.05,a,yy,q+.09*f,trim);bx(w,.06,.05,a,yy,q+.09*f,trim);};
  win(1.5,1.3,-3.7,1.75,4.02);win(1.5,1.3,-3.4,4.7,4.02);win(1.5,1.3,-.5,4.7,4.02);win(1.8,1.2,-2.5,1.8,-4.02);win(1.8,1.2,2.4,1.8,-4.02);
  for(const q of[-4.4,.95]){bx(1.1,.5,.7,q,.35,4.75,wood);b.add(new THREE.IcosahedronGeometry(.55,1),M4(...(v=>[v[0],y+.85,v[1]])(L(q,4.75))),'#4f6d33');}
  for(let q=5.6;q<13.4;q+=.9){const v=L(-1.2,q+.3),w=L(3.1,q+.3);b.box(1.5,.16,.72,v[0],height(...v)+.04,v[1],'#a29d92',ry);b.box(3,.14,.86,w[0],height(...w)+.04,w[1],'#8f8c85',ry);}
  const mb=L(-3.2,12.6),my=height(...mb);b.box(.1,1.1,.1,mb[0],my+.55,mb[1],wood,ry);b.box(.26,.28,.5,mb[0],my+1.2,mb[1],'#2f6f8f',ry);
  add(b.geo(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const glass=new THREE.MeshLambertMaterial({color:'#2a3a44',emissive:'#ffcf87',emissiveIntensity:0});add(g.geo(),glass,false);W.night.push(n=>glass.emissiveIntensity=n*1.1);
  boxOb(x,z,10.2,8.2,ry,9);const door=L(-1.2,8.4),road=roadPoint(R,i*R.ds,s*3.4);if(s<0)road.h+=Math.PI;
  const sg=textSprite('HOME','#2f6f8f','#ffffff',1.1),sp=L(-1,0);sg.position.set(sp[0],y+10.2,sp[1]);W.scene.add(sg);
  HOUSE={id:'house',type:'house',name:'Your house',x:door[0],z:door[1],h:ry,road,r:4};PLACES.push(HOUSE);
}

// Airport buildings, the pizza truck, the taxi stand, and huts on Volcano Island.
function buildPlaces(W,add,lamps){
  const b=new Bucket(),late=W.late=[],sign=(t,bg,x,y,z,k=1.1)=>{const s=textSprite(t,bg,'#ffffff',k);s.position.set(x,y,z);W.scene.add(s);};
  for(const[i,f]of FIELDS.entries()){const d=f.dir,X=o=>f.x+d*o,y=FLAT;
    const hx=X(46),hz=f.az+44;b.box(20,5,15,hx,y+2.4,hz,'#c5c9c8');b.add(new THREE.CylinderGeometry(7.5,7.5,20.4,24,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateX(-Math.PI/2),M4(hx,y+4.8,hz,0,0,0,1,.55,1),'#8f3d33');b.box(12,4.4,.3,hx,y+2.2,hz-7.5,'#3a4448');for(let k=0;k<5;k++)b.box(.12,4.4,.1,hx-4.8+k*2.4,y+2.2,hz-7.7,'#59656a');boxOb(hx,hz,20.4,15.4,0,10);
    const tx=X(60),tz=f.az-42;b.box(4.4,11,4.4,tx,y+5.4,tz,'#dcd8cc');b.box(6.2,.5,6.2,tx,y+11.1,tz,'#8f3d33');b.box(5.4,2.4,5.4,tx,y+12.5,tz,'#27414c');for(const q of[-1,1])for(const e of[-1,1])b.box(.2,2.5,.2,tx+q*2.7,y+12.5,tz+e*2.7,'#dcd8cc');b.box(6.4,.4,6.4,tx,y+13.9,tz,'#dcd8cc');b.box(.12,4,.12,tx,y+16,tz,'#e4412f');boxOb(tx,tz,4.6,4.6,0,16);
    b.box(.14,5,.14,X(-19),y+2.5,f.z-90,'#e9e7df');b.add(new THREE.CylinderGeometry(.55,.28,2.6,10,1,true),M4(X(-19)+1.3,y+4.8,f.z-90,0,0,Math.PI/2+.12),'#ff6a1f');
    for(let z=-RUN+4;z<=RUN-4;z+=20)for(const s of[-1,1]){lamps.box(.3,.22,.3,f.x+s*13.6,y+.2,f.z+z);}
    sign(f.name,'#1f5f8f',X(46),y+13.5,f.az+44,1.5);
    late.push({id:'air'+i,type:'air',name:f.name,f,x:X(53),z:f.az+14,h:d*Math.PI/2,r:6,isle:!!f.isle}); }
  const T=roadById('town'),spot=(s,side)=>{const p=roadPoint(T,s,side*13),q=roadPoint(T,s,side*5);return{...p,road:q,y:height(p.x,p.z)};};
  { const p=spot(830,1),h=p.h,c=Math.cos(h),s=Math.sin(h),B=(w,hh,l,a,y,z,col)=>b.box(w,hh,l,p.x+a*c+z*s,p.y+y,p.z-a*s+z*c,col,h); // food truck, its counter faces the road
    B(2.3,2.3,4.6,0,1.75,-.4,'#d8402f');B(2.34,.5,4.64,0,1.05,-.4,'#f4ecd8');B(2.1,1.5,1.2,0,1.3,2.5,'#d8402f');B(2.12,.6,.9,0,1.75,2.55,'#22343a');for(const a of[-1,1])for(const z of[-1.7,2.1])b.add(new THREE.CylinderGeometry(.42,.42,.3,16).rotateZ(Math.PI/2),M4(p.x+a*c+z*s,p.y+.45,p.z-a*s+z*c,0,h),'#1c1c1e');
    const side=1;B(.1,1,2.6,side*1.16,2.2,-.4,'#2b2320');for(let k=0;k<6;k++)B(1.1,.08,.44,side*1.65,2.95,-1.5+k*.44,k%2?'#ffffff':'#d8402f');B(.5,.08,2.6,side*1.4,1.65,-.4,'#f4ecd8');b.add(new THREE.CylinderGeometry(.75,.75,.16,24),M4(p.x,p.y+3.7,p.z,Math.PI/2,h),'#e9b44c');b.add(new THREE.CylinderGeometry(.62,.62,.2,24),M4(p.x,p.y+3.7,p.z,Math.PI/2,h),'#d8542f');B(.1,.9,.1,0,3.1,0,'#33393b');
    boxOb(p.x,p.z,2.5,6,h,4);sign('PIZZA JOB','#d8402f',p.x,p.y+6,p.z);late.push({id:'job-pizza',type:'job',job:'pizza',name:'Pizza truck',x:p.road.x,z:p.road.z,h,road:p.road,r:5}); }
  { const p=spot(430,-1),h=p.h,c=Math.cos(h),s=Math.sin(h),B=(w,hh,l,a,y,z,col)=>b.box(w,hh,l,p.x+a*c+z*s,p.y+y,p.z-a*s+z*c,col,h); // taxi shelter
    B(2.4,.2,5.4,0,.1,0,'#a5a197');for(const z of[-2.5,2.5])for(const a of[-1,1])B(.12,2.7,.12,a,1.4,z,'#33393b');B(2.8,.24,5.8,0,2.85,0,'#f0b51f');for(let k=0;k<12;k++)B(2.84,.24,.24,0,2.62,-2.64+k*.48,k%2?'#17191c':'#f6f3ea');B(.5,.12,4,.6,.75,0,'#7a4a2b');B(.12,.6,.12,.6,.4,-1.6,'#33393b');B(.12,.6,.12,.6,.4,1.6,'#33393b');
    boxOb(p.x,p.z,2.6,5.6,h,4);sign('TAXI JOB','#c98a00',p.x,p.y+5,p.z);late.push({id:'job-taxi',type:'job',job:'taxi',name:'Taxi stand',x:p.road.x,z:p.road.z,h,road:p.road,r:5}); }
  late.push({id:'ferris',type:'ferris',name:'Ferris wheel',x:FERRIS.x,z:FERRIS.z+11,h:Math.PI,r:4.5});
  { const V=roadById('volcano'),q=rng(19);for(let k=0;k<16;k++){const s=V.len*(k+.3)/16,p=roadPoint(V,s,(k%2?1:-1)*17),r=roadNear(p.x,p.z);if(r&&r.d<14||fieldMask(p.x,p.z)>0||inStrip(p.x,p.z,8)||height(p.x,p.z)<1.5||Math.hypot(p.x-ISLE.x,p.z-ISLE.z)<165)continue;
      const y=height(p.x,p.z),h=p.h+(k%2?Math.PI/2:-Math.PI/2);b.box(6,.5,5.4,p.x,y+.3,p.z,'#7a5a3c',h);b.box(5,2.6,4.4,p.x,y+1.8,p.z,['#e2c48d','#d99a6c','#8fb7a6'][k%3],h);b.add(new THREE.ConeGeometry(4.6,2.6,4).rotateY(Math.PI/4),M4(p.x,y+4.3,p.z,0,h),'#a5834d');b.box(1.1,1.9,.1,p.x+Math.sin(h)*2.23,y+1.5,p.z+Math.cos(h)*2.23,'#5a3d28',h);boxOb(p.x,p.z,5.4,4.8,h,6);} }
  add(b.geo(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
}

function buildWorld(scene) {
  const R=rng(77), W={spin:[],night:[],tiles:[],far:[],scene}, std=o=>new THREE.MeshStandardMaterial(o), vc=({roughness,...o}={})=>new THREE.MeshLambertMaterial({vertexColors:true,...o}); // cheap lighting for the scenery
  const add=(geo,mat,cast=true,recv=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=recv;scene.add(m);return m;};

  const speck=(w,base,n,fn)=>canvasTex(w,w,(x)=>{x.fillStyle=base;x.fillRect(0,0,w,w);const q=rng(n);fn(x,q,w);},true);
  const tex=t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=1;return t;};
  // wraps blotches round the edges so the tile has no seam
  const dab=(x,w,px,py,rr,st)=>{x.fillStyle=st;for(const a of[-w,0,w])for(const b of[-w,0,w]){if(px+a<-rr||px+a>w+rr||py+b<-rr||py+b>w+rr)continue;x.beginPath();x.arc(px+a,py+b,rr,0,7);x.fill();}};
  const asphalt=tex(speck(512,'#e2e2e2',11,(x,q,w)=>{for(let i=0;i<40;i++){const v=q()<.5?0:255;dab(x,w,q()*w,q()*w,20+q()*60,`rgba(${v},${v},${v},.035)`);}for(let i=0;i<26000;i++){const v=q()<.55?60+q()*60:225+q()*30;x.fillStyle=`rgba(${v},${v},${v},${.25+q()*.4})`;x.fillRect(q()*w,q()*w,1+q()*1.6,1+q()*1.6);}
    x.strokeStyle='rgba(25,25,25,.5)';x.lineWidth=1.3;for(let i=0;i<4;i++){let a=60+q()*390,b=60+q()*390,d=q()*6;x.beginPath();x.moveTo(a,b);for(let k=0;k<12;k++){d+=(q()-.5)*1.1;a=clamp(a+Math.cos(d)*9,4,508);b=clamp(b+Math.sin(d)*9,4,508);x.lineTo(a,b);}x.stroke();}}));
  const grassT=tex(speck(512,'#c9cdbd',12,(x,q,w)=>{for(let i=0;i<60;i++)dab(x,w,q()*w,q()*w,14+q()*50,q()<.5?'rgba(60,70,30,.08)':'rgba(255,250,200,.08)');for(let i=0;i<15000;i++){const v=q(),a=q()*w,b=q()*w,l=3+q()*8,d=(q()-.5)*5;x.strokeStyle=v<.45?`rgba(45,60,25,${.2+q()*.3})`:v<.9?`rgba(245,250,200,${.15+q()*.3})`:`rgba(190,160,90,${.3})`;x.lineWidth=.8+q();x.beginPath();x.moveTo(a,b);x.lineTo(a+d,b-l);x.stroke();}}));
  asphalt.anisotropy=2;grassT.anisotropy=2; // sharper filtering here is the costliest thing on weak graphics chips
  const wuv=(g,sc)=>{const p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=p.getX(i)/sc;u[i*2+1]=p.getZ(i)/sc;}g.setAttribute('uv',new THREE.BufferAttribute(u,2));return g;};
  // ground
  for(let i=0;i<231*231;i++)R(); // keeps the scenery where it was before the ground mesh got lighter
  { const G=rng(3),n=160,size=1150,g=new THREE.PlaneGeometry(size,size,n,n);g.rotateX(-Math.PI/2);
    const p=g.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color(),grass=new THREE.Color('#67813f'),grass2=new THREE.Color('#8a9552'),sand=new THREE.Color('#dcc79b'),town=new THREE.Color('#a9a596'),wet=new THREE.Color('#a08a62');
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);p.setY(i,height(x,z));
      c.copy(grass).lerp(grass2,clamp(.5+.5*Math.sin(x/23+Math.sin(z/31)*2)*Math.cos(z/27)+G()*.24-.12,0,1));
      c.lerp(town,(1-smooth(120,185,Math.hypot(x*.95,(z-70)*1.25)))*.85); c.lerp(sand,smooth(408,424,r+8*Math.sin(Math.atan2(z,x)*9))); c.lerp(wet,smooth(446,462,r));c.lerp(grass2,fieldMask(x,z)*.9);
      col.set([c.r,c.g,c.b],i*3);}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();add(wuv(g,7),vc({map:grassT}),false); }

  { // Volcano Island: dark sand, jungle, bare rock and a lake of lava
    const G=rng(8),n=116,g=new THREE.PlaneGeometry(860,860,n,n);g.rotateX(-Math.PI/2);g.translate(ISLE.x+10,0,ISLE.z);
    const p=g.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color(),a=new THREE.Color('#4f7a3a'),b=new THREE.Color('#6f8a42'),sand=new THREE.Color('#8f7f6c'),rock=new THREE.Color('#5c4c44'),ash=new THREE.Color('#38302e');
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),u=x-ISLE.x,v=z-ISLE.z,d=Math.hypot(u,v),w=d+14*Math.sin(Math.atan2(v,u)*11)+G()*8;p.setY(i,height(x,z));
      c.copy(a).lerp(b,clamp(.5+.5*Math.sin(u/19)*Math.cos(v/23)+G()*.3-.15,0,1));c.lerp(rock,1-smooth(95,150,w));c.lerp(ash,1-smooth(30,85,w));c.lerp(sand,smooth(272,290,d));c.lerp(b,fieldMask(x,z)*.9);col.set([c.r,c.g,c.b],i*3);}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();W.far.push(add(wuv(g,7),vc({map:grassT}),false));
    const lava=new THREE.MeshBasicMaterial({color:'#ff6a1c'}),y=60.5,l=new THREE.Mesh(new THREE.CircleGeometry(20,40).rotateX(-Math.PI/2),lava);l.position.set(ISLE.x,y,ISLE.z);scene.add(l);W.far.push(l);
    const spr=(k,o)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT_TEX,transparent:true,depthWrite:false,...o}));s.scale.setScalar(k);scene.add(s);W.far.push(s);return s;};
    const glow=spr(110,{color:'#ff5a1c',opacity:.3,blending:THREE.AdditiveBlending});glow.position.set(ISLE.x,86,ISLE.z);W.night.push(n=>glow.material.opacity=.18+n*.55);
    const puffs=[];for(let i=0;i<9;i++)puffs.push(spr(30,{color:'#8d8683',opacity:0}));let t=0;
    W.night.push(n=>puffs.forEach(s=>s.material.color.set('#8d8683').lerp(Bucket.tmp.set('#2b2526'),n)));
    W.spin.push(dt=>{t+=dt;lava.color.setHSL(.045+.012*Math.sin(t*1.7),1,.55+.05*Math.sin(t*2.3));puffs.forEach((s,i)=>{const k=(t*.045+i/9)%1;s.position.set(ISLE.x+k*k*70+Math.sin(i*5)*6,70+k*130,ISLE.z+Math.cos(i*3)*6+k*20);s.scale.setScalar(26+k*75);s.material.opacity=.5*Math.sin(Math.min(1,k*4)*Math.PI/2)*(1-k);});}); }

  // sea
  const waves=canvasTex(256,256,(x,w)=>{const im=x.createImageData(w,w),H=(a,b)=>{let h=0;for(const[k,l,m,p]of[[1,2,1,0],[3,-2,.6,1],[-4,5,.4,2],[7,4,.28,4],[-9,8,.2,3],[13,-11,.14,5],[19,17,.1,1]])h+=m*Math.sin((a*k+b*l)/w*6.2832+p);return h;};
    for(let j=0;j<w;j++)for(let i=0;i<w;i++){const dx=(H(i+1,j)-H(i-1,j))*3.2,dy=(H(i,j+1)-H(i,j-1))*3.2,l=Math.hypot(dx,dy,1),k=(j*w+i)*4;im.data[k]=127.5-127.5*dx/l;im.data[k+1]=127.5-127.5*dy/l;im.data[k+2]=127.5+127.5/l;im.data[k+3]=255;}x.putImageData(im,0,0);},true);waves.repeat.set(520,520);
  W.seaMat=std({color:'#11505f',roughness:.12,metalness:.3,normalMap:waves,normalScale:new THREE.Vector2(.55,.55)});W.waves=waves;
  { const g=new THREE.PlaneGeometry(10000,10000,1,1);g.rotateX(-Math.PI/2);g.translate(-850,0,0);W.sea=add(g,W.seaMat,false,false);W.sea.position.y=SEA;
    const f=new THREE.RingGeometry(455,462,180);f.rotateX(-Math.PI/2);const foam=add(f,new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.22,depthWrite:false}),false,false);foam.position.y=SEA+.05;W.foam=foam;const f2=add(new THREE.RingGeometry(318,325,140).rotateX(-Math.PI/2),foam.material,false,false);f2.position.set(ISLE.x,SEA+.05,ISLE.z); }

  // roads
  const ribbon=(b,Ro,i0,i1,o0,o1,y,colFn,keep,shade)=>{
    if(o0>o1)[o0,o1]=[o1,o0]; const cross=Math.max(1,Math.ceil((o1-o0)/3.5));
    for(let i=i0;i<i1;i++){ if(keep&&!keep(i))continue; const a=Ro.at(i),c=Ro.at(i+1);b.tmp.set(colFn(i));
      for(let k=0;k<cross;k++){const u0=lerp(o0,o1,k/cross),u1=lerp(o0,o1,(k+1)/cross);
        const P=(j,u)=>{const x=Ro.x[j]-Ro.tz[j]*u,z=Ro.z[j]+Ro.tx[j]*u;return[x,height(x,z)+y,z];};
        const A=P(a,u0),B=P(a,u1),C=P(c,u1),D=P(c,u0);
        b.p.push(...A,...B,...C,...A,...C,...D);for(const u of[u0,u1,u1,u0,u1,u0]){const m=shade?shade(u):1;b.n.push(0,1,0);b.c.push(b.tmp.r*m,b.tmp.g*m,b.tmp.b*m);}}}};
  const rb=()=>({p:[],n:[],c:[],tmp:new THREE.Color()});
  const rmesh=(b,order)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
    return add(wuv(g,5),vc({side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-order,polygonOffsetUnits:-order*4,map:asphalt}),false);};
  const walk=rb(),tar=rb(),line=rb();
  const clear=(Ro,off,m)=>i=>{const a=Ro.at(i),x=Ro.x[a]-Ro.tz[a]*off,z=Ro.z[a]+Ro.tx[a]*off,n=roadNear(x,z,Ro);return(!n||n.d>HALF+m)&&Math.hypot(x-PAD.x,z-PAD.z)>PAD.r;};
  for(const Ro of ROADS){const n=Ro.open?Ro.N-1:Ro.N;
    if(Ro.walk)for(const s of[-1,1])ribbon(walk,Ro,0,n,s*HALF,s*(HALF+3.2),.07,i=>i%2?'#b9b5aa':'#afaba0');
    ribbon(tar,Ro,0,n,-HALF,HALF,.1,()=>'#6a6b6e',null,u=>1-.13*Math.exp(-(((Math.abs(u)-3.5)/1.3)**2))); // darker where tyres run
    for(const s of[-1,1]){const cl=clear(Ro,s*HALF,.3);
      ribbon(line,Ro,0,n,s*(HALF-.55),s*(HALF-.35),.14,()=>'#dcdad0',cl);
      // red and white kerbs on the tight stuff
      if(!Ro.walk)ribbon(line,Ro,0,n,s*(HALF-.1),s*(HALF+.8),.15,i=>(i>>1)%2?'#b5372c':'#dedbd0',i=>cl(i)&&Math.abs(Ro.k[Ro.at(i)])>.013);}
    const cc=clear(Ro,0,1); ribbon(line,Ro,0,n,-.09,.09,.14,()=>'#d9a93a',i=>i%6<3&&cc(i));
    if(Ro.race)for(let k=0;k<14;k++)for(let j=0;j<2;j++)ribbon(line,Ro,j,j+1,-HALF+k,-HALF+k+1,.16,()=>(k+j)%2?'#17191c':'#ffffff');
  }
  { // practice pad
    const c=tar.tmp.set('#626366'),y=.09,ring=6,seg=40;for(let a=0;a<ring;a++)for(let b=0;b<seg;b++){const P=(i,j)=>{const r=PAD.r*i/ring,t=j/seg*Math.PI*2,x=PAD.x+Math.cos(t)*r,z=PAD.z+Math.sin(t)*r;return[x,height(x,z)+y,z];};tar.p.push(...P(a,b),...P(a+1,b+1),...P(a+1,b),...P(a,b),...P(a,b+1),...P(a+1,b+1));for(let q=0;q<6;q++){tar.n.push(0,1,0);tar.c.push(c.r,c.g,c.b);}}
    const arc=(r0,r1,col)=>{line.tmp.set(col);for(let b=0;b<72;b++){const P=(r,j)=>{const t=j/72*Math.PI*2,x=PAD.x+Math.cos(t)*r,z=PAD.z+Math.sin(t)*r;return[x,height(x,z)+.15,z];};line.p.push(...P(r0,b),...P(r1,b+1),...P(r1,b),...P(r0,b),...P(r0,b+1),...P(r1,b+1));for(let q=0;q<6;q++){line.n.push(0,1,0);line.c.push(line.tmp.r,line.tmp.g,line.tmp.b);}}};
    arc(PAD.r-1,PAD.r-.6,'#dcdad0');arc(14,14.4,'#ffc94a');arc(27,27.3,'#dcdad0');
  }
  { // airfields
    const pave=(b,x0,x1,z0,z1,y,col)=>{if(x0>x1)[x0,x1]=[x1,x0];const c=b.tmp.set(col),nx=Math.ceil((x1-x0)/6),nz=Math.ceil((z1-z0)/6),P=(i,j)=>{const x=lerp(x0,x1,i/nx),z=lerp(z0,z1,j/nz);return[x,height(x,z)+y,z];};
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){b.p.push(...P(i,j),...P(i+1,j+1),...P(i+1,j),...P(i,j),...P(i,j+1),...P(i+1,j+1));for(let q=0;q<6;q++){b.n.push(0,1,0);b.c.push(c.r,c.g,c.b);}}};
    for(const s of STRIPS)pave(tar,s.x-s.hw,s.x+s.hw,s.z-s.hd,s.z+s.hd,.09,s.hd>100?'#56585c':'#6a6b6e');
    for(const f of FIELDS){const w='#e6e4da',R2=RUN-4;for(let z=-R2+40;z<R2-46;z+=22)pave(line,f.x-.3,f.x+.3,f.z+z,f.z+z+12,.14,w);for(const s of[-1,1]){pave(line,f.x+s*12.2-.2,f.x+s*12.2+.2,f.z-R2,f.z+R2,.14,w);for(let k=0;k<8;k++)pave(line,f.x-10+k*2.7,f.x-8.6+k*2.7,f.z+s*(R2-13)-9,f.z+s*(R2-13)+9,.14,w);}
      const a=f.x+f.dir*13,b=f.ax-f.dir*6;pave(line,a,b,f.az-8.2,f.az-7.8,.14,'#e0b13c');} }
  rmesh(walk,1);rmesh(tar,2);rmesh(line,3);

  // buildings
  const taken=[{x:GARAGE.x,z:GARAGE.z,r:24},{x:FERRIS.x,z:FERRIS.z,r:26},{x:PAD.x,z:PAD.z,r:PAD.r+8},...CANS.map(c=>({x:c[0],z:c[1],r:5}))];
  const ok=(x,z,r,rd=HALF+4)=>{for(let a=0;a<8;a++){const n=roadNear(x+Math.cos(a*.785)*r,z+Math.sin(a*.785)*r);if(n&&n.d<rd)return false;}const m=roadNear(x,z);if(m&&m.d<rd+r*.7)return false;return Math.hypot(x,z)+r<415&&!taken.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+r);};
  const wall=new Bucket(),plain=new Bucket(),roofs=new Bucket();
  const wallCols=['#d8cbb4','#b98a6c','#a0604a','#d9d5cb','#a3aeae','#c4ac7c','#a98078','#b7bbb4'];
  const awn=['#8e2f28','#2d5a55','#b0843a','#33506e','#d6d3ca'];
  const pick=a=>a[Math.floor(R()*a.length)];
  const facade=(w,h,d,x,y,z,ry,col)=>{const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,sz=[d,d,0,0,w,w];
    for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;if(sz[f])u.setXY(i,u.getX(i)*Math.max(1,Math.round(sz[f]/4))/4,u.getY(i)*Math.max(1,Math.round(h/3.6))/4);else u.setXY(i,.01,.03);}
    wall.add(g,M4(x,y+h/2,z,0,ry,0),col);};
  const base=(x,z,r)=>Math.min(height(x,z),height(x+r,z),height(x-r,z),height(x,z+r),height(x,z-r))-.4;
  const tower=(x,z,w,d,h,ry)=>{const y=base(x,z,Math.max(w,d)/2),col=pick(wallCols),c=Math.cos(ry),s=Math.sin(ry);
    const loc=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c];
    plain.box(w+.3,4.6,d+.3,x,y+2.3,z,pick(['#77787a','#8b8274','#6a7073']),ry);
    for(const[f,l]of[[0,w],[1,d]])for(const sg of[-1,1])for(let k=0;k<Math.floor(l/5);k++){const o=(k-(Math.floor(l/5)-1)/2)*5,p=f?loc(sg*(w/2+.7),o):loc(o,sg*(d/2+.7));const aw=pick(awn),q=ry+(f?Math.PI/2:0);plain.box(4.2,.5,1.5,p[0],y+3.9,p[1],aw,q);plain.box(3.7,2.7,1.5,p[0]-(f?sg*c:sg*s)*.6,y+2.2,p[1]+(f?sg*s:-sg*c)*.6,'#1f2c31',q);}
    facade(w,h,d,x,y+4.6,z,ry,col);
    let ty=y+4.6+h; plain.box(w+.5,.7,d+.5,x,ty,z,'#c9c4b8',ry);
    if(h>24&&R()<.7){const k=h*.3;facade(w*.65,k,d*.65,x,ty,z,ry,col);ty+=k;plain.box(w*.65+.5,.6,d*.65+.5,x,ty,z,'#c9c4b8',ry);if(R()<.5)plain.box(.25,9,.25,x,ty+4.5,z,'#e4412f',ry);}
    else{const p=loc(w*.2,d*.15);plain.box(3,2,2.4,p[0],ty+1.2,p[1],'#aeb6b5',ry);const q=loc(-w*.22,-d*.2);if(R()<.6)plain.add(new THREE.CylinderGeometry(1.3,1.3,2.6,10),M4(q[0],ty+1.8,q[1]),'#b06a45');}
    boxOb(x,z,w+.5,d+.5,ry,h+5);taken.push({x,z,r:Math.hypot(w,d)/2-1});};
  const house=(x,z,ry)=>{const w=9+R()*3,d=8+R()*2,h=3.6+(R()<.4?3.2:0),y=base(x,z,6),c=Math.cos(ry),s=Math.sin(ry);
    facade(w,h+.6,d,x,y,z,ry,pick(wallCols));
    const t=new THREE.CylinderGeometry(.01,1,1,4,1);t.rotateY(Math.PI/4);roofs.add(t,M4(x,y+h+1.9,z,0,ry,0,(w+1.6)*.71,2.7,(d+1.6)*.71),pick(['#8d4a36','#7a3e31','#4c5558','#93603f']));
    plain.box(1.2,2.3,.2,x+s*(d/2+.05),y+1.6,z+c*(d/2+.05),pick(awn),ry);
    boxOb(x,z,w,d,ry,h+3);taken.push({x,z,r:6});};
  // towers line up with the closest street
  for(let gx=-210;gx<=215;gx+=23)for(let gz=-85;gz<=235;gz+=23){const x=gx+(R()-.5)*8,z=gz+(R()-.5)*8,dc=Math.hypot(x,z-70);if(dc>205)continue;
    const n=roadNear(x,z)||roadNear(x+12,z)||roadNear(x,z+12),ry=n?headingAt(n.R,n.i):0,w=12+R()*6,d=12+R()*6;
    if(ok(x,z,Math.max(w,d)*.62))tower(x,z,w,d,Math.max(7.2,(1-dc/215)*46*(.45+R()*.75)),ry);}
  for(let k=0;k<900;k++){const a=R()*6.283,r=190+Math.sqrt(R())*215,x=Math.cos(a)*r,z=Math.sin(a)*r;if(z<-130&&R()<.6)continue;
    const n=roadNear(x,z);if(!n||!ok(x,z,7.5))continue;house(x,z,headingAt(n.R,n.i)+Math.PI/2);}
  const facadeDraw=lit=>(x,w)=>{const q=rng(5),z=rng(8),c=w/4;x.fillStyle=lit?'#000':'#efefef';x.fillRect(0,0,w,w);
    if(!lit){for(let r=0;r<64;r++)for(let k=0;k<32;k++){const v=214+z()*34|0;x.fillStyle=`rgb(${v},${v-3},${v-6})`;x.fillRect(k*w/32+(r%2)*w/64+.6,r*w/64+.6,w/32-1.2,w/64-1.2);}for(let i=0;i<4;i++){const g=x.createLinearGradient(0,i*c+c*.8,0,i*c+c);g.addColorStop(0,'rgba(40,35,30,.0)');g.addColorStop(1,'rgba(40,35,30,.22)');x.fillStyle=g;x.fillRect(0,i*c+c*.8,w,c*.2);}}
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=q(),X=i*c,Y=j*c,R=(a,b,d,e,f)=>{x.fillStyle=f;x.fillRect(X+c*a,Y+c*b,c*d,c*e);};
      if(lit){if(v<.5){const g=x.createLinearGradient(0,Y+c*.2,0,Y+c*.78);g.addColorStop(0,v<.38?'#ffcf8a':'#cfe0ea');g.addColorStop(1,v<.38?'#a8672c':'#6f8792');x.fillStyle=g;x.fillRect(X+c*.24,Y+c*.2,c*.52,c*.58);R(.485,.2,.03,.58,'#1a1208');}}
      else{R(.18,.13,.64,.05,'#d8d3c8');R(.2,.17,.6,.64,'#3b3d3e');const g=x.createLinearGradient(X,Y+c*.2,X+c*.3,Y+c*.8);g.addColorStop(0,'#8fa9b8');g.addColorStop(.45,'#4c6270');g.addColorStop(.5,'#2c3a43');g.addColorStop(1,'#1d272d');x.fillStyle=g;x.fillRect(X+c*.23,Y+c*.2,c*.54,c*.58);
        if(v>.6)R(.23,.2,.54,.1+v*.2,'rgba(222,214,198,.85)');else if(v>.4){R(.23,.2,.12,.58,'rgba(214,205,190,.8)');R(.65,.2,.12,.58,'rgba(214,205,190,.8)');}
        R(.48,.2,.04,.58,'#3b3d3e');R(.23,.42,.54,.025,'#3b3d3e');R(.15,.8,.7,.05,'#e3dfd4');R(.15,.85,.7,.035,'rgba(20,18,15,.35)');if(v<.18){R(.3,.86,.3,.13,'#c2c4c2');R(.33,.89,.24,.02,'#777');R(.33,.93,.24,.02,'#777');}}}};
  const ft=tex(canvasTex(1024,1024,facadeDraw(false),true)),fl=tex(canvasTex(512,512,facadeDraw(true),true));
  W.wallMat=vc({map:ft,emissiveMap:fl,emissive:'#ffffff',emissiveIntensity:0});
  add(wall.geo(),W.wallMat);add(roofs.geo(),vc({flatShading:true}));

  // garage building
  { const G=GARAGE,away=roadPoint(roadById('town'),roadById('town').len*.115,38),y=height(G.x,G.z),ry=G.h-Math.PI/2; // front faces the street
    const c=Math.cos(ry),s=Math.sin(ry),L=(lx,lz)=>[away.x+lx*c+lz*s,away.z-lx*s+lz*c],bx=(w,h,d,lx,ly,lz,col)=>{const p=L(lx,lz);plain.box(w,h,d,p[0],y+ly,p[1],col,ry);};
    G.face=ry; const f=Math.sign((G.x-away.x)*s+(G.z-away.z)*c)||1;
    bx(26,7,14,0,3.5,0,'#c9c6bd');bx(27,.8,15,0,7.2,0,'#33383b');bx(26.2,1,14.2,0,5.9,0,'#8e2f28');
    for(const o of[-8,0,8]){bx(6.4,4.8,.3,o,2.4,f*7.05,'#2a3336');for(let k=0;k<4;k++)bx(6,.08,.1,o,.9+k*1.1,f*7.25,'#56656a');}
    const sgn=textSprite('GARAGE','#e4412f','#ffffff',1.5),p=L(0,f*7.6);sgn.position.set(p[0],y+9.4,p[1]);scene.add(sgn);
    boxOb(away.x,away.z,26.4,14.4,ry,8);
    const ap=new THREE.CircleGeometry(11,32);ap.rotateX(-Math.PI/2);const am=add(ap,std({color:'#85878b',roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),false);am.position.set(G.x,y+.12,G.z);
  }
  // ferris wheel
  { const y=height(FERRIS.x,FERRIS.z),wheel=new THREE.Group(),b=new Bucket(),cab=[];wheel.position.set(FERRIS.x,y+20,FERRIS.z);
    for(const s of[-1,1]){b.add(new THREE.TorusGeometry(16,.28,6,48),M4(0,0,s*1.5),'#ffffff');b.add(new THREE.TorusGeometry(9,.18,6,36),M4(0,0,s*1.5),'#ffc94a');for(let i=0;i<6;i++)b.box(.22,32,.22,0,0,s*1.5,'#ffffff',0,0,i*Math.PI/6);
      for(const q of[-1,1])plain.box(.8,22.5,.8,FERRIS.x+q*5.2,y+9.4,FERRIS.z+s*2.6,'#e4412f',0,0,q*.48);}
    b.add(new THREE.CylinderGeometry(1,1,6,14),M4(0,0,0,Math.PI/2),'#e4412f');const wm=new THREE.Mesh(b.geo(),vc());wm.castShadow=true;wheel.add(wm);
    for(let i=0;i<12;i++){const k=new Bucket().box(2.2,1.3,2.2,0,-1.4,0,awn[i%4]).box(2.3,.25,2.3,0,.4,0,'#ffffff').box(.12,1.7,.12,1,-.3,1,'#ffffff').box(.12,1.7,.12,-1,-.3,-1,'#ffffff'),m=new THREE.Mesh(k.geo(),wm.material);const a=i/12*6.283;m.position.set(Math.cos(a)*16,Math.sin(a)*16,0);wheel.add(m);cab.push(m);}
    W.ferris={wheel,cab,speed:.12};scene.add(wheel);W.spin.push(dt=>{wheel.rotation.z+=dt*W.ferris.speed;cab.forEach(m=>m.rotation.z=-wheel.rotation.z);});
    plain.box(14,.8,9,FERRIS.x,y+.2,FERRIS.z,'#d8d0bf');boxOb(FERRIS.x,FERRIS.z,14,9,0,30); }
  // lighthouse
  { const y=height(LIGHT.x,LIGHT.z)-.5,cy=(a,b,h,yy,col)=>plain.add(new THREE.CylinderGeometry(a,b,h,18),M4(LIGHT.x,y+yy,LIGHT.z),col);
    for(let i=0;i<5;i++)cy(3.4-i*.35,3.75-i*.35,5,2.5+i*5,i%2?'#e4412f':'#ffffff');cy(3,3,.5,25.2,'#2d3a3e');cy(1.5,1.5,3,26.8,'#ffe9a8');cy(.1,2.1,2,29.2,'#e4412f');addObstacle({x:LIGHT.x,z:LIGHT.z,r:4});taken.push({x:LIGHT.x,z:LIGHT.z,r:8});
    const beam=new THREE.Mesh(new THREE.ConeGeometry(9,130,20,1,true).translate(0,-65,0).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#fff2bf',transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));beam.position.set(LIGHT.x,y+26.8,LIGHT.z);scene.add(beam);W.spin.push(dt=>beam.rotation.y+=dt*.5);W.night.push(n=>beam.material.opacity=n*.1); }
  // container stacks at the docks, beach umbrellas
  for(let k=0;k<70;k++){const x=300+R()*70,z=120+R()*150,ry=R()<.5?0:1.57;if(!ok(x,z,6.5))continue;const y=height(x,z),n=1+Math.floor(R()*3);for(let i=0;i<n;i++)plain.box(12,2.6,2.5,x,y+1.2+i*2.62,z,pick(['#e4412f','#00897f','#1f7fd1','#ffb400','#c9d0d3']),ry);boxOb(x,z,12,2.5,ry,n*2.6);taken.push({x,z,r:6});}
  for(let k=0;k<60;k++){const a=R()*6.283,r=426+R()*10,x=Math.cos(a)*r,z=Math.sin(a)*r,y=height(x,z);if(fieldMask(x,z)>0){pick(awn);pick(awn);continue;}plain.box(.1,2.4,.1,x,y+1.1,z,'#ffffff');plain.add(new THREE.ConeGeometry(1.7,.7,8),M4(x,y+2.5,z),pick(awn));plain.box(.8,.12,2,x+1.6,y+.3,z,pick(awn));}
  // start gantries
  for(const Ro of ROADS)if(Ro.race){const p=roadPoint(Ro,0),c=Math.cos(p.h),s=Math.sin(p.h),y=height(p.x,p.z);
    for(const q of[-1,1]){const x=p.x+c*q*9,z=p.z-s*q*9;plain.box(.7,8,.7,x,y+3.5,z,'#e4412f',p.h);addObstacle({x,z,r:.6});taken.push({x,z,r:3});}
    plain.box(18.7,1.8,.6,p.x,y+7.4,p.z,'#f6f3ea',p.h);for(let k=0;k<18;k++)for(let j=0;j<2;j++)if((k+j)%2)plain.box(1,.45,.7,p.x+c*(k-8.5),y+6.75+j*1.3,p.z-s*(k-8.5),'#17191c',p.h);
    const t=textSprite(Ro.name,'#00897f','#ffffff',1.3);t.position.set(p.x,y+10.4,p.z);scene.add(t);}
  // reflector posts: something close by to rush past, so speed can be felt
  for(const Ro of ROADS)if(!Ro.walk)for(let i=6;i<Ro.N-6;i++){if(i%Math.round(16/Ro.ds))continue;for(const s of[1,-1]){const off=s*(HALF+1.1),x=Ro.x[i]-Ro.tz[i]*off,z=Ro.z[i]+Ro.tx[i]*off,n=roadNear(x,z);if(!n||n.d<HALF+.8||Math.hypot(x-GARAGE.x,z-GARAGE.z)<16||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r+1||inStrip(x,z,1))continue;
    const y=height(x,z),h=Math.atan2(Ro.tx[i],Ro.tz[i]);plain.box(.13,1,.07,x,y+.4,z,'#e9e7df',h);plain.box(.135,.16,.075,x,y+.72,z,s>0?'#c8261c':'#e8901a',h);}}
  // street lamps
  const lampHeads=new Bucket(),pools=new Bucket(),pool=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  for(const Ro of ROADS)for(let i=8;i<Ro.N-8;i+=18){const s=(i/18|0)%2?1:-1,off=s*(HALF+2),x=Ro.x[i]-Ro.tz[i]*off,z=Ro.z[i]+Ro.tx[i]*off,n=roadNear(x,z);if(!n||n.d<HALF+1.2||Math.hypot(x-GARAGE.x,z-GARAGE.z)<16||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r+1||inStrip(x,z,1))continue;
    const y=height(x,z),ax=Ro.tz[i]*s,az=-Ro.tx[i]*s,h=Math.atan2(ax,az);plain.box(.16,6.4,.16,x,y+3,z,'#3c4a4e');plain.box(.12,.12,2.2,x+ax*1,y+6.2,z+az*1,'#3c4a4e',h);lampHeads.box(.34,.12,.8,x+ax*2,y+6.1,z+az*2,null,h);addObstacle({x,z,r:.18});
    {const X=x+ax*2.6,Z=z+az*2.6,e=3,rx=Math.atan2(height(X,Z+e)-height(X,Z-e),2*e),rz=Math.atan2(height(X+e,Z)-height(X-e,Z),2*e);pools.add(pool,M4(X,height(X,Z)+.22,Z,-rx,0,rz,17,1,17));}}
  buildPlaces(W,add,lampHeads);
  W.lampMat=std({color:'#fff3d0',emissive:'#ffd58a',emissiveIntensity:.1});add(lampHeads.geo(),W.lampMat,false,false);
  const pm=new THREE.MeshBasicMaterial({map:SOFT_TEX,color:'#c98a3e',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-10,polygonOffsetUnits:-40}),po=add(pools.geo(),pm,false,false);W.night.push(n=>{po.visible=n>.02;pm.opacity=n*.5;});
  add(plain.geo(),vc());

  // trees
  // grouped by 160 m tile so trees behind the camera, or outside the shadow area, are skipped
  const inst=(geo,mat,all,cast=true)=>{const tiles=new Map();for(const t of all){const e=t.m.elements,k=Math.floor(e[12]/160)+','+Math.floor(e[14]/160);(tiles.get(k)||tiles.set(k,[]).get(k)).push(t);}
    for(const list of tiles.values()){const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((t,i)=>{m.setMatrixAt(i,t.m);if(t.c)m.setColorAt(i,Bucket.tmp.set(t.c));});m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);W.tiles.push(m);}};
  const kinds={round:[],pine:[],palm:[]};
  for(let k=0;k<2600;k++){const a=R()*6.283,r=Math.sqrt(R())*432,x=Math.cos(a)*r,z=Math.sin(a)*r,n=roadNear(x,z);if((n&&n.d<HALF+3.6)||taken.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+2))continue;
    const kind=r>395?'palm':z<-120?'pine':R()<.25&&r>200?'pine':'round';if(kind!=='pine'&&r<395&&R()<.45)continue;
    const s=.8+R()*.6,off=fieldMask(x,z)>0||inStrip(x,z,3),t={m:M4(x,height(x,z)-.1,z,0,R()*6,0,s,s,s),c:kind==='pine'?pick(['#4f6b45','#46603f','#5b7449']):kind==='palm'?pick(['#7c9450','#8a9d57']):pick(['#6f8d45','#7f9a4b','#92a152','#b08f45'])};if(!off){kinds[kind].push(t);addObstacle({x,z,r:.35*s});}taken.length<900&&taken.push({x,z,r:1.5});}
  { const q=rng(41);for(let k=0;k<700;k++){const a=q()*6.283,r=112+Math.sqrt(q())*200,x=ISLE.x+Math.cos(a)*r,z=ISLE.z+Math.sin(a)*r,s=.8+q()*.6,n=roadNear(x,z);if(n&&n.d<HALF+4||fieldMask(x,z)>0||inStrip(x,z,4)||height(x,z)<.5||blocked(x,z,2.5))continue;
      const kind=r>268?'palm':q()<.45?'palm':'round',c=['#5f8a3c','#6d9446','#7c9450'][k%3];kinds[kind].push({m:M4(x,height(x,z)-.1,z,0,q()*6,0,s,s,s),c});addObstacle({x,z,r:.35*s});} }
  const leafTex=(w,draw)=>{const t=tex(canvasTex(w,w,draw));t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t;};
  const grey=(q,a)=>{const v=a+q()*(255-a)|0;return`rgb(${v},${v},${v})`;};
  const broad=leafTex(256,(x,w)=>{const q=rng(31);for(let i=0;i<520;i++){const a=q()*6.283,d=Math.sqrt(q())*112*(.8+.2*Math.sin(a*5)),px=128+Math.cos(a)*d,py=128+Math.sin(a)*d;x.save();x.translate(px,py);x.rotate(q()*6.3);x.fillStyle=grey(q,95+i/520*70);x.beginPath();x.ellipse(0,0,5+q()*4,2.4+q()*2.2,0,0,7);x.fill();x.restore();}});
  const needle=leafTex(256,(x,w)=>{const q=rng(32);x.lineCap='round';x.strokeStyle='#6b6052';x.lineWidth=5;x.beginPath();x.moveTo(128,4);x.lineTo(128,244);x.stroke();for(let i=0;i<620;i++){const t=q(),y=8+t*236,s=q()<.5?-1:1,l=(22+t*96)*(.55+q()*.45);x.strokeStyle=grey(q,85);x.lineWidth=2.4;x.beginPath();const b=128+s*q()*l*.7;x.moveTo(b,y-Math.abs(b-128)*-.25);x.lineTo(b+s*12,y+Math.abs(b-128)*.25+13);x.stroke();}});
  const frond=leafTex(256,(x,w)=>{const q=rng(33);x.strokeStyle='#b9b08c';x.lineWidth=5;x.beginPath();x.moveTo(128,0);x.lineTo(128,252);x.stroke();for(let i=0;i<74;i++){const t=i/74,y=6+t*236,l=112*Math.sin(Math.min(1,t*1.5+.18)*Math.PI*.5)*(1-t**4*.85);for(const s of[-1,1]){x.strokeStyle=grey(q,120);x.lineWidth=3.4;x.beginPath();x.moveTo(128,y);x.quadraticCurveTo(128+s*l*.6,y+6,128+s*l,y+30+q()*8);x.stroke();}}});
  // cards take a rounded normal so a crown shades like one soft mass
  const cards=(list,cy,up=.35)=>{const b=new Bucket(),pl=new THREE.PlaneGeometry(1,1);for(const m of list)b.add(pl,m);const g=b.geo(),p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;for(let i=0;i<p.count;i++){const v=new THREE.Vector3(p.getX(i),(p.getY(i)-cy)*1.1,p.getZ(i)).normalize();v.y+=up;v.normalize();n.setXYZ(i,v.x,v.y,v.z);const k=.62+.38*clamp((v.y+.6)/1.4,0,1);c.setXYZ(i,k,k,k);}return g;};
  const leafMat=t=>{const m=vc({map:t,alphaTest:.42,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');};return m;}; // lit the same from both sides
  const G2=rng(55);
  {const l=[];for(let i=0;i<30;i++){const y=1-2*(i+.5)/30,a=i*2.4,q=Math.sqrt(1-y*y),k=.62+G2()*.38;l.push(M4(Math.cos(a)*q*1.75*k,3.75+y*1.55*k,Math.sin(a)*q*1.75*k,(G2()-.5)*1.4,a+G2()*2,G2()*6,1.95+G2()*.5,1.95+G2()*.5,1));}inst(cards(l,3.6),leafMat(broad),kinds.round);}
  {const l=[];for(let t=0;t<8;t++){const y=1.5+t*.68,R=2.15*(1-t/8.6),n=t<5?7:5;for(let i=0;i<n;i++){const a=(i+t*.5)/n*6.283,m=new THREE.Matrix4().makeTranslation(0,y+.35,0).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(M4(0,-R*.26,R*.5,-1.12,0,0,R*1.15,R*1.12,1));l.push(m);}}l.push(M4(0,6.55,0,Math.PI,0,0,.8,1.5,1),M4(0,6.55,0,Math.PI,Math.PI/2,0,.8,1.5,1));inst(cards(l,3,.5),leafMat(needle),kinds.pine);}
  {const b=new Bucket();for(let i=0;i<13;i++){const a=i/13*6.283+(i%2)*.2,dr=.55+(i%3)*.32;let y=6.3,d=0,ang=.55-(i%3)*.38;const seg=4,L=3.1/seg,pt=[];for(let k=0;k<=seg;k++){pt.push([d,y]);d+=Math.cos(ang)*L;y+=Math.sin(ang)*L;ang-=dr*.62;}
      for(let k=0;k<seg;k++){const[A,C]=[pt[k],pt[k+1]],w=.62,vtx=(s,q,o)=>[Math.sin(a)*q[0]+Math.cos(a)*s*w,q[1]-Math.abs(s)*.12,Math.cos(a)*q[0]-Math.sin(a)*s*w,.5+s*.5,1-(k+o)/seg];
        for(const s of[-1,1]){const q=[vtx(0,A,0),vtx(s,A,0),vtx(s,C,1),vtx(0,A,0),vtx(s,C,1),vtx(0,C,1)];for(const v of q){b.p.push(v[0],v[1],v[2]);b.n.push(Math.sin(a)*.35,.9,Math.cos(a)*.35);b.u.push(v[3],v[4]);b.c.push(1,1,1);}}}}inst(b.geo(),leafMat(frond),kinds.palm);}
  const bark=new THREE.MeshLambertMaterial({color:'#66574a'});
  const trunk=(h,r)=>new THREE.CylinderGeometry(r*.7,r,h,6).translate(0,h/2,0);
  const strip=l=>l.map(t=>({m:t.m}));
  inst(trunk(2.6,.22),bark,strip(kinds.round));inst(trunk(6.4,.2),bark,strip(kinds.pine));inst(trunk(6.3,.2),bark,strip(kinds.palm));

  // islets and clouds
  { const b=new Bucket();for(let i=0;i<9;i++){const a=i*.7+.3,r=820+R()*420;(i===4?new Bucket():b).add(new THREE.IcosahedronGeometry(1,2),M4(Math.cos(a)*r,-6,Math.sin(a)*r,0,R()*6,0,90+R()*80,35+R()*60,70+R()*60),pick(['#5b6f56','#66775a','#526852']));}add(b.geo(),vc({flatShading:true}),false,false);
  }

  // sky + lights
  // Cloud shapes and stars are worked out once into a cube texture (r: cover, g/b: how light falls on them, a: stars). Colours change every frame.
  { const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,blending:THREE.NoBlending,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.07+vec2(3.1,1.7);a*=.5;}return s;}
      void main(){vec3 n=normalize(d),q=floor(n*190.);vec4 c=vec4(0.);if(n.y>.03)c.a=step(.9975,h(q))*(.4+.6*h(q+3.));
      if(n.y>.02){vec2 p=n.xz/(n.y+.12)*1.15;float f=fb(p);c.r=smoothstep(.5,.78,f)*smoothstep(.02,.2,n.y)*.92;c.g=(f-fb(p+vec2(.1,0.)))*3.;c.b=(f-fb(p+vec2(0.,.1)))*3.;}gl_FragColor=c;}`});
    const skyScene=new THREE.Scene(),skyRT=new THREE.WebGLCubeRenderTarget(1024,{type:THREE.HalfFloatType,generateMipmaps:false}),skyCam=new THREE.CubeCamera(1,3000,skyRT),q=new THREE.Mesh(new THREE.SphereGeometry(1800,32,20),m);q.frustumCulled=false;skyScene.add(q);W.bakeSky=r=>skyCam.update(r,skyScene);
    W.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{map:{value:skyRT.texture},top:{value:new THREE.Color()},hor:{value:new THREE.Color()},sunC:{value:new THREE.Color()},sun:{value:new THREE.Vector3(0,1,0)},glow:{value:1},stars:{value:0},cloud:{value:new THREE.Color()}},
      vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
      fragmentShader:`varying vec3 d;uniform samplerCube map;uniform vec3 top,hor,sunC,sun,cloud;uniform float stars,glow;
        void main(){vec3 n=normalize(d);vec4 b=textureCube(map,n);float y=max(n.y,0.),s=max(dot(n,sun),0.);vec3 c=mix(hor,top,pow(y,.42));
        c+=sunC*(pow(s,1400.)*6.+pow(s,60.)*.22*glow+pow(s,6.)*.1*glow)+stars*b.a;
        float sh=clamp(b.g*sun.x+b.b*sun.z+.62,0.,1.);c=mix(c,mix(cloud*.62,cloud,sh)+sunC*pow(s,8.)*.2*glow,b.r);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`});
    W.sky=new THREE.Mesh(new THREE.SphereGeometry(1800,24,12),W.skyMat);W.sky.renderOrder=5;W.sky.frustumCulled=false;scene.add(W.sky); }
  W.sun=new THREE.DirectionalLight('#fff',3);W.sun.castShadow=true;W.sun.shadow.mapSize.set(1536,1536);Object.assign(W.sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:10,far:330});W.sun.shadow.normalBias=.06;W.sun.shadow.bias=-.0004;
  W.hemi=new THREE.HemisphereLight('#fff','#888',1);scene.add(W.sun,W.sun.target,W.hemi);scene.fog=new THREE.Fog('#fff',160,1500);
  // Time of day. Every colour is given for night, for sunrise/sunset, and for full day, then blended by the height of the sun.
  const TONES={top:['#050a17','#4a6ea8','#2a67ad'],hor:['#1d2740','#ffb67d','#c3d3dc'],sunC:['#8fa3cc','#ff9a4a','#ffe6bd'],cloud:['#222c42','#ffc4a3','#f4f4f2'],fog:['#182136','#e0b496','#bccbd3'],light:['#9db4e8','#ff9d55','#ffebcf'],sky:['#5f73a6','#d9c3c8','#c4d8ec'],ground:['#2c3040','#94806c','#837b66'],sea:['#07202c','#2b4a5a','#11505f']};
  for(const k in TONES)TONES[k]=TONES[k].map(c=>new THREE.Color(c));
  const blend=(out,k,n,d)=>out.copy(TONES[k][1]).lerp(TONES[k][0],n).lerp(TONES[k][2],d),mix3=(a,b,c,n,d)=>lerp(lerp(b,a,n),c,d);
  W.lightDir=new THREE.Vector3(0,1,0);W.dark=0;W.env=1;
  W.setTime=h=>{const a=(h-6)/12*Math.PI,el=Math.sin(a),d=smooth(.02,.42,el),n=smooth(.02,.3,-el),U=W.skyMat.uniforms,moon=el<-.06;
    W.dark=smooth(.1,-.1,el);U.sun.value.set(Math.cos(a)*(moon?-.85:.85),moon?-el:el,.45).normalize();
    // the shadow light is never quite level, or shadows would stretch right across the island
    W.lightDir.copy(U.sun.value);W.lightDir.y=Math.max(.2,W.lightDir.y);W.lightDir.normalize();
    for(const k of['top','hor','sunC','cloud'])blend(U[k].value,k,n,d);U.stars.value=n*n;U.glow.value=moon?.35:1;blend(scene.fog.color,'fog',n,d);
    blend(W.sun.color,'light',n,d);W.sun.intensity=moon?.7*smooth(.06,.25,-el):3.3*smooth(-.06,.2,el); // the sun hands over to the moon while both are faint
    blend(W.hemi.color,'sky',n,d);blend(W.hemi.groundColor,'ground',n,d);W.hemi.intensity=mix3(3.3,3.1,2,n,d);blend(W.seaMat.color,'sea',n,d);
    W.env=mix3(1,.7,1,n,d);W.wallMat.emissiveIntensity=W.dark*.95;W.lampMat.emissiveIntensity=.1+W.dark*2.9;W.night.forEach(f=>f(W.dark));};
  buildHouse(W,add);
  W.follow=(x,y,z)=>{const s=W.lightDir;W.sun.target.position.set(x,y,z);W.sun.position.set(x+s.x*170,y+s.y*170,z+s.z*170);W.sky.position.set(x,Math.max(0,y-20),z);
    const near=x<-330||y>40;for(const m of W.far)m.visible=near; // lost in the haze from town, so not worth drawing
    for(const m of W.tiles){const c=m.boundingSphere.center;m.visible=(c.x-x)**2+(c.z-z)**2<1000**2;}};
  PLACES.push(...W.late);
  W.tick=(dt,t)=>{W.spin.forEach(f=>f(dt));W.sea.position.y=SEA+Math.sin(t*.6)*.08;W.foam.scale.setScalar(1+Math.sin(t*.6)*.004);W.waves.offset.set(t*.012%1,t*.008%1);};
  return W;
}

// Map picture shared by the minimap and the full map. 1 px = 1 m, centred on the island.
const MAP=1040;
function drawMap(ox=0,oz=0){const isle=onIsle(ox),c=document.createElement('canvas');c.width=c.height=MAP;const x=c.getContext('2d'),o=MAP/2;
  x.fillStyle='#1b9aa6';x.fillRect(0,0,MAP,MAP);x.translate(o-ox,o-oz);const disc=(r,f)=>{x.fillStyle=f;x.beginPath();x.arc(ox,oz,r,0,7);x.fill();};
  if(isle){disc(328,'#5cc0c2');disc(316,'#a8957d');disc(282,'#7fa650');disc(140,'#7a655a');disc(75,'#54443f');disc(22,'#ff7a2a');}else{disc(462,'#5cc0c2');disc(450,'#f0d79a');disc(414,'#94b957');}
  for(const f of FIELDS){x.fillStyle='#94b957';x.fillRect(Math.min(f.x-f.dir*32,f.x+f.dir*90),f.z-RUN,122,RUN*2);}
  for(const s of STRIPS){x.fillStyle='#4b4d52';x.fillRect(s.x-s.hw,s.z-s.hd,s.hw*2,s.hd*2);if(s.hd>100){x.fillStyle='#fff';for(let z=-160;z<160;z+=26)x.fillRect(s.x-1.5,s.z+z,3,14);}}
  x.fillStyle='#d3c8ad';x.beginPath();x.ellipse(0,70,175,140,0,0,7);x.fill();
  x.fillStyle='#b7a98a';const seen=new Set();for(const l of OB.values())for(const b of l)if(b.hw&&!seen.has(b)){seen.add(b);x.save();x.translate(b.x,b.z);x.rotate(-Math.atan2(b.s,b.c));x.fillRect(-b.hw,-b.hd,b.hw*2,b.hd*2);x.restore();}
  x.lineJoin=x.lineCap='round';const path=R=>{x.beginPath();for(let i=0;i<R.N;i+=2)i?x.lineTo(R.x[i],R.z[i]):x.moveTo(R.x[i],R.z[i]);R.open||x.closePath();};
  for(const[w,s]of[[19,'#ffffff'],[13,'#4b4d52']]){x.lineWidth=w;x.strokeStyle=s;ROADS.forEach(R=>{path(R);x.stroke();});x.beginPath();x.arc(PAD.x,PAD.z,PAD.r+(w-13)/2,0,7);x.fillStyle=s;x.fill();}
  return c;}
