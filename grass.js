/* grass drawn entirely on the graphics card: a fixed set of tufts wraps around the player and reads the ground height, slope and colour
   from the same clipmap textures as the terrain, so it always sits on the ground and only grows where the ground is green. */
import {THREE,scene} from './core.js';
import {wind} from './wind.js';
const S=136,BIAS=S*10000;
/* blades of one tuft: bent strips that narrow to a point */
/* three rings: blades close by, tufts to half a kilometre, broad clumps to 1.7 km */
function tuft(blades,h,w,spread,seg){const pos=[],nor=[],tip=[],idx=[];let s=blades*7+3;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<5;i++)r();
  for(let b=0;b<blades;b++){const a=b/blades*Math.PI*2+r(),x=Math.cos(a*2.4)*spread*Math.sqrt(r()),z=Math.sin(a*2.4)*spread*Math.sqrt(r()),H=h*(.6+r()*.55),bend=H*(.18+r()*.4),dx=Math.cos(a),dz=Math.sin(a),B=pos.length/3;
    for(let i=0;i<=seg;i++){const t=i/seg,ww=w*(1-t*t)*.5,y=H*(t-.12*t*t),o=bend*t*t;
      for(const q of i===seg?[0]:[-1,1]){pos.push(x+dx*o-dz*ww*q,y,z+dz*o+dx*ww*q);nor.push(dx*.45,.9,dz*.45);tip.push(t)}}
    for(let i=0;i<seg;i++){const k=B+i*2;i===seg-1?idx.push(k,k+1,k+2):idx.push(k,k+1,k+2,k+2,k+1,k+3)}}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('tip',new THREE.Float32BufferAttribute(tip,1));g.setIndex(idx);return g}
/* further out, two crossed cards carry a picture of a whole strip of blades */
const strip=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647;g.fillStyle='#fff';
  for(let i=0;i<150;i++){const x=16+r()*480,edge=Math.min(1,Math.min(x,512-x)/90),h=(34+r()*88)*(.35+.65*edge),w=5+r()*7,b=(r()-.5)*42;g.globalAlpha=1;g.fillStyle=`rgb(${120+r()*135|0},255,255)`;g.beginPath();g.moveTo(x-w/2,128);g.quadraticCurveTo(x+b*.2-w*.3,128-h*.6,x+b,128-h);g.quadraticCurveTo(x+b*.2+w*.5,128-h*.6,x+w/2,128);g.fill()}
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t})();
function cards(w,h){const pos=[],nor=[],tip=[],uv=[],idx=[];for(const[dx,dz]of[[1,0],[.25,.97]]){const b=pos.length/3;for(const[u,v]of[[0,0],[1,0],[0,1],[1,1]]){pos.push((u-.5)*w*dx,v*h,(u-.5)*w*dz);nor.push(0,1,0);tip.push(v);uv.push(u,v)}idx.push(b,b+1,b+2,b+2,b+1,b+3)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('tip',new THREE.Float32BufferAttribute(tip,1));g.setAttribute('cu',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
const LOOK={ // root colour, tip colour, dry tip, how much is dry, height
  islands:[[.035,.06,.012],[.16,.22,.05],[.42,.34,.13],.42,1],tropic:[[.02,.06,.01],[.1,.24,.035],[.24,.3,.07],.18,1.15],peaks:[[.03,.05,.015],[.13,.18,.055],[.34,.3,.14],.35,.85]};
const U={ctr:{value:new THREE.Vector2()},pl:{value:new THREE.Vector3()},t:{value:0},wd:{value:new THREE.Vector2(1,0)},
  cr:{value:new THREE.Color()},ct:{value:new THREE.Color()},cd:{value:new THREE.Color()},dry:{value:.3},hk:{value:1},bases:{value:[0,1,2,3].map(()=>new THREE.Vector3(1e9,1e9,0))},band:{value:new THREE.Vector2(9,330)},sunV:{value:null},sunC:{value:null}};
function layer(n,R,geo,lv,hide){const far=hide>0,cs=8*2**lv,own={tH0:{value:null},tC0:{value:null},tH1:{value:null},tC1:{value:null}};
  const seed=new Float32Array(n*4);for(let i=0;i<n;i++){// low-discrepancy scatter: even cover without rows
    seed[i*4]=(i*.7548776662466927)%1;seed[i*4+1]=(i*.5698402909980532)%1;seed[i*4+2]=Math.random();seed[i*4+3]=Math.random()}
  geo.setAttribute('seed',new THREE.InstancedBufferAttribute(seed,4));geo.instanceCount=n;
  const m=new THREE.MeshStandardMaterial({roughness:.8,metalness:0,envMapIntensity:.6,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,own);
    s.uniforms.strip={value:strip};s.vertexShader=`${far?'attribute vec2 cu;varying vec2 vcu;':''}attribute float tip;attribute vec4 seed;uniform highp sampler2D tH0,tH1;uniform sampler2D tC0,tC1;uniform vec2 ctr,wd,band;uniform vec3 pl;uniform float t,dry,hk;uniform vec3 bases[4];uniform vec3 cr,ct,cd;varying vec3 gc;varying float gt;
     float hA(ivec2 c,bool f){ivec2 k=(c+${BIAS})%${S};return f?texelFetch(tH1,k,0).r:texelFetch(tH0,k,0).r;}
     bool paved(vec2 p){for(int i=0;i<4;i++){vec2 d=p-bases[i].xy;if(abs(d.x)<46.&&abs(d.y)<1200.||abs(d.x+75.)<22.&&abs(d.y)<915.||d.x>24.&&d.x<375.&&d.y>280.&&d.y<1020.||d.x>196.&&d.x<375.&&d.y>-780.&&d.y<300.||d.x>90.&&d.x<205.&&d.y>20.&&d.y<235.||d.x>86.&&d.x<206.&&d.y>-600.&&d.y<-146.||d.x>40.&&d.x<142.&&d.y>855.&&d.y<1045.||abs(d.x+190.)<34.&&abs(d.y-556.)<100.||d.x>-90.&&d.x<0.&&(abs(abs(d.y)-880.)<20.||abs(d.y)<20.))return true;}return false;}
     `+s.vertexShader.replace('#include <beginnormal_vertex>',`
     vec2 home=seed.xy*${(2*R).toFixed(1)},g2=ctr+mod(home-ctr+${R.toFixed(1)},${(2*R).toFixed(1)})-${R.toFixed(1)};float dd=distance(g2,ctr);
     vec2 away=abs(g2-pl.xz);bool f=max(away.x,away.y)>${(cs*42).toFixed(1)};float cs=f?${(cs*2).toFixed(1)}:${cs.toFixed(1)};vec2 q=g2/cs,fr=fract(q);ivec2 c=ivec2(floor(q));
     float h00=hA(c,f),h10=hA(c+ivec2(1,0),f),h01=hA(c+ivec2(0,1),f),h11=hA(c+ivec2(1,1),f);
     float gy=fr.x+fr.y<1.?h00+(h10-h00)*fr.x+(h01-h00)*fr.y:h11+(h01-h11)*(1.-fr.x)+(h10-h11)*(1.-fr.y); // the same two triangles the ground is drawn with
     ivec2 ck=(c+${BIAS})%${S};vec3 gcol=f?texelFetch(tC1,ck,0).rgb:texelFetch(tC0,ck,0).rgb;gcol*=gcol;
     float steep=max(abs(h10-h00),abs(h01-h00))/cs,grow=smoothstep(-.012,.012,gcol.g-gcol.r*.8)*step(gcol.b,gcol.g*.78)*step(steep,.62)*step(band.x,gy)*step(gy,band.y);
     float patch_=.5+.5*sin(g2.x*.021+sin(g2.y*.017)*2.)*sin(g2.y*.026+sin(g2.x*.013)*2.);
     grow*=smoothstep(${R.toFixed(1)},${(R*.72).toFixed(1)},dd)*${far?`smoothstep(${hide.toFixed(1)},${(hide*1.7).toFixed(1)},distance(g2,cameraPosition.xz))*step(.22,patch_+seed.z*.5)`:'1.'};if(paved(g2))grow=0.;
     float size=hk*(.65+seed.z*.7)*(.75+patch_*.5)*grow,ang=seed.w*6.2831853,ca=cos(ang),sa=sin(ang);
     vec3 objectNormal=normalize(vec3(normal.x*ca-normal.z*sa+(h00-h10)/cs,normal.y,normal.x*sa+normal.z*ca+(h00-h01)/cs));`)
     .replace('#include <begin_vertex>',`vec3 transformed=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca)*size;
     float gust=sin(dot(g2,wd)*.09-t*2.1)*.5+sin(dot(g2,wd)*.31-t*4.3+seed.z*6.)*.25+.45;transformed.xz+=wd*gust*tip*tip*.42*size;
     vec2 blow=g2-pl.xz;float bl=length(blow),wash=smoothstep(34.,4.,bl)*smoothstep(38.,5.,pl.y-gy);transformed.xz+=blow/max(bl,.5)*wash*tip*tip*.8*size*(.7+.3*sin(t*31.+seed.w*40.));transformed.y*=1.-wash*.45*tip;transformed.y+=dot(vec2(position.x*ca-position.z*sa,position.x*sa+position.z*ca)*size,vec2(h10-h00,h01-h00)/cs);${far?'vcu=cu;':''}
     transformed+=vec3(g2.x,gy-.06-${far?'.25':'0.'}*size,g2.y);
     gt=tip;gc=mix(cr,mix(ct,cd,step(1.-dry,seed.w*.6+patch_*.4)),tip*(.75+seed.z*.35));if(size<.02)transformed=vec3(0.,-9999.,0.);`);
    s.fragmentShader=(far?'varying vec2 vcu;uniform sampler2D strip;':'')+'varying vec3 gc;varying float gt;uniform vec3 sunV,sunC;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+(far?'vec4 bl=texture2D(strip,vcu);if(bl.a<.36)discard;diffuseColor.rgb=gc*(.55+.6*bl.r);':'diffuseColor.rgb=gc;'))
     .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gc*sunC*pow(max(dot(-normalize(vViewPosition),sunV),0.),4.)*gt*1.3;')};
  m.customProgramCacheKey=()=>'grass'+R+'_'+lv+'_'+hide; // each ring has its own constants
  const mesh=new THREE.Mesh(geo,m);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;mesh.userData={own,lv};scene.add(mesh);return mesh}
let near=null,far=null,wide=null,qNow=-1;
export const grass={get near(){return near},get far(){return far},get wide(){return wide},
  update(cam,fwd,player,map,levels,ready,time,sss,n){
    const L=LOOK[map.key],on=!!L&&n&&levels[2]&&levels[0].ready&&levels[1].ready&&levels[2].ready;
    if(n&&n!==qNow&&L){qNow=n;for(const m of[near,far,wide])if(m){scene.remove(m);m.geometry.dispose();m.material.dispose()}near=layer(n,78,tuft(7,.95,.055,.6,2),0,0);far=layer(Math.round(n*1.7),520,cards(7.5,1.7),0,24);wide=layer(Math.round(n*1.9),1700,cards(24,3.6),1,250)}
    if(!near)return;const p=player;near.visible=on&&cam.y-p.gnd<150;far.visible=on&&cam.y-p.gnd<1100;wide.visible=on&&cam.y-p.gnd<2200;if(!on)return;
    for(const m of[near,far,wide]){const{own:o,lv}=m.userData;o.tH0.value=levels[lv].tH;o.tC0.value=levels[lv].tC;o.tH1.value=levels[lv+1].tH;o.tC1.value=levels[lv+1].tC}
    U.ctr.value.set(cam.x+fwd.x*45,cam.z+fwd.z*45);U.pl.value.copy(p.pos);U.t.value=time;U.wd.value.set(wind.vel.x,wind.vel.z).normalize();
    U.cr.value.setRGB(...L[0]);U.ct.value.setRGB(...L[1]);U.cd.value.setRGB(...L[2]);U.dry.value=L[3];U.hk.value=L[4];U.sunV.value=sss.sunV.value;U.sunC.value=sss.sunC.value;
    U.bases.value.forEach((v,i)=>{const b=map.bases[i];b&&!b.carrier?v.set(b.x,b.z,0):v.set(1e9,1e9,0)})}};
