import {THREE,V,clamp,lerp,smooth,rnd,hash2,vnoise,fbm,renderer,scene,rock,water,makePBR,canvasTex,std,metalDark} from './core.js';
import {buildJet,buildTransport,loft,LIVERIES} from './jets.js';
import {wind} from './wind.js';
import {sunDir} from './gfx.js';
import {near,placeNearTrees} from './trees.js';
import {makeClipmap,clipVert} from './clipmap.js';
import {LOTS} from './wfc.js';
import {buildIsland,lay,flat,mask as cityMask,px as cityX,pz as cityZ,TL as CTL} from './nyc.js';
import {buildCarrier} from './carrier.js';
import {buildAirport,buildTown} from './airport.js';

/* mirror strength goes into the alpha channel, read by the reflection pass */
const mirror=(m,k,grain)=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>\ngl_FragColor.a=1.+${k.toFixed(2)};`);
  if(grain){s.vertexShader='varying vec3 lp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlp=position;');s.fragmentShader=`varying vec3 lp;float hg(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float ng(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(hg(i),hg(i+vec2(1,0)),f.x),mix(hg(i+vec2(0,1)),hg(i+1.),f.x),f.y);}\n`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   {float d=length(vViewPosition),n=1./(1.+d/60.);diffuseColor.rgb*=mix(1.,.72+.5*ng(lp.xz*5.)*.6+.5*ng(lp.xz*17.)*.4,n);diffuseColor.rgb*=.88+.2*ng(lp.xz*vec2(.35,.05));
    float jz=abs(fract(lp.z/45.)-.5)*45.,jx=abs(fract(lp.x/7.5)-.5)*7.5;diffuseColor.rgb*=1.-.35*(1.-smoothstep(.0,.14,min(22.5-jz,3.75-jx)))*n;diffuseColor.rgb*=1.-.22*step(.72,ng(floor(lp.xz/vec2(7.5,22.))*3.7))*step(abs(lp.x),29.);}`)}};m.customProgramCacheKey=()=>'mirror'+k+!!grain;return m};
/* ── maps ── every map has two land bases and one carrier */
const ridged=(x,z,f,n=5)=>{let r=0,a=1;for(let i=0;i<n;i++){const k=1-Math.abs(vnoise(x*f+i*7,z*f+i*3)*2-1);r+=k*k*a;f*=2.1;a*=.5}return r};
const C=(r,g,b)=>new THREE.Color(r,g,b);
const col=(c,r,g,b)=>c.setRGB(r,g,b), mix=(c,o,t)=>c.lerp(o,clamp(t,0,1));
const loader=new THREE.TextureLoader();
const photo=(n,srgb=true)=>{const t=loader.load('./img/'+n+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t};
const PHOTOS={grass:photo('grass'),sand:photo('sand'),snow:photo('snowfield')};
export const ground={tFlat:{value:null},tFlat2:{value:null},tCliff:{value:null},turf:{value:new THREE.Vector4()},tBed:{value:null},bedK:{value:1},photoK:{value:new THREE.Vector4(1,.9,.8,900)},tForest:{value:photo('forest')},tPhoto:{value:PHOTOS.grass},pMode:{value:0}};
const shoreU={value:0};
const shoreX=z=>-900+350*Math.sin(z/900)+500*Math.sin(z/2300);
const O={green:C(.14,.17,.05),rock:C(.2,.16,.125),snow:C(.85,.87,.92),dune:C(.66,.42,.2),red:C(.36,.12,.055),dark:C(.09,.045,.03),pine:C(.11,.12,.09),ice:C(.45,.55,.68),lush:C(.06,.2,.04),wheat:C(.36,.25,.07),soil:C(.17,.09,.045),crop:C(.09,.2,.035),cliff:C(.11,.1,.07)};
export const MAPS={
  islands:{name:'جزر المتوسط',desc:'جزر خضرا وبحر أزرق',cover:.46,haze:1,sea:0x06283a,time:'golden',tree:{c:0x1d3514,n:1700,type:'pine',min:12,max:300},
    h(x,z){const m=fbm(x/7000+3.1,z/7000+8.7,4),land=smooth(.5,.68,m);let h=(m-.53)*900;if(land>0)h+=land*land*ridged(x,z,1/1700)*430;return h},
    color(h,ny,n,c,x,z){if(h<9)return col(c,.56,.45,.28);col(c,.045,.105,.028);mix(c,O.green,smooth(.35,.7,n));if(x!==undefined&&h<75&&ny>.96&&n>.42){const a=hash2(Math.floor((x+z*.3)/170),Math.floor((z-x*.3)/230));if(a>.4)mix(c,a>.8?O.wheat:a>.62?O.soil:O.crop,.85)}mix(c,O.rock,Math.max(smooth(.86,.66,ny),smooth(230,420,h+n*140)));mix(c,O.snow,smooth(480,560,h+n*130)*smooth(.55,.8,ny))},
    bases:[{id:'a',name:'قاعدة النخيل',x:0,z:0,y:38},{id:'b',name:'قاعدة التلال',x:6500,z:-4200,y:190},{id:'c',name:'حاملة الطيارات «الفجر»',x:-6800,z:2500,carrier:true}]},
  rum:{name:'وادي الصحراء',desc:'جبال حمرا ورمل بيتحرك',cover:.34,haze:.75,sea:0x0a3a44,time:'golden',tree:{c:0x4a4a24,n:160,type:'bush',min:5,max:140},
    h(x,z){const flat=55+fbm(x/900,z/900,3)*38;const m=fbm(x/3600+9,z/3600+2,4);const mesa=smooth(.53,.6,m);
      return flat+mesa*(190+ridged(x,z,1/750,4)*150+fbm(x/170,z/170,3)*45)+smooth(.6,.75,m)*ridged(x,z,1/400,3)*70},
    color(h,ny,n,c){col(c,.52,.27,.11);mix(c,O.dune,smooth(.4,.65,n));const cliff=Math.max(smooth(.92,.7,ny),smooth(130,190,h));mix(c,O.red,cliff);mix(c,O.dark,cliff*smooth(.6,.95,Math.abs(Math.sin(h*.075+n*5)))*.7);if(h<4)col(c,.6,.48,.3)},
    bases:[{id:'a',name:'قاعدة الرمال',x:0,z:0,y:72},{id:'b',name:'قاعدة الوادي',x:-5200,z:-5600,y:90},{id:'c',name:'حاملة الطيارات «العقبة»',x:6800,z:2600,carrier:true}]},
  peaks:{name:'القمم الثلجية',desc:'جبال عالية ووديان ضيقة',cover:.52,haze:1.1,sea:0x071c2a,time:'noon',tree:{c:0x14261c,n:1400,type:'pine',min:20,max:330},
    h(x,z){const m=fbm(x/5200+1,z/5200+4,4);return (m-.4)*500+smooth(.4,.7,m)*ridged(x,z,1/2100,6)*640},
    color(h,ny,n,c){col(c,.09,.1,.07);mix(c,O.pine,n);mix(c,O.rock,Math.max(smooth(.85,.65,ny),smooth(300,460,h+n*100)));mix(c,O.snow,smooth(360,470,h+n*220)*smooth(.45,.75,ny));if(h<7)mix(c,O.ice,.8)},
    bases:[{id:'a',name:'قاعدة الجليد',x:0,z:0,y:60},{id:'b',name:'قاعدة القمة',x:6000,z:-5000,y:420},{id:'c',name:'حاملة الطيارات «الشمال»',x:-6600,z:3000,carrier:true}]},
  tropic:{name:'الأرخبيل الاستوائي',desc:'جزر صغيرة ومياه فيروزية',cover:.4,haze:.9,sea:0x04505a,time:'noon',tree:{c:0x1e5212,n:2400,type:'round',min:7,max:260},
    h(x,z){const m=fbm(x/2600+5,z/2600+1,4),land=smooth(.56,.72,m);return (m-.57)*420+land*ridged(x,z,1/900,4)*150},
    color(h,ny,n,c){if(h<8)return col(c,.78,.66,.42);col(c,.025,.13,.025);mix(c,O.lush,n);mix(c,O.cliff,smooth(.82,.6,ny))},
    bases:[{id:'a',name:'قاعدة المرجان',x:0,z:0,y:24},{id:'b',name:'قاعدة اللؤلؤ',x:5600,z:-4600,y:30},{id:'c',name:'حاملة الطيارات «المحيط»',x:-4800,z:2000,carrier:true}]}
};
MAPS.city={name:'المدينة',desc:'على طراز نيويورك: أبراج، شاشات، جسور وحديقة',cover:.34,haze:1.6,sea:0x0a2a3e,time:'golden',tree:{c:0x1d3a18,n:260,type:'round',min:4,max:200},
  city:{x:3060,z:-2100,r:3100,y:12},flat,
  h:(x,z)=>lay(x,z,(fbm(x/2300,z/2300,4)-.42)*520),
  color(h,ny,n,c){if(h<6)return col(c,.3,.27,.2);col(c,.075,.085,.055);mix(c,O.green,smooth(.45,.7,n));mix(c,O.rock,smooth(.9,.7,ny))},
  bases:[{id:'a',name:'مطار المدينة',x:0,z:0,y:12},{id:'b',name:'القاعدة الشرقية',x:6200,z:-4600,y:20},{id:'c',name:'حاملة الطيارات «الميناء»',x:-7000,z:2200,carrier:true}]};
export let map=MAPS.islands;
export const DECK=21;
export const terrainHole={value:new THREE.Vector4(1,1,0,0)};
export const sss={sunV:{value:new THREE.Vector3()},sunC:{value:new THREE.Color()}};
MAPS.rum.sand=true;
MAPS.deadsea={name:'البحر الميت',desc:'ميّة فيروزية وشطوط رمل وملح',cover:.14,haze:1.5,sea:0x06303a,time:'noon',shore:1,tree:{c:0x4a4a24,n:60,type:'bush',min:7,max:60},
  h(x,z){const d=x-shoreX(z);
    if(d<0){const w=-d-5200;return w>0?lerp(-30,40,smooth(0,500,w))+smooth(200,2200,w)*ridged(x,z,1/1800,5)*380:lerp(2,-30,smooth(0,140,-d))}
    return 2+Math.min(d*.03,13)+smooth(2600,6200,d)*ridged(x,z,1/1900,5)*520+fbm(x/260,z/260,3)*5},
  color(h,ny,n,c,x,z){col(c,.62,.4,.17);if(x!==undefined){const d=x-shoreX(z);if(d>-40&&d<60)mix(c,O.snow,.75*smooth(60,10,d));else mix(c,O.red,smooth(.55,.75,n)*.35)}mix(c,O.rock,smooth(.9,.65,ny))},
  bases:[{id:'a',name:'قاعدة الأغوار',x:900,z:0,y:14},{id:'b',name:'قاعدة الجنوب',x:1600,z:-6200,y:16}]};
MAPS.snow={name:'سهول الثلج',desc:'حقول مغطاية بالثلج وغابات صنوبر',cover:.5,haze:1.3,sea:0x0c2c42,time:'noon',tree:{c:0x17251c,n:380,type:'pine',min:6,max:250},
  h(x,z){return 20+(fbm(x/3000,z/3000,4)-.5)*60+smooth(.6,.78,fbm(x/7000+3,z/7000,3))*ridged(x,z,1/1600,5)*380},
  color(h,ny,n,c){col(c,.74,.78,.86);mix(c,O.ice,smooth(.5,.75,n)*.3);mix(c,O.rock,smooth(.86,.66,ny))},
  bases:[{id:'a',name:'قاعدة الشمال',x:0,z:0,y:24},{id:'b',name:'قاعدة الصقيع',x:5200,z:-4600,y:26},{id:'c',name:'حاملة الطيارات «الجليد»',x:-60000,z:60000,carrier:true}]};
MAPS.snow.bases.pop();
/* real Jordanian airfields (OurAirports data): runway length in metres, true heading and numbers. Distances between them are compressed to flying-game scale. */
const air=(id,name,icao,x,z,y,len,deg,nums,extra)=>({id,name,icao,x,z,y,len,hdg:deg*Math.PI/180,nums,...extra});
const gulf=(x,z)=>Math.min(smooth(1300,700,Math.hypot((x+5200)/1.0,(z-5200)/3.4)),1),redsea=(x,z)=>smooth(17300,18300,z)*smooth(-2500,-3600,x);
MAPS.jordan={name:'مطارات الأردن',desc:'مطارات حقيقية: ماركا، الملكة علياء، العقبة، الأزرق، المفرق',cover:.16,haze:1.4,sea:0x06303a,time:'noon',tree:{c:0x4a4a24,n:45,type:'bush',min:7,max:160},
  h(x,z){const w=Math.max(gulf(x,z),redsea(x,z));const base=40+fbm(x/2600,z/2600,4)*55+fbm(x/300,z/300,3)*5;
    const west=smooth(-1500,-3200,x)*smooth(-4700,-3900,x)*ridged(x,z,1/1500,5)*260;
    const south=smooth(9000,12500,z)*smooth(.5,.66,fbm(x/2400+4,z/2400,3))*(180+ridged(x,z,1/900,4)*200);
    return lerp(base+west+south,-30,w)},
  color(h,ny,n,c,x,z){col(c,.6,.4,.18);if(x!==undefined&&z>9000)mix(c,O.red,smooth(9000,12000,z)*smooth(.4,.65,n));mix(c,O.rock,smooth(.92,.66,ny))},
  bases:[air('a','مطار ماركا (عمّان المدني)','OJAM',0,0,80,3275,65,['06','24']),
    air('b','مطار الملكة علياء الدولي','OJAI',-300,5600,72,3660,81,['08','26'],{par:-430,civil:2}),
    air('c','مطار الملك حسين · العقبة','OJAQ',-4300,15500,14,3003,19,['01','19'],{civil:1}),
    air('d','قاعدة موفق السلطي · الأزرق','OJMS',9000,1900,45,2990,131,['13','31']),
    air('e','قاعدة الملك حسين الجوية · المفرق','OJMF',4600,-5600,66,2990,130,['13','31'])]};
/* runway-aligned coordinates: local -z is the take-off direction */
export const toLocal=(b,p)=>{const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.hdg||0),s=Math.sin(b.hdg||0);return{x:dx*c+dz*s,z:-dx*s+dz*c}};
export const toWorld=(b,x,z,y=0)=>{const c=Math.cos(b.hdg||0),s=Math.sin(b.hdg||0);return V(b.x+x*c-z*s,y,b.z+x*s+z*c)};
export const halfLen=b=>(b.len||2340)/2;

/* hydraulic erosion: over a million water drops were run down each map; img/e_<map>.png holds what they carved away or dropped (red, signed square root, 160 m full scale) and how much water passed (green). 1024² cells of 30 m. */
const ERO={n:1024,cell:30,data:{},done:{},center:k=>k==='jordan'?[1500,5500]:[0,-1000]};
export const eroU={tEro:{value:new THREE.DataTexture(new Uint8Array([128,0,0,255]),1,1)},eroC:{value:new THREE.Vector2()}};eroU.tEro.value.needsUpdate=true;
let ero=null,ex0=0,ez0=0;const eroH=new Float32Array(256);for(let i=0;i<256;i++){const q=(i-128)/127;eroH[i]=Math.sign(q)*q*q*160}
export async function loadErosion(key){
  if(!ERO.data[key])ERO.data[key]=(async()=>{const img=new Image();img.src='img/e_'+key+'.png';await img.decode();const c=document.createElement('canvas');c.width=c.height=ERO.n;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    const px=g.getImageData(0,0,ERO.n,ERO.n).data,h=new Uint8Array(ERO.n*ERO.n);for(let i=0;i<h.length;i++)h[i]=px[i*4];
    const t=new THREE.DataTexture(new Uint8Array(px.buffer),ERO.n,ERO.n);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return ERO.done[key]={h,t}})().catch(()=>{delete ERO.data[key];return null});
  return ERO.data[key]}
function eroded(x,z){const u=(x-ex0)/ERO.cell,v=(z-ez0)/ERO.cell;if(u<0||v<0||u>=ERO.n-1||v>=ERO.n-1)return 0;const i=u|0,j=v|0,a=u-i,b=v-j,k=j*ERO.n+i,e=ero.h;
  return(eroH[e[k]]*(1-a)+eroH[e[k+1]]*a)*(1-b)+(eroH[e[k+ERO.n]]*(1-a)+eroH[e[k+ERO.n+1]]*a)*b}
function rawHeight(x,z){
  let h=map.h(x,z);if(ero){const k=map.flat?map.flat(x,z):1;if(k>0)h+=eroded(x,z)*k}
  for(const b of map.bases){
    const L=b.carrier?null:toLocal(b,{x,z}),dx=L?Math.abs(L.x):0,dz=L?Math.abs(L.z):0;
    if(b.carrier){const d=Math.hypot(x-b.x,z-b.z);if(d<3200)h=lerp(h,-60,smooth(3200,1300,d));continue}
    // climb-out corridor ahead of the runway (towards -z)
    const ahead=b.len?Math.abs(L.z):-L.z; /* real fields: both ends */if(ahead>0&&ahead<7000&&dx<1100){const cap=b.y+Math.max(0,ahead-1300)*.05;if(h>cap)h=lerp(h,cap,smooth(1100,400,dx)*smooth(7000,5000,ahead))}
    const d=Math.max(dx-(b.par?580:380),dz-(halfLen(b)+200));if(d<800)h=lerp(h,b.y,smooth(800,0,d));
  }
  return h}
export const height=(x,z)=>Math.max(rawHeight(x,z),-60);
/* solid surface: terrain, sea, or a carrier deck */
export function groundAt(x,z){
  for(const b of map.bases)if(b.carrier&&Math.abs(x-b.x)<40&&Math.abs(z-b.z)<172)return DECK;
  let h=Math.max(height(x,z),0);
  if(map.city){const l=hash.get(Math.floor(x/200)+','+Math.floor(z/200));if(l)for(const b of l)if(Math.abs(x-b.x)<b.hw&&Math.abs(z-b.z)<b.hd&&b.top>h)h=b.top}
  return h}
/* ── skyscrapers: instanced boxes, windows drawn in the shader, simple box collision ── */
const hash=new Map();export const night={value:.4};
function solid(x,z,hw,hd,top){const b={x,z,hw,hd,top};for(let i=Math.floor((x-hw)/200);i<=Math.floor((x+hw)/200);i++)for(let j=Math.floor((z-hd)/200);j<=Math.floor((z+hd)/200);j++){const k=i+','+j;if(!hash.has(k))hash.set(k,[]);hash.get(k).push(b)}}
export let streets=null;
/* close the streets to ordinary traffic while a motorcade is out */
export const closeStreets=v=>{for(const g of baseGroup.children)if(g.userData.closed)g.userData.closed(v)};
function city(){
  /* one ground texture per tile kind, drawn with north up: 256 px = 110 m */
  const W=256,c=W/2,rw=27,ink='#2b2d31',yel='#d9c25a';
  const roadTex=(type)=>paint(W,W,g=>{
    const lot=type==='park'?'#3c5a2a':type==='low'?'#66704e':type==='plaza'?'#a59f92':'#77787a';asphalt(g,W,W,lot);
    if(type==='park'){g.strokeStyle='#b8a888';g.lineWidth=9;g.beginPath();g.moveTo(0,c);g.bezierCurveTo(80,40,170,220,W,c);g.moveTo(c,0);g.lineTo(c,W);g.stroke();g.fillStyle='#2f6a86';g.beginPath();g.ellipse(180,70,42,26,.4,0,7);g.fill();return}
    if(type==='plaza'){g.strokeStyle='rgba(70,60,50,.5)';g.lineWidth=2;for(let r=16;r<180;r+=16){g.beginPath();g.arc(c,c,r,0,7);g.stroke()}return}
    if(LOTS.includes(type)){g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;g.strokeRect(6,6,W-12,W-12);return}
    const arms={straight:[0,2],curve:[0,1],tee:[0,1,2],cross:[0,1,2,3],end:[0]}[type];
    const way=(w,col,dash)=>{g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash||[]);g.lineCap='butt';
      if(type==='curve'){g.beginPath();g.moveTo(c,0);g.quadraticCurveTo(c,c,W,c);g.stroke()}
      else for(const a of arms){g.beginPath();g.moveTo(c,c);g.lineTo(c+[0,c,0,-c][a],c+[-c,0,c,0][a]);g.stroke()}
      if(!dash&&type!=='curve'){g.fillStyle=col;const r=type==='end'?w*.8:w/2;g.beginPath();type==='end'?g.arc(c,c,r,0,7):g.rect(c-r,c-r,w,w);g.fill()}};
    way(rw*2+14,'#a2a19b');way(rw*2,ink);way(2.5,yel,[14,10]);
    if(type==='cross'||type==='tee'){g.setLineDash([]);g.fillStyle=ink;g.fillRect(c-rw,c-rw,rw*2,rw*2);g.fillStyle='#d8d8d2';for(const a of arms)for(let q=-rw+4;q<rw-2;q+=9){if(a%2)g.fillRect(c+(a===1?rw+2:-rw-12),c+q,10,5);else g.fillRect(c+q,c+(a===2?rw+2:-rw-12),5,10)}}});
  /* tile coordinates: `far` keeps the motorcade round midtown, `turn` is how close to a crossing it starts to swing */
  streets={TL:CTL,half:16,y:map.city.y,px:cityX,pz:cityZ,mask:cityMask,start:[7,57],turn:24,far:(i,j)=>Math.max(Math.abs(i-11)*1.6,Math.abs(j-53)*.95)};
  return buildIsland({solid,night,sunC:sss.sunC,sunD:{value:sunDir},mirror,TREES,roadTex})}
export function spawnPoint(b){return b.carrier?V(b.x-7,DECK+3.2,b.z+55):toWorld(b,0,halfLen(b)-220,b.y+3.34)}

/* ── terrain chunks + vegetation ── */
const makeTerrMat=cu=>{const terrMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0,envMapIntensity:.55});
terrMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,ground,eroU,cu);s.uniforms.tRock={value:rock.map};s.uniforms.tRockN={value:rock.normal};s.uniforms.hole=terrainHole;
  s.vertexShader=clipVert.head+s.vertexShader.replace('#include <color_vertex>',clipVert.color).replace('#include <beginnormal_vertex>',clipVert.normal).replace('#include <begin_vertex>',clipVert.pos);
  s.fragmentShader='varying vec3 wP,wN;uniform sampler2D tEro,tBed;uniform vec2 eroC;uniform sampler2D tRock,tRockN,tPhoto,tForest;uniform int pMode;uniform vec4 hole;uniform sampler2D tFlat,tFlat2,tCliff;uniform vec4 photoK,turf;uniform float bedK;\nvec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}\n'+
   s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(wP.x>hole.x&&wP.z>hole.y&&wP.x<hole.z&&wP.z<hole.w)discard;
   vec3 gN=normalize(cross(dFdx(wP),dFdy(wP)));vec3 sN=abs(gN.y)<.6?gN:normalize(wN);
   vec3 bw=pow(abs(sN),vec3(4.));bw/=bw.x+bw.y+bw.z;
   vec3 d0=tri(tRock,wP/1700.,bw),d1=tri(tRock,wP/220.,bw),d2=tri(tRock,wP/27.,bw);vec3 rockK=d1*d2*mix(vec3(1.),d0*1.7,.6)*3.5;
   float flat_=smoothstep(.86,.97,sN.y),camD=length(vViewPosition);
   if(pMode==1){ // photographed grass where the ground is green
     float green=smoothstep(.0,.03,diffuseColor.g-diffuseColor.r*.92)*flat_;
     vec3 near_=texture2D(tPhoto,wP.xz/11.).rgb,mid=texture2D(tPhoto,wP.xz/97.).rgb;
     vec3 det=mix(vec3(1.),near_/vec3(.075,.17,.012),1./(1.+camD/120.))*mix(vec3(1.),mid/vec3(.075,.17,.012),.55);
     diffuseColor.rgb*=mix(rockK,clamp(det,.35,1.9)*mix(vec3(1.),rockK,.35),green);
     float wood=green*smoothstep(.2,.34,d0.r*1.7)*smoothstep(60.,500.,camD);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(tForest,wP.xz/520.).rgb*.75,wood*.8);}
   else if(pMode==2){ // photographed desert shore
     vec3 a=texture2D(tPhoto,wP.xz/310.).rgb,b=texture2D(tPhoto,wP.xz/37.).rgb;
     float lum=dot(b,vec3(.3,.6,.1));
     diffuseColor.rgb*=mix(rockK,clamp(a/vec3(.55,.3,.12),.45,1.6)*mix(1.,clamp(lum/.33,.6,1.4),1./(1.+camD/300.)),flat_*.9);}
   else if(pMode==3){ // aerial photo of snowbound farmland
     vec3 a=texture2D(tPhoto,wP.xz/2300.).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb*rockK,a*1.05*mix(1.,d2.g*1.9,.25),flat_*smoothstep(.55,.8,diffuseColor.b));}
   else diffuseColor.rgb*=rockK;
   { /* texture splatting: four photographed layers (ground, second ground, cliff, stream bed), weighted by slope, noise and the
        water that ran over the spot, then blended by height so the taller layer shows through at the seam */
     vec3 vc=vColor.rgb;int kind=int(photoK.x+.5);
     float m=kind==1?smoothstep(.0,.03,vc.g-vc.r*.92):kind==3?smoothstep(.5,.72,vc.b):1.;
     vec2 er=texture2D(tEro,(wP.xz-eroC)/30720.+.5+.5/1024.).rg;float water=er.g,cut=(er.r-.502)*2.;
     float grain=clamp(dot(d2,vec3(.33))*dot(d1,vec3(.33))*3.6,.7,1.35),sc=photoK.w;
     vec3 L0=texture2D(tFlat,wP.xz/sc).rgb,L1=texture2D(tFlat2,mat2(.8,.6,-.6,.8)*wP.xz/(sc*.43)).rgb,
       L2=tri(tCliff,wP/340.,bw)*mix(1.,grain,.6)*1.15,L3=texture2D(tBed,mat2(.6,-.8,.8,.6)*wP.xz/420.).rgb;
     float cliff=1.-smoothstep(.72,.93,sN.y),bed=smoothstep(.6,.8,water+(d1.r-.3)*.25)*smoothstep(.8,.95,sN.y)*bedK;
     vec4 w=vec4(1.,smoothstep(.12,.3,d0.g*d1.r*1.6)*.9,cliff*2.,bed*1.7);
     vec4 hgt=vec4(dot(L0,vec3(.4)),dot(L1,vec3(.4)),dot(L2,vec3(.6)),dot(L3,vec3(.3)))+w-9.*(1.-step(.001,w));
     float top=max(max(hgt.x,hgt.y),max(hgt.z,hgt.w))-.32;vec4 b=max(hgt-top,0.)*step(.001,w);b/=b.x+b.y+b.z+b.w;
     vec3 ph=L0*b.x+L1*b.y+L2*b.z+L3*b.w;ph*=mix(1.,grain,1./(1.+camD/260.));
     diffuseColor.rgb=mix(diffuseColor.rgb,ph,mix(max(m,bed)*photoK.y,photoK.z,b.z));
     /* past the last tufts the hills keep the colour and mottling of a meadow */
     if(turf.w>0.){float md=dot(d0,vec3(.33))*dot(d1,vec3(.33));vec3 tf=turf.rgb*(.45+md*2.2)*mix(vec3(1.),vec3(1.5,1.1,.75),smoothstep(.18,.36,d0.g*d1.r));diffuseColor.rgb=mix(diffuseColor.rgb,tf,turf.w*smoothstep(-.012,.012,vc.g-vc.r*.8)*step(vc.b,vc.g*.78)*smoothstep(7.,12.,wP.y)*flat_*(1.-bed)*smoothstep(60.,420.,camD));}
     /* gullies hold damp, darker ground; ridges are bleached */
     diffuseColor.rgb*=1.-.3*smoothstep(.45,.85,water)*(1.-flat_*.6)+clamp(cut,-.35,.35)*.45;}`)
   .replace('#include <normal_fragment_maps>',`
   vec3 n1=tri(tRockN,wP/220.,bw)*2.-1.,n2=tri(tRockN,wP/27.,bw)*2.-1.,n3=tri(tRockN,wP/6.,bw)*2.-1.;
   vec3 bump=vec3(n1.x+n2.x*.6+n3.x*.25,0.,-(n1.y+n2.y*.6+n3.y*.25));
   normal=normalize(normal+(viewMatrix*vec4(bump*.8,0.)).xyz);`)};return terrMat};
export const clip=makeClipmap(makeTerrMat,(x,z)=>height(x,z),(h,ny,n,c,x,z)=>map.color(h,ny,n,c,x,z));

function merge(list){const pos=[],nor=[],colr=[];for(const[g0,c]of list){const g=g0.index?g0.toNonIndexed():g0;pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)colr.push(c,c,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));return g}
const lumpy=(r,d,sx,sy,sz)=>{const g=new THREE.IcosahedronGeometry(r,d),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.72+vnoise(x*1.3+y*.7,z*1.3+y)*.6;p.setXYZ(i,x*k*sx,y*k*sy,z*k*sz)}g.computeVertexNormals();return g};
const TREES={
  pine:merge([0,1,2,3,4].map(i=>[new THREE.ConeGeometry(3.6-i*.6,3.2,9,1,true).translate(0,3.6+i*1.9,0),.75+i*.1]).concat([[new THREE.CylinderGeometry(.3,.45,4,5).translate(0,1.6,0),.45]])),
  round:merge([[lumpy(3,0,1,.85,1).translate(0,6.8,0),1.05],[lumpy(2.2,0,1,.8,1).translate(2,5.6,.8),.85],[lumpy(2.1,0,1,.8,1).translate(-1.8,6,-1),.95],[new THREE.CylinderGeometry(.3,.55,5,5).translate(0,2,0),.45]]),
  palm:merge([...Array(8)].map((_,i)=>[new THREE.ConeGeometry(.9,5.4,4).scale(1,1,.25).rotateZ(-1.75).translate(2.5,8.8,0).rotateY(i*.785),.9+(i%2)*.2]).concat([[new THREE.CylinderGeometry(.22,.4,9.4,5).translate(0,4.3,0),.5]])),
  acacia:merge([[lumpy(3.8,1,1.15,.32,1.15).translate(0,5.4,0),1],[new THREE.CylinderGeometry(.22,.4,5,5).translate(0,2.2,0),.45]])};
const SPECIES={jordan:['acacia'],deadsea:['acacia'],snow:['pine'],islands:['oak','oak','pine'],rum:['acacia'],peaks:['pine'],tropic:['palm','palm','oak'],city:['oak']};
const FAR={oak:'round',pine:'pine',palm:'palm',acacia:'acacia'};
const treeMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,envMapIntensity:.5});

treeMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{sunV:sss.sunV,sunC:sss.sunC},near);
  s.vertexShader='uniform vec2 heroC;uniform float heroR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;if(distance(ip.xz,heroC)<heroR)transformed*=0.;');
  s.fragmentShader='uniform vec3 sunV,sunC;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {vec3 Vd=normalize(vViewPosition);float thru=pow(max(dot(-Vd,sunV),0.),4.),wrap=max(0.,.45-dot(normal,sunV))*.25;
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.15,1.25,.55)*sunC*(thru*1.5+wrap);}`)};
const CH=2400,chunks=new Map(),queue=[];
function drop(c){if(!c.mesh)return;scene.remove(c.mesh);c.mesh.traverse(o=>o.isInstancedMesh&&o.dispose())}
/* the ground itself is the clipmap; these squares only carry trees */
function makeChunk(cx,cz,trees){
  const m=new THREE.Group();m.position.set(cx*CH,0,cz*CH);
  const T=map.tree;
  if(trees&&T.n){const max=Math.round(T.n*trees),mix=SPECIES[map.key],ims={},list=[],M=new THREE.Matrix4(),q=new THREE.Quaternion(),s=V(),p=V(),tc=new THREE.Color();let k=0;
    for(let i=0;i<max*4&&k<max;i++){const x=hash2(cx*911+i,cz*357)*CH,z=hash2(cx*131,cz*719+i)*CH,wx=cx*CH+x,wz=cz*CH+z;
      if(fbm(wx/260,wz/260,2)<.49)continue;const h=height(wx,wz);if(h<T.min||h>T.max||Math.abs(height(wx+9,wz)-h)>6)continue;
      if(map.city&&wx>-1700&&wx<8500&&wz>-9000&&wz<2500)continue;
      if(map.bases.some(b=>{if(b.carrier)return false;const L=toLocal(b,{x:wx,z:wz});return Math.abs(L.x)<(b.par?520:330)&&Math.abs(L.z)<halfLen(b)+350}))continue;
      const sp=mix[(hash2(i*13,cx*7+cz)*mix.length)|0],far=FAR[sp],sc=.7+hash2(i,cx+cz)*.75,rot=i*2.4;
      let im=ims[far];if(!im){im=ims[far]=new THREE.InstancedMesh(TREES[far],treeMat,max);im.count=0;m.add(im)}
      M.compose(p.set(x,h-.4,z),q.setFromAxisAngle(V(0,1,0),rot),s.set(sc,sc,sc));im.setMatrixAt(im.count,M);
      const v=.8+hash2(cz+i,cx)*.45;im.setColorAt(im.count,tc.set(T.c).multiplyScalar(v));im.count++;
      list.push({x:wx,y:h-.25,z:wz,s:sc,rot,sp,n:i,tint:tc.setRGB(v*(.9+hash2(i,7)*.25),v,v*.85).getHex()});k++}
    for(const im of Object.values(ims))im.computeBoundingSphere();m.userData.trees=list}
  return m}
let lastCell='',treeAt=null,treeDirty=true;
export function updateTerrain(p,budget,Q){
  for(const g of baseGroup.children)if(g.userData.fine){const v=Math.hypot(p.x-g.position.x,p.z-g.position.z)<4200;if(g.userData.near!==v){g.userData.near=v;for(const o of g.userData.fine)o.visible=v}}
  if(map.city)for(const g of baseGroup.children)if(g.userData.quality)g.userData.quality(Q.trees);
  raiseTown();
  clip.update(p,clip.ready?budget:budget*2,Q.levels);
  const pcx=Math.floor(p.x/CH),pcz=Math.floor(p.z/CH),cell=pcx+','+pcz,R=3;
  if(cell!==lastCell){lastCell=cell;queue.length=0;const want=new Set();
    for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){const d=Math.hypot(dx,dz),trees=d<1.6?Q.trees:d<2.9?Q.trees*.4:0;if(!trees)continue;
      const cx=pcx+dx,cz=pcz+dz,key=cx+','+cz;want.add(key);
      const c=chunks.get(key);if(!c||c.trees!==trees)queue.push({cx,cz,key,trees,d})}
    queue.sort((a,b)=>a.d-b.d);
    for(const[k,c]of chunks)if(!want.has(k)){drop(c);chunks.delete(k)}}
  const t0=performance.now();
  while(queue.length&&performance.now()-t0<budget){const q=queue.shift(),old=chunks.get(q.key);if(old)drop(old);
    treeDirty=true;const mesh=makeChunk(q.cx,q.cz,q.trees);scene.add(mesh);chunks.set(q.key,{mesh,trees:q.trees})}
}
export function updateTrees(p,Q){
  if(!treeDirty&&treeAt&&Math.hypot(p.x-treeAt.x,p.z-treeAt.z)<45)return;
  treeDirty=false;treeAt={x:p.x,z:p.z};
  const list=[],cx=Math.floor(p.x/CH),cz=Math.floor(p.z/CH);
  for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){const c=chunks.get((cx+i)+','+(cz+k));if(c?.mesh?.userData.trees)for(const t of c.mesh.userData.trees)list.push(t)}
  for(const g of baseGroup.children)if(g.userData.trees&&Math.hypot(p.x-g.position.x,p.z-g.position.z)<2600)for(const t of g.userData.trees)list.push(t);
  placeNearTrees(p,list,Q.hero)}
export const allTrees=()=>[...chunks.values()].flatMap(c=>c.mesh?.userData.trees||[]);
export function resetTerrain(){clip.reset();treeDirty=true;for(const c of chunks.values())drop(c);chunks.clear();lastCell=''}

/* ── ocean ── */
export const seaU={t:{value:0},amp:{value:1},wake:{value:new THREE.Vector4(0,0,0,-1)},wakeK:{value:0}};
const seaMat=new THREE.MeshStandardMaterial({color:0x06283a,roughness:.12,metalness:.02,envMapIntensity:1.15,normalMap:photo('water',false)});
seaMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{wake:seaU.wake,wakeK:seaU.wakeK,shore:shoreU,tm:seaU.t,amp:seaU.amp,sunV:sss.sunV,sunC:sss.sunC,foamT:{value:rock.map}},wind.u);
  s.vertexShader=`uniform float tm,amp;uniform vec2 wDir;varying vec2 wXZ;varying vec3 wN;varying float crest;
  vec3 wsum,nsum;float hsum;
  void wave(vec2 p,float ang,float L,float A,float dist){
    float c=cos(ang),sn=sin(ang);vec2 d=vec2(wDir.x*c-wDir.y*sn,wDir.x*sn+wDir.y*c);
    float k=6.2832/L,ph=k*dot(d,p)-sqrt(9.8*k)*tm,a=A*amp*(1.-smoothstep(L*14.,L*34.,dist));
    wsum+=vec3(d.x*a*.75*cos(ph),a*sin(ph),d.y*a*.75*cos(ph));nsum.xz-=d*k*a*cos(ph);nsum.y-=.75*k*a*sin(ph);hsum+=a*sin(ph);}
  `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vec2 p0=(modelMatrix*vec4(position,1.)).xz;float dist=distance(p0,cameraPosition.xz);
  wsum=vec3(0.);nsum=vec3(0.,1.,0.);hsum=0.;
  wave(p0,0.,128.,1.15,dist);wave(p0,.55,79.,.7,dist);wave(p0,-.7,47.,.42,dist);wave(p0,1.25,29.,.22,dist);wave(p0,-1.5,19.,.13,dist);wave(p0,.2,13.,.08,dist);
  transformed+=wsum;wXZ=p0;wN=normalize(nsum);crest=hsum/max(amp*2.3,.1);`);
  s.fragmentShader=`varying vec2 wXZ;varying vec3 wN;varying float crest;uniform float tm,shore,wakeK;uniform vec4 wake;uniform vec3 sunV,sunC;uniform sampler2D foamT;uniform vec2 wDir;float foam;
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {float n=texture2D(foamT,wXZ/23.-wDir*tm*.05).r,n2=texture2D(foamT,wXZ/7.+wDir*tm*.03).r;
   foam=smoothstep(.34,.72,crest+(n-.5)*.9)*smoothstep(.16,.5,n2)*(1./(1.+length(vViewPosition)/1800.));
   if(shore>.5){float sd=(-900.+350.*sin(wXZ.y/900.)+500.*sin(wXZ.y/2300.))-wXZ.x;
     diffuseColor.rgb=mix(vec3(.03,.34,.22),diffuseColor.rgb,smoothstep(40.,750.,sd+(n-.5)*260.));
     foam+=smoothstep(55.,8.,sd-18.*sin(tm*.9+wXZ.y/45.)+(n2-.5)*40.);}
   if(wakeK>0.){vec2 rel=wXZ-wake.xy;float back=-dot(rel,wake.zw),side=dot(rel,vec2(-wake.w,wake.z)),len=length(rel);
     float arms=smoothstep(7.,0.,abs(abs(side)-(6.+back*.2)+(n2-.5)*12.))*step(0.,back)*exp(-back/170.);
     float churn=smoothstep(10.+back*.07,0.,abs(side))*step(-6.,back)*exp(-back/110.)*smoothstep(.2,.6,n2+n*.4);
     float rings=smoothstep(.55,1.,sin(len*.55-tm*14.))*smoothstep(55.,8.,len);
     foam+=wakeK*(arms+churn*1.3+rings*.55);}
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.8,.82),clamp(foam,0.,1.)*.9);}`)
  .replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+.98*(1.-clamp(foam,0.,1.)*.17);')
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.85,clamp(foam,0.,1.));')
  .replace('#include <normal_fragment_maps>',`
  vec3 a=texture2D(normalMap,wXZ/61.-wDir*tm*.075).xyz*2.-1.;
  vec3 b=texture2D(normalMap,wXZ/23.-vec2(wDir.y,wDir.x)*tm*.11).xyz*2.-1.;
  vec3 c=texture2D(normalMap,wXZ/700.-wDir*tm*.006).xyz*2.-1.;
  float fd=1./(1.+length(vViewPosition)/2400.);
  vec2 s=(a.xy*.32+b.xy*.2*fd+c.xy*.3)*fd;
  vec3 nw=normalize(wN+vec3(s.x,0.,s.y));
  normal=normalize((viewMatrix*vec4(nw,0.)).xyz);`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance+=vec3(.012,.17,.14)*sunC*clamp(crest*.8+.3,0.,1.)*(.05+.9*pow(max(dot(-normalize(vViewPosition),sunV),0.),3.));`)};
/* dense under the camera, stretching to the horizon */
function seaGeo(n){const pos=new Float32Array((n+1)*(n+1)*3),idx=[],f=u=>u*640+u*u*u*u*u*55000;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const k=(j*(n+1)+i)*3;pos[k]=f(i/n*2-1);pos[k+2]=f(j/n*2-1)}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,a+1,b,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(pos.length).map((_,i)=>i%3===1?1:0),3));
  const uv=new Float32Array((n+1)*(n+1)*2);g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);return g}
export const sea=new THREE.Mesh(seaGeo(240),seaMat);sea.receiveShadow=true;sea.frustumCulled=false;scene.add(sea);

/* ── airbase + carrier ── */
const concrete=(()=>{const t=makePBR(512,(u,v,x,y)=>{const a=fbm(u*8,v*8,5,8),g=fbm(u*128,v*128,2,128),line=x%128<2||y%128<2;const k=(95+a*50+g*30-15)*(line?.7:1);return{c:[k,k,k*.97],h:(line?-1:0)+g,r:.85,m:0}},1.4);for(const m of[t.map,t.normal,t.orm])m.repeat.set(8,8);return t})();
function paint(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t}
function asphalt(g,w,h,base){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<w*h/90;i++){const k=Math.random();g.fillStyle=k>.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.09)';g.fillRect(Math.random()*w,Math.random()*h,2+k*2,2+k*3)}}
const mat=(c,r=.7,m=.1)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const rwCache=new Map(),runwayTex=(lo='36',hi='18')=>{const key=lo+hi;if(!rwCache.has(key))rwCache.set(key,paint(512,4096,(g,w,h)=>{asphalt(g,w,h,'#3a3c3f');const m=w/64,W='#e6e6df';
  // rubber laid down by thousands of landings, both ends
  for(const e of[0,1])for(let i=0;i<420;i++){const y=260+Math.pow(Math.random(),1.3)*620,l=30+Math.random()*120,x=w/2+(Math.random()<.5?-1:1)*(6+Math.random()*34)*(Math.random()<.8?1:2);g.fillStyle=`rgba(8,8,9,${.04+Math.random()*.1})`;g.fillRect(x,e?h-y-l:y,2+Math.random()*6,l)}
  g.fillStyle=W;g.fillRect(m*2,0,m*.9,h);g.fillRect(w-m*2.9,0,m*.9,h);for(let y=330;y<h-330;y+=86)g.fillRect(w/2-m*.45,y,m*.9,52);
  for(const e of[0,1]){g.save();if(!e){g.translate(w,h);g.rotate(Math.PI)}// drawn for the near end, turned for the far one
    g.translate(0,h);for(let i=0;i<12;i++){const x=(i<6?5+i*4:33+(i-6)*4)*m;g.fillRect(x,-70,m*2.1,52)}g.fillRect(m*3,-14,w-m*6,4);g.font=`900 ${m*11}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(e?lo:hi,w/2,-95);
    for(const s of[-1,1]){g.fillRect(w/2+s*m*13-m*3,-560,m*6,78);for(const[y,n]of[[-300,3],[-430,2],[-700,2],[-830,1]])for(let k=0;k<n;k++)g.fillRect(w/2+s*m*(9+k*3.2)-m*.9,y,m*1.8,40)}g.restore()}}));return rwCache.get(key)};
const lampW=new THREE.MeshBasicMaterial({color:new THREE.Color(6,5,3)}),lampR=new THREE.MeshBasicMaterial({color:new THREE.Color(7,.5,.3)}),lampG=new THREE.MeshBasicMaterial({color:new THREE.Color(.5,7,2)});
let baseGroup=new THREE.Group();const spinners=[];
const EARTH={rum:'#a8653a',deadsea:'#a58a63',jordan:'#a88a5e',snow:'#d9e0e8',peaks:'#5d6a3a',tropic:'#4b6a2c'};
function airbase(b){const T={jordan:'acacia',deadsea:'acacia',rum:'acacia',snow:'pine',peaks:'pine',tropic:'palm'}[map.key]||'round';
  return buildAirport(b,{mirror,concrete,std,spinners,socks,buildJet,buildTransport,half:halfLen(b),runway:mirror(new THREE.MeshStandardMaterial({map:runwayTex(...(b.nums||['36','18'])),roughness:.88,polygonOffset:true,polygonOffsetFactor:-6}),.7,true),TREES,treeMat,wind,kind:T,leaf:{acacia:0x4a5226,pine:0x24401f,palm:0x3a6a22,round:0x34581f}[T],earth:EARTH[map.key]||'#5c6b35',flag:(g,w,h)=>LIVERIES.jo.flag(g,w,h),
    sock(G,x,y,z){const o=new THREE.Mesh(new THREE.CylinderGeometry(.35,.95,4.6,12,4,true).rotateZ(-Math.PI/2).translate(2.3,0,0),new THREE.MeshStandardMaterial({color:0xff6a1a,roughness:.8,side:THREE.DoubleSide}));o.position.set(x,y,z);o.castShadow=true;G.add(o);socks.push(o)}})}

function carrier(b){const G=buildCarrier({D:DECK,mirror,spinners,buildJet});G.position.set(b.x,0,b.z);return G}

for(const[k,v]of Object.entries(MAPS))v.key=k;
/* per map: flat photo, second photo, cliff photo, kind (1 green ground, 2 all ground, 3 snow), strengths, metres per photo */
const LOOK={islands:['g_wood','g_field','k_grey',1,.95,.75,1300,'g_sand'],tropic:['g_hills','g_wood','k_grey',1,.93,.7,1600,'g_sand'],peaks:['g_wood','g_field','k_grey',1,.9,.9,1200,'k_grey'],
  city:['g_field','g_city','k_grey',2,.65,.5,1500,'g_field'],rum:['g_dunes','g_sand','k_red',2,.85,.9,2400,'g_salt'],deadsea:['g_sand','g_salt','k_brown',2,.66,.85,2200,'g_salt'],
  jordan:['g_sand','g_dunes','k_brown',2,.78,.75,2600,'g_salt'],snow:['g_snow','g_snow','k_grey',3,.6,.7,900,'k_grey']};
const looks={};
const TURF={islands:[.125,.165,.045,.6],tropic:[.075,.17,.03,.6],peaks:[.105,.14,.05,.55]};
export function setMap(key){ground.turf.value.set(...TURF[key]||[0,0,0,0]);
  {const L=LOOK[key]||LOOK.islands,t=n=>looks[n]||(looks[n]=photo(n));ground.tFlat.value=t(L[0]);ground.tFlat2.value=t(L[1]);ground.tCliff.value=t(L[2]);ground.photoK.value.set(L[3],L[4],L[5],L[6]);ground.tBed.value=t(L[7]);ground.bedK.value=key==='city'?0:key==='snow'?.5:1}
  map=MAPS[key];resetTerrain();ero=null;
  {const[cx,cz]=ERO.center(key),use=e=>{ero=e;ex0=cx-512*ERO.cell;ez0=cz-512*ERO.cell;eroU.tEro.value=e.t;eroU.eroC.value.set(cx,cz)};if(ERO.done[key])use(ERO.done[key]);else loadErosion(key).then(e=>{if(e&&map===MAPS[key]){use(e);resetTerrain()}})}
  seaMat.color.set(map.sea);shoreU.value=map.shore?1:0;
  {const m={jordan:2,islands:1,tropic:1,city:1,rum:2,deadsea:2,snow:3,peaks:0}[key]||0;ground.pMode.value=m;ground.tPhoto.value=m===2?PHOTOS.sand:m===3?PHOTOS.snow:PHOTOS.grass}
  townKey='';scene.remove(baseGroup);
  if(!built.has(key)){const g=new THREE.Group(),from=spinners.length;for(const b of map.bases){const A=b.carrier?carrier(b):airbase(b);g.add(A);if(A.userData.world)g.add(A.userData.world)}if(map.city){hash.clear();g.add(city())}built.set(key,g)}
  baseGroup=built.get(key);scene.add(baseGroup)}
const built=new Map();
const socks=[];
/* houses need the finished ground, so they go up once the erosion data and the terrain are in */
const towns=new Map();let townKey='';
const TOWN={jordan:{a:[1150,[1,1,-1]],b:[70,[1]],c:[420,[1]],d:[110,[-1]],e:[260,[-1]]},islands:{a:[150,[1]],b:[60,[-1]]},tropic:{a:[120,[1]],b:[50,[-1]]},peaks:{a:[90,[1]],b:[40,[1]]},rum:{a:[110,[-1]],b:[60,[1]]},deadsea:{a:[170,[1]],b:[80,[-1]]},snow:{a:[120,[1]],b:[60,[1]]}};
const TONES={jordan:['#d9cfb8','#cdbf9f','#e2d9c6','#c8b795','#d6c6a4','#bfae8c'],rum:['#c99f74','#d1ad85','#b98c62'],tropic:['#eef0ea','#f0d9b0','#cfe3e6','#efc9b6'],islands:['#eee9dc','#e6d3b0','#e9c9a6','#dcdad2'],peaks:['#b9a58a','#9d7f60','#cfc4b2'],snow:['#a98f74','#c9c4ba','#8f6f55']};
function raiseTown(){if(townKey===map.key||!TOWN[map.key]||!clip.ready||(ERO.data[map.key]&&!ero))return;townKey=map.key;if(!towns.has(map.key)){const spots=[];let s=77;const r=()=>(s=(s*16807)%2147483647)/2147483647;
    for(const b of map.bases){const T=TOWN[map.key][b.id];if(!T||b.carrier)continue;let left=T[0];const cx=T[0]>600?0:-300;
      for(let ring=0;ring<3000&&left>0;ring++){const side=T[1][ring%T[1].length],x=side*((b.par&&side<0?700:460)+Math.pow(r(),1.25)*(T[0]>600?r()<.2?1700:760:420)),z=cx+(r()-.5)*(T[0]>600?2300:760),gx=Math.round(x/27)*27,gz=Math.round(z/25)*25;
        if(Math.round(gx/27)%5===0||Math.round(gz/25)%4===0)continue; // streets
        const p=toWorld(b,gx,gz),k=Math.round(p.x)+'_'+Math.round(p.z);if(spots.some(q=>q.k===k))continue;const y=height(p.x,p.z);if(y<4||Math.abs(height(p.x+12,p.z)-y)>5||Math.abs(height(p.x,p.z+12)-y)>5)continue;
        const near=1-Math.min(1,Math.abs(gx)/2200),fl=1+Math.floor(r()*(T[0]>300?4.4*near+1:2.2));spots.push({k,x:p.x,y:y-.6,z:p.z,r:-(b.hdg||0)+(r()<.12?.3:0),w:13+r()*8,d:12+r()*7,h:fl*3.2+1.4,v:(r()*3)|0,t:(r()*9)|0});left--}}
    blocks.set(map.key,spots);towns.set(map.key,buildTown(spots,TONES[map.key]||TONES.jordan))}
  baseGroup.add(towns.get(map.key))}
/* is there a building at this spot? used by the drivable vehicles */
const blocks=new Map();
export function blocked(x,z,r=2.4){
  for(const b of map.bases){if(b.carrier)continue;const p=toLocal(b,{x,z});if(Math.abs(p.x)>600||Math.abs(p.z)>1400)continue;const g=baseGroup.children.find(g=>g.userData.solid&&Math.abs(g.position.x-b.x)<1&&Math.abs(g.position.z-b.z)<1);
    if(g)for(const[X,Z,w,d,a]of g.userData.solid){const c=Math.cos(a||0),s=Math.sin(a||0),dx=p.x-X,dz=p.z-Z;if(Math.abs(dx*c-dz*s)<w/2+r&&Math.abs(dx*s+dz*c)<d/2+r)return true}}
  for(const h of blocks.get(map.key)||[]){const dx=x-h.x,dz=z-h.z;if(Math.abs(dx)<20&&Math.abs(dz)<20){const c=Math.cos(h.r),s=Math.sin(h.r);if(Math.abs(dx*c-dz*s)<h.w/2+r&&Math.abs(dx*s+dz*c)<h.d/2+r)return true}}
  return false}
/* airfield traffic, flags and trees; called every frame */
export const spin=t=>{for(const g of baseGroup.children)if(g.userData.tick)g.userData.tick(t);for(const g of baseGroup.children)if(g.userData.near&&g.userData.anim)for(const f of g.userData.anim)f(t);
  spinners.forEach(s=>s.rotation.y=t*.9);for(const s of socks){s.rotation.order='YZX';s.rotation.y=-Math.atan2(wind.dir.y,wind.dir.x)+Math.sin(t*3.1)*.09;s.rotation.z=-Math.max(.06,1.1-wind.speed/9)+Math.sin(t*5.3)*.05}};
