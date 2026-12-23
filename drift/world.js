// The island: terrain, roads, buildings, scenery, collision, and lighting.
'use strict';

const rng = seed => () => { seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrapA=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;};

const SEA=-1.5, HALF=7; // road half width
function height(x,z) {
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
const onTarmac=(x,z)=>{const n=roadNear(x,z);return(n&&n.d<HALF+.8)||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r;};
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
    if(o.r){const d=Math.hypot(dx,dz),m=o.r+r;if(d<m&&d>1e-4)hit(dx/d,dz/d,m-d);continue;}
    const lx=dx*o.c-dz*o.s,lz=dx*o.s+dz*o.c,qx=clamp(lx,-o.hw,o.hw),qz=clamp(lz,-o.hd,o.hd);
    let nx=lx-qx,nz=lz-qz,d=Math.hypot(nx,nz),dep;
    if(d>=r)continue;
    if(d>1e-4){nx/=d;nz/=d;dep=r-d;}
    else{const ex=o.hw-Math.abs(lx),ez=o.hd-Math.abs(lz);if(ex<ez){nx=Math.sign(lx)||1;nz=0;dep=ex+r;}else{nx=0;nz=Math.sign(lz)||1;dep=ez+r;}}
    hit(nx*o.c+nz*o.s,-nx*o.s+nz*o.c,dep);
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
  for(const R of ROADS)if(R.race){const p=roadPoint(R,-14);PLACES.push({id:'race-'+R.id,type:'race',name:R.name,x:p.x,z:p.z,h:p.h,R,r:6.5});}
}
const GARAGE=PLACES[0];
const FERRIS={x:228,z:140}, LIGHT={x:409,z:-60};
const CANS=[[-60,-236],[232,172],[404,-48],[-398,20],[8,44],[-262,240],[60,-268],[120,398]];

function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
function textSprite(text,bg,fg,scale=1){
  const t=canvasTex(512,128,(x,w,h)=>{x.font='700 60px "Saira Condensed",Arial Narrow,sans-serif';const tw=Math.min(480,x.measureText(text).width+56),l=(w-tw)/2;x.fillStyle=bg;x.beginPath();x.roundRect(l,18,tw,92,20);x.fill();x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,67,440);});
  t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,fog:false,depthWrite:false})); s.scale.set(8*scale,2*scale,1); return s;
}

function buildWorld(scene) {
  const R=rng(77), W={spin:[],night:[]}, std=o=>new THREE.MeshStandardMaterial(o), vc=({roughness,...o}={})=>new THREE.MeshLambertMaterial({vertexColors:true,...o}); // cheap lighting for the scenery
  const add=(geo,mat,cast=true,recv=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=recv;scene.add(m);return m;};

  // ground
  for(let i=0;i<231*231;i++)R(); // keeps the scenery where it was before the ground mesh got lighter
  { const G=rng(3),n=160,size=1150,g=new THREE.PlaneGeometry(size,size,n,n);g.rotateX(-Math.PI/2);
    const p=g.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color(),grass=new THREE.Color('#7fb04a'),grass2=new THREE.Color('#a3bd52'),sand=new THREE.Color('#f0d79a'),town=new THREE.Color('#c9bfa8'),wet=new THREE.Color('#b99e6c');
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);p.setY(i,height(x,z));
      c.copy(grass).lerp(grass2,clamp(.5+.5*Math.sin(x/23+Math.sin(z/31)*2)*Math.cos(z/27)+G()*.24-.12,0,1));
      c.lerp(town,(1-smooth(120,185,Math.hypot(x*.95,(z-70)*1.25)))*.85); c.lerp(sand,smooth(408,424,r+8*Math.sin(Math.atan2(z,x)*9))); c.lerp(wet,smooth(446,462,r));
      col.set([c.r,c.g,c.b],i*3);}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();add(g,vc({roughness:1}),false); }

  // sea
  W.seaMat=std({color:'#1b9aa6',roughness:.16,metalness:.25,transparent:true,opacity:.93});
  { const g=new THREE.PlaneGeometry(5000,5000,1,1);g.rotateX(-Math.PI/2);W.sea=add(g,W.seaMat,false,false);W.sea.position.y=SEA;
    const f=new THREE.RingGeometry(455,462,180);f.rotateX(-Math.PI/2);const foam=add(f,new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.35,depthWrite:false}),false,false);foam.position.y=SEA+.05;W.foam=foam; }

  // roads
  const ribbon=(b,Ro,i0,i1,o0,o1,y,colFn,keep)=>{
    if(o0>o1)[o0,o1]=[o1,o0]; const cross=Math.max(1,Math.ceil((o1-o0)/3.5));
    for(let i=i0;i<i1;i++){ if(keep&&!keep(i))continue; const a=Ro.at(i),c=Ro.at(i+1);b.tmp.set(colFn(i));
      for(let k=0;k<cross;k++){const u0=lerp(o0,o1,k/cross),u1=lerp(o0,o1,(k+1)/cross);
        const P=(j,u)=>{const x=Ro.x[j]-Ro.tz[j]*u,z=Ro.z[j]+Ro.tx[j]*u;return[x,height(x,z)+y,z];};
        const A=P(a,u0),B=P(a,u1),C=P(c,u1),D=P(c,u0);
        b.p.push(...A,...B,...C,...A,...C,...D);for(let q=0;q<6;q++){b.n.push(0,1,0);b.c.push(b.tmp.r,b.tmp.g,b.tmp.b);}}}};
  const rb=()=>({p:[],n:[],c:[],tmp:new THREE.Color()});
  const rmesh=(b,order)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
    return add(g,vc({roughness:.92,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-order,polygonOffsetUnits:-order*4}),false);};
  const walk=rb(),tar=rb(),line=rb();
  const clear=(Ro,off,m)=>i=>{const a=Ro.at(i),x=Ro.x[a]-Ro.tz[a]*off,z=Ro.z[a]+Ro.tx[a]*off,n=roadNear(x,z,Ro);return(!n||n.d>HALF+m)&&Math.hypot(x-PAD.x,z-PAD.z)>PAD.r;};
  for(const Ro of ROADS){const n=Ro.open?Ro.N-1:Ro.N;
    if(Ro.walk)for(const s of[-1,1])ribbon(walk,Ro,0,n,s*HALF,s*(HALF+3.2),.07,i=>i%2?'#d8d0bf':'#cfc6b3');
    ribbon(tar,Ro,0,n,-HALF,HALF,.1,()=>'#5b5d63');
    for(const s of[-1,1]){const cl=clear(Ro,s*HALF,.3);
      ribbon(line,Ro,0,n,s*(HALF-.55),s*(HALF-.35),.14,()=>'#f2efe4',cl);
      // red and white kerbs on the tight stuff
      if(!Ro.walk)ribbon(line,Ro,0,n,s*(HALF-.1),s*(HALF+.8),.15,i=>(i>>1)%2?'#e4412f':'#f7f4ea',i=>cl(i)&&Math.abs(Ro.k[Ro.at(i)])>.013);}
    const cc=clear(Ro,0,1); ribbon(line,Ro,0,n,-.09,.09,.14,()=>'#ffc94a',i=>i%6<3&&cc(i));
    if(Ro.race)for(let k=0;k<14;k++)for(let j=0;j<2;j++)ribbon(line,Ro,j,j+1,-HALF+k,-HALF+k+1,.16,()=>(k+j)%2?'#17191c':'#ffffff');
  }
  { // practice pad
    const c=tar.tmp.set('#64666c'),y=.09,ring=6,seg=40;for(let a=0;a<ring;a++)for(let b=0;b<seg;b++){const P=(i,j)=>{const r=PAD.r*i/ring,t=j/seg*Math.PI*2,x=PAD.x+Math.cos(t)*r,z=PAD.z+Math.sin(t)*r;return[x,height(x,z)+y,z];};tar.p.push(...P(a,b),...P(a+1,b+1),...P(a+1,b),...P(a,b),...P(a,b+1),...P(a+1,b+1));for(let q=0;q<6;q++){tar.n.push(0,1,0);tar.c.push(c.r,c.g,c.b);}}
    const arc=(r0,r1,col)=>{line.tmp.set(col);for(let b=0;b<72;b++){const P=(r,j)=>{const t=j/72*Math.PI*2,x=PAD.x+Math.cos(t)*r,z=PAD.z+Math.sin(t)*r;return[x,height(x,z)+.15,z];};line.p.push(...P(r0,b),...P(r1,b+1),...P(r1,b),...P(r0,b),...P(r0,b+1),...P(r1,b+1));for(let q=0;q<6;q++){line.n.push(0,1,0);line.c.push(line.tmp.r,line.tmp.g,line.tmp.b);}}};
    arc(PAD.r-1,PAD.r-.6,'#f2efe4');arc(14,14.4,'#ffc94a');arc(27,27.3,'#f2efe4');
  }
  rmesh(walk,1);rmesh(tar,2);rmesh(line,3);

  // buildings
  const taken=[{x:GARAGE.x,z:GARAGE.z,r:24},{x:FERRIS.x,z:FERRIS.z,r:26},{x:PAD.x,z:PAD.z,r:PAD.r+8},...CANS.map(c=>({x:c[0],z:c[1],r:5}))];
  const ok=(x,z,r,rd=HALF+4)=>{for(let a=0;a<8;a++){const n=roadNear(x+Math.cos(a*.785)*r,z+Math.sin(a*.785)*r);if(n&&n.d<rd)return false;}const m=roadNear(x,z);if(m&&m.d<rd+r*.7)return false;return Math.hypot(x,z)+r<415&&!taken.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+r);};
  const wall=new Bucket(),plain=new Bucket(),roofs=new Bucket();
  const wallCols=['#f3e4cc','#eebf9b','#e58f72','#f6efe2','#a9cfcb','#f0cf7a','#d9a5a0','#cfd9d2'];
  const awn=['#e4412f','#00897f','#ffb400','#1f7fd1','#ffffff'];
  const pick=a=>a[Math.floor(R()*a.length)];
  const facade=(w,h,d,x,y,z,ry,col)=>{const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,sz=[d,d,0,0,w,w];
    for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;if(sz[f])u.setXY(i,u.getX(i)*Math.max(1,Math.round(sz[f]/4))/4,u.getY(i)*Math.max(1,Math.round(h/3.6))/4);else u.setXY(i,.004,.004);}
    wall.add(g,M4(x,y+h/2,z,0,ry,0),col);};
  const base=(x,z,r)=>Math.min(height(x,z),height(x+r,z),height(x-r,z),height(x,z+r),height(x,z-r))-.4;
  const tower=(x,z,w,d,h,ry)=>{const y=base(x,z,Math.max(w,d)/2),col=pick(wallCols),c=Math.cos(ry),s=Math.sin(ry);
    const loc=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c];
    plain.box(w+.3,4.6,d+.3,x,y+2.3,z,pick(['#8d9a97','#a99c88','#7f9298']),ry);
    for(const[f,l]of[[0,w],[1,d]])for(const sg of[-1,1])for(let k=0;k<Math.floor(l/5);k++){const o=(k-(Math.floor(l/5)-1)/2)*5,p=f?loc(sg*(w/2+.7),o):loc(o,sg*(d/2+.7));const aw=pick(awn),q=ry+(f?Math.PI/2:0);plain.box(4.2,.5,1.5,p[0],y+3.9,p[1],aw,q);plain.box(3.7,2.7,1.5,p[0]-(f?sg*c:sg*s)*.6,y+2.2,p[1]+(f?sg*s:-sg*c)*.6,'#31525a',q);}
    facade(w,h,d,x,y+4.6,z,ry,col);
    let ty=y+4.6+h; plain.box(w+.5,.7,d+.5,x,ty,z,'#f5efe3',ry);
    if(h>24&&R()<.7){const k=h*.3;facade(w*.65,k,d*.65,x,ty,z,ry,col);ty+=k;plain.box(w*.65+.5,.6,d*.65+.5,x,ty,z,'#f5efe3',ry);if(R()<.5)plain.box(.25,9,.25,x,ty+4.5,z,'#e4412f',ry);}
    else{const p=loc(w*.2,d*.15);plain.box(3,2,2.4,p[0],ty+1.2,p[1],'#aeb6b5',ry);const q=loc(-w*.22,-d*.2);if(R()<.6)plain.add(new THREE.CylinderGeometry(1.3,1.3,2.6,10),M4(q[0],ty+1.8,q[1]),'#b06a45');}
    boxOb(x,z,w+.5,d+.5,ry,h+5);taken.push({x,z,r:Math.hypot(w,d)/2-1});};
  const house=(x,z,ry)=>{const w=9+R()*3,d=8+R()*2,h=3.6+(R()<.4?3.2:0),y=base(x,z,6),c=Math.cos(ry),s=Math.sin(ry);
    facade(w,h+.6,d,x,y,z,ry,pick(wallCols));
    const t=new THREE.CylinderGeometry(.01,1,1,4,1);t.rotateY(Math.PI/4);roofs.add(t,M4(x,y+h+1.9,z,0,ry,0,(w+1.6)*.71,2.7,(d+1.6)*.71),pick(['#c65a3a','#b44a35','#3f7f86','#d98044']));
    plain.box(1.2,2.3,.2,x+s*(d/2+.05),y+1.6,z+c*(d/2+.05),pick(awn),ry);
    boxOb(x,z,w,d,ry,h+3);taken.push({x,z,r:6});};
  // towers line up with the closest street
  for(let gx=-210;gx<=215;gx+=23)for(let gz=-85;gz<=235;gz+=23){const x=gx+(R()-.5)*8,z=gz+(R()-.5)*8,dc=Math.hypot(x,z-70);if(dc>205)continue;
    const n=roadNear(x,z)||roadNear(x+12,z)||roadNear(x,z+12),ry=n?headingAt(n.R,n.i):0,w=12+R()*6,d=12+R()*6;
    if(ok(x,z,Math.max(w,d)*.62))tower(x,z,w,d,Math.max(7.2,(1-dc/215)*46*(.45+R()*.75)),ry);}
  for(let k=0;k<900;k++){const a=R()*6.283,r=190+Math.sqrt(R())*215,x=Math.cos(a)*r,z=Math.sin(a)*r;if(z<-130&&R()<.6)continue;
    const n=roadNear(x,z);if(!n||!ok(x,z,7.5))continue;house(x,z,headingAt(n.R,n.i)+Math.PI/2);}
  const facadeDraw=lit=>(x,w)=>{x.fillStyle=lit?'#000':'#fff';x.fillRect(0,0,w,w);const q=rng(5),c=w/4;for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=q(),X=i*c,Y=j*c;
      if(lit){if(v<.55){x.fillStyle=v<.2?'#ffd98f':v<.4?'#ffbf5e':'#d8eef0';x.fillRect(X+c*.22,Y+c*.2,c*.56,c*.56);}}
      else{x.fillStyle='#d9d4ca';x.fillRect(X+c*.17,Y+c*.15,c*.66,c*.68);x.fillStyle=v<.5?'#48666f':'#56767d';x.fillRect(X+c*.22,Y+c*.2,c*.56,c*.56);x.fillStyle='rgba(255,255,255,.28)';x.beginPath();x.moveTo(X+c*.22,Y+c*.6);x.lineTo(X+c*.6,Y+c*.2);x.lineTo(X+c*.74,Y+c*.2);x.lineTo(X+c*.22,Y+c*.74);x.fill();x.fillStyle='#f4f1e8';x.fillRect(X+c*.48,Y+c*.2,c*.04,c*.56);}}};
  const ft=canvasTex(256,256,facadeDraw(false),true),fl=canvasTex(256,256,facadeDraw(true),true);ft.colorSpace=fl.colorSpace=THREE.SRGBColorSpace;
  W.wallMat=vc({map:ft,emissiveMap:fl,emissive:'#ffffff',emissiveIntensity:0,roughness:.75});
  add(wall.geo(),W.wallMat);add(roofs.geo(),vc({flatShading:true}));

  // garage building
  { const G=GARAGE,away=roadPoint(roadById('town'),roadById('town').len*.115,38),y=height(G.x,G.z),ry=G.h-Math.PI/2; // front faces the street
    const c=Math.cos(ry),s=Math.sin(ry),L=(lx,lz)=>[away.x+lx*c+lz*s,away.z-lx*s+lz*c],bx=(w,h,d,lx,ly,lz,col)=>{const p=L(lx,lz);plain.box(w,h,d,p[0],y+ly,p[1],col,ry);};
    G.face=ry; const f=Math.sign((G.x-away.x)*s+(G.z-away.z)*c)||1;
    bx(26,7,14,0,3.5,0,'#f6efe2');bx(27,.8,15,0,7.2,0,'#e4412f');bx(26.2,1,14.2,0,5.9,0,'#00897f');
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
    scene.add(wheel);W.spin.push(dt=>{wheel.rotation.z+=dt*.12;cab.forEach(m=>m.rotation.z=-wheel.rotation.z);});
    plain.box(14,.8,9,FERRIS.x,y+.2,FERRIS.z,'#d8d0bf');boxOb(FERRIS.x,FERRIS.z,14,9,0,30); }
  // lighthouse
  { const y=height(LIGHT.x,LIGHT.z)-.5,cy=(a,b,h,yy,col)=>plain.add(new THREE.CylinderGeometry(a,b,h,18),M4(LIGHT.x,y+yy,LIGHT.z),col);
    for(let i=0;i<5;i++)cy(3.4-i*.35,3.75-i*.35,5,2.5+i*5,i%2?'#e4412f':'#ffffff');cy(3,3,.5,25.2,'#2d3a3e');cy(1.5,1.5,3,26.8,'#ffe9a8');cy(.1,2.1,2,29.2,'#e4412f');addObstacle({x:LIGHT.x,z:LIGHT.z,r:4});taken.push({x:LIGHT.x,z:LIGHT.z,r:8});
    const beam=new THREE.Mesh(new THREE.ConeGeometry(9,130,20,1,true).translate(0,-65,0).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#fff2bf',transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));beam.position.set(LIGHT.x,y+26.8,LIGHT.z);scene.add(beam);W.spin.push(dt=>beam.rotation.y+=dt*.5);W.night.push(n=>beam.material.opacity=n*.1); }
  // container stacks at the docks, beach umbrellas
  for(let k=0;k<70;k++){const x=300+R()*70,z=120+R()*150,ry=R()<.5?0:1.57;if(!ok(x,z,6.5))continue;const y=height(x,z),n=1+Math.floor(R()*3);for(let i=0;i<n;i++)plain.box(12,2.6,2.5,x,y+1.2+i*2.62,z,pick(['#e4412f','#00897f','#1f7fd1','#ffb400','#c9d0d3']),ry);boxOb(x,z,12,2.5,ry,n*2.6);taken.push({x,z,r:6});}
  for(let k=0;k<60;k++){const a=R()*6.283,r=426+R()*10,x=Math.cos(a)*r,z=Math.sin(a)*r,y=height(x,z);plain.box(.1,2.4,.1,x,y+1.1,z,'#ffffff');plain.add(new THREE.ConeGeometry(1.7,.7,8),M4(x,y+2.5,z),pick(awn));plain.box(.8,.12,2,x+1.6,y+.3,z,pick(awn));}
  // start gantries
  for(const Ro of ROADS)if(Ro.race){const p=roadPoint(Ro,0),c=Math.cos(p.h),s=Math.sin(p.h),y=height(p.x,p.z);
    for(const q of[-1,1]){const x=p.x+c*q*9,z=p.z-s*q*9;plain.box(.7,8,.7,x,y+3.5,z,'#e4412f',p.h);addObstacle({x,z,r:.6});taken.push({x,z,r:3});}
    plain.box(18.7,1.8,.6,p.x,y+7.4,p.z,'#f6f3ea',p.h);for(let k=0;k<18;k++)for(let j=0;j<2;j++)if((k+j)%2)plain.box(1,.45,.7,p.x+c*(k-8.5),y+6.75+j*1.3,p.z-s*(k-8.5),'#17191c',p.h);
    const t=textSprite(Ro.name,'#00897f','#ffffff',1.3);t.position.set(p.x,y+10.4,p.z);scene.add(t);}
  // street lamps
  const lampHeads=new Bucket();
  for(const Ro of ROADS)for(let i=8;i<Ro.N-8;i+=18){const s=(i/18|0)%2?1:-1,off=s*(HALF+2),x=Ro.x[i]-Ro.tz[i]*off,z=Ro.z[i]+Ro.tx[i]*off,n=roadNear(x,z);if(!n||n.d<HALF+1.2||Math.hypot(x-GARAGE.x,z-GARAGE.z)<16||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r+1)continue;
    const y=height(x,z),ax=Ro.tz[i]*s,az=-Ro.tx[i]*s,h=Math.atan2(ax,az);plain.box(.16,6.4,.16,x,y+3,z,'#3c4a4e');plain.box(.12,.12,2.2,x+ax*1,y+6.2,z+az*1,'#3c4a4e',h);lampHeads.box(.34,.12,.8,x+ax*2,y+6.1,z+az*2,null,h);addObstacle({x,z,r:.18});}
  W.lampMat=std({color:'#fff3d0',emissive:'#ffd58a',emissiveIntensity:.1});add(lampHeads.geo(),W.lampMat,false,false);
  add(plain.geo(),vc());

  // trees
  // grouped by 160 m tile so trees behind the camera, or outside the shadow area, are skipped
  const inst=(geo,mat,all,cast=true)=>{const tiles=new Map();for(const t of all){const e=t.m.elements,k=Math.floor(e[12]/160)+','+Math.floor(e[14]/160);(tiles.get(k)||tiles.set(k,[]).get(k)).push(t);}
    for(const list of tiles.values()){const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((t,i)=>{m.setMatrixAt(i,t.m);if(t.c)m.setColorAt(i,Bucket.tmp.set(t.c));});m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);}};
  const kinds={round:[],pine:[],palm:[]};
  for(let k=0;k<2600;k++){const a=R()*6.283,r=Math.sqrt(R())*432,x=Math.cos(a)*r,z=Math.sin(a)*r,n=roadNear(x,z);if((n&&n.d<HALF+3.6)||taken.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+2))continue;
    const kind=r>395?'palm':z<-120?'pine':R()<.25&&r>200?'pine':'round';if(kind!=='pine'&&r<395&&R()<.45)continue;
    const s=.8+R()*.6;kinds[kind].push({m:M4(x,height(x,z)-.1,z,0,R()*6,0,s,s,s),c:kind==='pine'?pick(['#3b7a4b','#2f6b46','#4b8a4d']):kind==='palm'?pick(['#5fa546','#74b04c']):pick(['#5a9a3e','#74ab42','#8bb548','#e9a23b'])});addObstacle({x,z,r:.35*s});taken.length<900&&taken.push({x,z,r:1.5});}
  const blob=(l)=>{const b=new Bucket();l.forEach(([r,x,y,z],i)=>b.add(new THREE.IcosahedronGeometry(r,i<3?1:0),M4(x,y,z)));return b.geo();};
  const leaf=vc({vertexColors:false,flatShading:true}),bark=new THREE.MeshLambertMaterial({color:'#7b5a3f'});
  inst(blob([[1.7,0,3.5,0],[1.2,1,2.9,.5],[1.25,-.8,3,-.6],[1,.1,4.7,.2]]),leaf,kinds.round);
  { const b=new Bucket();[[2,2.6,2.2],[1.55,2.3,3.8],[1.05,2,5.3]].forEach(([r,h,y])=>b.add(new THREE.ConeGeometry(r,h,8),M4(0,y,0)));inst(b.geo(),leaf,kinds.pine); }
  { const b=new Bucket();for(let i=0;i<8;i++){const a=i/8*6.283;b.box(.5,.07,1.7,Math.sin(a)*.8,6.35,Math.cos(a)*.8,null,a,-.15);b.box(.4,.06,1.6,Math.sin(a)*2.2,6.05,Math.cos(a)*2.2,null,a,.55);}inst(b.geo(),leaf,kinds.palm); }
  const trunk=(h,r)=>new THREE.CylinderGeometry(r*.7,r,h,6).translate(0,h/2,0);
  const strip=l=>l.map(t=>({m:t.m}));
  inst(trunk(2.6,.22),bark,strip(kinds.round));inst(trunk(1.6,.22),bark,strip(kinds.pine));inst(trunk(6.3,.2),bark,strip(kinds.palm));

  // islets and clouds
  { const b=new Bucket();for(let i=0;i<9;i++){const a=i*.7+.3,r=820+R()*420;b.add(new THREE.IcosahedronGeometry(1,2),M4(Math.cos(a)*r,-6,Math.sin(a)*r,0,R()*6,0,90+R()*80,35+R()*60,70+R()*60),pick(['#5f9a63','#6fa36a','#4f8a66']));}add(b.geo(),vc({flatShading:true}),false,false);
    const c=new Bucket();for(let i=0;i<22;i++){const a=R()*6.283,r=350+R()*700,y=170+R()*110;for(let j=0;j<5;j++)c.add(new THREE.IcosahedronGeometry(1,1),M4(Math.cos(a)*r+(j-2)*20,y+R()*8,Math.sin(a)*r+R()*18,0,0,0,18+R()*10,7+R()*6,14+R()*8));}
    W.cloudMat=new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:.35,fog:false,transparent:true,opacity:.92});W.clouds=add(c.geo(),W.cloudMat,false,false); }

  // sky + lights
  W.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},hor:{value:new THREE.Color()},sunC:{value:new THREE.Color()},sun:{value:new THREE.Vector3(.55,.42,.5).normalize()},stars:{value:0}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 top,hor,sunC,sun;uniform float stars;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float t=pow(clamp(n.y,0.,1.),.55);vec3 c=mix(hor,top,t);float s=max(dot(n,sun),0.);c+=sunC*(pow(s,900.)*3.+pow(s,14.)*.28);
      vec3 q=floor(n*190.);if(n.y>.03)c+=stars*step(.9975,h(q))*(.4+.6*h(q+3.));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
  W.sky=new THREE.Mesh(new THREE.SphereGeometry(1800,32,20),W.skyMat);W.sky.renderOrder=-1;scene.add(W.sky);
  W.sun=new THREE.DirectionalLight('#fff',3);W.sun.castShadow=true;W.sun.shadow.mapSize.set(1536,1536);Object.assign(W.sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:10,far:330});W.sun.shadow.normalBias=.06;W.sun.shadow.bias=-.0004;
  W.hemi=new THREE.HemisphereLight('#fff','#888',1);scene.add(W.sun,W.sun.target,W.hemi);scene.fog=new THREE.Fog('#fff',220,1250);
  W.setNight=n=>{const v=n?1:0,U=W.skyMat.uniforms;U.top.value.set(n?'#0d1f3f':'#2f8fd6');U.hor.value.set(n?'#5a4a78':'#ffe3bd');U.sunC.value.set(n?'#9fb4e8':'#ffd9a0');U.stars.value=v;scene.fog.color.set(n?'#3a3a63':'#f3dcc0');
    W.sun.color.set(n?'#9db4ff':'#ffe2b8');W.sun.intensity=n?.75:3.3;W.hemi.color.set(n?'#7285c8':'#cfe8ff');W.hemi.groundColor.set(n?'#3a3f52':'#a89a78');W.hemi.intensity=n?2:1.6;
    W.wallMat.emissiveIntensity=v*.95;W.lampMat.emissiveIntensity=n?3:.1;W.cloudMat.color.set(n?'#57608c':'#ffffff');W.cloudMat.emissiveIntensity=n?.08:.35;W.seaMat.color.set(n?'#17486b':'#1b9aa6');W.night.forEach(f=>f(v));};
  W.follow=(x,y,z)=>{const s=W.skyMat.uniforms.sun.value;W.sun.target.position.set(x,y,z);W.sun.position.set(x+s.x*170,y+s.y*170,z+s.z*170);W.sky.position.set(x,0,z);};
  W.tick=(dt,t)=>{W.spin.forEach(f=>f(dt));W.sea.position.y=SEA+Math.sin(t*.6)*.08;W.foam.scale.setScalar(1+Math.sin(t*.6)*.004);W.clouds.rotation.y+=dt*.002;};
  return W;
}

// Map picture shared by the minimap and the full map. 1 px = 1 m, centred on the island.
const MAP=1040;
function drawMap(){const c=document.createElement('canvas');c.width=c.height=MAP;const x=c.getContext('2d'),o=MAP/2;
  x.fillStyle='#1b9aa6';x.fillRect(0,0,MAP,MAP);x.translate(o,o);const disc=(r,f)=>{x.fillStyle=f;x.beginPath();x.arc(0,0,r,0,7);x.fill();};disc(462,'#5cc0c2');disc(450,'#f0d79a');disc(414,'#94b957');
  x.fillStyle='#d3c8ad';x.beginPath();x.ellipse(0,70,175,140,0,0,7);x.fill();
  x.fillStyle='#b7a98a';const seen=new Set();for(const l of OB.values())for(const b of l)if(b.hw&&!seen.has(b)){seen.add(b);x.save();x.translate(b.x,b.z);x.rotate(-Math.atan2(b.s,b.c));x.fillRect(-b.hw,-b.hd,b.hw*2,b.hd*2);x.restore();}
  x.lineJoin=x.lineCap='round';const path=R=>{x.beginPath();for(let i=0;i<R.N;i+=2)i?x.lineTo(R.x[i],R.z[i]):x.moveTo(R.x[i],R.z[i]);R.open||x.closePath();};
  for(const[w,s]of[[19,'#ffffff'],[13,'#4b4d52']]){x.lineWidth=w;x.strokeStyle=s;ROADS.forEach(R=>{path(R);x.stroke();});x.beginPath();x.arc(PAD.x,PAD.z,PAD.r+(w-13)/2,0,7);x.fillStyle=s;x.fill();}
  return c;}
