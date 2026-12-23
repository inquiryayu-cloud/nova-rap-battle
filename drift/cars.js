// Car catalogue, customisation parts, and the procedural car / person models.
'use strict';

// top = m/s, acc = m/s², grip = multiplier. Every car beats the one before it on every stat.
// Body numbers (metres): L length, W width, belt = bonnet/door-top height, nose/tail heights,
// xf/xr wheel positions, r wheel radius, cab = [windscreen base, roof front, roof rear, rear glass base], roof height.
const CARS = [
  { id:'pebble',  name:'Pebble',   hp:100,  price:0,     top:34, acc:7.5,  grip:1.00, paint:'#ff5a43', blurb:'Small, cheerful, always starts.',
    b:{L:3.7,W:1.66,belt:.86,nose:.68,tail:.92,xf:1.15,xr:-1.2,r:.31,cab:[.85,.3,-1.25,-1.72],roof:1.45} },
  { id:'kestrel', name:'Kestrel',  hp:160,  price:1000,  top:38, acc:8.8,  grip:1.04, paint:'#f6f3ea', blurb:'Light coupe that loves to slide.',
    b:{L:4.1,W:1.7,belt:.82,nose:.62,tail:.86,xf:1.28,xr:-1.22,r:.32,cab:[.62,-.05,-.95,-1.75],roof:1.3} },
  { id:'riptide', name:'Riptide',  hp:230,  price:2000,  top:42, acc:10,   grip:1.08, paint:'#1f7fd1', blurb:'Turbo sedan with four doors of attitude.',
    b:{L:4.5,W:1.78,belt:.9,nose:.72,tail:.95,xf:1.38,xr:-1.36,r:.34,cab:[.8,.2,-.95,-1.55],roof:1.43} },
  { id:'nomad',   name:'Nomad',    hp:310,  price:3000,  top:46, acc:11.2, grip:1.12, paint:'#ffb400', blurb:'Long-nose fastback, tail always out.',
    b:{L:4.5,W:1.84,belt:.84,nose:.64,tail:.88,xf:1.45,xr:-1.32,r:.35,cab:[.35,-.3,-1.0,-2.0],roof:1.27} },
  { id:'vandal',  name:'Vandal',   hp:420,  price:5000,  top:50, acc:12.5, grip:1.16, paint:'#2d2f33', blurb:'Muscle car. Subtlety not included.',
    b:{L:4.8,W:1.94,belt:.93,nose:.8,tail:.95,xf:1.5,xr:-1.45,r:.37,cab:[.35,-.25,-1.1,-1.85],roof:1.36} },
  { id:'specter', name:'Specter',  hp:560,  price:7000,  top:54, acc:13.8, grip:1.2,  paint:'#d9dfe2', blurb:'Mid-engine and razor sharp.',
    b:{L:4.45,W:1.96,belt:.76,nose:.5,tail:.86,xf:1.36,xr:-1.32,r:.36,cab:[1.0,.15,-.55,-1.6],roof:1.16} },
  { id:'monarch', name:'Monarch',  hp:750,  price:10000, top:58, acc:15.2, grip:1.25, paint:'#8c1f3c', blurb:'Twin-turbo royalty for the coast road.',
    b:{L:4.6,W:2.02,belt:.76,nose:.48,tail:.9,xf:1.42,xr:-1.38,r:.37,cab:[1.05,.2,-.6,-1.85],roof:1.13} },
  { id:'zenith',  name:'Zenith',   hp:1000, price:15000, top:63, acc:17,   grip:1.3,  paint:'#00a89c', blurb:'One thousand horsepower. The end of the road.',
    b:{L:4.75,W:2.08,belt:.7,nose:.42,tail:.88,xf:1.5,xr:-1.42,r:.38,cab:[1.25,.4,-.5,-2.0],roof:1.06} },
];
const carById = id => CARS.find(c => c.id === id);

const UPGRADES = [
  { id:'engine', name:'Engine', desc:'More horsepower: higher top speed and harder pull' },
  { id:'tires',  name:'Tires',  desc:'More grip, so you can corner faster' },
  { id:'steer',  name:'Drift kit', desc:'Sharper steering and bigger drift angles' },
  { id:'nitro',  name:'Nitro',  desc:'Longer boosts that refill faster' },
];
const UP_COST = [500, 1000, 1500];

const PAINTS = [
  ['Coral','#ff5a43'],['Sunbeam','#ffb400'],['Chalk','#f6f3ea'],['Silver','#c9d0d3'],['Asphalt','#2d2f33'],
  ['Lagoon','#00a89c'],['Bay blue','#1f7fd1'],['Pine','#1d5e3f'],['Cherry','#8c1f3c'],['Bubblegum','#ff8fb8'],
].map(([name, hex]) => ({ name, hex }));
// Unlocked by finding spray cans on foot.
const RARE_PAINTS = [
  ['Liquid gold','#ffc23d'],['Mirror','#ffffff'],['Copper','#e0793f'],['Oil slick','#5b3fae'],
  ['Hot magenta','#ff1f8f'],['Acid lime','#b6f000'],['Electric','#12b7ff'],['Midnight','#141b3c'],
].map(([name, hex]) => ({ name, hex, metal:true }));

// Bought once, then fits every car you own.
const PARTS = {
  spoiler:{ name:'Spoiler', opts:[['none','None',0],['lip','Lip',300],['duck','Ducktail',500],['gt','GT wing',800],['double','Double deck',1200]] },
  kit:{ name:'Body kit', opts:[['none','Stock',0],['street','Street',600],['wide','Widebody',1200]] },
  hood:{ name:'Hood', opts:[['none','Stock',0],['scoop','Scoop',300],['vents','Twin vents',400]] },
  rims:{ name:'Wheels', opts:[['five','Five spoke',0],['mesh','Mesh',300],['dish','Deep dish',400],['blade','Blade',500]] },
  livery:{ name:'Stripes', opts:[['none','None',0],['single','Single',200],['twin','Twin',300],['offset','Offset',300]] },
  glow:{ name:'Underglow', opts:[['none','None',0],['#ff3b2f','Red',400],['#ffc21a','Amber',400],['#19e3b1','Mint',400],['#2aa4ff','Blue',400],['#ff4fc3','Pink',400]] },
};
const ACCENTS = ['#ffffff','#17191c','#ff5a43','#ffc21a','#00a89c','#1f7fd1','#ff8fb8'];
const RIM_COLORS = ['#d5dadd','#25272b','#d8a43a','#ffffff','#ff5a43','#00a89c'];
const defaultLook = car => ({ paint:car.paint, metal:false, accent:'#ffffff', rimColor:'#d5dadd', spoiler:'none', kit:'none', hood:'none', rims:'five', livery:'none', glow:'none' });

// ---------- geometry helpers ----------
const M4 = (x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)), new THREE.Vector3(sx,sy,sz));

// Collects many geometries into one, so a whole city or car costs a handful of draw calls.
class Bucket {
  constructor() { this.p=[]; this.n=[]; this.u=[]; this.c=[]; }
  add(geo, mat, color) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (mat) g.applyMatrix4(mat);
    const p=g.attributes.position.array, n=g.attributes.normal.array, u=g.attributes.uv && g.attributes.uv.array;
    for (let i=0;i<p.length;i++) { this.p.push(p[i]); this.n.push(n[i]); }
    const col = Bucket.tmp.set(color || '#ffffff');
    for (let i=0;i<p.length/3;i++) { this.u.push(u?u[i*2]:0, u?u[i*2+1]:0); this.c.push(col.r,col.g,col.b); }
    return this;
  }
  box(w,h,d,x,y,z,color,ry=0,rx=0,rz=0) { return this.add(Bucket.unit, M4(x,y,z,rx,ry,rz,w,h,d), color); }
  geo() {
    const g=new THREE.BufferGeometry(), f=(a,k)=>new THREE.Float32BufferAttribute(a,k);
    g.setAttribute('position',f(this.p,3)); g.setAttribute('normal',f(this.n,3));
    g.setAttribute('uv',f(this.u,2)); g.setAttribute('color',f(this.c,3));
    return g;
  }
}
Bucket.tmp = new THREE.Color();
Bucket.unit = new THREE.BoxGeometry(1,1,1);

function radialTexture(stops) {
  const c=document.createElement('canvas'); c.width=c.height=128;
  const x=c.getContext('2d'), g=x.createRadialGradient(64,64,0,64,64,64);
  stops.forEach(([o,s])=>g.addColorStop(o,s)); x.fillStyle=g; x.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
}
const SOFT_TEX = radialTexture([[0,'rgba(255,255,255,1)'],[.45,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);

const MAT = {
  glass:new THREE.MeshStandardMaterial({color:'#16242b',metalness:.6,roughness:.08}),
  dark:new THREE.MeshStandardMaterial({color:'#1b1c1f',roughness:.7}),
  tire:new THREE.MeshStandardMaterial({color:'#18191b',roughness:.9}),
  chrome:new THREE.MeshStandardMaterial({color:'#cfd6d9',metalness:.9,roughness:.25}),
  head:new THREE.MeshStandardMaterial({color:'#fff7df',emissive:'#fff0c4',emissiveIntensity:.8}),
  tail:new THREE.MeshStandardMaterial({color:'#a80f12',emissive:'#ff1a1a',emissiveIntensity:.5}),
};

function extrude(shape, width, bevel) {
  const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:10});
  g.translate(0,0,-(width-2*bevel)/2); g.rotateY(-Math.PI/2);
  return g;
}
function taper(g, y0, y1, amt) {
  const p=g.attributes.position;
  for (let i=0;i<p.count;i++) { p.setX(i,p.getX(i)*(1-amt*(p.getY(i)-y0)/(y1-y0))); }
  g.computeVertexNormals(); return g;
}
const poly = pts => { const s=new THREE.Shape(); pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1])); s.closePath(); return s; };

function wheelGeos(style, r) {
  const tire=new Bucket(), rim=new Bucket(), H=Math.PI/2, w=.24;
  const lathe=new THREE.LatheGeometry([[r*.68,-w/2],[r*.94,-w/2],[r,-w/2+.04],[r,w/2-.04],[r*.94,w/2],[r*.68,w/2]].map(p=>new THREE.Vector2(...p)),22);
  tire.add(lathe,M4(0,0,0,0,0,H));
  tire.add(new THREE.CylinderGeometry(r*.68,r*.68,.03,18),M4(0,0,0,0,0,H));
  const ring=new THREE.TorusGeometry(r*.68,.022,6,22);
  for (const s of [-1,1]) {
    rim.add(ring,M4(s*w/2,0,0,0,H,0));
    const x=s*(w/2-.03);
    if (style==='dish') { rim.add(new THREE.CylinderGeometry(r*.5,r*.5,.03,20),M4(s*.05,0,0,0,0,H)); rim.add(new THREE.CylinderGeometry(r*.16,r*.2,.08,10),M4(s*.08,0,0,0,0,H)); continue; }
    const n=style==='mesh'?12:style==='blade'?7:5, th=style==='mesh'?.022:style==='blade'?.035:.06;
    for (let i=0;i<n;i++) {
      const a=i/n*Math.PI*2, tilt=style==='blade'?.45:style==='mesh'?(i%2?.35:-.35):0;
      rim.box(.035,r*.64,th,x,Math.cos(a)*r*.34,Math.sin(a)*r*.34,null,0,a+tilt);
    }
    rim.add(new THREE.CylinderGeometry(r*.15,r*.15,.06,10),M4(x,0,0,0,0,H));
  }
  return { tire:tire.geo(), rim:rim.geo() };
}

// Returns a Group facing +z with .wheels, .body (leans) and .dispose().
function buildCar(car, look) {
  const b=car.b, L2=b.L/2, g0=.2, root=new THREE.Group(), body=new THREE.Group(); root.add(body);
  const B={paint:new Bucket(),accent:new Bucket(),glass:new Bucket(),dark:new Bucket(),chrome:new Bucket(),head:new Bucket(),tail:new Bucket()};
  const outline=()=>{
    const s=new THREE.Shape(), ar=b.r+.12, a=Math.asin((g0-b.r)/ar), cx=Math.cos(a)*ar;
    s.moveTo(-L2+.12,g0);
    for (const x of [b.xr,b.xf]) { s.lineTo(x-cx,g0); s.absarc(x,b.r,ar,Math.PI-a,a,true); }
    s.lineTo(L2-.1,g0); s.lineTo(L2-.02,g0+.12); s.lineTo(L2-.05,b.nose-.08);
    s.quadraticCurveTo(L2-.1,b.nose+.02,L2-.4,b.nose+.06);
    s.lineTo(b.cab[0],b.belt); s.lineTo(b.cab[3],b.belt+(b.tail-b.belt)*.6);
    s.lineTo(-L2+.12,b.tail); s.lineTo(-L2+.05,b.tail-.1); s.lineTo(-L2+.1,g0+.16); s.closePath();
    return s;
  };
  B.paint.add(taper(extrude(outline(),b.W,.05),g0+.2,b.belt+.1,.1));
  const [c0,c1,c2,c3]=b.cab, cabW=b.W*.84, by=b.belt-.06;
  const cab=taper(extrude(poly([[c3,by],[c0,by],[c1,b.roof-.05],[c2,b.roof-.05]]),cabW,.03),by,b.roof,.2);
  B.glass.add(cab);
  const roofShape=[[c2-.05,b.roof-.05],[c1+.05,b.roof-.05],[c1-.05,b.roof],[c2+.08,b.roof]];
  B.paint.add(extrude(poly(roofShape),cabW*.8,.03));
  // pillars follow the glass so the cabin reads as a car, not a bubble
  const pil=(xa,ya,xb,yb,w)=>{ for (const s of [-1,1]) {
    const len=Math.hypot(xb-xa,yb-ya), ang=Math.atan2(yb-ya,xb-xa), xw=cabW/2*.905;
    B.paint.box(.05,w,len,s*xw,(ya+yb)/2,(xa+xb)/2,null,0,-ang,s*.22);
  } };
  pil(c0,by,c1,b.roof-.03,.07); pil(c3,by,c2,b.roof-.03,.11); pil((c1+c2)/2-.04,by,(c1+c2)/2-.04,b.roof-.03,.08);

  // stripes: the same outline, thin, lifted a hair above the paint
  const lanes={single:[[0,.42]],twin:[[-.2,.2],[.2,.2]],offset:[[.38,.26],[.18,.06]]}[look.livery]||[];
  for (const [x,w] of lanes) {
    const g=extrude(outline(),w,.05); g.translate(x,.012,0); B.accent.add(g);
    const r=extrude(poly(roofShape),w,.03); r.translate(x,.012,0); B.accent.add(r);
  }
  // face and rear
  const hy=b.nose-.09;
  for (const s of [-1,1]) {
    B.head.box(b.W*.24,.1,.1,s*b.W*.32,hy,L2-.03,null,s*.12);
    B.tail.box(b.W*.27,.13,.1,s*b.W*.29,b.tail-.19,-L2+.02);
    B.paint.box(.16,.11,.13,s*(b.W/2+.02),b.belt+.07,c0-.28);
    B.chrome.add(new THREE.CylinderGeometry(.055,.055,.16,10),M4(s*b.W*.26,g0+.07,-L2+.04,Math.PI/2));
    B.dark.box(.012,.03,.2,s*b.W/2*.985,b.belt-.17,(c1+c2)/2-.25);
  }
  B.dark.box(b.W*.52,.15,.06,0,g0+.17,L2-.02);
  B.chrome.box(.46,.12,.02,0,g0+.33,-L2+.03);
  B.dark.box(b.W*.8,.12,.08,0,g0+.06,-L2+.1);
  B.dark.box(b.W*.9,.14,b.L*.86,0,g0+.05,0);

  if (look.hood==='scoop') { const z=(c0+L2)/2, y=b.belt+(b.nose+.06-b.belt)*.5; B.paint.box(.5,.13,.6,0,y+.06,z,null,0,.08); B.dark.box(.42,.08,.04,0,y+.07,z+.3); }
  if (look.hood==='vents') { const z=(c0+L2)/2, y=b.belt+(b.nose+.06-b.belt)*.5; for (const s of [-1,1]) for (let i=0;i<3;i++) B.dark.box(.3,.03,.07,s*.38,y+.06-(i-1)*.02,z+(i-1)*.14,null,0,.3); }
  if (look.kit!=='none') {
    B.dark.box(b.W*1.0,.04,.34,0,g0-.03,L2-.02); for (const s of [-1,1]) { B.dark.box(.08,.1,b.xf-b.xr-b.r*2-.3,s*(b.W/2+.01),g0+.02,(b.xf+b.xr)/2); B.dark.box(.03,.14,.3,s*b.W*.48,g0+.05,L2-.08); }
    for (let i=-2;i<=2;i++) B.dark.box(.03,.14,.36,i*.24,g0,-L2+.05);
  }
  const wide=look.kit==='wide'?.1:0;
  if (wide) for (const s of [-1,1]) for (const z of [b.xf,b.xr])
    B.accent.add(new THREE.TorusGeometry(b.r+.13,.075,6,16,Math.PI),M4(s*(b.W/2-.0),b.r,z,0,Math.PI/2,0,1,1,1.9));

  const sz=-L2+.22, sy=b.tail;
  if (look.spoiler==='lip') B.accent.box(b.W*.8,.05,.2,0,sy+.05,sz-.04,null,0,.22);
  if (look.spoiler==='duck') B.paint.add(extrude(poly([[-.28,.02],[.3,-.02],[-.16,.1],[-.34,.24]]),b.W*.84,.02),M4(0,sy,sz+.04));
  if (look.spoiler==='gt'||look.spoiler==='double') {
    const h=look.spoiler==='gt'?.42:.36, wing=(y,z)=>B.accent.box(b.W*1.0,.045,.36,0,y,z,null,0,.14);
    for (const s of [-1,1]) { B.dark.box(.045,h+.06,.14,s*b.W*.28,sy+h/2,sz); B.dark.box(.03,look.spoiler==='gt'?.24:.48,.44,s*b.W*.5,sy+h+(look.spoiler==='gt'?0:.12),sz-.05); }
    wing(sy+h,sz-.05); if (look.spoiler==='double') wing(sy+h+.26,sz-.12);
  }

  const own=[], mk=o=>{const m=new THREE.MeshStandardMaterial(o); own.push(m); return m;};
  const mats={ ...MAT, paint:mk({color:look.paint,metalness:look.metal?.85:.25,roughness:look.metal?.2:.32}), accent:mk({color:look.accent,metalness:.1,roughness:.4}) };
  const tail=MAT.tail.clone(); own.push(tail); mats.tail=tail;
  for (const k in B) if (B[k].p.length) { const m=new THREE.Mesh(B[k].geo(),mats[k]); m.castShadow=k!=='head'&&k!=='tail'; m.receiveShadow=true; body.add(m); }

  const wg=wheelGeos(look.rims,b.r), rimMat=mk({color:look.rimColor,metalness:.7,roughness:.3});
  root.wheels=[];
  for (const [x,z,front] of [[1,b.xf,1],[-1,b.xf,1],[1,b.xr,0],[-1,b.xr,0]]) {
    const steer=new THREE.Group(), spin=new THREE.Group();
    steer.position.set(x*(b.W/2-.12+wide),b.r,z);
    const t=new THREE.Mesh(wg.tire,MAT.tire); t.castShadow=true; spin.add(t,new THREE.Mesh(wg.rim,rimMat));
    steer.add(spin); root.add(steer); root.wheels.push({steer,spin,front});
  }
  if (look.glow!=='none') {
    const gm=new THREE.Mesh(new THREE.PlaneGeometry(b.W*2.3,b.L*1.6),new THREE.MeshBasicMaterial({map:SOFT_TEX,color:look.glow,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    gm.rotation.x=-Math.PI/2; gm.position.y=.16; own.push(gm.material); root.add(gm);
  }
  Object.assign(root,{body,car,tailMat:tail,r:b.r});
  root.dispose=()=>{ root.traverse(o=>o.geometry&&o.geometry.dispose()); own.forEach(m=>m.dispose()); root.removeFromParent(); };
  return root;
}

// ---------- people ----------
function buildPerson(shirt='#ff5a43', trousers='#274b57', skin='#c98a5e', cap='#ffffff') {
  const root=new THREE.Group(), std=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85});
  const S=std(shirt),T=std(trousers),K=std(skin),C=std(cap),W=std('#f4f4f0');
  const box=(p,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o;};
  box(root,.46,.58,.26,0,1.14,0,S);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.17,14,12),K); head.position.y=1.63; head.castShadow=true; root.add(head);
  const top=new THREE.Mesh(new THREE.SphereGeometry(.185,14,8,0,Math.PI*2,0,Math.PI/2),C); top.position.y=1.66; root.add(top);
  box(root,.24,.03,.18,0,1.68,.2,C); box(root,.04,.04,.02,.06,1.63,.165,MAT.dark); box(root,.04,.04,.02,-.06,1.63,.165,MAT.dark);
  const limb=(x,y,w,h,m,end)=>{const g=new THREE.Group();g.position.set(x,y,0);box(g,w,h,w,0,-h/2,0,m);end(g,h);root.add(g);return g;};
  const shoe=(g,h)=>box(g,.17,.1,.3,0,-h-.03,.05,W), hand=(g,h)=>box(g,.12,.12,.12,0,-h-.03,0,K);
  root.legs=[limb(.12,.86,.18,.74,T,shoe),limb(-.12,.86,.18,.74,T,shoe)];
  root.arms=[limb(.3,1.4,.13,.5,S,hand),limb(-.3,1.4,.13,.5,S,hand)];
  root.pose=(ph,amp)=>{const s=Math.sin(ph)*amp;root.legs[0].rotation.x=s;root.legs[1].rotation.x=-s;root.arms[0].rotation.x=-s;root.arms[1].rotation.x=s;};
  return root;
}
