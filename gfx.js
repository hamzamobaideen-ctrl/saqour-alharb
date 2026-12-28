export {sfx} from './audio.js';
import {THREE,$,clamp,lerp,rnd,smooth,V,renderer,scene,camera} from './core.js';
/* ───────────── atmosphere (Rayleigh + Mie) baked to a sky LUT ───────────── */
export const sunDir=V(0,1,0);
const fsVert=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),qScene=new THREE.Scene(),qCam=new THREE.Camera();qScene.add(quad);quad.frustumCulled=false;
function pass(mat,rt){quad.material=mat;renderer.setRenderTarget(rt);renderer.render(qScene,qCam)}
const sm=(frag,uniforms)=>new THREE.ShaderMaterial({vertexShader:fsVert,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false});
const SKYFN=`
uniform sampler2D tSky;
vec3 sky(vec3 d){float el=asin(clamp(d.y,-1.,1.));float v=.5+.5*sign(el)*sqrt(abs(el)/1.5708);
 return textureLod(tSky,vec2(atan(d.z,d.x)/6.28318+.5,v),0.).rgb;}`;
const skyRT=new THREE.WebGLRenderTarget(384,192,{type:THREE.HalfFloatType,depthBuffer:false});skyRT.texture.wrapS=THREE.RepeatWrapping;
const atmoMat=sm(`varying vec2 vUv;uniform vec3 sunDir;uniform float turb;
const float Re=6371e3,Ra=6471e3,HR=8e3,HM=1.2e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),bO=vec3(.65e-6,1.88e-6,.085e-6);
float oz(float h){return max(0.,1.-abs(h-25e3)/15e3);}
float exitT(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r;return -b+sqrt(max(b*b-c,0.));}
void main(){
 float a=(vUv.x-.5)*6.28318,s=(vUv.y-.5)*2.,el=sign(s)*s*s*1.5708;
 vec3 d=vec3(cos(el)*cos(a),sin(el),cos(el)*sin(a));d.y=max(d.y,.004);d=normalize(d);
 float bM=21e-6*turb;vec3 o=vec3(0.,Re+600.,0.);float L=exitT(o,d,Ra),prev=0.,odR=0.,odM=0.,odO=0.;vec3 sR=vec3(0.),sM=vec3(0.);
 for(int i=0;i<40;i++){float f=float(i+1)/40.,t=L*f*f,ds=t-prev;vec3 p=o+d*(prev+ds*.5);prev=t;
  float h=max(length(p)-Re,0.),dr=exp(-h/HR)*ds,dm=exp(-h/HM)*ds;odR+=dr;odM+=dm;odO+=oz(h)*ds;
  float Ls=exitT(p,sunDir,Ra),lr=0.,lm=0.,lo=0.,lp=0.;
  for(int j=0;j<10;j++){float g=float(j+1)/10.,tl=Ls*g*g,dl=tl-lp;float hl=length(p+sunDir*(lp+dl*.5))-Re;lp=tl;lr+=exp(-max(hl,-2e3)/HR)*dl;lm+=exp(-max(hl,-2e3)/HM)*dl;lo+=oz(hl)*dl;}
  vec3 att=exp(-(bR*(odR+lr)+bM*1.1*(odM+lm)+bO*(odO+lo)));sR+=att*dr;sM+=att*dm;}
 float mu=dot(d,sunDir),g=.76;
 float pR=.0596831*(1.+mu*mu),pM=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
 vec3 c=20.*(sR*bR*pR+sM*bM*pM);
 c+=vec3(.012,.02,.042);
 gl_FragColor=vec4(c,1.);}`,{sunDir:{value:sunDir},turb:{value:1}});
export const sun=new THREE.DirectionalLight(0xffffff,3);scene.add(sun);scene.add(sun.target);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.35;Object.assign(sun.shadow.camera,{near:10,far:1400});
export const TOD={noon:{el:48,az:-35,turb:.8,exp:.82,grade:[1,1.01,1.03],lift:[0,.004,.012],sat:1.08},
  golden:{el:14,az:-68,turb:1.1,exp:.9,grade:[1.08,1,.9],lift:[0,.008,.022],sat:1.12},
  dusk:{el:3,az:-55,turb:1.8,exp:1.05,grade:[1.06,.96,1.02],lift:[.008,.002,.03],sat:1.1},
  /* the hour after sunset, when the sky is still brighter than the lamps */
  blue:{el:30,az:-70,turb:1,exp:1.16,grade:[.99,.99,1.05],lift:[.002,.004,.016],sat:1.14},
  night:{el:36,az:62,turb:1,exp:1.25,grade:[1.02,.97,1.06],lift:[.004,.002,.014],sat:1.12}};
export let tod='golden';let envRT=null;export const sunColor=new THREE.Color(),ambSky=new THREE.Color();
const pmrem=new THREE.PMREMGenerator(renderer);
const envScene=new THREE.Scene(),envU={tSky:{value:skyRT.texture},sunDir:{value:sunDir},sunColor:{value:sunColor},tSkyP:{value:null},skyK:{value:0},floorC:{value:new THREE.Color(.1,.1,.08)}};
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:envU,
  vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;uniform vec3 sunDir,sunColor,floorC;uniform sampler2D tSkyP;uniform float skyK;${SKYFN}
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  void main(){vec3 n=normalize(d);vec3 c=sky(n);
  if(n.y>0.){vec2 p=n.xz/(n.y+.18)*1.7;float f=n2(p)*.55+n2(p*2.3)*.3+n2(p*5.1)*.15;float cl=smoothstep(.52,.78,f)*smoothstep(0.,.2,n.y);
    c=mix(c,sunColor*(1.1+1.6*pow(max(dot(n,sunDir),0.),6.))+sky(vec3(0.,1.,0.))*.9,cl*.8);}
  if(skyK>0.&&n.y>0.){vec3 sp=texture2D(tSkyP,vec2(atan(n.z,n.x)/1.5707963,clamp(.04+n.y*1.75,0.,.985))).rgb;
    c=mix(c,sp*(.42+dot(sunColor,vec3(.33))*.55),skyK*smoothstep(.25,.7,min(sp.r,min(sp.g,sp.b))/max(max(sp.r,sp.b),.01))*(1.-smoothstep(.34,.56,n.y)));}
  c+=sunColor*(pow(max(dot(n,sunDir),0.),900.)*14.+pow(max(dot(n,sunDir),0.),40.)*.5);if(n.y<0.)c=mix(c,floorC*(sunColor*max(sunDir.y,.05)*1.1+sky(vec3(0.,1.,0.))*.9),smoothstep(0.,.2,-n.y));gl_FragColor=vec4(c,1.);}`})));
const skyPh={};
function photoSky(name){const n=name==='noon'?'cloud_day':name==='golden'||name==='dusk'?'cloud_eve':'cloud_cum';
  if(!skyPh[n]){const t=new THREE.TextureLoader().load('img/'+n+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;skyPh[n]=t}
  compMat.uniforms.tPh.value=skyPh[n];compMat.uniforms.phK.value=n==='cloud_eve'?1:0}
/* a real photographed sky wrapped around the horizon */
const FLOOR={islands:[.09,.12,.05],rum:[.5,.27,.12],peaks:[.14,.15,.13],tropic:[.03,.14,.12],city:[.2,.2,.2],deadsea:[.55,.45,.32],snow:[.75,.78,.84],jordan:[.5,.35,.18]};
const SKIES={islands:'s_puffy',rum:'s_blue',peaks:'s_puffy',tropic:'s_puffy',city:'s_blue',deadsea:'s_calm',snow:'s_calm',jordan:'s_blue'},skyTex={};
let skyMap='islands';
export function skyPhoto(map){skyMap=map;const n=tod==='dusk'?'s_dusk':tod==='golden'?'s_sunset':SKIES[map]||'s_blue';
  if(!skyTex[n]){const t=new THREE.TextureLoader().load('img/'+n+'.jpg',()=>{if(tod!=='night'&&tod!=='blue')compMat.uniforms.skyK.value=.92});t.wrapS=THREE.MirroredRepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;skyTex[n]=t}
  const k=tod!=='night'&&tod!=='blue'&&skyTex[n].image?.92:0;compMat.uniforms.tSkyP.value=skyTex[n];compMat.uniforms.skyK.value=k;
  const id=map+n+k;if(id!==envId){envId=id;envU.tSkyP.value=skyTex[n];envU.skyK.value=k;envU.floorC.value.setRGB(...FLOOR[map]);bakeEnv()}}
let envId='';
function bakeEnv(){const old=envRT;envRT=pmrem.fromScene(envScene);scene.environment=envRT.texture;if(old)old.dispose()}
/* after sunset over a big city: a red band where the sun went, violet above it, streaks of cloud, and the glow of a million lamps along the skyline */
const nightMat=sm(`varying vec2 vUv;uniform float bl;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){float a=(vUv.x-.5)*6.28318,s=(vUv.y-.5)*2.,el=max(sign(s)*s*s*1.5708,0.);vec2 d=vec2(cos(a),sin(a));float w=pow(.5+.5*dot(d,normalize(vec2(-.95,-.45))),1.6);
 vec3 c=mix(vec3(.05,.045,.15),vec3(.012,.016,.06),smoothstep(0.,.9,el));c+=vec3(.1,.045,.13)*exp(-el*5.)*(.35+.65*w);c+=vec3(.8,.12,.04)*exp(-el*19.)*w*w+vec3(.42,.2,.07)*exp(-el*48.)*(.12+.88*w);
 float k=smoothstep(.45,.72,n2(vec2(d.x*2.2+d.y*3.1,el*26.))*.6+n2(vec2(d.x*6.-d.y*5.,el*60.))*.4)*exp(-el*2.6)*smoothstep(.0,.05,el);c=mix(c,vec3(.13,.03,.075)*(.5+w)+vec3(.5,.07,.05)*exp(-el*9.)*w,k*.7);
 if(bl>.5){c=mix(vec3(.13,.24,.5),vec3(.022,.06,.21),smoothstep(0.,1.1,el))*(.42+.4*w);c+=vec3(.55,.24,.17)*exp(-el*9.)*(.18+.95*w*w)+vec3(.75,.34,.1)*exp(-el*30.)*w*w;c=mix(c,vec3(.13,.14,.29)*(.4+.6*w)+vec3(.75,.28,.17)*exp(-el*8.)*w*w,k*.65);}
 gl_FragColor=vec4(c,1.);}`,{bl:{value:0}});
export let timeP=TOD.golden;
export function setTime(name,over){tod=name;photoSky(name);const T=timeP={...TOD[name],...over},el=T.el*Math.PI/180,az=T.az*Math.PI/180;
  sunDir.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  atmoMat.uniforms.turb.value=T.turb;nightMat.uniforms.bl.value=name==='blue'?1:0;pass(name==='night'||name==='blue'?nightMat:atmoMat,skyRT);
  const air=1/(Math.max(sunDir.y,.02)+.045);
  sunColor.setRGB(Math.exp(-.052*air),Math.exp(-.12*air),Math.exp(-.29*air));
  if(name==='night')sunColor.setRGB(.085,.095,.17);if(name==='blue')sunColor.setRGB(.1,.135,.27);
  sun.color.copy(sunColor);sun.intensity=4.2;
  envId='';bakeEnv();
  const b=new Uint16Array(4);const up=V();
  renderer.readRenderTargetPixels(skyRT,96,160,1,1,b);ambSky.setRGB(...[0,1,2].map(i=>THREE.DataUtils.fromHalfFloat(b[i])))}

/* ───────────── 3D noise for volumetric clouds ───────────── */
export function noise3D(){const N=64,data=new Uint8Array(N*N*N*2);
  const rand=(n,k)=>{const a=new Float32Array(n*n*n*k);for(let i=0;i<a.length;i++)a[i]=Math.random();return a};
  const vg=[4,8,16,32].map(n=>({n,a:rand(n,1)})),wg=[4,8,16].map(n=>({n,a:rand(n,3)}));
  const val=({n,a},x,y,z)=>{x*=n;y*=n;z*=n;const xi=x|0,yi=y|0,zi=z|0;let fx=x-xi,fy=y-yi,fz=z-zi;fx*=fx*(3-2*fx);fy*=fy*(3-2*fy);fz*=fz*(3-2*fz);
    const g=(i,j,k)=>a[((k%n)*n+(j%n))*n+(i%n)];
    return lerp(lerp(lerp(g(xi,yi,zi),g(xi+1,yi,zi),fx),lerp(g(xi,yi+1,zi),g(xi+1,yi+1,zi),fx),fy),lerp(lerp(g(xi,yi,zi+1),g(xi+1,yi,zi+1),fx),lerp(g(xi,yi+1,zi+1),g(xi+1,yi+1,zi+1),fx),fy),fz)};
  const wor=({n,a},x,y,z)=>{x*=n;y*=n;z*=n;const xi=x|0,yi=y|0,zi=z|0;let m=1;
    for(let k=zi-1;k<=zi+1;k++){const kk=(k+n)%n;for(let j=yi-1;j<=yi+1;j++){const jj=(j+n)%n;for(let i=xi-1;i<=xi+1;i++){const c=((kk*n+jj)*n+(i+n)%n)*3;
      const dx=i+a[c]-x,dy=j+a[c+1]-y,dz=k+a[c+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d}}}
    return 1-Math.sqrt(m)};
  let p=0;for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,w=z/N;
    const f=val(vg[0],u,v,w)*.53+val(vg[1],u,v,w)*.27+val(vg[2],u,v,w)*.13+val(vg[3],u,v,w)*.07;
    const w1=wor(wg[0],u,v,w),w2=wor(wg[1],u,v,w),w3=wor(wg[2],u,v,w),wf=w1*.625+w2*.25+w3*.125;
    data[p++]=clamp((f-.5)*1.3+.5+(wf-.35)*.6,0,1)*255;data[p++]=clamp(w2*.6+w3*.4,0,1)*255}
  const t=new THREE.Data3DTexture(data,N,N,N);t.format=THREE.RGFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t}

/* ───────────── render targets + passes ───────────── */
export const depthTex=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
const rtOpt={type:THREE.HalfFloatType,depthBuffer:false};
export const sceneRT=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthTexture:depthTex,samples:0});
export const cloudRT=new THREE.WebGLRenderTarget(4,4,rtOpt),compRT=new THREE.WebGLRenderTarget(4,4,rtOpt),bloomA=new THREE.WebGLRenderTarget(4,4,rtOpt),bloomB=new THREE.WebGLRenderTarget(4,4,rtOpt);
export const U={tDepth:{value:depthTex},invProj:{value:new THREE.Matrix4()},camRot:{value:new THREE.Matrix4()},camPos:{value:V()},sunDir:{value:sunDir},sunColor:{value:sunColor},tSky:{value:skyRT.texture},haze:{value:1},vp:{value:new THREE.Matrix4()}};
const RAY=`uniform sampler2D tDepth;uniform mat4 invProj,camRot;uniform vec3 camPos,sunDir,sunColor;
vec3 rayOf(vec2 uv,float z){vec4 v=invProj*vec4(uv*2.-1.,z*2.-1.,1.);return mat3(camRot)*(v.xyz/v.w);}`;
const FOG=`uniform float haze;
vec3 aerial(vec3 col,vec3 d,float t){
 float h=max(camPos.y,0.),dy=d.y*t;
 float k=abs(dy)>1.?(exp(-h/1800.)-exp(-max(h+dy,0.)/1800.))*1800./dy:exp(-h/1800.);
 vec3 T=exp(-vec3(2.0e-5,3.3e-5,6.2e-5)*t*max(k,0.)*1.5*haze-vec3(t*t*3.0e-10*haze));
 vec3 sk=sky(normalize(vec3(d.x,max(d.y,.02),d.z)));sk/=1.+max(max(sk.r,max(sk.g,sk.b))-.9,0.)*.55;return col*T+sk*(1.-T);}`;
export const cloudMat=sm(`precision highp sampler3D;varying vec2 vUv;uniform sampler3D tNoise;uniform float time,steps,cover;uniform vec3 amb;
${RAY}${SKYFN}${FOG}
const float B=1150.,T=1900.;
float dens(vec3 p,bool fine){float h=(p.y-B)/(T-B);if(h<0.||h>1.)return 0.;
 vec3 q=p-vec3(time*9.,0.,time*4.);
 float cov=cover+(texture(tNoise,vec3(q.x/17000.,.37,q.z/17000.)).r-.5)*.9;
 float s=texture(tNoise,q/vec3(3900.,2600.,3900.)).r;
 float g=smoothstep(0.,.12,h)*smoothstep(1.,.35,h);
 float d=clamp((s*g-(1.-cov))/max(cov,.05),0.,1.);
 if(d>0.&&fine){float e=texture(tNoise,q/720.).g*.65+texture(tNoise,q/230.).g*.35;d=clamp(d-(1.-e)*.3*(1.-d),0.,1.);}
 return d;}
float hg(float m,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5));}
vec4 clouds(vec3 d,float maxT){
 float t0,t1;if(abs(d.y)<1e-4){if(camPos.y<B||camPos.y>T){return vec4(0,0,0,1);}t0=0.;t1=3e4;}
 else{float a=(B-camPos.y)/d.y,b=(T-camPos.y)/d.y;t0=max(min(a,b),0.);t1=max(a,b);}
 t1=min(min(t1,maxT),32000.);if(t1<=t0)return vec4(0,0,0,1);
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float t=t0,Tr=1.,wsum=0.,tsum=0.;vec3 col=vec3(0.);
 float mu=dot(d,sunDir),ph=mix(hg(mu,.6),hg(mu,-.2),.35)+.35*hg(mu,.9)*.3;
 float base=max(35.,(t1-t0)/(steps*2.2));
 t+=base*jit;
 for(int i=0;i<80;i++){if(float(i)>=steps||t>t1||Tr<.02)break;
  float dt=base+(t-t0)*.035;vec3 p=camPos+d*t;float dn=dens(p,t<9000.);
  if(dn>.001){float od=0.,ls=60.;vec3 lp=p;for(int j=0;j<4;j++){lp+=sunDir*ls;od+=dens(lp,false)*ls;ls*=1.8;}
   float e=od*.011,lit=max(exp(-e),exp(-e*.25)*.3);
   float h=(p.y-B)/(T-B);
   vec3 S=sunColor*lit*ph*46.+amb*(.55+1.1*h)+sunColor*.12*h;
   float a=1.-exp(-dn*dt*.014);col+=Tr*a*S;tsum+=t*Tr*a;wsum+=Tr*a;Tr*=1.-a;
   t+=dt;}
  else t+=dt*1.5;}
 if(wsum>0.){float m=tsum/wsum,al=1.-Tr;col=aerial(col/al,d,m)*al;float f=smoothstep(32000.,20000.,m);col*=f;Tr=mix(1.,Tr,f);}
 return vec4(col,Tr);}
uniform float fogD,fogBase,fogH;uniform vec3 fogTint;
vec4 groundFog(vec3 d,float maxT){
 if(fogD<=0.)return vec4(0,0,0,1);
 float top=fogBase+fogH*1.6,t0=0.,t1=min(maxT,2600.);
 if(camPos.y>top){if(d.y>=-1e-4)return vec4(0,0,0,1);t0=(top-camPos.y)/d.y;}
 else if(d.y>1e-4)t1=min(t1,(top-camPos.y)/d.y);
 if(t1<=t0)return vec4(0,0,0,1);
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float mu=dot(d,sunDir),ph=hg(mu,.6)*7.+.25,Tr=1.,prev=t0;vec3 col=vec3(0.);
 for(int i=0;i<22;i++){float f=(float(i)+jit)/22.,t=t0+(t1-t0)*f*f,dt=t-prev;prev=t;vec3 p=camPos+d*t;
  float h=(p.y-fogBase)/fogH;if(h>1.6)continue;
  float nz=texture(tNoise,p/vec3(520.,200.,520.)+vec3(time*.01,0.,time*.006)).r;
  float dn=exp(-max(h,0.)*2.2)*smoothstep(.22,.78,nz)*1.9;if(dn<.002)continue;
  float shaft=1.;if(sunDir.y>.02){vec3 q=p+sunDir*((B+220.-p.y)/sunDir.y);shaft=1.-.85*smoothstep(0.,.25,dens(q,false));}
  float a=1.-exp(-dn*dt*fogD);col+=Tr*a*fogTint*(sunColor*ph*shaft*1.5+amb*1.3);Tr*=1.-a;}
 return vec4(col,Tr);}
void main(){
 float z=texture2D(tDepth,vUv).x;vec3 r=rayOf(vUv,z);float maxT=z<1.?length(r):1e9;vec3 d=normalize(r);
 vec4 c=clouds(d,maxT),f=groundFog(d,maxT);
 gl_FragColor=vec4(f.rgb+f.a*c.rgb,f.a*c.a);}`,{...U,fogD:{value:0},fogBase:{value:0},fogH:{value:60},fogTint:{value:new THREE.Color(1,1,1)},tNoise:{value:null},time:{value:0},steps:{value:40},cover:{value:.46},amb:{value:ambSky}});
/* screen-space reflections. Materials mark themselves in the alpha channel of the scene picture: 1..2 = level surface (water, tarmac), 3..4 = any flat face (glass);
   the fraction is how mirror-like it is. The reflected ray is walked through the depth picture. */
export const ssrRT=new THREE.WebGLRenderTarget(4,4,rtOpt);
export const ssrMat=sm(`varying vec2 vUv;uniform sampler2D tColor,tW;uniform float tm,steps;uniform mat4 vp;
${RAY}${SKYFN}${FOG}
const float N=2.,F=60000.;float lin(float z){return N*F/(F-z*(F-N));}
void main(){gl_FragColor=vec4(0.);float a=texture2D(tColor,vUv).a;bool level=a>1.02&&a<2.2,face=a>2.95;if(!level&&!face)return;
 float z=texture2D(tDepth,vUv).x;if(z>=1.)return;vec3 P=rayOf(vUv,z);float D=length(P);vec3 d=P/D,n=vec3(0.,1.,0.);
 float mir=level?a-1.:a-3.;vec3 w=camPos+P;
 if(level){if(mir>.8){vec2 q=(texture2D(tW,w.xz/61.-vec2(tm*.06,tm*.03)).xy+texture2D(tW,w.zx/190.+vec2(tm*.02,-tm*.03)).xy-1.);n=normalize(vec3(q.x,0.,q.y)*.05/(1.+D/500.)+vec3(0.,1.,0.));}}
 else{vec2 px=1./vec2(textureSize(tDepth,0));vec3 A=rayOf(vUv+vec2(px.x,0.),texture2D(tDepth,vUv+vec2(px.x,0.)).x)-P,B=rayOf(vUv+vec2(0.,px.y),texture2D(tDepth,vUv+vec2(0.,px.y)).x)-P;
  if(max(length(A),length(B))>D*.05)return;n=normalize(cross(A,B));if(dot(n,d)>0.)n=-n;}
 vec3 R=reflect(d,n);if(level&&R.y<.002)R.y=.002;R=normalize(R);
 float c=clamp(-dot(n,d),0.,1.),fr=level?(mir>.8?.1+.88*pow(1.-c,2.6):.06+.8*pow(1.-c,3.)):.2+.8*pow(1.-c,4.);
 if(fr*mir<.012)return;
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float ns=level&&mir<.8?min(steps*1.9,60.):steps,t=.6+D*.02,last=0.,g=pow(9000./t,1./ns);t*=mix(1.,g,jit);float hit=-1.;vec2 uv;
 for(int i=0;i<60;i++){if(float(i)>=ns)break;vec4 q=vp*vec4(P+R*t,1.);if(q.w<N)break;uv=q.xy/q.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)break;
  float sz=lin(texture2D(tDepth,uv).x),df=q.w-sz;
  if(df>0.&&sz<F*.9){float lo=last,hi=t;for(int k=0;k<5;k++){float m=(lo+hi)*.5;vec4 b=vp*vec4(P+R*m,1.);vec2 e=b.xy/b.w*.5+.5;if(b.w>lin(texture2D(tDepth,e).x))hi=m;else lo=m;}
   vec4 b=vp*vec4(P+R*hi,1.);uv=b.xy/b.w*.5+.5;if(b.w-lin(texture2D(tDepth,uv).x)<4.+hi*.2){hit=hi;break;}}
  last=t;t*=g;}
 if(hit<0.)return;
 vec2 e=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(0.),vec2(.08),1.-uv);
 vec3 col=aerial(min(texture2D(tColor,uv).rgb,vec3(level&&mir<.8?1.2:6.)),R,hit);float k=e.x*e.y*fr*mir;gl_FragColor=vec4(col*k,k);}`,
 {...U,tColor:{value:sceneRT.texture},tW:{value:null},tm:{value:0},steps:{value:20}});
export const compMat=sm(`varying vec2 vUv;uniform sampler2D tColor,tCloud;uniform vec2 texel;
${RAY}${SKYFN}${FOG}
uniform sampler2D tPh,tSkyP,tRefl;uniform float phK,skyK,reflK;
float ch(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+1.),f.x),f.y);}
void main(){float z=texture2D(tDepth,vUv).x;vec3 r=rayOf(vUv,z<1.?z:.5);vec3 d=normalize(r);vec3 c;
 if(z<1.){vec4 sc=texture2D(tColor,vUv);
  if(reflK>0.&&sc.a>1.02){vec2 e=1./vec2(textureSize(tRefl,0));vec4 f=texture2D(tRefl,vUv)*.4+(texture2D(tRefl,vUv+vec2(0.,e.y))+texture2D(tRefl,vUv-vec2(0.,e.y))+texture2D(tRefl,vUv+vec2(e.x,0.))+texture2D(tRefl,vUv-vec2(e.x,0.)))*.15;sc.rgb=sc.rgb*(1.-f.a)+f.rgb;}
  c=aerial(sc.rgb,d,length(r));}
 else{c=sky(d);float mu=dot(d,sunDir);
  if(d.y>.015){vec2 q=d.xz/(d.y+.09);vec2 r=vec2(q.x*.92+q.y*.39,q.y*.92-q.x*.39);
   vec3 ph=texture2D(tPh,r*vec2(.16,.27)).rgb;float white=mix(smoothstep(.42,.98,ph.r/max(ph.b,.01)),smoothstep(.28,.8,dot(ph,vec3(.33))),phK);
   float f=white*.8+cn(r*vec2(5.,19.))*.2,m=smoothstep(.35,.75,cn(r*.45+3.));
   float ci=smoothstep(.12,.9,f)*mix(.35,1.,m)*smoothstep(.015,.2,d.y);c=mix(c,sunColor*(.85+1.4*pow(max(mu,0.),6.))+sky(vec3(0.,1.,0.))*.8,ci*.55);}if(skyK>0.&&d.y>-.01){float az=atan(d.z,d.x)/6.2831853,el=max(d.y,0.);
    vec3 sp=texture2D(tSkyP,vec2(az*4.,clamp(.04+el*1.75,0.,.985))).rgb;
    float w=skyK*smoothstep(-.01,.025,d.y)*(1.-smoothstep(.34,.56,d.y))*mix(phK*.6,1.,smoothstep(.42,.9,min(sp.r,min(sp.g,sp.b))/max(max(sp.r,sp.b),.01)));
    c=mix(c,sp*(.42+dot(sunColor,vec3(.33))*.55)*(1.25-phK*.25),w);}
  c+=sunColor*(smoothstep(.99993,.999965,mu)*40.+pow(max(mu,0.),900.)*1.2)*step(0.,d.y);}
 vec4 cl=texture2D(tCloud,vUv)*.4;
 cl+=(texture2D(tCloud,vUv+texel)+texture2D(tCloud,vUv-texel)+texture2D(tCloud,vUv+vec2(texel.x,-texel.y))+texture2D(tCloud,vUv+vec2(-texel.x,texel.y)))*.15;
 gl_FragColor=vec4(c*cl.a+cl.rgb,1.);}`,{...U,tPh:{value:null},phK:{value:0},tRefl:{value:ssrRT.texture},reflK:{value:0},tSkyP:{value:null},skyK:{value:0},tColor:{value:sceneRT.texture},tCloud:{value:cloudRT.texture},texel:{value:new THREE.Vector2()}});
export const brightMat=sm(`varying vec2 vUv;uniform sampler2D tColor;uniform vec2 texel;void main(){vec3 c=vec3(0.);
 for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=texture2D(tColor,vUv+(vec2(x,y)-.5)*texel*2.).rgb;c*=.25;
 float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c*max(l-1.6,0.)/max(l,1e-3),vec3(12.)),1.);}`,{tColor:{value:compRT.texture},texel:{value:new THREE.Vector2()}});
export const blurMat=sm(`varying vec2 vUv;uniform sampler2D tColor;uniform vec2 dir;void main(){vec3 c=texture2D(tColor,vUv).rgb*.227;
 c+=(texture2D(tColor,vUv+dir*1.385).rgb+texture2D(tColor,vUv-dir*1.385).rgb)*.316;
 c+=(texture2D(tColor,vUv+dir*3.231).rgb+texture2D(tColor,vUv-dir*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`,{tColor:{value:null},dir:{value:new THREE.Vector2()}});
/* wide bloom: the same light blurred again at an eighth, a sixteenth and a thirty-second of the picture, so bright signs and lamps glow into the air */
export const glowRT=[0,1,2].map(()=>[new THREE.WebGLRenderTarget(4,4,rtOpt),new THREE.WebGLRenderTarget(4,4,rtOpt)]);
export function wideBloom(){let src=bloomA;for(const[a,b]of glowRT){blurMat.uniforms.tColor.value=src.texture;blurMat.uniforms.dir.value.set(1/a.width,0);pass(blurMat,b);blurMat.uniforms.tColor.value=b.texture;blurMat.uniforms.dir.value.set(0,1/a.height);pass(blurMat,a);
  blurMat.uniforms.tColor.value=a.texture;blurMat.uniforms.dir.value.set(2/a.width,0);pass(blurMat,b);blurMat.uniforms.tColor.value=b.texture;blurMat.uniforms.dir.value.set(0,2/a.height);pass(blurMat,a);src=a}}
/* crepuscular rays: a mask of the open sky around the sun (cut by clouds, hills, towers and planes) smeared away from the sun in two passes */
export const rayA=new THREE.WebGLRenderTarget(4,4,rtOpt),rayB=new THREE.WebGLRenderTarget(4,4,rtOpt);
const maskMat=sm(`varying vec2 vUv;uniform sampler2D tCloud;${RAY}
void main(){float z=texture2D(tDepth,vUv).x;vec3 d=normalize(rayOf(vUv,.5));float mu=max(dot(d,sunDir),0.);
 float open=step(1.,z)*texture2D(tCloud,vUv).a;gl_FragColor=vec4(vec3(open*(pow(mu,420.)*1.5+pow(mu,40.)*.12)),1.);}`,{...U,tCloud:{value:cloudRT.texture}});
const shaftMat=sm(`varying vec2 vUv;uniform sampler2D tColor;uniform vec2 sunUv;uniform float reach;
void main(){vec2 st=(sunUv-vUv)*reach/12.;float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 p=vUv+st*jit*.6;float s=0.,w=1.,n=0.;
 for(int i=0;i<12;i++){vec2 e=step(vec2(0.),p)*step(p,vec2(1.));s+=texture2D(tColor,clamp(p,0.,1.)).r*w*mix(.35,1.,e.x*e.y);n+=w;w*=.95;p+=st;}gl_FragColor=vec4(vec3(s/n),1.);}`,{tColor:{value:null},sunUv:{value:new THREE.Vector2()},reach:{value:1}});
export function sunShafts(uv){pass(maskMat,rayA);shaftMat.uniforms.sunUv.value.copy(uv);shaftMat.uniforms.tColor.value=rayA.texture;shaftMat.uniforms.reach.value=.9;pass(shaftMat,rayB);
  shaftMat.uniforms.tColor.value=rayB.texture;shaftMat.uniforms.reach.value=.1;pass(shaftMat,rayA);finalMat.uniforms.tRays.value=rayA.texture}
export const finalMat=sm(`varying vec2 vUv;uniform sampler2D tColor,tBloom,tRays,tG0,tG1,tG2;uniform float glow;uniform mat4 prevVP;uniform vec3 camDelta,grade,lift;uniform float blur,expo,sat,boost,hurt,time,rays,dof,focus;uniform vec2 sunUv;
${RAY}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 float z=texture2D(tDepth,vUv).x;vec3 r=rayOf(vUv,z<1.?z:.99999);float dist=length(r);
 vec2 vel=vec2(0.);vec4 pc=prevVP*vec4(r+camDelta,1.);
 if(pc.w>0.&&dist>48.)vel=(vUv-(pc.xy/pc.w*.5+.5))*blur;
 float L=length(vel);if(L>.045)vel*=.045/L;
 vec2 rc=vUv-.5;vel+=rc*boost*.035*smoothstep(.12,.6,length(rc))*step(48.,dist);
 vec3 c=vec3(0.);float n=0.;float jit=fract(sin(dot(vUv,vec2(12.9898,78.233))+time)*43758.5453);
 for(int i=0;i<10;i++){vec2 uv=vUv-vel*((float(i)+jit)/10.-.5);
  float sz=texture2D(tDepth,uv).x;if(dist>48.&&sz<1.&&length(rayOf(uv,sz))<48.)continue;
  c+=texture2D(tColor,uv).rgb;n+=1.;}
 c=n>0.?c/n:texture2D(tColor,vUv).rgb;
 if(L<.002){vec2 px=1./vec2(textureSize(tColor,0));vec3 nb=(texture2D(tColor,vUv+vec2(px.x,0.)).rgb+texture2D(tColor,vUv-vec2(px.x,0.)).rgb+texture2D(tColor,vUv+vec2(0.,px.y)).rgb+texture2D(tColor,vUv-vec2(0.,px.y)).rgb)*.25;
  c=max(c+clamp(c-nb,-.18*c,.22*c)*.85,0.);}
 /* depth of field: everything away from the focus distance melts into round highlights */
 if(dof>0.){float d0=z<1.?dist:60000.,coc=dof*.011*clamp((abs(d0-focus)-9.)/d0*1.3,0.,1.);if(coc>.0006){vec3 a=c;float w=1.,asp=float(textureSize(tColor,0).x)/float(textureSize(tColor,0).y);
   for(int i=0;i<26;i++){float q=sqrt((float(i)+.5)/26.),an=float(i)*2.39996+jit*6.28;vec2 uv=vUv+vec2(cos(an),sin(an)*asp)*q*coc;float sz=texture2D(tDepth,uv).x,sd=sz<1.?length(rayOf(uv,sz)):60000.;
    float sc=dof*.011*clamp((abs(sd-focus)-9.)/sd*1.3,0.,1.),k=smoothstep(0.,1.,sc/coc);vec3 t=min(texture2D(tColor,uv).rgb,vec3(6.));a+=t*k;w+=k;}c=a/w;}}
 vec2 ca=rc*dot(rc,rc)*.006;c.r=mix(c.r,texture2D(tColor,vUv+ca).r,.5*step(48.,dist));c.b=mix(c.b,texture2D(tColor,vUv-ca).b,.5*step(48.,dist));
 c+=texture2D(tBloom,vUv).rgb*.45+(texture2D(tG0,vUv).rgb*.5+texture2D(tG1,vUv).rgb*.6+texture2D(tG2,vUv).rgb*.7)*glow;
 if(rays>0.)c+=texture2D(tRays,vUv).r*rays*sunColor*vec3(1.,.93,.82)*.62;
 /* anamorphic lens: bright points stretch into a thin blue line, and the sun throws ghosts across the frame */
 {vec3 st=vec3(0.);for(int i=-7;i<=7;i++){if(i==0)continue;float x=float(i);vec3 b=texture2D(tBloom,vUv+vec2(x*.021+sign(x)*jit*.012,0.)).rgb;st+=max(b-1.1,0.)*exp(-abs(x)*.32);}c+=st*vec3(.18,.36,.8)*.16;}
 if(rays>0.){float asp=float(textureSize(tColor,0).x)/float(textureSize(tColor,0).y);vec2 in_=step(vec2(.0),sunUv)*step(sunUv,vec2(1.));float vis=in_.x*in_.y*smoothstep(.12,.7,(texture2D(tRays,sunUv).r+texture2D(tRays,sunUv+vec2(.012,0.)).r+texture2D(tRays,sunUv-vec2(.012,0.)).r)*.5);
  if(vis>.01){vec2 s=sunUv-.5,A=vec2(asp,1.);vec3 g=vec3(0.);
   g+=vec3(.35,.6,1.)*exp(-abs(vUv.y-sunUv.y)*150.)*exp(-abs(vUv.x-sunUv.x)*2.4)*.5;
   for(int i=0;i<5;i++){float f=float(i),k=-.35-f*.33,r=.035+.03*fract(f*.618+.2);float d=length((rc-s*k)*A);g+=(smoothstep(r,r*.86,d)*.05+smoothstep(.006,0.,abs(d-r))*.05)*mix(vec3(.3,.8,1.),vec3(1.,.55,.25),fract(f*.37));}
   float h=length((rc-s*.05)*A)/.36;g+=smoothstep(.035,0.,abs(h-1.))*.035*vec3(1.-h*.4,.5,h*.5);c+=g*vis*sunColor;}}
 c=aces(c*expo*grade);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
 c+=lift*(1.-smoothstep(0.,.5,l));
 /* film print look: teal in the shadows, warmth in the highlights, soft shoulder */
 c*=mix(vec3(.9,1.01,1.08),vec3(1.03,1.,.95),smoothstep(.05,.62,l));
 c=mix(c,c*c*(3.-2.*c),.38);
 c*=1.-dot(rc,rc)*.55;
 c=mix(c,vec3(.6,.03,0.),hurt*smoothstep(.1,.7,length(rc)));
 c=pow(max(c,0.),vec3(1./2.2));{float gr=fract(sin(dot(floor(gl_FragCoord.xy/1.5),vec2(12.9898,78.233))+fract(time)*91.7)*43758.5453)-.5;c+=gr*.02*(1.-.6*l)+(jit-.5)/255.;}
 gl_FragColor=vec4(c,1.);}`,{...U,tColor:{value:compRT.texture},tBloom:{value:bloomA.texture},tG0:{value:glowRT[0][0].texture},tG1:{value:glowRT[1][0].texture},tG2:{value:glowRT[2][0].texture},glow:{value:.2},tRays:{value:null},prevVP:{value:new THREE.Matrix4()},camDelta:{value:V()},
  grade:{value:V(1,1,1)},lift:{value:V()},blur:{value:.6},expo:{value:1},sat:{value:1},boost:{value:0},hurt:{value:0},time:{value:0},rays:{value:0},dof:{value:0},focus:{value:30},sunUv:{value:new THREE.Vector2()}});

export {skyRT,pass};
/* ───────────── GPU particles: CPU writes births only, the vertex shader simulates ───────────── */
const PN=16000;
export const pGeo=new THREE.InstancedBufferGeometry();
pGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));pGeo.setIndex([0,1,2,0,2,3]);
const pAttr={aStart:3,aVel:3,aData:4,aType:1};
for(const[k,n]of Object.entries(pAttr)){const a=new THREE.InstancedBufferAttribute(new Float32Array(PN*n),n);a.setUsage(THREE.DynamicDrawUsage);pGeo.setAttribute(k,a)}
pGeo.attributes.aData.array.fill(-100);pGeo.instanceCount=PN;
export const pMat=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  uniforms:{time:{value:0},tDepth:{value:depthTex},res:{value:new THREE.Vector2()},light:{value:new THREE.Color()},near:{value:2},far:{value:60000},xA:{value:null},xB:{value:null},xC:{value:null}},
  vertexShader:`attribute vec3 aStart,aVel;attribute vec4 aData;attribute float aType;uniform float time;
  varying vec2 q;varying float k,ty,vd,seed;
  void main(){float age=time-aData.x;k=age/aData.y;ty=aType;q=position.xy;seed=fract(aData.x*91.7+aStart.x);
   if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   int t=int(aType+.5);float drag=t>=10?.9:t==9?1.1:(t==7||t==8)?0.:t==4?1.4:t==1?3.:t==5?.8:2.2;
   vec3 p=aStart+aVel*(drag>0.?(1.-exp(-drag*age))/drag:age);
   p.y+=(t==9?-6.:t==4||t==6?-22.:t==5?-12.:t==2||t==3?5.:t>=10&&t<13?4.:0.)*age*age*.5;
   float s=mix(aData.z,aData.w,t==13?1.-(1.-k)*(1.-k):sqrt(k));
   vec4 mv=viewMatrix*vec4(p,1.);
   if(t==7||t==4||t==8){vec3 dir=(viewMatrix*vec4(normalize(aVel),0.)).xyz;vec3 side=normalize(cross(dir,mv.xyz));
     bool tr=t!=4;float wd=tr?max(s,-mv.z*.0042):s;mv.xyz+=dir*position.y*(tr?min(8.+age*200.,24.):s*5.)+side*position.x*wd;}
   else if(t>=10&&t<13){float a=(seed-.5)*.9,c=cos(a),n=sin(a);vec2 o=position.xy*vec2(seed>.5?1.:-1.,1.);mv.xy+=vec2(o.x*c-o.y*n,o.x*n+o.y*c)*s;}
   else mv.xy+=position.xy*s;
   vd=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D tDepth,xA,xB,xC;uniform vec2 res;uniform float near,far;uniform vec3 light;
  varying vec2 q;varying float k,ty,vd,seed;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){float z=texture2D(tDepth,gl_FragCoord.xy/res).x;float sd=near*far/(far-z*(far-near));
   float soft=clamp((sd-vd)/4.,0.,1.)*clamp((vd-4.)/14.,0.,1.);if(soft<=0.)discard;
   int t=int(ty+.5);float r=length(q);
   if(t==7||t==4||t==8){float a=max(1.-abs(q.x),0.)*(1.-q.y*q.y);vec3 c=t==7?mix(vec3(9.,4.5,.6),vec3(16.,14.,8.),a*a):t==8?vec3(12.,.9,.4):vec3(8.,3.,.6)*(1.-k);if(t!=4)soft=max(soft,clamp(sd-vd,0.,1.));gl_FragColor=vec4(c*sqrt(a)*soft,sqrt(a)*soft*(t==4?0.:.75));return;}
   if(t==13){float d=abs(r-.86);float a=smoothstep(.12,0.,d)*(1.-k)*(1.-k)*soft;if(a<=0.)discard;gl_FragColor=vec4(light*a*.35+vec3(.9,.7,.4)*a*.25,a*.12);return;}
   if(t>=10){ /* filmed-quality explosion: 25 pictures on a 5x5 sheet, two neighbours blended; hot parts are pushed far past white so they glow */
     float f=min(k*25.,24.),i0=floor(f),i1=min(i0+1.,24.);vec2 u=clamp(q*.5+.5,.012,.988);
     vec2 a0=(vec2(mod(i0,5.),4.-floor(i0/5.))+u)/5.,a1=(vec2(mod(i1,5.),4.-floor(i1/5.))+u)/5.;
     vec4 A=t==10?texture2D(xA,a0):t==11?texture2D(xB,a0):texture2D(xC,a0),B=t==10?texture2D(xA,a1):t==11?texture2D(xB,a1):texture2D(xC,a1);
     A.rgb*=A.a;B.rgb*=B.a;vec4 e=mix(A,B,f-i0);if(e.a<.004)discard;vec3 g=e.rgb/e.a,l=g*g;float hot=smoothstep(.16,.75,max(g.r-g.b*.55,min(g.r,g.b)*1.05-.35));
     float al=e.a*soft*(1.-smoothstep(.86,1.,k));vec3 c=l*light*1.7+vec3(.012)*light+l*hot*mix(9.,4.5,k);gl_FragColor=vec4(c*al,al);return;}
   float puff=n(q*2.3+seed*40.)*.65+n(q*5.+seed*17.)*.35;
   float a=smoothstep(1.,.15,r+(puff-.5)*.8);if(a<=0.)discard;
   vec3 c;float al;float add=0.;
   if(t==0){c=mix(vec3(3.,1.6,.7),vec3(.5,.2,.1),k);al=a*(1.-k)*.5;add=1.;}
   else if(t==1){c=light*(.85+puff*.3);al=a*(1.-k)*.22;}
   else if(t==2){c=light*(.08+puff*.14);al=a*(1.-k*k)*.7;}
   else if(t==3){c=mix(vec3(14.,8.,2.5),vec3(1.8,.25,.03),sqrt(k))*(.5+puff);al=a*(1.-k);add=.75;}
   else if(t==5){c=vec3(16.,9.,4.)*(1.-r);al=a*(1.-k);add=1.;}
   else if(t==9){c=vec3(.75,.48,.24)*light*(.75+puff*.5);al=a*(1.-k*k)*.55;}
   else {c=light*1.1;al=a*(1.-k)*.8;}
   al*=soft;gl_FragColor=vec4(c*al,al*(1.-add));}`});
{const L=new THREE.TextureLoader();for(const[u,n]of[['xA','x_a'],['xB','x_b'],['xC','x_c']]){const t=L.load('img/'+n+'.webp');t.colorSpace=THREE.NoColorSpace;t.anisotropy=2;pMat.uniforms[u].value=t}}
const particles=new THREE.Mesh(pGeo,pMat);particles.frustumCulled=false;export const pScene=new THREE.Scene();pScene.add(particles);
let pHead=0,pStart=0,pCount=0;export let now=0;export const tick=dt=>{now+=dt};
export function emit(type,p,v,life,s0,s1){const i=pHead;pHead=(pHead+1)%PN;pCount++;
  const A=pGeo.attributes;A.aStart.array.set([p.x,p.y,p.z],i*3);A.aVel.array.set([v.x,v.y,v.z],i*3);A.aData.array.set([now,life,s0,s1],i*4);A.aType.array[i]=type}
export function flushParticles(){if(!pCount)return;
  for(const[k,n]of Object.entries(pAttr)){const a=pGeo.attributes[k];a.clearUpdateRanges();
    if(pCount>=PN){}else if(pStart+pCount<=PN)a.addUpdateRange(pStart*n,pCount*n);else{a.addUpdateRange(pStart*n,(PN-pStart)*n);a.addUpdateRange(0,(pStart+pCount-PN)*n)}
    a.needsUpdate=true}
  pStart=pHead;pCount=0}
export const tv=V(),tp=V();
export const rv=s=>V(rnd(-s,s),rnd(-s,s),rnd(-s,s));
/* ───────────── audio ───────────── */
