/* three-dimensional trees: trunk, limbs and thousands of leaves, swaying with the wind */
import {THREE,V,rnd,hash2,scene} from './core.js';
import {wind} from './wind.js';
import {sss} from './world.js';
function rng(seed){let i=0;return(a=1,b)=>{const r=hash2(seed,i++);return b===undefined?r*a:a+r*(b-a)}}
function leafTex(kind){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=rng(kind.length*97);
  if(kind==='palm'){g.strokeStyle='#8a9a4a';g.lineWidth=6;g.beginPath();g.moveTo(128,0);g.lineTo(128,256);g.stroke();
    for(let y=6;y<250;y+=9)for(const s of[-1,1]){const l=118*Math.sin(Math.PI*(y+20)/290);g.strokeStyle=`rgb(${R(60,110)|0},${R(130,175)|0},${R(35,60)|0})`;g.lineWidth=R(5,8);g.beginPath();g.moveTo(128,y);g.quadraticCurveTo(128+s*l*.55,y+8,128+s*l,y+R(22,40));g.stroke()}}
  else if(kind==='needle'){for(let k=0;k<150;k++){const x=R(40,216),y=R(30,226),d=Math.hypot(x-128,y-128);if(d>112)continue;g.strokeStyle=`rgb(${R(28,62)|0},${R(66,108)|0},${R(34,60)|0})`;g.lineWidth=2.6;
      for(let n=0;n<14;n++){const a=R(6.3);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*R(10,30),y+Math.sin(a)*R(10,30));g.stroke()}}}
  else for(let k=0;k<260;k++){const a=R(6.3),r=Math.sqrt(R())*108,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,s=R(9,18),t=R(6.3),v=R(.7,1.25);
      g.fillStyle=`rgb(${80*v|0},${135*v|0},${48*v|0})`;g.save();g.translate(x,y);g.rotate(t);g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(0,-s*.75,s,0);g.quadraticCurveTo(0,s*.75,-s,0);g.fill();
      g.strokeStyle='rgba(200,220,140,.45)';g.lineWidth=1;g.beginPath();g.moveTo(-s,0);g.lineTo(s,0);g.stroke();g.restore()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const barkTex=(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),R=rng(5);g.fillStyle='#6b5543';g.fillRect(0,0,128,256);
  for(let k=0;k<900;k++){g.strokeStyle=R()>.5?'rgba(30,20,12,.55)':'rgba(170,150,125,.35)';g.lineWidth=R(1,3.5);const x=R(128),y=R(256);g.beginPath();g.moveTo(x,y);g.lineTo(x+R(-3,3),y+R(8,34));g.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();

class Build{constructor(){this.p=[];this.n=[];this.u=[];this.i=[]}
  v(p,n,u,v){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u,v);return this.p.length/3-1}
  tube(a,b,r0,r1,sides=7){const d=b.clone().sub(a),len=d.length();d.normalize();const x=V(0,0,1).cross(d);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();const y=d.clone().cross(x),s=this.p.length/3;
    for(let k=0;k<2;k++)for(let j=0;j<=sides;j++){const t=j/sides*Math.PI*2,n=x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y,Math.sin(t));this.v((k?b:a).clone().addScaledVector(n,k?r1:r0),n,j/sides*2,k*len/3)}
    for(let j=0;j<sides;j++){const q=s+j,w=q+sides+1;this.i.push(q,q+1,w,w,q+1,w+1)}}
  card(c,right,up,crown){const n=c.clone().sub(crown).normalize().add(V(0,.55,0)).normalize();
    const q=[[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]].map(([x,y,u,v])=>this.v(c.clone().addScaledVector(right,x).addScaledVector(up,y),n,u,v));this.i.push(q[0],q[1],q[2],q[0],q[2],q[3])}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);return g}}
const rdir=R=>V(R(-1,1),R(-1,1),R(-1,1)).normalize();
function tuft(B,R,at,size,count,spread,crown,flat=0){for(let k=0;k<count;k++){const c=at.clone().add(rdir(R).multiplyScalar(R(spread)));const a=rdir(R);if(flat)a.y*=.25;a.normalize();const b=a.clone().cross(rdir(R)).normalize();if(flat){b.y*=.3;b.normalize()}
  const s=size*R(.7,1.15);B.card(c,a.multiplyScalar(s),b.multiplyScalar(s),crown)}}
const SPECIES={
  oak(R,W,L){const top=V(R(-.3,.3),4.2,R(-.3,.3)),crown=V(0,7,0);W.tube(V(0,-.5,0),top,.55,.34,9);
    for(let i=0;i<6;i++){const a=i*1.05+R(.5),e=V(Math.cos(a)*R(2,3.4),R(5.4,8.2),Math.sin(a)*R(2,3.4));W.tube(top,e,.27,.1);
      for(let k=0;k<3;k++){const f=e.clone().add(V(R(-1.6,1.6),R(-.3,1.8),R(-1.6,1.6)));W.tube(e,f,.1,.03,5);tuft(L,R,f,1.05,9,1.2,crown)}}
    W.tube(top,V(0,8.6,0),.28,.06);tuft(L,R,V(0,9,0),1.2,14,1.4,crown)},
  pine(R,W,L){const H=13,crown=V(0,5,0);W.tube(V(0,-.5,0),V(0,H,0),.42,.04,8);
    for(let t=0;t<13;t++){const y=2.4+t*.8,len=3.5*(1-t/14)+.35,n=6;for(let i=0;i<n;i++){const a=i/n*6.283+t*.9+R(.4),d=V(Math.cos(a),0,Math.sin(a)),e=d.clone().multiplyScalar(len).add(V(0,y-len*.22,0));
        W.tube(V(0,y,0),e,.09*(1-t/15),.02,4);for(let k=1;k<=3;k++){const c=V(0,y,0).lerp(e,k/3.2),s=.45+len*.14;const side=V(-d.z,0,d.x).multiplyScalar(s*1.1),fw=d.clone().multiplyScalar(s).add(V(0,-.18*s,0));L.card(c,side,fw,crown);if(k>1)L.card(c,fw,V(0,s*.6,0),crown)}}}
    tuft(L,R,V(0,H,0),.7,5,.3,crown)},
  palm(R,W,L){let p=V(0,-.5,0);const lean=V(R(-1,1),0,R(-1,1)).normalize();for(let i=0;i<8;i++){const q=p.clone().add(V(lean.x*i*.07,1.15,lean.z*i*.07));W.tube(p,q,.4-i*.022,.33-i*.02,8);p=q}
    for(let f=0;f<11;f++){const a=f/11*6.283+R(.4),d=V(Math.cos(a),0,Math.sin(a)),side=V(-d.z,0,d.x),len=R(4.2,5.6),up=R(.3,2.2),N=6,row=[];
      for(let k=0;k<=N;k++){const t=k/N,c=p.clone().addScaledVector(d,len*t).add(V(0,up*Math.sin(t*2.1)-t*t*2.6,0)),w=1.15*Math.sin(Math.PI*Math.min(.95,t*.85+.1)),n=V(d.x*.3,1,d.z*.3).normalize();
        row.push([L.v(c.clone().addScaledVector(side,-w).add(V(0,-w*.35,0)),n,0,t),L.v(c,n,.5,t),L.v(c.clone().addScaledVector(side,w).add(V(0,-w*.35,0)),n,1,t)])}
      for(let k=0;k<N;k++){const a0=row[k],b0=row[k+1];for(let j=0;j<2;j++)L.i.push(a0[j],a0[j+1],b0[j+1],a0[j],b0[j+1],b0[j])}}},
  acacia(R,W,L){const top=V(R(-.5,.5),2.4,R(-.5,.5)),crown=V(0,4,0);W.tube(V(0,-.4,0),top,.45,.3,8);
    for(let i=0;i<5;i++){const a=i*1.26+R(.6),m=V(Math.cos(a)*R(1,2),R(3.4,4.4),Math.sin(a)*R(1,2)),e=V(Math.cos(a)*R(2.6,4.6),R(5,5.8),Math.sin(a)*R(2.6,4.6));W.tube(top,m,.22,.12,6);W.tube(m,e,.12,.04,5);
      tuft(L,R,e,.95,14,1.5,crown,1)}
    tuft(L,R,V(0,5.8,0),1,24,2.6,crown,1)}
};
const swayVert=(leaf)=>`#include <begin_vertex>
  vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  float hh=clamp(transformed.y/10.,0.,1.3),ph=ip.x*.07+ip.z*.05;
  vec3 sw=vec3(wDir.x,0.,wDir.y)*(sin(wT*1.6+ph)*.22+sin(wT*.7+ph*2.)*.14+.16)*wStr*hh*hh;
  ${leaf?'sw+=vec3(sin(wT*7.+position.x*3.+ph),sin(wT*8.3+position.z*3.)*.7,sin(wT*6.1+position.y*3.))*.045*wStr;':''}
  transformed+=transpose(mat3(instanceMatrix))*sw/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),.01);`;
function swayMat(m,leaf){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,wind.u,{sunV:sss.sunV,sunC:sss.sunC});
    s.vertexShader='uniform float wT,wStr;uniform vec2 wDir;\n'+s.vertexShader.replace('#include <begin_vertex>',swayVert(leaf));
    if(leaf)s.fragmentShader='uniform vec3 sunV,sunC;\n'+s.fragmentShader
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,1.35,.5)*sunC*pow(max(dot(-normalize(vViewPosition),sunV),0.),4.)*1.4;`)};
  m.customProgramCacheKey=()=>'sway'+leaf;return m}
const wood=swayMat(new THREE.MeshStandardMaterial({map:barkTex,roughness:.95,envMapIntensity:.45}),false);
const leafMats={oak:'leaf',pine:'needle',palm:'palm',acacia:'leaf'};
const CAP=170;
const pools={};
function pool(name){
  if(pools[name])return pools[name];
  const variants=[1,2].map(seed=>{const W=new Build(),L=new Build();SPECIES[name](rng(seed*131+name.length),W,L);
    const lm=swayMat(new THREE.MeshStandardMaterial({map:leafTex(leafMats[name]),alphaTest:.42,side:THREE.DoubleSide,roughness:.8,envMapIntensity:.6}),true);
    return[new THREE.InstancedMesh(W.geo(),wood,CAP),new THREE.InstancedMesh(L.geo(),lm,CAP)]});
  for(const v of variants)for(const m of v){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.count=0;scene.add(m)}
  return pools[name]=variants}

/* near trees get the full model; the chunk mesh hides its own copy inside this radius */
export const near={heroC:{value:new THREE.Vector2(1e9,1e9)},heroR:{value:0}};
const M=new THREE.Matrix4(),q=new THREE.Quaternion(),s=V(),p=V(),col=new THREE.Color(),Y=V(0,1,0);
export function placeNearTrees(focus,list,radius){
  for(const v of Object.values(pools))for(const pair of v)for(const m of pair)m.count=0;
  const found=[];for(const t of list){const d=Math.hypot(t.x-focus.x,t.z-focus.z);if(d<radius)found.push([d,t])}
  found.sort((a,b)=>a[0]-b[0]);
  let reach=radius;const used={};
  for(const[d,t]of found){const v=t.n&1,key=t.sp+v,n=used[key]||0;if(n>=CAP){reach=Math.min(reach,d);continue}used[key]=n+1;
    const[w,l]=pool(t.sp)[v];M.compose(p.set(t.x,t.y,t.z),q.setFromAxisAngle(Y,t.rot),s.setScalar(t.s));w.setMatrixAt(n,M);l.setMatrixAt(n,M);
    l.setColorAt(n,col.set(t.tint));w.count=l.count=n+1}
  for(const v of Object.values(pools))for(const pair of v)for(const m of pair){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  near.heroC.value.set(focus.x,focus.z);near.heroR.value=reach}
export function warmTrees(names){names.forEach(pool)}
