/* geometry clipmaps: nested square grids centred on the player. Each level has twice the spacing of the one inside it;
   heights live in a wrap-around texture per level, so moving only fills the new rows. Outer vertices morph to the coarser level, so there are no cracks. */
import {THREE,scene,clamp,fbm} from './core.js';
const M=128,S=136,BIAS=S*10000;
export const clipVert={
  head:`uniform highp sampler2D tH;uniform sampler2D tC;uniform ivec2 org;uniform vec3 lv;varying vec3 wP,wN;
float cH(ivec2 c){return texelFetch(tH,(c+${BIAS})%${S},0).r;}\n`,
  /* runs in place of <color_vertex>, before the normal and position are used */
  color:`ivec2 g=ivec2(position.xz),c=org+g;float ca=clamp((max(abs(position.x-lv.y),abs(position.z-lv.z))-44.)/17.,0.,1.);
 const ivec2 X=ivec2(1,0),Z=ivec2(0,1);float ch=cH(c),l1=cH(c-X),r1=cH(c+X),u1=cH(c-Z),d1=cH(c+Z);int ox=g.x&1,oz=g.y&1;
 float hc=ox==1&&oz==1?.5*(cH(c+X-Z)+cH(c-X+Z)):ox==1?.5*(l1+r1):oz==1?.5*(u1+d1):ch;
 vec3 cN=normalize(mix(normalize(vec3(l1-r1,2.*lv.x,u1-d1)),normalize(vec3(cH(c-2*X)-cH(c+2*X),4.*lv.x,cH(c-2*Z)-cH(c+2*Z))),ca));ch=mix(ch,hc,ca);
 vec3 cc=texelFetch(tC,(c+${BIAS})%${S},0).rgb;vColor=cc*cc;\n`,
  normal:'vec3 objectNormal=cN;\n',
  pos:'vec3 transformed=vec3(position.x*lv.x,ch,position.z*lv.x);wP=(modelMatrix*vec4(transformed,1.)).xyz;wN=cN;\n'};
const grid=(()=>{const p=new Float32Array((M+1)*(M+1)*3);let k=0;for(let j=0;j<=M;j++)for(let i=0;i<=M;i++){p[k++]=i;p[k++]=0;p[k++]=j}return new THREE.BufferAttribute(p,3)})();
const makeGeo=(hx,hz)=>{const idx=[];for(let j=0;j<M;j++)for(let i=0;i<M;i++){if(hx&&i>=hx&&i<hx+64&&j>=hz&&j<hz+64)continue;const a=j*(M+1)+i,b=a+M+1;idx.push(a,b,a+1,a+1,b,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',grid);g.setIndex(idx);return g};
const geos={full:makeGeo(0)};for(const x of[32,33])for(const z of[32,33])geos[x+'_'+z]=makeGeo(x,z);
const wrap=c=>((c%S)+S)%S;
export function makeClipmap(makeMat,height,color){
  const levels=[],c3=new THREE.Color();
  function add(l){const s=8*2**l,H=new Float32Array(S*S),C=new Uint8Array(S*S*4);
    const tH=new THREE.DataTexture(H,S,S,THREE.RedFormat,THREE.FloatType),tC=new THREE.DataTexture(C,S,S);tH.minFilter=tH.magFilter=tC.minFilter=tC.magFilter=THREE.NearestFilter;tH.needsUpdate=tC.needsUpdate=true;
    const u={tH:{value:tH},tC:{value:tC},org:{value:new THREE.Vector2()},lv:{value:new THREE.Vector3(s,0,0)}};
    const mesh=new THREE.Mesh(geos.full,makeMat(u));mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;scene.add(mesh);
    levels[l]={s,H,C,tH,tC,u,mesh,ox:0,oz:0,ready:false,row:-1}}
  const heights=(L,x0,x1,z0,z1)=>{for(let z=z0;z<z1;z++){const r=wrap(z)*S;for(let x=x0;x<x1;x++)L.H[r+wrap(x)]=height(x*L.s,z*L.s)}};
  const colors=(L,x0,x1,z0,z1)=>{const{H,C,s}=L;for(let z=z0;z<z1;z++){const r=wrap(z)*S,ru=wrap(z-1)*S,rd=wrap(z+1)*S;for(let x=x0;x<x1;x++){
    const i=wrap(x),h=H[r+i],nx=H[r+wrap(x-1)]-H[r+wrap(x+1)],nz=H[ru+i]-H[rd+i],ny=2*s/Math.hypot(nx,nz,2*s),k=(r+i)*4;
    if(h<-6){C[k]=C[k+1]=C[k+2]=60;continue}
    color(h,ny,fbm(x*s/380,z*s/380,3),c3,x*s,z*s);if(h<0)c3.multiplyScalar(.5);
    C[k]=Math.sqrt(clamp(c3.r,0,1))*255;C[k+1]=Math.sqrt(clamp(c3.g,0,1))*255;C[k+2]=Math.sqrt(clamp(c3.b,0,1))*255}}};
  /* call fill for the part of the new window [n+a,n+b) that the old one [o+a,o+b) did not hold */
  const shift=(fill,L,nx,nz,a,b)=>{const{ox,oz}=L;
    if(nx>ox)fill(L,Math.max(ox+b,nx+a),nx+b,nz+a,nz+b);else if(nx<ox)fill(L,nx+a,Math.min(ox+a,nx+b),nz+a,nz+b);
    const x0=Math.max(ox,nx)+a,x1=Math.min(ox,nx)+b;if(x1<=x0)return;
    if(nz>oz)fill(L,x0,x1,Math.max(oz+b,nz+a),nz+b);else if(nz<oz)fill(L,x0,x1,nz+a,Math.min(oz+a,nz+b))};
  return{levels,
    reset(){for(const L of levels){L.ready=false;L.row=-1;L.mesh.visible=false}},
    get ready(){return levels.length>0&&levels.every(L=>L.ready)},
    update(p,budget,n){
      while(levels.length<n)add(levels.length);while(levels.length>n){const L=levels.pop();scene.remove(L.mesh);L.tH.dispose();L.tC.dispose();L.mesh.material.dispose()}
      const t0=performance.now();
      for(let l=n-1;l>=0;l--){const lim=l>=n-3?1e9:budget;const L=levels[l],nx=Math.floor(p.x/(2*L.s))*2-64,nz=Math.floor(p.z/(2*L.s))*2-64;
        if(L.ready&&(Math.abs(nx-L.ox)>70||Math.abs(nz-L.oz)>70)){L.ready=false;L.row=-1}
        if(!L.ready){
          if(L.row<0||Math.abs(nx-L.ox)>40||Math.abs(nz-L.oz)>40){L.ox=nx;L.oz=nz;L.row=0}
          while(L.row<133&&performance.now()-t0<lim){heights(L,L.ox-2,L.ox+131,L.oz-2+L.row,L.oz-1+L.row);L.row++}
          while(L.row>=133&&L.row<262&&performance.now()-t0<lim){const z=L.oz+L.row-133;colors(L,L.ox,L.ox+129,z,z+1);L.row++}
          if(L.row<262)break;L.ready=true;L.tH.needsUpdate=L.tC.needsUpdate=true}
        if(nx!==L.ox||nz!==L.oz){shift(heights,L,nx,nz,-2,131);shift(colors,L,nx,nz,0,129);L.ox=nx;L.oz=nz;L.tH.needsUpdate=L.tC.needsUpdate=true}}
      let shown=true;
      for(let l=n-1;l>=0;l--){const L=levels[l],F=levels[l-1];shown=shown&&L.ready;L.mesh.visible=shown;if(!shown)continue;
        L.mesh.position.set(L.ox*L.s,0,L.oz*L.s);L.u.org.value.set(L.ox,L.oz);L.u.lv.value.set(L.s,p.x/L.s-L.ox,p.z/L.s-L.oz);
        L.mesh.geometry=F&&F.ready?geos[(F.ox/2-L.ox)+'_'+(F.oz/2-L.oz)]:geos.full}}}}
