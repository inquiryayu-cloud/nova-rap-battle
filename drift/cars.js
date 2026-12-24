// Car catalogue, customisation parts, and the procedural car / person models.
'use strict';

// top = m/s, acc = m/s², grip = multiplier. Every car beats the one before it on every stat.
// Body numbers (metres): L length, W width, belt = bonnet/door-top height, nose/tail heights,
// xf/xr wheel positions, r wheel radius, cab = [windscreen base, roof front, roof rear, rear glass base], roof height.
const CARS = [
  { id:'pebble',  name:'Pebble',   hp:100,  price:0,     top:49, acc:8.5,  grip:1.00, paint:'#ff5a43', blurb:'Small, cheerful, always starts.',
    b:{L:3.7,W:1.66,belt:.86,nose:.68,tail:.92,xf:1.15,xr:-1.2,r:.31,cab:[.85,.3,-1.25,-1.72],roof:1.45} },
  { id:'kestrel', name:'Kestrel',  hp:160,  price:1000,  top:55, acc:10,  grip:1.04, paint:'#f6f3ea', blurb:'Light coupe that loves to slide.',
    b:{L:4.1,W:1.7,belt:.82,nose:.62,tail:.86,xf:1.28,xr:-1.22,r:.32,cab:[.62,-.05,-.95,-1.75],roof:1.3} },
  { id:'riptide', name:'Riptide',  hp:230,  price:2000,  top:61, acc:11.3,   grip:1.08, paint:'#1f7fd1', blurb:'Turbo sedan with four doors of attitude.',
    b:{L:4.5,W:1.78,belt:.9,nose:.72,tail:.95,xf:1.38,xr:-1.36,r:.34,cab:[.8,.2,-.95,-1.55],roof:1.43} },
  { id:'nomad',   name:'Nomad',    hp:310,  price:3000,  top:66.5, acc:12.6, grip:1.12, paint:'#ffb400', blurb:'Long-nose fastback, tail always out.',
    b:{L:4.5,W:1.84,belt:.84,nose:.64,tail:.88,xf:1.45,xr:-1.32,r:.35,cab:[.35,-.3,-1.0,-2.0],roof:1.27} },
  { id:'vandal',  name:'Vandal',   hp:420,  price:5000,  top:72, acc:14, grip:1.16, paint:'#2d2f33', blurb:'Muscle car. Subtlety not included.',
    b:{L:4.8,W:1.94,belt:.93,nose:.8,tail:.95,xf:1.5,xr:-1.45,r:.37,cab:[.35,-.25,-1.1,-1.85],roof:1.36} },
  { id:'specter', name:'Specter',  hp:560,  price:7000,  top:78, acc:15.4, grip:1.2,  paint:'#d9dfe2', blurb:'Mid-engine and razor sharp.',
    b:{L:4.45,W:1.96,belt:.84,nose:.6,tail:.9,xf:1.36,xr:-1.32,r:.36,cab:[1.0,.15,-.55,-1.6],roof:1.21} },
  { id:'monarch', name:'Monarch',  hp:750,  price:10000, top:84, acc:16.9, grip:1.25, paint:'#8c1f3c', blurb:'Twin-turbo royalty for the coast road.',
    b:{L:4.6,W:2.02,belt:.83,nose:.58,tail:.93,xf:1.42,xr:-1.38,r:.37,cab:[1.05,.2,-.6,-1.85],roof:1.19} },
  { id:'zenith',  name:'Zenith',   hp:1000, price:15000, top:91, acc:18.8,   grip:1.3,  paint:'#00a89c', blurb:'One thousand horsepower. The end of the road.',
    b:{L:4.75,W:2.08,belt:.8,nose:.55,tail:.92,xf:1.5,xr:-1.42,r:.365,cab:[1.2,.4,-.5,-2.0],roof:1.14} },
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
  spoiler:{ name:'Spoiler', opts:[['none','None',0],['lip','Lip',300],['duck','Ducktail',500],['gt','Swan-neck GT wing',800],['double','Twin-deck wing',1200]] },
  kit:{ name:'Body kit', opts:[['none','Stock',0],['street','Carbon aero',600],['wide','Widebody',1200]] },
  hood:{ name:'Hood', opts:[['none','Stock',0],['scoop','Ram-air scoop',300],['vents','Carbon louvres',400]] },
  rims:{ name:'Wheels', opts:[['five','Split five-spoke',0],['mesh','Y-spoke mesh',300],['dish','Deep dish',400],['blade','Turbine',500]] },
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

// ---------- textures ----------
const texCanvas=(w,h,draw,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};
const CARBON_TEX=texCanvas(32,32,(x)=>{x.fillStyle='#17181a';x.fillRect(0,0,32,32);for(const[a,b,v]of[[0,0,0],[16,16,0],[16,0,1],[0,16,1]]){const g=v?x.createLinearGradient(a,0,a+16,0):x.createLinearGradient(0,b,0,b+16);g.addColorStop(0,'#1b1c1f');g.addColorStop(.5,'#4a4d52');g.addColorStop(1,'#1b1c1f');x.fillStyle=g;x.fillRect(a,b,16,16);}});
const GRILLE_TEX=texCanvas(32,32,(x)=>{x.fillStyle='#020202';x.fillRect(0,0,32,32);x.strokeStyle='#33363a';x.lineWidth=4;x.beginPath();x.moveTo(0,0);x.lineTo(32,32);x.moveTo(32,0);x.lineTo(0,32);x.stroke();});
const PLATE_TEX=texCanvas(256,64,(x,w,h)=>{x.fillStyle='#f3f1e8';x.fillRect(0,0,w,h);x.strokeStyle='#1b3a57';x.lineWidth=5;x.strokeRect(5,5,w-10,h-10);x.fillStyle='#1b3a57';x.font='bold 46px Arial Narrow,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('DB 2719',w/2,h/2+3);});

const stdMat=o=>new THREE.MeshStandardMaterial(o);
const MAT={
  glass:stdMat({color:'#0b1114',metalness:.35,roughness:.04}),
  dark:stdMat({color:'#141517',roughness:.62,metalness:.1}),
  well:new THREE.MeshBasicMaterial({color:'#050506',side:THREE.DoubleSide}),
  inside:new THREE.MeshBasicMaterial({color:'#050506',side:THREE.BackSide}),
  seam:new THREE.MeshBasicMaterial({color:'#08090a',side:THREE.DoubleSide}),
  tire:stdMat({color:'#141416',roughness:.88}),
  chrome:stdMat({color:'#dfe4e6',metalness:1,roughness:.16}),
  disc:stdMat({color:'#8b8f93',metalness:.9,roughness:.38}),
  caliper:stdMat({color:'#c4231c',roughness:.4}),
  carbon:stdMat({map:CARBON_TEX,metalness:.35,roughness:.28}),
  grille:stdMat({map:GRILLE_TEX,metalness:.4,roughness:.5}),
  lamp:stdMat({color:'#20262a',metalness:.85,roughness:.08}),
  head:stdMat({color:'#ffffff',emissive:'#f4f8ff',emissiveIntensity:1.3}),
  tail:stdMat({color:'#7d0709',emissive:'#ff1410',emissiveIntensity:.35,roughness:.12,metalness:.2}),
  plate:stdMat({map:PLATE_TEX,roughness:.5}),
};

// Adds a grid of points as a smooth surface. pick(i,j) names the bucket each cell belongs to.
function loft(B, rows, pick, axis) {
  const I=rows.length,J=rows[0].length,N=[],a=new THREE.Vector3(),b=new THREE.Vector3();let vote=0;
  for(let i=0;i<I;i++){N.push([]);for(let j=0;j<J;j++){a.subVectors(rows[Math.min(I-1,i+1)][j],rows[Math.max(0,i-1)][j]);b.subVectors(rows[i][Math.min(J-1,j+1)],rows[i][Math.max(0,j-1)]);const n=new THREE.Vector3().crossVectors(a,b);if(n.lengthSq()<1e-12)n.set(0,1e-6,0);n.normalize();N[i].push(n);vote+=n.dot(b.copy(rows[i][j]).sub(axis));}}
  const f=vote<0?-1:1;
  for(let i=0;i<I-1;i++)for(let j=0;j<J-1;j++){const k=B[pick(i,j)];if(!k)continue;
    const c=f>0?[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]:[[i,j],[i+1,j+1],[i+1,j],[i,j],[i,j+1],[i+1,j+1]];
    for(const[q,w]of c){const p=rows[q][w],n=N[q][w];k.p.push(p.x,p.y,p.z);k.n.push(n.x*f,n.y*f,n.z*f);k.u.push(p.x*9+p.z*9,p.y*9);k.c.push(1,1,1);}}
}
const mixPts=(pts,z)=>{for(let i=1;i<pts.length;i++)if(z>=pts[i][0]){const a=pts[i-1],b=pts[i];return b[1]+(a[1]-b[1])*Math.min(1,(z-b[0])/((a[0]-b[0])||1));}return pts[pts.length-1][1];};
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// wing section, x along the car, y up
function foil(ch,th,camber){const up=[],lo=[];for(let i=0;i<=9;i++){const t=i/9,x=(.5-t)*ch,c=-camber*4*t*(1-t)+t*t*ch*.16,h=th*(2.6*Math.sqrt(t)*(1-t)+.06);up.push([x,c+h/2]);lo.unshift([x,c-h/2]);}return poly([...up,...lo]);}

function extrude(shape,width,bevel,seg=2){
  const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:seg,curveSegments:10});
  g.translate(0,0,-(width-2*bevel)/2);g.rotateY(-Math.PI/2);return g;
}
const poly=pts=>{const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();return s;};

// One wheel, outer face towards +x. Rubber, rim and fixed brake parts are separate.
const wheelCache={};
function wheelGeos(style,r){
  const key=style+r;if(wheelCache[key])return wheelCache[key];
  const tire=new Bucket(),rim=new Bucket(),disc=new Bucket(),H=Math.PI/2,w=.25,R=r*.72,lathe=(pts,seg=30)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),seg);
  tire.add(lathe([[R*.97,-w*.46],[R*1.04,-w*.5],[r*.9,-w*.52],[r*.965,-w*.47],[r*.992,-w*.36],[r,-w*.2],[r,-w*.05],[r*.985,-w*.045],[r*.985,-w*.02],[r,-w*.015],[r,w*.015],[r*.985,w*.02],[r*.985,w*.045],[r,w*.05],[r,w*.2],[r*.992,w*.36],[r*.965,w*.47],[r*.9,w*.52],[R*1.04,w*.5],[R*.97,w*.46]]),M4(0,0,0,0,0,-H));
  const deep=style==='dish'?.115:.045, face=w/2-deep;
  // barrel and outer lip
  rim.add(lathe([[R*.93,-w*.45],[R*.86,-w*.2],[R*.86,face-.03],[R*.93,w*.36],[R*.95,w*.46],[R*1.0,w*.5],[R*1.005,w*.44]].reverse()),M4(0,0,0,0,0,-H));
  const spoke=(pts,th,a,x=face,tilt=0)=>{const s=poly(pts),g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:true,bevelSize:.006,bevelThickness:.008,bevelSegments:2});g.rotateY(H);g.applyMatrix4(M4(0,0,0,0,0,0));rim.add(g,new THREE.Matrix4().makeRotationX(a).multiply(M4(x-th,0,0,0,tilt,0)));};
  const o=R*.9,i=R*.17;
  if(style==='five')for(let k=0;k<5;k++){const a=k/5*Math.PI*2;for(const s of[-1,1])spoke([[s*.012,i*.8],[s*.012+s*R*.1,i*.7],[s*R*.27,o],[s*R*.12,o]],.03,a);}
  if(style==='mesh')for(let k=0;k<10;k++){const a=k/10*Math.PI*2;spoke([[-R*.035,i],[R*.035,i],[R*.03,R*.52],[-R*.03,R*.52]],.024,a);for(const s of[-1,1])spoke([[-R*.03,R*.48],[R*.03,R*.48],[s*R*.25+R*.028,o],[s*R*.25-R*.028,o]],.022,a);}
  if(style==='dish')for(let k=0;k<6;k++){const a=k/6*Math.PI*2;spoke([[-R*.13,i*.9],[R*.13,i*.9],[R*.19,R*.86],[-R*.19,R*.86]],.03,a);}
  if(style==='blade')for(let k=0;k<11;k++){const a=k/11*Math.PI*2;spoke([[-R*.05,i],[R*.05,i],[R*.24,o],[R*.12,o]],.026,a);}
  rim.add(lathe([[0,.02],[R*.1,.018],[R*.13,.006],[R*.24,-.004],[R*.25,-.045]].reverse(),20),M4(face,0,0,0,0,-H));
  for(let k=0;k<5;k++){const a=k/5*6.283+.3;rim.add(new THREE.CylinderGeometry(R*.028,R*.028,.02,6),M4(face+.004,Math.cos(a)*R*.18,Math.sin(a)*R*.18,0,0,H));}
  disc.add(new THREE.CylinderGeometry(R*.74,R*.74,.022,28),M4(.0,0,0,0,0,H));
  const cal=new Bucket().add(new THREE.TorusGeometry(R*.62,.05,6,8,.95),M4(.005,0,0,0,H,0,1,1,1));
  return wheelCache[key]={tire:tire.geo(),rim:rim.geo(),disc:disc.geo(),cal:cal.geo(),shared:true};
}

// Returns a Group facing +z with .wheels, .body (leans) and .dispose().
function buildCar(car,look,fine=false){
  const b=car.b,L2=b.L/2,W2=b.W/2,g0=.17,root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const B={};for(const k of['paint','accent','glass','dark','seam','chrome','carbon','grille','lamp','head','tail','plate','well'])B[k]=new Bucket();
  const wide=look.kit==='wide'?.085:0,ar=b.r+.065,[c0,c1,c2,c3]=b.cab,V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const FB=.24,RB=.17,ER=.42; // how far the bumpers wrap round, and over what length

  // --- body surface: height, width and side profile at any point along the car
  const topPts=[[L2,b.nose],[L2-.4,b.nose+.075],[c0+.02,b.belt],[c0-.3,b.belt+.01],[c3+.1,b.belt+(b.tail-b.belt)*.7],[-L2+.12,b.tail],[-L2,b.tail-.015]];
  const topY=z=>{let s=0;for(let i=-3;i<=3;i++)s+=mixPts(topPts,Math.max(-L2,Math.min(L2,z+i*.06)));s/=7;const e=Math.max(0,Math.min(1,(Math.abs(z)-(L2-.1))/.1));return s-.06*(1-Math.sqrt(1-e*e));};
  // fenders rise over the wheels where the bonnet or boot is lower than the arch
  const lift=z=>{let m=0;for(const w of[b.xf,b.xr]){const d=Math.abs(z-w),need=b.r+ar+.05-topY(w);if(need>0)m=Math.max(m,need*(1-sm(ar*.7,ar+(z>w&&w>0?.34:.7),d)));}return m;},edgeY=z=>topY(z)+lift(z);
  const bump=(z,c)=>Math.exp(-(((z-c)/.44)**2));
  const halfW=z=>W2-.03-.075*W2*sm(b.xf+.15,L2,z)-.06*W2*sm(-b.xr+.1,L2,-z)+(.045+wide)*Math.max(bump(z,b.xf),bump(z,b.xr)*1.12);
  const sideX=(z,y)=>{const t=(y-g0)/(edgeY(z)-g0),P=[[1.2,.9],[1,.945],[.86,.972],[.7,.992],[.655,1],[.6,.988],[.36,.984],[.12,.972],[0,.94],[-.5,.9]];return halfW(z)*mixPts(P,t);};
  const wrap=(z,u)=>{const e=Math.max(0,(Math.abs(z)-(L2-ER))/ER);return z-Math.sign(z)*(z>0?FB:RB)*e*Math.min(1.1,Math.abs(u))**4;};
  const lowY=z=>{for(const w of[b.xf,b.xr]){const d=Math.abs(z-w);if(d<ar)return Math.max(g0,b.r+Math.sqrt(ar*ar-d*d));}return g0+.04*sm(L2-.3,L2,Math.abs(z));};
  const zs=new Set();for(let i=0;i<=34;i++)zs.add(-L2+b.L*i/34);for(const w of[b.xf,b.xr]){for(let i=0;i<=12;i++)zs.add(w-Math.cos(i/12*Math.PI)*ar*.999999);zs.add(w-ar-1e-5);zs.add(w+ar+1e-5);}for(const e of[.015,.04,.07,.1,.2])zs.add(L2-e),zs.add(-L2+e);
  const Z=[...zs].sort((a,c)=>c-a),KS=10,TP=6; // side points, points from shoulder to centre line
  const ring=z=>{const yt=topY(z),lf=lift(z),lo=lowY(z),sh=yt+lf-.055,half=[];
    for(let k=0;k<KS;k++){const y=lo+(sh-lo)*k/(KS-1);half.push([sideX(z,y),y]);}
    const X=half[KS-1][0];half.push([X-.014,yt+lf-.022],[X-.05,yt+lf-.003]);for(let k=1;k<=TP;k++){const x=(X-.05)*(1-k/TP);const q=x/(X-.05);half.push([x,yt-.003+.028*(1-q*q)+lf*sm(.22,.66,q)]);}
    const hw=halfW(z),pt=(x,y)=>V(x,y,wrap(z,x/hw));return[...half.map(p=>pt(p[0],p[1])),...half.slice(0,-1).reverse().map(p=>pt(-p[0],p[1]))];};
  const rows=Z.map(ring),J=rows[0].length,axis=V(0,.45,0),side=j=>j<KS-1?j:j>J-1-KS?J-2-j:-1;
  loft(B,rows,(i,j)=>{const k=side(j),z=(Z[i]+Z[i+1])/2;if(Math.abs(Z[i]-Z[i+1])<1e-4)return'';
    if(k>=6&&k<=7&&z>L2-.09)return'lamp';if(k>=6&&k<=7&&z<-L2+.11)return'tail';if(k===0&&Math.abs(z-b.xf)>ar&&Math.abs(z-b.xr)>ar)return'dark';return'paint';},axis);
  // --- front and rear faces share their edges with the body, so there are no gaps
  const faceAt={};
  for(const f of[1,-1]){const R0=f>0?rows[0]:rows[rows.length-1],E=KS-1,hw=halfW(f*L2),bulge=f>0?[0,.012,.02,.02,.012,.03,.045,.045,.03,0]:[0,.012,.012,0,-.02,.02,.045,.045,.02,-.03];
    const P=(j,k)=>{const c=R0[j],e=R0[E],s=R0[E-k],u=c.x/e.x,x=u*s.x;return V(x,s.y+(c.y-e.y)*(1-k/E),wrap(f*L2,x/hw)+f*bulge[k]*(1-u**6));};
    const g=[];for(let k=0;k<=E;k++){const r=[];for(let j=E;j<=J-1-E;j++)r.push(P(j,k));g.push(r);}faceAt[f]=(u,k)=>{const r=g[k];let q=0;while(q<r.length-2&&r[q+1].x>u*r[0].x)q++;const a=r[q],c=r[q+1],t=(a.x-u*r[0].x)/((a.x-c.x)||1);return a.clone().lerp(c,t);};
    loft(B,g,(k,j)=>{const u=Math.abs((g[k][j].x+g[k][j+1].x)/2/g[k][0].x);
      if(f>0){if(k>=1&&k<=2&&u>.52)return'lamp';if(k>=5&&k<=7&&u<.52)return'grille';if(k>=5&&k<=6&&u>.68&&u<.97)return'grille';if(k===2&&u<.34)return'grille';if(k===8)return'dark';}
      else{if(k>=1&&k<=2&&u>.42)return'tail';if(k===1&&b.tail>.84&&u<=.42)return'dark';if(k>=7)return'dark';}
      return'paint';},V(0,.45,f*L2*.6));}
  // daytime running lights and projector lamps
  for(const s of[-1,1]){for(let i=0;i<5;i++){const p=faceAt[1](s*(.58+i*.085),1).lerp(faceAt[1](s*(.58+i*.085),2),.12);B.head.add(Bucket.unit,M4(p.x,p.y,p.z+.004,0,s*(.1+i*.12),0,W2*.085,.014,.016));}
    for(const u of[.64,.8]){const p=faceAt[1](s*u,2);B.chrome.add(new THREE.SphereGeometry(.034,12,8),M4(p.x,p.y+.012,p.z-.012));B.head.add(new THREE.SphereGeometry(.021,10,8),M4(p.x,p.y+.012,p.z+.008));}
    const e=faceAt[-1](s*.56,8);const tip=new THREE.LatheGeometry([[.036,-.09],[.046,-.09],[.05,.05],[.043,.055],[.038,-.02]].map(p=>new THREE.Vector2(...p)),18);B.chrome.add(tip,M4(e.x,e.y+.012,e.z-.03,-Math.PI/2));B.well.add(new THREE.CircleGeometry(.038,14),M4(e.x,e.y+.012,e.z-.03,0,Math.PI));}
  {const p=faceAt[-1](0,4);B.plate.add(new THREE.PlaneGeometry(.46,.115),M4(0,p.y,p.z-.03,0,Math.PI));}

  // --- cabin: glass all round with painted pillars and roof
  const by=b.belt-.05,wb=W2*.905,wr=W2*.70,yc=z=>{const P=[[c0,by],[c1,b.roof-.012],[(c1+c2)/2,b.roof],[c2,b.roof-.02],[c3,by]];let s=0;for(let i=-2;i<=2;i++)s+=mixPts(P,Math.max(c3,Math.min(c0,z+i*.05)));return s/5;};
  const bz=(c1+c2)/2-.02,cp=c2+(c3-c2)*.3,cs=new Set([bz+.045,bz-.045,cp,c1,c2]);for(let i=0;i<=26;i++)cs.add(c0+(c3-c0)*i/26);
  const CZ=[...cs].sort((a,c)=>c-a),cx=y=>wb+(wr-wb)*Math.min(1.02,(y-by)/(b.roof-by))**1.15,cwrap=(z,u)=>z-.2*Math.abs(u)**2.2*sm(bz,c0,z)+.13*Math.abs(u)**2.2*sm(-bz,-c3,-z);
  const crow=z=>{const y1=yc(z),h=y1-by,half=[];for(const t of[0,.07,.35,.65,.88])half.push([cx(by+h*t),by+h*t]);const X=cx(y1);half.push([X-.012,y1-.03*Math.min(1,h/.1)],[X-.05,y1-.008],[X-.1,y1]);for(let k=1;k<=5;k++){const x=(X-.1)*(1-k/5);half.push([x,y1+.022*(1-(x/(X-.1))**2)*Math.min(1,h/.15)]);}
    const pt=(x,y)=>V(x,y,cwrap(z,x/wb));return[...half.map(p=>pt(...p)),...half.slice(0,-1).reverse().map(p=>pt(-p[0],p[1]))];};
  const crows=CZ.map(crow),CJ=crows[0].length;
  loft(B,crows,(i,j)=>{const k=Math.min(j,CJ-2-j),z=(CZ[i]+CZ[i+1])/2;if(k===0)return'dark';
    if(k<4){if(z<cp)return'paint';return Math.abs(z-bz)<.045?'dark':'glass';}
    if(k<7)return'paint';return z>c1+.03||z<c2-.05?'glass':'paint';},V(0,by-.1,(c0+c3)/2));

  // --- stripes hug the surface over bonnet, roof, boot and bumpers
  const lanes={single:[[0,.4]],twin:[[-.17,.18],[.17,.18]],offset:[[.36,.22],[.19,.05]]}[look.livery]||[];
  for(const[x,w]of lanes){const xs=[x+w/2,x+w/4,x,x-w/4,x-w/2];
    const over=(zz,rw,wf)=>{const g=zz.map(z=>{const r=rw(z);return xs.map(q=>{let i=0;while(i<r.length-2&&r[i+1].x>q)i++;const a=r[i],c=r[i+1],t=Math.max(0,Math.min(1,(a.x-q)/((a.x-c.x)||1)));const p=a.clone().lerp(c,t);p.y+=.005;return p;});});loft(B,g,()=>'accent',V(x,-5,0));};
    over(Z.filter(z=>z>=c0-.03),ring);over(Z.filter(z=>z<=c3+.1),ring);over([...CZ.filter(z=>z<c1+.03&&z>c2-.05)],crow);
    for(const f of[1,-1]){const e=f>0?rows[0]:rows[rows.length-1],X=e[KS-1].x,g=[];for(const k of f>0?[0,1,2,3,4,5]:[0,1])g.push(xs.map(q=>{const p=faceAt[f](q/X,k);p.z+=f*.006;return p;}));loft(B,g,(k)=>f>0&&k===2&&Math.abs(x)<.3?'':'accent',V(x,.4,0));}}

  // --- panel gaps, handles, mirrors, wheel wells, floor
  const seamV=(z,y0,y1)=>{for(const s of[-1,1]){const g=[];for(let i=0;i<=8;i++){const y=y0+(y1-y0)*i/8,x=s*(sideX(z,y)+.0025);g.push([V(x,y,z+.004),V(x,y,z-.004)]);}loft(B,g,()=>'seam',V(0,.4,z));}};
  const seamH=(y,z0,z1)=>{for(const s of[-1,1]){const g=[];for(let i=0;i<=8;i++){const z=z0+(z1-z0)*i/8,x=s*(sideX(z,y)+.0025);g.push([V(x,y+.004,z),V(x,y-.004,z)]);}loft(B,g,()=>'seam',V(0,.4,0));}};
  const d0=Math.min(b.xf-ar-.07,c0-.12),d1=Math.max(b.xr+ar+.04,bz-.12),yb=b.belt-.05;
  seamV(d0,g0+.1,yb);seamV(d1,g0+.1,yb);seamH(g0+.1,d0,d1);if(b.roof>1.4&&b.L>4.2){seamV((d0+d1)/2,g0+.1,yb);}
  {const zz=[];for(let i=0;i<=10;i++)zz.push(c0+.05+(L2-.14-c0-.05)*i/10);for(const s of[-1,1]){const g=zz.map(z=>{const x=s*(halfW(z)*.945-.065),y=topY(z)+.003;return[V(x+.004,y,wrap(z,.85)),V(x-.004,y,wrap(z,.85))];});loft(B,g,()=>'seam',V(0,-5,0));}
    const hx=halfW(L2-.14)*.94-.065,g=[];for(let i=0;i<=8;i++){const x=hx*(1-i/4),z=wrap(L2-.12,x/halfW(L2-.12)),y=topY(L2-.12)-.0+.028*(1-(x/hx)**2);g.push([V(x,y,z+.004),V(x,y+.002,z-.006)]);}loft(B,g,()=>'seam',V(0,-5,0));}
  for(const s of[-1,1]){const hz=d1+.14,hy=b.belt-.13;B.paint.add(new THREE.CapsuleGeometry(.013,.13,4,8),M4(s*(sideX(hz,hy)+.014),hy,hz,Math.PI/2));
    const mz=c0-.34,my=b.belt+.07,mx=W2*.93+.09;B.paint.add(new THREE.SphereGeometry(1,16,10),M4(s*mx,my,mz,0,0,0,.1,.062,.075));B.chrome.add(new THREE.CircleGeometry(1,16),M4(s*mx,my,mz-.064,0,Math.PI,0,.078,.046,1));B.dark.box(.09,.02,.05,s*(mx-.1),my-.035,mz,null,0,0,s*-.25);}
  for(const z of[b.xf,b.xr])for(const s of[-1,1]){const w=.23+wide,x=W2-.11+wide-w/2,ra=ar-.004;B.well.add(new THREE.CylinderGeometry(ra,ra,w,22,1,true,-.35,Math.PI+.7),M4(s*x,b.r,z,0,0,Math.PI/2));B.well.add(new THREE.CircleGeometry(ra,22,-.35,Math.PI+.7),M4(s*(x-w/2),b.r,z,0,Math.PI/2));}
  B.well.box(b.W*.86,.1,b.L*.9,0,g0+.06,0);

  // --- hood options
  const hz=c0+(L2-c0)*.42,hy=topY(hz)+.02,slope=Math.atan2(topY(hz-.25)-topY(hz+.25),.5);
  if(look.hood==='scoop'){const g=[];for(let i=0;i<=8;i++){const t=i/8,z=hz+.28-.62*t,h=.085*(1-t**2.2)+.002,w=.23-.03*t,y=topY(z)+.018;g.push([[1,0],[.97,.6],[.86,.92],[.6,1],[0,1.05],[-.6,1],[-.86,.92],[-.97,.6],[-1,0]].map(p=>V(p[0]*w,y+p[1]*h,z)));}
    loft(B,g,()=>'paint',V(0,0,hz));B.grille.add(new THREE.PlaneGeometry(.4,.07),M4(0,topY(hz+.27)+.055,hz+.272));}
  if(look.hood==='vents')for(const s of[-1,1])for(let i=0;i<5;i++){const z=hz+.2-i*.085,y=topY(z)+.024;B.well.box(.24,.004,.055,s*.21,y,z,null,s*.12,slope);B.carbon.box(.24,.006,.05,s*.21,y+.012,z+.012,null,s*.12,slope-.38);}

  // --- body kits: splitter, canards, skirts, diffuser; widebody swells the arches themselves
  if(look.kit!=='none'){
    const pts=[];for(let i=0;i<=14;i++){const u=1-i/7,hw=halfW(L2);pts.push([u*hw*1.02,wrap(L2,u)+.075]);}pts.push([-halfW(L2-.5),L2-.5],[halfW(L2-.5),L2-.5]);
    const sp=new THREE.ExtrudeGeometry(poly(pts),{depth:.012,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:1});sp.rotateX(Math.PI/2);B.carbon.add(sp,M4(0,g0-.012,0));
    for(const s of[-1,1]){B.chrome.add(new THREE.CylinderGeometry(.005,.005,.17,6),M4(s*.3,g0+.06,L2+.03,.35));
      if(b.nose>.55)for(const q of[0,1])B.carbon.add(extrude(poly([[-.12,0],[.12,-.02],[.1,-.03],[-.12,.05]]),.09,0),M4(s*(sideX(L2-.22,.4)-.06),g0+.17+q*.09,wrap(L2-.22,1),0,s*.25,s*.15));
      const z0=b.xf-ar-.03,z1=b.xr+ar+.03;B.carbon.add(extrude(poly([[z1,0],[z0,0],[z0-.1,.05],[z1+.14,.05],[z1,.12]]),.014,0),M4(s*(W2+wide*.35+.012),g0-.03,0,0,0,s*.12));B.carbon.box(.09,.012,z0-z1,s*(W2-.015),g0-.03,(z0+z1)/2);}
    const dz=-L2+.12;B.carbon.box(b.W*.62,.014,.4,0,g0+.035,dz+.06,null,0,.28);for(let i=-3;i<=3;i++)B.carbon.add(extrude(poly([[-.17,.1],[.2,0],[.2,-.03],[-.17,-.05]]),.01,0),M4(i*b.W*.085,g0+.02,dz-.03));
    if(wide)for(const s of[-1,1])for(const w of[b.xf,b.xr]){const g=[];for(let i=0;i<=16;i++){const a=.22+i/16*(Math.PI-.44),z=w+Math.cos(a),mk=q=>{const zz=w+Math.cos(a)*q,y=b.r+Math.sin(a)*q;return[zz,y];};const[z1,y1]=mk(ar-.004),[z2,y2]=mk(ar+.045);g.push([V(s*(sideX(z1,y1)-.03),y1,z1),V(s*(sideX(z1,y1)+.016),y1,z1),V(s*(sideX(z2,y2)+.012),y2,z2),V(s*(sideX(z2,y2)-.004),y2+.006,z2)]);}loft(B,g,()=>'carbon',V(0,b.r,w));
      for(let i=1;i<6;i++){const a=i/6*Math.PI,q=ar+.028,z=w+Math.cos(a)*q,y=b.r+Math.sin(a)*q;B.chrome.add(new THREE.CylinderGeometry(.009,.009,.012,8),M4(s*(sideX(z,y)+.018),y,z,0,0,Math.PI/2));}}
  }

  // --- spoilers
  const sz=-L2+.13,sy=topY(sz)+.018,span=halfW(-L2+.15)*1.84,arc=(s,h,ch,up,bk)=>{const g=[];for(let i=0;i<=14;i++){const u=i/7-1,z=wrap(-L2+.02,u*.92),y=topY(-L2+.1)+.02-.03*u*u,k=(1-u**8);g.push([V(u*span/2,y-.004,z+ch),V(u*span/2,y+h*.35*k,z+ch*.45),V(u*span/2,y+h*k,z-bk),V(u*span/2,y+h*k-.012,z-bk-.004),V(u*span/2,y-.03,z-.004)]);}loft(B,g,()=>s,V(0,sy-.1,sz+.1));};
  if(look.spoiler==='lip')arc('accent',.05,.13,0,.02);
  if(look.spoiler==='duck')arc('paint',.125,.34,0,.075);
  if(look.spoiler==='gt'||look.spoiler==='double'){
    const two=look.spoiler==='double',h=two?.27:.31,wy=sy+h,wz=-L2+.02,wsp=b.W*.96;
    B.carbon.add(extrude(foil(.3,.034,.03),wsp,0),M4(0,wy,wz,.1));B.accent.add(extrude(foil(.12,.016,.012),wsp-.02,0),M4(0,wy+.062,wz-.17,.42));
    if(two){B.carbon.add(extrude(foil(.24,.028,.025),wsp,0),M4(0,wy+.2,wz-.06,.16));}
    const ph=two?.31:.17;for(const s of[-1,1]){B.accent.add(extrude(poly([[.17,-.05],[.19,.02],[.12,ph*.72],[-.24,ph],[-.26,-.02],[-.2,-.07]]),.01,.002,1),M4(s*wsp/2,wy,wz));
      // swan-neck mounts rise from the boot and hold the wing from above
      const x=s*b.W*.235;B.dark.add(extrude(poly([[.2,-h-.01],[.06,-h-.01],[.02,-.09],[.05,.035],[.1,.055],[.02,.075],[-.06,.05],[-.05,-.1],[.0,-h*.7]].reverse()),.013,.002,1),M4(x,wy,wz+.02));B.dark.box(.05,.012,.2,x,sy,wz+.15);B.chrome.add(new THREE.CylinderGeometry(.008,.008,.02,6),M4(x,wy+.03,wz+.05,0,0,Math.PI/2));}
  }

  const own=[],keep=m=>{own.push(m);return m;};
  const P=fine?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
  const mats={...MAT,paint:keep(new P({color:look.paint,metalness:look.metal?.95:.42,roughness:look.metal?.2:fine?.38:.26,...(fine?{clearcoat:1,clearcoatRoughness:.04}:{})})),accent:keep(new P({color:look.accent,metalness:.15,roughness:.35,...(fine?{clearcoat:.8,clearcoatRoughness:.06}:{})})),tail:keep(MAT.tail.clone())};
  for(const k in B)if(B[k].p.length){const m=new THREE.Mesh(B[k].geo(),mats[k]);m.castShadow=k==='paint'||k==='glass'||k==='carbon';m.receiveShadow=k==='paint';body.add(m);if(k==='paint')body.add(new THREE.Mesh(m.geometry,MAT.inside));}

  const wg=wheelGeos(look.rims,b.r),rimMat=keep(stdMat({color:look.rimColor,metalness:.92,roughness:.22}));root.wheels=[];
  for(const[x,z,front]of[[1,b.xf,1],[-1,b.xf,1],[1,b.xr,0],[-1,b.xr,0]]){
    const steer=new THREE.Group(),spin=new THREE.Group(),face=new THREE.Group();steer.position.set(x*(W2-.118+wide),b.r,z);face.rotation.y=x>0?0:Math.PI;
    const t=new THREE.Mesh(wg.tire,MAT.tire);t.castShadow=true;face.add(t,new THREE.Mesh(wg.rim,rimMat));if(fine)face.add(new THREE.Mesh(wg.disc,MAT.disc));spin.add(face);
    const cal=new THREE.Mesh(wg.cal,MAT.caliper);cal.rotation.set(x>0?-.45:-.45,0,0);if(fine){cal.rotation.y=x>0?0:Math.PI;steer.add(cal);}
    steer.add(spin);root.add(steer);root.wheels.push({steer,spin,front});}
  if(look.glow!=='none'){const gm=new THREE.Mesh(new THREE.PlaneGeometry(b.W*2.1,b.L*1.45),new THREE.MeshBasicMaterial({map:SOFT_TEX,color:look.glow,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));gm.rotation.x=-Math.PI/2;gm.position.y=.12;own.push(gm.material);root.add(gm);}
  const cached=new Set(Object.values(wheelCache).flatMap(w=>[w.tire,w.rim,w.disc,w.cal]));
  Object.assign(root,{body,car,tailMat:mats.tail,r:b.r});
  root.dispose=()=>{root.traverse(o=>o.geometry&&!cached.has(o.geometry)&&o.geometry.dispose());own.forEach(m=>m.dispose());root.removeFromParent();};
  return root;
}

// ---------- people ----------
// o: top tee|hoodie|jacket, legs long|shorts, shoes colour, hat none|cap|beanie|helmet, hatColor, glasses none|shades|round, cut short|long|curly|bald
function buildPerson(shirt='#b8433a',trousers='#2b3a4a',skin='#c98a5e',hair='#2a1d15',o={}){
  const root=new THREE.Group(),lam=c=>new THREE.MeshLambertMaterial({color:c}),S=lam(shirt),T=lam(trousers),K=lam(skin),C=lam(hair),W=lam(o.shoes||'#e9e7e1'),D=lam('#1c1c1e'),long=o.top==='hoodie'||o.top==='jacket',white=lam('#e8e6e0'),A=lam(o.hatColor||'#1f4f8a');
  const put=(p,g,m,x,y,z,sx=1,sy=1,sz=1,rx=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.x=rx;o.castShadow=true;p.add(o);return o;},cap=(r,l)=>new THREE.CapsuleGeometry(r,l,5,12),ball=new THREE.SphereGeometry(1,16,12);
  put(root,new THREE.LatheGeometry([[.001,-.3],[.15,-.29],[.155,-.18],[.14,-.05],[.165,.12],[.185,.22],[.16,.28],[.07,.32],[.001,.33]].map(p=>new THREE.Vector2(...p)),18),S,0,1.2,0,1.12,1,.72);
  put(root,ball,T,0,.92,0,.165,.1,.12);put(root,cap(.05,.08),K,0,1.52,0);
  put(root,ball,K,0,1.655,.008,.092,.122,.104);if(o.hat!=='helmet'&&o.cut!=='bald'){const flat=o.hat==='cap'||o.hat==='beanie';put(root,ball,C,0,flat?1.675:1.69,-.018,.101,flat?.09:.104,.108);
    if(o.cut==='long'){put(root,ball,C,0,1.59,-.055,.098,.16,.06);for(const s of[-1,1])put(root,ball,C,s*.08,1.6,-.015,.026,.12,.05);}
    if(o.cut==='curly')for(let i=0;i<22;i++){const a=i*2.4,y=1-i/22*1.15,q=Math.sqrt(1-Math.min(1,y*y));if(Math.cos(a)*q>.62&&y<.45||flat&&y>.2)continue;put(root,ball,C,Math.sin(a)*q*.105,1.69+y*.105,-.02+Math.cos(a)*q*.11,.036,.036,.036);}}
  if(o.hat==='cap'){put(root,new THREE.SphereGeometry(1,20,10,0,6.3,0,1.6),A,0,1.7,-.008,.111,.098,.12);put(root,ball,A,0,1.706,.125,.082,.009,.085,.12);put(root,ball,A,0,1.8,-.008,.012,.008,.012);}
  if(o.hat==='beanie'){put(root,new THREE.SphereGeometry(1,20,10,0,6.3,0,1.6),A,0,1.705,-.012,.113,.125,.12);put(root,new THREE.TorusGeometry(.108,.018,8,24),A,0,1.712,-.012,1,1.06,1,Math.PI/2);put(root,ball,A,0,1.845,-.012,.03,.03,.03);}
  if(o.hat==='helmet'){put(root,ball,A,0,1.68,-.005,.142,.155,.158);put(root,new THREE.SphereGeometry(1,24,10,.75,1.65,1.2,.62),D,0,1.68,.002,.146,.158,.163);put(root,new THREE.BoxGeometry(.035,.012,.24),white,0,1.834,-.01);}
  if(o.glasses&&o.glasses!=='none'&&o.hat!=='helmet'){const sh=o.glasses==='shades';for(const s of[-1,1]){if(sh)put(root,ball,D,s*.037,1.666,.1,.031,.021,.012);else put(root,new THREE.TorusGeometry(.024,.0035,6,20),D,s*.036,1.666,.111);put(root,new THREE.BoxGeometry(.006,.006,.11),D,s*.088,1.672,.05);}put(root,new THREE.BoxGeometry(.03,.006,.006),D,0,1.671,.113);}
  if(o.top==='hoodie'){put(root,new THREE.TorusGeometry(.082,.036,8,20),S,0,1.5,-.018,1,1.05,1.25,Math.PI/2-.25);put(root,ball,S,0,1.47,-.1,.1,.09,.05);put(root,ball,S,0,1.08,.095,.1,.055,.03);for(const s of[-1,1])put(root,cap(.005,.1),white,s*.03,1.4,.13);}
  if(o.top==='jacket'){put(root,new THREE.BoxGeometry(.012,.44,.012),white,0,1.22,.13);put(root,new THREE.CylinderGeometry(.075,.088,.06,16,1,true),S,0,1.52,0);S.side=THREE.DoubleSide;put(root,new THREE.BoxGeometry(.38,.03,.262),white,0,1.3,0);put(root,new THREE.BoxGeometry(.06,.04,.01),A,.08,1.37,.125);}put(root,ball,K,0,1.64,.112,.014,.02,.016);
  for(const s of[-1,1]){put(root,ball,D,s*.034,1.667,.098,.011,.008,.008);put(root,ball,K,s*.092,1.65,0,.014,.03,.02);}
  const limb=(x,y,parts)=>{const g=new THREE.Group();g.position.set(x,y,0);root.add(g);const lower=new THREE.Group();parts(g,lower);g.add(lower);g.lower=lower;return g;};
  const leg=x=>limb(x,.9,(g,l)=>{put(g,cap(.075,.3),T,0,-.2,0);l.position.y=-.42;put(l,cap(.058,.3),o.legs==='shorts'?K:T,0,-.18,0);if(o.legs==='shorts')put(g,new THREE.CylinderGeometry(.084,.096,.3,14),T,0,-.24,0);put(l,ball,W,0,-.42,.05,.052,.042,.13);put(l,ball,D,0,-.445,.05,.054,.02,.134);});
  const arm=x=>limb(x,1.42,(g,l)=>{put(g,cap(long?.056:.05,.2),S,0,-.13,0);l.position.y=-.28;put(l,cap(long?.046:.037,.2),long?S:K,0,-.11,0);put(l,ball,K,0,-.27,.005,.036,.055,.03);});
  root.legs=[leg(.085),leg(-.085)];root.arms=[arm(.235),arm(-.235)];
  root.pose=(ph,amp)=>{const s=Math.sin(ph)*amp,c=Math.cos(ph)*amp;root.legs[0].rotation.x=-s*.8;root.legs[1].rotation.x=s*.8;root.legs[0].lower.rotation.x=Math.max(0,c)*1.1+amp*.12;root.legs[1].lower.rotation.x=Math.max(0,-c)*1.1+amp*.12;
    root.arms[0].rotation.x=s*.7;root.arms[1].rotation.x=-s*.7;root.arms[0].lower.rotation.x=root.arms[1].lower.rotation.x=-.2-amp*.75;root.arms[0].rotation.z=.08;root.arms[1].rotation.z=-.08;};
  root.dispose=()=>{if(root.parent)root.parent.remove(root);root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});};
  root.pose(0,0);return root;
}
