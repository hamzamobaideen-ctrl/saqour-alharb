/* deformable sand: a world-anchored height field used as a displacement map.
   Craters conserve volume, steep sides avalanche (angle of repose), jet blast carries grains downwind. */
import {THREE,V,clamp,rnd,fbm,vnoise,scene,rock} from './core.js';
import {map,height,terrainHole,sss,ground,eroU} from './world.js';
const N=256,CELL=2,SIZE=N*CELL,REPOSE=CELL*.5;
let H=new Float32Array(N*N),base=new Float32Array(N*N),mask=new Float32Array(N*N);
let ox=0,oz=0,ready=false,box=null,dirty=false,quiet=0;
const tex=new THREE.DataTexture(new Float32Array(N*N),N,N,THREE.RedFormat,THREE.FloatType);tex.minFilter=tex.magFilter=THREE.NearestFilter;
const geo=new THREE.BufferGeometry(),pos=new Float32Array(N*N*3),nor=new Float32Array(N*N*3),uv=new Float32Array(N*N*2),grad=new Float32Array(N*N*2),col=new Float32Array(N*N*3),idx=[];
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;pos[k*3]=i*CELL;pos[k*3+2]=j*CELL;nor[k*3+1]=1;uv[k*2]=(i+.5)/N;uv[k*2+1]=(j+.5)/N;if(i<N-1&&j<N-1)idx.push(k,k+N,k+1,k+1,k+N,k+N+1)}
for(const[n,a,s]of[['position',pos,3],['normal',nor,3],['uv',uv,2],['aGrad',grad,2],['color',col,3]])geo.setAttribute(n,new THREE.BufferAttribute(a,s));geo.setIndex(idx);
const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0,envMapIntensity:.55,displacementMap:tex,displacementScale:1,roughnessMap:rock.orm});
mat.onBeforeCompile=s=>{Object.assign(s.uniforms,eroU,{tFlat:ground.tFlat,tFlat2:ground.tFlat2,tBed:ground.tBed,photoK:ground.photoK,tRock:{value:rock.map},tRockN:{value:rock.normal},sunV:sss.sunV,sunC:sss.sunC});
  s.vertexShader='attribute vec2 aGrad;varying vec3 wP;varying vec3 sN;varying float vH;\n'+s.vertexShader.replace('#include <displacementmap_vertex>',`#include <displacementmap_vertex>
  vec2 px=vec2(${(1/N).toFixed(8)},0.);vH=texture2D(displacementMap,vDisplacementMapUv).x;
  float gx=aGrad.x+(texture2D(displacementMap,vDisplacementMapUv+px.xy).x-texture2D(displacementMap,vDisplacementMapUv-px.xy).x)/${(2*CELL).toFixed(1)};
  float gz=aGrad.y+(texture2D(displacementMap,vDisplacementMapUv+px.yx).x-texture2D(displacementMap,vDisplacementMapUv-px.yx).x)/${(2*CELL).toFixed(1)};
  sN=normalize(vec3(-gx,1.,-gz));wP=(modelMatrix*vec4(transformed,1.)).xyz;`);
  s.fragmentShader='varying vec3 wP;varying vec3 sN;varying float vH;uniform sampler2D tRock,tRockN,tFlat,tFlat2,tBed,tEro;uniform vec2 eroC;uniform vec4 photoK;uniform vec3 sunV,sunC;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 d0=texture2D(tRock,wP.xz/1700.).rgb,d1=texture2D(tRock,wP.xz/220.).rgb,d2=texture2D(tRock,wP.xz/27.).rgb;diffuseColor.rgb*=d1*d2*mix(vec3(1.),d0*1.7,.6)*3.5;
   { /* the same splat layers as the ground around it, so the patch has no visible border */
     vec2 er=texture2D(tEro,(wP.xz-eroC)/30720.+.5+.5/1024.).rg;float sc=photoK.w,grain=clamp(dot(d2,vec3(.33))*dot(d1,vec3(.33))*3.6,.7,1.35);
     vec3 L0=texture2D(tFlat,wP.xz/sc).rgb,L1=texture2D(tFlat2,mat2(.8,.6,-.6,.8)*wP.xz/(sc*.43)).rgb,L3=texture2D(tBed,mat2(.6,-.8,.8,.6)*wP.xz/420.).rgb;
     float bed=smoothstep(.6,.8,er.g+(d1.r-.3)*.25);vec3 w=vec3(1.,smoothstep(.12,.3,d0.g*d1.r*1.6)*.9,bed*1.7);
     vec3 hgt=vec3(dot(L0,vec3(.4)),dot(L1,vec3(.4)),dot(L3,vec3(.3)))+w-9.*(1.-step(.001,w));float top=max(hgt.x,max(hgt.y,hgt.z))-.32;vec3 b=max(hgt-top,0.);b/=b.x+b.y+b.z;
     vec3 ph=(L0*b.x+L1*b.y+L3*b.z)*mix(1.,grain,1./(1.+length(vViewPosition)/260.));diffuseColor.rgb=mix(diffuseColor.rgb,ph,photoK.y);
     diffuseColor.rgb*=1.-.12*smoothstep(.45,.85,er.g)+clamp((er.r-.502)*2.,-.35,.35)*.45;}
   diffuseColor.rgb*=1.-clamp(-vH*.16,0.,.45);diffuseColor.rgb*=1.+clamp(vH*.08,0.,.18);`)
   .replace('#include <normal_fragment_maps>',`
   vec3 n1=texture2D(tRockN,wP.xz/27.).xyz*2.-1.,n2=texture2D(tRockN,wP.xz/6.).xyz*2.-1.;
   float warp=texture2D(tRock,wP.xz/90.).r*14.;
   float rip=cos(dot(wP.xz,vec2(.92,.39))*2.1+warp)*(1./(1.+length(vViewPosition)/220.));
   vec3 wn=normalize(sN+vec3(n1.x*.3+n2.x*.2+rip*.12,0.,-n1.y*.3-n2.y*.2+rip*.05));
   normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=diffuseColor.rgb*sunC*pow(max(dot(-normalize(vViewPosition),sunV),0.),3.)*.35;`)};
const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);

const paved=(x,z)=>map.bases.some(b=>!b.carrier&&((Math.abs(x-b.x)<42&&Math.abs(z-b.z)<1185)||(Math.abs(x-b.x+75)<18&&Math.abs(z-b.z)<905)||(x-b.x>30&&x-b.x<360&&z-b.z>290&&z-b.z<1010)||(x-b.x>196&&x-b.x<360&&z-b.z>-760&&z-b.z<300)||(x-b.x>70&&x-b.x<206&&z-b.z>-600&&z-b.z<240)||(x-b.x>40&&x-b.x<165&&z-b.z>800)&&z-b.z<1100||(x-b.x>-84&&x-b.x<0&&[-880,0,880].some(k=>Math.abs(z-b.z-k)<16))));
const dunes=(x,z)=>(fbm(x/46,z/38,3)-.5)*2.6+(vnoise((x+z*.4)/13,z/31)-.5)*.5;
const tc=new THREE.Color();
function recenter(cx,cz){
  const nx=Math.round((cx-SIZE/2)/16)*16,nz=Math.round((cz-SIZE/2)/16)*16;
  const di=(nx-ox)/CELL,dj=(nz-oz)/CELL,h2=new Float32Array(N*N),b2=new Float32Array(N*N),m2=new Float32Array(N*N),c2=new Float32Array(N*N*3);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,si=i+di,sj=j+dj,x=nx+i*CELL,z=nz+j*CELL;
    if(ready&&si>=1&&si<N-1&&sj>=1&&sj<N-1){const o=sj*N+si;h2[k]=H[o];b2[k]=base[o];m2[k]=mask[o];c2[k*3]=col[o*3];c2[k*3+1]=col[o*3+1];c2[k*3+2]=col[o*3+2]}
    else{b2[k]=height(x,z);m2[k]=paved(x,z)?0:1;h2[k]=dunes(x,z)*m2[k];map.color(b2[k],1,fbm(x/380,z/380,3),tc);c2[k*3]=tc.r;c2[k*3+1]=tc.g;c2[k*3+2]=tc.b}}
  H=h2;base=b2;mask=m2;col.set(c2);ox=nx;oz=nz;ready=true;box=null;dirty=true;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,edge=i===0||j===0||i===N-1||j===N-1;
    pos[k*3+1]=base[k]-(edge?4:0)-(mask[k]?0:.35);if(edge||i<6||j<6||i>N-7||j>N-7)H[k]*=Math.min(i,j,N-1-i,N-1-j)/6;
    grad[k*2]=(base[j*N+Math.min(i+1,N-1)]-base[j*N+Math.max(i-1,0)])/(2*CELL);grad[k*2+1]=(base[Math.min(j+1,N-1)*N+i]-base[Math.max(j-1,0)*N+i])/(2*CELL)}
  mesh.position.set(ox,0,oz);for(const a of['position','aGrad','color'])geo.attributes[a].needsUpdate=true;
  terrainHole.value.set(ox+2,oz+2,ox+SIZE-4,oz+SIZE-4)}

export const sand={
  get active(){return mesh.visible},
  reset(){ready=false;mesh.visible=false;terrainHole.value.set(1,1,0,0)},
  contains(x,z){return mesh.visible&&x>ox+10&&z>oz+10&&x<ox+SIZE-12&&z<oz+SIZE-12&&!paved(x,z)},
  surface(x,z){const i=clamp(Math.round((x-ox)/CELL),0,N-1),j=clamp(Math.round((z-oz)/CELL),0,N-1),k=j*N+i;return base[k]+H[k]},
  total(){let s=0;for(let k=0;k<H.length;k++)s+=H[k];return s},
  grow(i0,j0,i1,j1){i0=clamp(i0,2,N-3);i1=clamp(i1,2,N-3);j0=clamp(j0,2,N-3);j1=clamp(j1,2,N-3);
    box=box?[Math.min(box[0],i0),Math.min(box[1],j0),Math.max(box[2],i1),Math.max(box[3],j1)]:[i0,j0,i1,j1];dirty=true;quiet=0},
  /* bowl plus raised rim holding the same volume */
  crater(x,z,r,depth){if(!this.contains(x,z))return false;const ci=(x-ox)/CELL,cj=(z-oz)/CELL,rc=Math.max(r/CELL,1.2),R=Math.ceil(rc*1.9);let out=0,ws=0;const rim=[];
    for(let j=Math.max(2,Math.floor(cj-R));j<=Math.min(N-3,cj+R);j++)for(let i=Math.max(2,Math.floor(ci-R));i<=Math.min(N-3,ci+R);i++){const k=j*N+i;if(!mask[k])continue;const d=Math.hypot(i-ci,j-cj)/rc;
      if(d<1){const a=Math.min(depth*(1-d*d),H[k]+7);if(a>0){H[k]-=a;out+=a}}else if(d<1.9){const w=Math.sin((d-1)/.9*Math.PI)*(.7+Math.random()*.6);rim.push(k,w);ws+=w}}
    if(ws>0)for(let n=0;n<rim.length;n+=2)H[rim[n]]+=out*rim[n+1]/ws;
    this.grow(Math.floor(ci-R),Math.floor(cj-R),Math.ceil(ci+R),Math.ceil(cj+R));return true},
  /* wind or jet wash: move grains from each cell to one downwind */
  blow(x,z,dx,dz,r,amt){if(!this.contains(x,z))return false;const ci=Math.round((x-ox)/CELL),cj=Math.round((z-oz)/CELL),R=Math.ceil(r/CELL),si=Math.round(dx*3),sj=Math.round(dz*3);
    for(let j=cj-R;j<=cj+R;j++)for(let i=ci-R;i<=ci+R;i++){if(i<4||j<4||i>N-5||j>N-5)continue;const w=1-Math.hypot(i-ci,j-cj)/R;if(w<=0)continue;const k=j*N+i,t=(j+sj)*N+i+si;if(!mask[k]||!mask[t])continue;
      const a=Math.min(amt*w,H[k]+4);if(a>0){H[k]-=a;H[t]+=a}}
    this.grow(ci-R-4,cj-R-4,ci+R+4,cj+R+4);return true},
  relax(){if(!box)return 0;const[i0,j0,i1,j1]=box;let moved=0,a=N,b=N,c=0,d=0;
    for(let it=0;it<2;it++)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*N+i;for(const n of[k+1,k+N]){if(!mask[k]||!mask[n])continue;const df=H[k]-H[n],ex=Math.abs(df)-REPOSE;if(ex<=0)continue;
      const f=Math.sign(df)*ex*.24;H[k]-=f;H[n]+=f;moved+=Math.abs(f);if(i<a)a=i;if(j<b)b=j;if(i>c)c=i;if(j>d)d=j}}
    if(moved<.02){if(++quiet>3)box=null}else{box=[Math.max(2,a-2),Math.max(2,b-2),Math.min(N-3,c+2),Math.min(N-3,d+2)];dirty=true}return moved},
  update(focus){
    if(!map.sand){if(mesh.visible)this.reset();return}
    const low=focus.y-height(focus.x,focus.z)<260;
    if(!ready){recenter(focus.x,focus.z);mesh.visible=true}
    else if(low&&Math.hypot(focus.x-(ox+SIZE/2),focus.z-(oz+SIZE/2))>110)recenter(focus.x,focus.z);
    mesh.visible=true;this.relax();
    if(dirty){tex.image.data.set(H);tex.needsUpdate=true;dirty=false}}
};
