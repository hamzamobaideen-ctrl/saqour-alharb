/* two armed off-roaders in real metres: l runs forward, x to the right, y up. Every panel is a grid over a curved surface function,
   so doors, glass and lamps follow the same body shape. Wheels are separate so they can roll and steer. */
import {THREE,clamp,lerp,smooth} from './core.js';
import {merge} from './models.js';
const std=(c,r,m,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
/* clear-coated paint with road dust that settles low on the panels */
const paint=(c,dust)=>{const m=new THREE.MeshPhysicalMaterial({color:c,roughness:.4,metalness:0,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:.9,side:THREE.DoubleSide});m.customProgramCacheKey=()=>'carpaint'+dust;
  m.onBeforeCompile=s=>{s.vertexShader='varying vec3 cp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncp=position;');
    s.fragmentShader=`varying vec3 cp;float ch(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}float cn(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z);}\nfloat dustK;\n`+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>\n{float n=cn(cp*9.)*.6+cn(cp*31.)*.4;dustK=smoothstep(1.05,.32,cp.y+(n-.5)*.5)*${dust.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.32,.2),dustK);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,dustK);')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-dustK;')};return m};
const pane=(o,c=0x0a0e10)=>std(c,.03,.6,{transparent:true,opacity:o,envMapIntensity:1.6,side:THREE.DoubleSide,depthWrite:false});
const M={black:paint(0x020203,.045),white:paint(0xeeeeea,.1),screen:pane(.34),door:pane(.55),priv:pane(.8),clear:pane(.16,0xdfe8ee),fog:std(0xffe2a0,.08,.2,{emissive:0xffc860,emissiveIntensity:1.1,side:THREE.DoubleSide}),satin:std(0xa9aeb2,.28,.9,{side:THREE.DoubleSide}),gold:std(0xa8874a,.3,.7,{side:THREE.DoubleSide}),ash:std(0x74777a,.35,.6,{side:THREE.DoubleSide}),leather:std(0xc2a274,.75,0),wood:std(0x5a2d12,.3,.05),dash:std(0x2a2620,.8,0),sand:paint(0xb7a684,.22),chrome:std(0xe8ebee,.1,1,{side:THREE.DoubleSide}),glass:std(0x070a0c,.03,.9,{envMapIntensity:1.5,side:THREE.DoubleSide}),trim:std(0x15171a,.62,.15,{side:THREE.DoubleSide}),gap:std(0x020203,.9,0,{side:THREE.DoubleSide}),alloy:std(0x9aa1a8,.22,.95,{side:THREE.DoubleSide}),steel:std(0xc9c6b8,.4,.5,{side:THREE.DoubleSide}),
  tyre:std(0x101112,.92,0),lamp:std(0xb9c4cc,.03,.55,{emissive:0xdde8ff,emissiveIntensity:.12,side:THREE.DoubleSide}),proj:std(0x1a2228,.02,1),amber:std(0xe07c12,.18,.1,{side:THREE.DoubleSide}),plate:std(0xf2f2ec,.5,0),disc:std(0x84898d,.35,.9),bed:std(0x2b2d2e,.8,.2)};
let LQ=1;
const kitOf=()=>{const by=new Map(),put=(m,g)=>{if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()]);if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));(by.get(m)||by.set(m,[]).get(m)).push(g)};
  const box=(m,x,y,l,w,h,d,rx=0,ry=0,rz=0)=>put(m,new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,-l));
  /* grid patch: F(u,v) returns [x,y,l]; mirrored to both sides unless one is asked for */
  const patch=(m,F,nu,nv,both=true,skip)=>{if(LQ<1){nu=Math.max(1,Math.round(nu*(nu>8?LQ:1)));nv=Math.max(1,Math.round(nv*(nv>5?LQ:1)))}for(const q of both?[1,-1]:[1]){const P=[],I=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const[x,y,l]=F(i/nu,j/nv);P.push(q*x,y,-l)}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;if(skip&&skip(...F((i+.5)/nu,(j+.5)/nv)))continue;q>0?I.push(a,b,a+1,a+1,b,b+1):I.push(a,a+1,b,a+1,b+1,b)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();put(m,g)}};
  const cyl=(m,x,y,l,r0,r1,h,ax='y',seg=18)=>{const g=new THREE.CylinderGeometry(r0,r1,h,seg);if(ax==='x')g.rotateZ(Math.PI/2);if(ax==='l')g.rotateX(Math.PI/2);put(m,g.translate(x,y,-l))};
  const bar=(m,a,b,r,seg=10)=>{const A=new THREE.Vector3(a[0],a[1],-a[2]),B=new THREE.Vector3(b[0],b[1],-b[2]),d=B.clone().sub(A);put(m,new THREE.CylinderGeometry(r,r,d.length(),seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2))};
  const list=()=>[...by].map(([m,l])=>[m,merge(l)]);return{put,box,patch,cyl,bar,list}};
/* the shared shell: lower body with wheel arches cut from its lower edge, rounded nose and tail in plan, and a tapering cabin */
function shell(K,C,D){
  const{W,F,R,A,wy,sill,belt}=D,nose=l=>{let k=1;if(l>D.nl){const t=clamp((l-D.nl)/D.nd,0,1);k*=Math.pow(1-Math.pow(t,D.nn),1/D.nn)}if(D.tl!==undefined&&l<D.tl){const t=clamp((D.tl-l)/D.td,0,1);k*=Math.pow(1-Math.pow(t,D.tn),1/D.tn)}return k};
  const arch=(l,y)=>{let b=0;for(const c of[F,R]){const d=Math.hypot(l-c,y-wy)-A;if(d>-.03)b=Math.max(b,Math.exp(-((d/.085)**2)))}return b*D.flare};
  const Sx=(l,y)=>(W*(1-D.barrel*((y-D.wide)/.5)**2)+arch(l,y))*nose(l);
  const low=l=>{let b=sill;for(const c of[F,R]){const d=Math.abs(l-c);if(d<A)b=Math.max(b,wy+Math.sqrt(A*A-d*d))}return b};
  const top=D.top,ridge=D.ridge||(()=>0);
  // stations crowd where the plan curves in and at the wheel openings
  const L=new Set();const a0=D.tl??D.back,a1=D.nl;for(let l=a0;l<=a1;l+=.045)L.add(l);for(const c of[F,R])for(let i=0;i<=22;i++){const l=c+A*Math.cos(i/22*Math.PI);if(l>(D.back??-9))L.add(l)}
  for(let i=0;i<=18;i++){const s=Math.sin(i/18*Math.PI/2);L.add(D.nl+D.nd*Math.pow(s,2/D.nn));if(D.tl!==undefined)L.add(D.tl-D.td*Math.pow(s,2/D.tn))}
  const st=[...L].sort((a,b)=>a-b),NV=30;
  const ring=(l,v)=>{const t=top(l),b=Math.min(low(l),t-.05),w=Sx(l,t-.05),r=Math.min(D.edge,w*.5+.001);if(v<.5){const y=lerp(b,t-r,v*2);return[Sx(l,y),y,l]}if(v<.7){const a=(v-.5)/.2*Math.PI/2,w1=Sx(l,t-r);return[w1-r*(1-Math.cos(a)),t-r+r*Math.sin(a),l]}const u=(v-.7)/.3,x=(Sx(l,t-r)-r)*(1-u);return[x,t+D.crown*(1-(x/W)**2)-D.crown*(1-((Sx(l,t-r)-r)/W)**2)+ridge(l,x),l]};
  K.patch(C,(u,v)=>ring(st[Math.min(st.length-1,Math.round(u*(st.length-1)))],v),Math.round((st.length-1)*(LQ<1?1.6:1)),NV);
  /* cabin */
  const Q=D.cab,cx=(l,y)=>lerp(Q.wb,Q.wr,clamp((y-belt)/(Q.roof-belt),0,1.1))+.03*Math.sin(clamp((y-belt)/(Q.roof-belt),0,1)*Math.PI)-Math.max(0,l-Q.f1)*.03,ct=l=>{const p=Q.line;let i=0;while(i<p.length-2&&l<p[i+1][0])i++;const a=p[i],b=p[i+1],t=clamp((l-a[0])/(b[0]-a[0]),0,1);return lerp(a[1],b[1],t)};
  const cs=[];for(let i=0;i<Q.line.length-1;i++){const a=Q.line[i][0],b=Q.line[i+1][0];for(let k=0;k<8;k++)cs.push(lerp(a,b,k/8))}cs.push(Q.line[Q.line.length-1][0]);
  const cring=(l,v,o=0)=>{const t=ct(l),r=Math.min(.085,(t-belt)*.6+.002);if(v<.45){const y=lerp(belt-.03,t-r,v/.45);return[cx(l,y)+o,y,l]}if(v<.65){const a=(v-.45)/.2*Math.PI/2;return[cx(l,t-r)-r*(1-Math.cos(a))+o,t-r+r*Math.sin(a)+o,l]}const x=(cx(l,t-r)-r)*(1-(v-.65)/.35);return[x,t+Q.crown*(1-(x/Q.wr)**2)+o,l]};
  K.patch(C,(u,v)=>{const t=u*(cs.length-1),i=Math.min(cs.length-2,Math.floor(t));return cring(lerp(cs[i],cs[i+1],t-i),v)},(cs.length-1)*(Q.hole?2:1),Q.hole?44:24,true,Q.hole);
  const side=(m,l0,l1,yb,gapTop,o=.004)=>K.patch(m,(u,v)=>{const l=lerp(l0,l1,u),yt=Math.max(yb+.001,Math.min(ct(l)-gapTop,Q.roof-gapTop-.01)),y=lerp(yb,yt,v);return[cx(l,y)+o,y,l]},18,8);
  const across=(m,l0,l1,edge,o=.005,x0=0)=>K.patch(m,(u,v)=>{const l=lerp(l0,l1,u),t=ct(l),X=cx(l,t)-edge,x=lerp(x0,X,v);const s=l>0?1:-1;return[x,t+Q.crown*(1-(x/Q.wr)**2)+o*.8,l+s*o]},10,10);
  const seam=(l,y0,y1,w=.009)=>K.patch(M.gap,(u,v)=>{const y=lerp(y0,y1,v),L=(typeof l==='function'?l(y):l)+(u-.5)*w;return[Sx(L,y)+.0022,y,L]},1,14);
  const hseam=(y,l0,l1,w=.008)=>K.patch(M.gap,(u,v)=>{const l=lerp(l0,l1,u),Y=y+(v-.5)*w;return[Sx(l,Y)+.0022,Y,l]},14,1);
  const stripe=(m,l0,l1,y0,y1,o)=>K.patch(m,(u,v)=>{const l=lerp(l0,l1,u),y=lerp(y0,y1,v);return[Sx(l,y)+o*Math.sin(Math.PI*Math.min(1,Math.max(0,v)))**.4*Math.min(1,Math.min(u,1-u)*30),y,l]},26,6);
  // bands on the nose and tail: t = 0 at the centre line, 1 on the flank
  const wrap=(m,end,x0,x1,y0,y1,o=.01,nu=14,nv=6,bulge=.35)=>K.patch(m,(u,v)=>{const c=lerp(typeof x0==='function'?x0(v):x0,typeof x1==='function'?x1(v):x1,u),y=lerp(typeof y0==='function'?y0(u):y0,typeof y1==='function'?y1(u):y1,v),f=end>0,n=f?D.nn:D.tn,w=Sx(f?D.nl:D.tl,y),d=f?D.nd:D.td;const a=Math.acos(Math.pow(clamp(c,0,1),n/2)),s=Math.pow(Math.sin(a),2/n),e=o*Math.pow(Math.max(0,Math.sin(Math.PI*v)),bulge);
    // outward normal of the plan curve
    const nx=Math.pow(clamp(c,0,1),n-1)/w,nl=Math.pow(s,n-1)/d,q=Math.hypot(nx,nl)||1;return[w*c+nx/q*e,y,(f?D.nl+d*s:D.tl-d*s)+(f?1:-1)*nl/q*e]},nu,nv);
  const at=(end,c,y,o=0)=>{const f=end>0,n=f?D.nn:D.tn,w=Sx(f?D.nl:D.tl,y),d=f?D.nd:D.td;return[w*c,y,(f?D.nl+d*Math.pow(1-Math.pow(c,n),1/n):D.tl-d*Math.pow(1-Math.pow(c,n),1/n))+(f?o:-o)]};
  for(const c of[F,R])if(c>(D.back??-9))for(const q of[-1,1]){K.put(M.trim,new THREE.CylinderGeometry(A+.004,A+.004,.34,30,1,true).rotateZ(Math.PI/2).translate(q*(W-.18),wy,-c));K.put(M.gap,new THREE.CircleGeometry(A,30).rotateY(q*Math.PI/2).translate(q*(W-.35),wy,-c))}
  return{Sx,ct,cx,side,across,seam,hseam,stripe,wrap,at,top}}
/* tyre with tread blocks and sidewall, brake disc behind the rim */
function wheel(kind){const K=kitOf(),r=kind==='alloy'?.4:.405,w=kind==='alloy'?.27:.235,rim=kind==='alloy'?.245:.218;
  const pr=[[rim,-w*.42],[rim+.03,-w*.5],[r*.86,-w*.53],[r*.965,-w*.46],[r,-w*.34],[r,w*.34],[r*.965,w*.46],[r*.86,w*.53],[rim+.03,w*.5],[rim,w*.42]];K.put(M.tyre,new THREE.LatheGeometry(pr.map(([a,b])=>new THREE.Vector2(a,b)),44).rotateZ(Math.PI/2));
  if(LQ===1)for(let i=0;i<46;i++)for(const s of[-1,1]){const a=(i+(s>0?.5:0))/46*Math.PI*2;K.put(M.tyre,new THREE.BoxGeometry(w*.36,.018,.032).rotateY(s*.35).translate(s*w*.23,r+.004,0).rotateX(a));if(i%2)K.put(M.tyre,new THREE.BoxGeometry(.02,.05,.026).translate(s*w*.5,r*.93,0).rotateX(a))}
  K.put(M.trim,new THREE.CylinderGeometry(rim+.004,rim+.004,w*.84,36,1,true).rotateZ(Math.PI/2));K.put(M.disc,new THREE.CylinderGeometry(.17,.17,.03,32).rotateZ(Math.PI/2));K.put(M.gap,new THREE.CircleGeometry(rim,32).rotateY(-Math.PI/2).translate(-w*.2,0,0));K.put(M.gap,new THREE.CircleGeometry(rim,32).rotateY(Math.PI/2).translate(-w*.1,0,0));
  const o=w*.36;
  if(kind==='alloy'){K.put(M.alloy,new THREE.TorusGeometry(rim-.006,.013,8,44).rotateY(Math.PI/2).translate(w*.44,0,0));
    // five broad tapering spokes with a raised spine, dished toward the hub
    for(let i=0;i<5;i++){const L=rim-.05;for(const[w0,w1,d,o1]of[[.062,.115,.04,0],[.026,.05,.02,.022]]){const g=new THREE.BoxGeometry(d,L,1,1,8,1),p=g.attributes.position;for(let k=0;k<p.count;k++){const t=(p.getY(k)+L/2)/L;p.setX(k,p.getX(k)+.03*t*t+o1);p.setZ(k,p.getZ(k)*lerp(w0,w1,t*t))}g.computeVertexNormals();K.put(M.alloy,g.translate(o-.012,L/2+.04,0).rotateX(i*Math.PI*.4))}}
    K.put(M.alloy,new THREE.CylinderGeometry(.062,.075,.045,24).rotateZ(-Math.PI/2).translate(o,0,0));K.put(M.chrome,new THREE.CylinderGeometry(.036,.036,.02,20).rotateZ(Math.PI/2).translate(o+.026,0,0));for(let i=0;i<5;i++)K.put(M.trim,new THREE.CylinderGeometry(.008,.008,.02,8).rotateZ(Math.PI/2).translate(o+.02,.05,0).rotateX(i*Math.PI*.4+.63))}
  else{ // pressed steel wheel with round holes and a big hub
    const p=[[.03,.03],[.09,.03],[.115,.0],[.165,-.015],[.19,.012],[rim,.02]];K.put(M.steel,new THREE.LatheGeometry(p.map(([a,b])=>new THREE.Vector2(a,b)),40).rotateZ(-Math.PI/2).translate(o-.02,0,0));K.put(M.steel,new THREE.TorusGeometry(rim-.004,.012,8,40).rotateY(Math.PI/2).translate(w*.44,0,0));
    for(let i=0;i<8;i++)K.put(M.gap,new THREE.CircleGeometry(.021,12).rotateY(Math.PI/2).translate(o-.028,.152,0).rotateX(i*Math.PI/4));K.put(M.steel,new THREE.CylinderGeometry(.05,.062,.09,20).rotateZ(-Math.PI/2).translate(o+.035,0,0));K.put(M.trim,new THREE.CylinderGeometry(.034,.034,.03,16).rotateZ(Math.PI/2).translate(o+.085,0,0));for(let i=0;i<5;i++)K.put(M.chrome,new THREE.CylinderGeometry(.011,.011,.03,8).rotateZ(Math.PI/2).translate(o+.02,.082,0).rotateX(i*Math.PI*.4))}
  return K.list()}
/* ── the big wagon, 4.95 m, 2.85 m between axles ── */
function wagon(tail,C,lx=false){const K=kitOf(),{box,patch,cyl,bar,put}=K,F=1.47,R=-1.38;
  // bonnet stays high and nearly level, then drops over a tall upright nose
  const top=l=>l<.95?1.215:l<2.05?lerp(1.215,1.185,smooth(.95,2.05,l)):l<2.34?lerp(1.185,1.145,(l-2.05)/.29):lerp(1.145,1.07,clamp((l-2.34)/.13,0,1)**2);
  const line=[[1.02,1.21],[.7,1.53],[.36,1.83],[.2,1.893],[-.4,1.915],[-1.3,1.91],[-1.95,1.875],[-2.14,1.82],[-2.28,1.54],[-2.42,1.21]],ctop=l=>{let i=0;while(i<line.length-2&&l<line[i+1][0])i++;return lerp(line[i][1],line[i+1][1],clamp((l-line[i][0])/(line[i+1][0]-line[i][0]),0,1))};
  const WIN=[[-.2,.9,1.26],[-1.12,-.29,1.26],[-1.97,-1.25,1.27]],hole=(x,y,l)=>{const t=ctop(l);if(Math.abs(x)>.6&&y<t-.105&&y<1.79)for(const[a,b,yb]of WIN)if(l>a+.02&&l<b-.02&&y>yb+.018)return true;if(y>t-.01||y>ctop(l)-.03){const w=Math.abs(x);if(l>.42&&l<.95&&w<.64)return true;if(l<-2.17&&l>-2.36&&w<.6)return true}return false};
  const S=shell(K,C,{W:.968,F,R,A:.475,wy:.43,sill:.37,belt:1.21,wide:.82,barrel:.07,flare:.032,edge:.05,crown:.04,nl:1.98,nd:.49,nn:4.2,tl:-2.12,td:.35,tn:6.5,top,
    ridge:(l,x)=>l>.9?.024*Math.exp(-(((Math.abs(x)-.6)/.085)**2))*smooth(.9,1.25,l)*(1-smooth(2.05,2.36,l)):0,
    cab:{wb:.93,wr:.755,roof:1.915,crown:.03,f1:.3,line,hole}});
  /* glass over dark ceramic borders, so the seats show through */
  S.across(M.screen,.965,.4,.09,.006);S.across(M.priv,-2.16,-2.37,.11,.006);
  const strip=(l0,l1,F1,w,m=M.gap,o=.0055)=>patch(m,(u,v)=>{const l=lerp(l0,l1,u),t=S.ct(l),X=S.cx(l,t)-F1-v*w;return[X,t+.03*(1-(X/.755)**2)+o,l+(l>0?1:-1)*o]},14,2);
  strip(.99,.37,.07,.06);strip(-2.15,-2.39,.09,.06);for(const[l0,l1]of[[.99,.935],[.435,.37],[-2.15,-2.185],[-2.35,-2.39]])patch(M.gap,(u,v)=>{const l=lerp(l0,l1,v),t=S.ct(l),X=(S.cx(l,t)-.09)*u;return[X,t+.03*(1-(X/.755)**2)+.0055,l+(l>0?1:-1)*.0055]},12,2);
  WIN.forEach(([a,b,yb],i)=>{S.side(i?M.priv:M.door,a,b,yb,.088,.005);const yt=l=>Math.max(yb,Math.min(S.ct(l)-.088,1.815));const P=(l,y,o=.0062)=>[S.cx(l,y)+o,y,l];
    patch(M.gap,(u,v)=>{const l=lerp(a,b,u);return P(l,Math.min(yt(l),yb+v*.03))},16,1);patch(M.gap,(u,v)=>{const l=lerp(a,b,u);return P(l,Math.max(yb,yt(l)-v*.034))},20,1);for(const[e,d]of[[a,.032],[b,-.032]])patch(M.gap,(u,v)=>{const l=e+u*d;return P(l,lerp(yb,yt(l),v))},1,8)});
  for(const l of[-.245,-1.185])patch(M.gap,(u,v)=>{const y=lerp(1.215,1.82,v),L=l+(u-.5)*.095;return[S.cx(L,y)+.004,y,L]},1,10);patch(M.gap,(u,v)=>{const l=.6+(u-.5)*.03,y=lerp(1.26,S.ct(.6)-.09,v);return[S.cx(l,y)+.007,y,l]},1,6);
  /* cabin: beige leather, wood-rimmed wheel, dashboard, mirror */
  const seat=(x,l,w)=>{put(M.leather,new THREE.BoxGeometry(w,.16,.5,4,2,4).translate(x,.86,-l));put(M.leather,new THREE.CapsuleGeometry(.09,w-.18,6,14).rotateZ(Math.PI/2).scale(1,1,.9).translate(x,.93,-l-.22));const b=new THREE.CapsuleGeometry(.1,.42,6,16).scale(w/.23,1,1).rotateX(.24);put(M.leather,b.translate(x,1.2,-l+.31))};
  for(const q of[-1,1]){seat(q*.4,.12,.5);put(M.leather,new THREE.CapsuleGeometry(.065,.12,6,12).rotateZ(Math.PI/2).scale(1,1.15,.8).translate(q*.4,1.58,.31))}seat(0,-.85,1.35);for(const x of[-.45,0,.45])put(M.leather,new THREE.CapsuleGeometry(.055,.12,6,12).rotateZ(Math.PI/2).translate(x,1.56,1.27));
  box(M.dash,0,1.13,.78,1.62,.22,.36);box(M.wood,0,1.12,.585,1.5,.05,.02);box(M.dash,0,.86,.45,.28,.3,.9);put(M.wood,new THREE.TorusGeometry(.19,.017,10,30).rotateX(-.5).translate(-.4,1.2,-.48));bar(M.dash,[-.4,1.2,.48],[-.4,1.1,.7],.03);box(M.dash,0,1.76,.42,.24,.07,.03);box(M.dash,0,.62,-.4,1.7,.05,3.3);
  // chrome waist line, door gaps, handles, slim mouldings
  patch(M.satin,(u,v)=>{const l=lerp(-2.02,.96,u),y=1.222+v*.018;return[S.cx(l,y)+.012*Math.sin(v*Math.PI)**.5+.006,y,l]},24,4);
  S.seam(.9,.44,1.21);S.seam(-.245,.42,1.21);S.seam(y=>-1.185+(y<.86?(.86-y)*.72:0),.55,1.21);S.hseam(.43,-.86,.95);
  S.stripe(C,-.84,.94,.61,.7,.024);S.stripe(M.trim,-.9,.99,.365,.42,.02);
  for(const l of[-.08,-1.03])for(const q of[-1,1]){const x=S.Sx(l,1.03);put(M.satin,new THREE.SphereGeometry(.05,14,8).scale(.1,.75,1.6).translate(q*x,1.02,-l));put(M.chrome,new THREE.CapsuleGeometry(.016,.16,4,10).rotateX(Math.PI/2).scale(1.2,1,1).translate(q*(x+.03),1.03,-l))}
  // flowing gold and grey side graphics that start behind the headlamp and break up on the rear door
  const sw=(m,l0,l1,y0,y1,w,bend)=>patch(m,(u,v)=>{const l=lerp(l0,l1,u),y=lerp(y0,y1,u)+Math.sin(u*Math.PI)*bend+(v-.5)*w*Math.sin(Math.PI*Math.pow(u,.8))**.7;return[S.Sx(l,y)+.0028,y,l]},40,2);
  if(!lx){sw(M.gold,1.75,-.55,1.0,1.145,.05,.03);sw(M.ash,1.35,-.95,1.0,1.17,.022,.012);sw(M.gold,.1,-1.75,1.02,1.15,.034,.035);sw(M.ash,-.2,-1.95,1.06,1.17,.018,.02);sw(M.gold,-.7,-1.9,1.0,1.1,.016,.03)}
  // black running boards with a tread strip
  patch(M.trim,(u,v)=>{const l=lerp(-.85,.96,u),a=v*Math.PI;return[.89+.2*Math.sin(a)**.6*Math.min(1,Math.min(u,1-u)*12+.25),.365-.035*Math.cos(a),l]},24,8);for(let i=0;i<22;i++)for(const q of[-1,1])box(M.gap,q*1.0,.4015,-.76+i*.077,.13,.004,.03);patch(M.satin,(u,v)=>{const l=lerp(-.78,.88,u);return[1.066+.014*v,.392-.014*v,l]},10,1);
  /* nose, after the photographs: wide-topped grille in a heavy chrome frame, tall crystal lamps, stepped bumper */
  if(lx){ // spindle grille: narrow waist, flared top and foot, close horizontal bars
    const sp=y=>y>.82?lerp(.3,.46,smooth(.82,1.1,y)):lerp(.3,.52,smooth(.82,.42,y));S.wrap(M.gap,1,0,v=>sp(lerp(.42,1.1,v)),.42,1.1,.075,16,18,.1);for(let i=0;i<13;i++){const y=.455+i*.05;S.wrap(M.satin,1,0,sp(y)-.01,y-.011,y+.011,.1,16,4,.3)}
    const pt=[],add=(c,y)=>{const[x,Y,l]=S.at(1,Math.abs(c),y,.088);pt.push(new THREE.Vector3(Math.sign(c)*x,Y,-l))},rt=[[0,1.115],[.3,1.115],[.45,1.105],[.42,1],[.33,.88],[.3,.82],[.33,.75],[.43,.58],[.52,.45],[.48,.41],[.25,.405]];for(const[c,y]of rt)add(c+1e-6,y);add(1e-6,.405);for(const[c,y]of rt.slice(1).reverse())add(-c,y);put(M.chrome,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt,true,'centripetal'),120,.022,8,true))}
  const gw=y=>lerp(.4,.515,smooth(.72,1.0,y)),G0=.755,G1=1.1;if(!lx){
  S.wrap(M.gap,1,0,v=>gw(lerp(G0,G1,v)),G0,G1,.008,16,14,.1);for(let i=0;i<4;i++){const y=G0+.05+i*.079;S.wrap(M.satin,1,0,gw(y)-.012,y-.021,y+.021,.034,18,6,.3);S.wrap(M.trim,1,0,gw(y)-.012,y+.021,y+.027,.02,18,2)}for(let i=1;i<9;i++)S.wrap(M.trim,1,i*.052-.003,i*.052+.003,G0,G1,.014,1,10,.1);
  {const pt=[];const add=(c,y)=>{const[x,Y,l]=S.at(1,Math.abs(c),y,.024);pt.push(new THREE.Vector3(Math.sign(c)*x,Y,-l))};const right=[[0,G1+.012],[.2,G1+.012],[.38,G1+.01],[.485,G1],[.525,G1-.045],[.515,G1-.12],[.47,G0+.1],[.42,G0+.025],[.37,G0-.012],[.2,G0-.02]];for(const[c,y]of right)add(c+1e-6,y);add(1e-6,G0-.022);for(const[c,y]of right.slice(1).reverse())add(-c,y);
    const cv=new THREE.CatmullRomCurve3(pt,true,'centripetal');put(M.chrome,new THREE.TubeGeometry(cv,120,.0215,10,true));}}
  // lamps: chrome bowl, main projector and turning reflector, small LED row, clear cover; the lower edge rises along the wing
  const lb=u=>lerp(.8,.9,smooth(.55,1,u)),lt=u=>lerp(1.085,1.06,u);S.wrap(M.trim,1,.548,.9965,u=>lb(u)-.012,u=>lt(u)+.012,.006,26,10,.1);S.wrap(M.lamp,1,.56,.9955,lb,lt,.011,26,10,.1);
  for(const[c,y,r]of[[.67,.945,.078],[.83,.955,.066]]){const[x,Y,l]=S.at(1,c,y,.006);for(const q of[-1,1]){put(M.chrome,new THREE.TorusGeometry(r,.009,8,30).rotateY(-q*(c-.5)*.6).translate(q*x,Y,-l-.012));put(M.proj,new THREE.SphereGeometry(r*.72,20,14).scale(1,1,.45).translate(q*x,Y,-l-.004));for(let i=0;i<12;i++)put(M.satin,new THREE.BoxGeometry(.004,r*.28,.01).translate(0,r*.86,0).rotateZ(i*.5236).translate(q*x,Y,-l-.012))}}
  S.wrap(M.amber,1,.955,.99,u=>lb(.9+u*.1)+.02,u=>lt(.95)-.03,.014,8,6);for(let i=0;i<8;i++){const[x,y,l]=S.at(1,.585+i*.043,.823+Math.max(0,i-3)*.006,.022);for(const q of[-1,1])put(M.lamp,new THREE.SphereGeometry(.0085,8,6).translate(q*x,y,-l))}
  S.wrap(M.clear,1,.555,.996,u=>lb(u)-.004,u=>lt(u)+.004,.034,28,10,.35);
  // bumper: side corners, protruding centre guard, chrome lip above the plate recess, oblong yellow fog lamps
  S.wrap(C,1,0,.9995,.4,.735,.045,34,12,.28);if(!lx){S.wrap(M.gap,1,0,.52,.5,.665,.05,18,8,.12);S.wrap(M.chrome,1,0,.5,.668,.722,.082,18,8,.35)}S.wrap(C,1,0,v=>lerp(.5,.6,Math.sin(v*Math.PI)**.5),.36,.545,.105,20,12,.3);S.wrap(C,1,v=>.5+.04*v,v=>.6,.5,.7,.092,4,8,.35);S.wrap(M.trim,1,0,.44,.325,.365,.07,14,4);
  S.wrap(M.gap,1,.63,.93,.5,.635,.05,12,8,.12);S.wrap(M.chrome,1,.71,.915,.512,.622,.053,10,8,.14);S.wrap(M.fog,1,.72,.905,.522,.612,.058,10,8,.25);S.wrap(M.trim,1,.64,.69,.515,.62,.058,3,6,.2);for(let i=1;i<6;i++)S.wrap(M.satin,1,.72+i*.031-.002,.72+i*.031+.002,.522,.612,.063,1,6,.25);
  {const l=S.at(1,0,.6,.066)[2];box(M.trim,0,.592,l,.53,.125,.012);box(M.plate,0,.592,l+.008,.5,.105,.006)}
  // bonnet shut lines, wipers, washers
  patch(M.gap,(u,v)=>{const l=lerp(1.0,2.3,u),x=.875*Math.pow(1-Math.pow(clamp((l-1.98)/.49,0,1),4.2),1/4.2)+(v-.5)*.008;return[x,top(l)+.007,l]},20,1);for(const q of[-.5,.12])bar(M.trim,[q,1.25,1.0],[q+.58,1.31,.95],.008,6);
  // big square-shouldered mirrors, silver roof rails on feet, spoiler, fin aerial
  for(const q of[-1,1]){const g=new THREE.SphereGeometry(.13,22,16),p=g.attributes.position;for(let k=0;k<p.count;k++){const x=p.getX(k)/.13,y=p.getY(k)/.13;p.setXY(k,Math.sign(x)*Math.abs(x)**.55*.125,Math.sign(y)*Math.abs(y)**.55*.095)}g.scale(1,1,.62);g.computeVertexNormals();put(C,g.translate(q*1.1,1.345,-.82));box(M.glass,q*1.1,1.345,.755,.2,.15,.01);box(M.amber,q*1.14,1.33,.905,.13,.022,.01);box(M.trim,q*.97,1.27,.82,.14,.05,.1);
    bar(M.satin,[q*.69,2.0,.0],[q*.675,1.985,-1.9],.021);for(const l of[.06,-1.95]){put(M.satin,new THREE.SphereGeometry(.05,14,10).scale(.6,1,2).translate(q*.685,1.965,-l))}put(M.satin,new THREE.SphereGeometry(.03,12,8).scale(.7,1.2,1.6).translate(q*.68,1.96,.95))}
  patch(C,(u,v)=>{const x=.7*u,l=lerp(-2.0,-2.33,v);return[x,1.887+.03*(1-u*u)+.012*Math.sin(v*Math.PI),l]},10,8);box(M.amber,0,1.885,-2.33,.3,.016,.012);put(M.trim,new THREE.ConeGeometry(.045,.11,12).scale(.5,1,1.5).translate(0,1.985,1.72));
  /* tail and underside */
  S.wrap(tail,-1,.62,.9995,.9,1.14,.02,18,10,.25);S.wrap(M.lamp,-1,.64,.76,.975,1.05,.026,6,5);S.wrap(M.chrome,-1,0,.6,.99,1.045,.022,16,6);S.wrap(M.gap,-1,0,.99,.722,.731,.004,20,1);S.wrap(C,-1,0,.9995,.4,.7,.045,30,12,.3);S.wrap(M.trim,-1,0,.8,.38,.45,.05,20,5);S.wrap(tail,-1,.7,.94,.6,.64,.052,8,5);{const l=S.at(-1,0,.86,.012)[2];box(M.plate,0,.86,l,.5,.12,.008)}
  for(const q of[-1,1])box(M.gap,q*.86,.34,R-.62,.26,.26,.014);cyl(M.chrome,.62,.36,-2.44,.032,.032,.16,'l');box(M.trim,0,.46,.05,1.5,.14,4.3);return{list:K.list(),F,R,track:.82,wy:.405,kind:'alloy'}}
/* ── the workhorse single-cab pickup, 5.2 m, 3.18 m between axles ── */
function pickup(tail){const K=kitOf(),{box,patch,cyl,bar,put}=K,F=1.55,R=-1.63,C=M.sand;
  const top=l=>l<.9?1.19:l<2.1?lerp(1.19,1.155,(l-.9)/1.2):lerp(1.155,1.09,clamp((l-2.1)/.2,0,1)**2);
  const S=shell(K,C,{W:.845,F,R,A:.47,wy:.44,sill:.47,belt:1.19,wide:.85,barrel:.035,flare:0,edge:.045,crown:.03,nl:1.98,nd:.3,nn:5.5,back:-.42,top,ridge:(l,x)=>l>.95?.028*(1-smooth(.4,.5,Math.abs(x)))*smooth(1,1.15,l)*(1-smooth(1.95,2.2,l)):0,
    cab:{wb:.8,wr:.69,roof:1.93,crown:.03,f1:.3,line:[[.98,1.18],[.74,1.5],[.5,1.8],[.4,1.895],[.2,1.93],[-.3,1.925],[-.4,1.88],[-.42,1.19]]}});
  patch(C,(u,v)=>[.84*u,lerp(.5,1.2,v),-.42],4,4);
  S.across(M.glass,.95,.49,.06);S.side(M.glass,-.24,.82,1.235,.085);patch(M.glass,(u,v)=>[.56*u,lerp(1.3,1.74,v),-.428],2,2);patch(M.gap,(u,v)=>{const l=.6+(v-.5)*.02,y=lerp(1.24,1.6,u);return[S.cx(l,y)+.008,y,l]},4,1);
  S.seam(.88,.52,1.19);S.seam(-.3,.5,1.19);S.hseam(.52,-.3,.88);patch(M.trim,(u,v)=>{const l=lerp(-.3,.92,u),y=1.2+v*.022;return[S.cx(l,y)+.01,y,l]},14,2);S.stripe(M.trim,-.38,1.02,.7,.75,.018);
  for(const q of[-1,1]){const x=S.Sx(-.16,1.05);box(M.trim,q*(x+.02),1.05,-.16,.035,.05,.17);box(M.chrome,q*(x+.034),1.06,-.16,.02,.02,.13);
    // flat black mirror on a tube arm
    bar(M.trim,[q*.82,1.22,.84],[q*1.03,1.25,.84],.012);bar(M.trim,[q*.8,1.42,.72],[q*1.03,1.42,.83],.01);box(M.trim,q*1.05,1.36,.84,.17,.27,.05);box(M.glass,q*1.05,1.36,.812,.145,.24,.004);
    // wide front flares of the V8 model, separate from the wing
    patch(C,(u,v)=>{const a=lerp(-.12,Math.PI+.12,u),r=.475+v*.1;return[(.85+.085*Math.sin(Math.min(1,v*1.5)*Math.PI/2+.25)*(1-v*.62))*1,.44+Math.sin(a)*r,F+Math.cos(a)*r]},30,8);box(M.amber,q*.875,.99,2.02,.02,.06,.13);
    cyl(M.trim,q*.0+.0,-9,0,.01,.01,.01)}
  patch(M.trim,(u,v)=>{const a=lerp(-.1,Math.PI+.1,u);return[.86+.06*Math.sin(v*Math.PI),.44+Math.sin(a)*(.468+v*.03),F+Math.cos(a)*(.468+v*.03)]},30,5);
  // bonnet scoop
  patch(C,(u,v)=>{const x=.24*u,l=lerp(1.2,1.72,v);return[x,1.225+.055*Math.sin(Math.min(1,(1-v)*0+v*1)*Math.PI*.5+.3)*(1-Math.max(0,u-.8)*5)*(v>.98?.7:1),l]},8,10);box(M.gap,0,1.245,1.722,.4,.035,.01);
  // snorkel up the right pillar
  bar(M.trim,[.87,1.12,1.18],[.88,1.24,.98],.042);bar(M.trim,[.88,1.22,1],[.77,1.86,.52],.042);put(M.trim,new THREE.CapsuleGeometry(.055,.07,6,12).translate(.76,1.95,-.53));
  /* nose: upright grille, square lamps with round reflectors, black steel bumper with tow hooks */
  S.wrap(M.trim,1,0,.62,.83,1.1,.02,16,8,.15);for(let i=0;i<4;i++)S.wrap(M.steel,1,0,.59,.865+i*.055,.885+i*.055,.04,16,4);S.wrap(M.chrome,1,0,.62,1.085,1.105,.036,16,4);S.wrap(M.trim,1,.63,.97,.84,1.08,.012,12,8);S.wrap(M.lamp,1,.645,.955,.855,1.07,.026,12,8,.2);
  for(const q of[-1,1]){const[x,y,l]=S.at(1,.79,.965,.012);put(M.chrome,new THREE.TorusGeometry(.082,.009,8,28).translate(q*x,y,-l-.012));put(M.proj,new THREE.SphereGeometry(.078,20,14).scale(1,1,.35).translate(q*x,y,-l))}
  {const l=S.at(1,0,.7,0)[2];put(M.trim,new THREE.CapsuleGeometry(.1,1.62,6,16).rotateZ(Math.PI/2).scale(1,1,.75).translate(0,.66,-l-.05));box(M.plate,0,.68,l+.132,.46,.11,.006);for(const q of[-1,1]){box(M.lamp,q*.62,.67,l+.128,.17,.07,.01);put(M.steel,new THREE.TorusGeometry(.045,.013,8,16).rotateY(Math.PI/2).translate(q*.38,.56,-l-.1));bar(M.trim,[q*.52,.7,l+.1],[q*.45,1.13,l+.09],.027)}bar(M.trim,[-.45,1.13,l+.09],[.45,1.13,l+.09],.027);bar(M.trim,[-.5,.9,l+.1],[.5,.9,l+.1],.02);for(const q of[-.24,.24]){put(M.trim,new THREE.CylinderGeometry(.085,.07,.07,20).rotateX(Math.PI/2).translate(q,1.22,-l-.08));put(M.lamp,new THREE.CircleGeometry(.075,20).rotateY(Math.PI).translate(q,1.22,-l-.117))}}
  /* pressed-steel bed: ribbed sides, wheel arches, tailgate, floor */
  const b0=-.5,b1=-2.78,bw=.84,by=.72,bh=1.16;for(const q of[-1,1]){box(C,q*bw,(by+bh)/2,(b0+b1)/2,.035,bh-by,b0-b1);box(C,q*bw,bh,(b0+b1)/2,.075,.04,b0-b1+.03);for(const l of[-.62,-.98,-1.63,-2.28,-2.66])box(C,q*(bw+.02),.94,l,.02,.36,.05);box(C,q*(bw+.012),.82,(b0+b1)/2,.02,.03,b0-b1);
    patch(C,(u,v)=>{const a=Math.PI*u,r=.475+v*.07;return[.845+.06*(1-v)*1,.44+Math.sin(a)*r,R+Math.cos(a)*r]},26,4);for(const d of[-1,1])box(C,q*.83,.62,R+d*.62,.04,.24,.2);box(M.bed,q*.72,.86,R,.24,.24,1.02);box(tail,q*.8,.93,b1-.03,.13,.2,.03);box(M.amber,q*.8,1.06,b1-.032,.13,.05,.03);for(const l of[-.9,-2.35])put(M.steel,new THREE.TorusGeometry(.03,.007,6,14).rotateY(Math.PI/2).translate(q*(bw+.035),1.02,-l))}
  box(C,0,(by+bh)/2,b0,1.68,bh-by,.035);box(C,0,(by+bh)/2,b1,1.44,bh-by,.035);box(C,0,bh,b1,1.68,.04,.07);for(let i=-3;i<=3;i++)box(C,i*.2,.94,b1-.02,.04,.34,.02);box(M.trim,0,.95,b1-.036,.22,.07,.014);box(M.bed,0,by,(b0+b1)/2,1.66,.04,b0-b1);for(let i=-7;i<=7;i++)box(M.bed,i*.105,by+.026,(b0+b1)/2,.045,.014,b0-b1-.05);
  // headboard and roll bar behind the cab, bumper, chassis rails, springs, exhaust, spare fuel
  for(const q of[-1,1]){bar(M.trim,[q*.76,1.14,-.56],[q*.7,2.02,-.56],.032);bar(M.trim,[q*.7,2,-.56],[q*.76,1.16,-1.2],.026);box(M.trim,q*.42,.56,-1.05,.09,.15,3.5);box(M.trim,q*.42,.42,R,.07,.04,1.2)}bar(M.trim,[-.7,2.02,-.56],[.7,2.02,-.56],.032);for(const x of[-.35,0,.35])bar(M.trim,[x,1.16,-.56],[x,2.02,-.56],.014);
  box(M.trim,0,.58,b1-.09,1.5,.1,.08);box(M.plate,0,.6,b1-.135,.46,.11,.006);cyl(M.steel,.7,.4,-2.2,.03,.03,.9,'l');box(M.trim,0,.5,.8,1.2,.2,2.4);cyl(M.trim,0,.42,F,.05,.05,1.4,'x');cyl(M.trim,0,.42,R,.05,.05,1.4,'x');put(M.trim,new THREE.SphereGeometry(.15,16,12).translate(0,.42,-R));
  for(const q of[-1,1]){box(M.trim,q*.72,.42,.28,.34,.03,.9);for(const l of[1.02,-2.18])box(M.gap,q*.76,.36,l,.24,.3,.014)}
  return{list:K.list(),F,R,track:.76,wy:.41,kind:'steel'}}
/* ── long black saloon, 5.2 m ── */
function saloon(tail,C){const K=kitOf(),{box,patch,cyl,bar,put}=K,F=1.62,R=-1.5,top=l=>l>.9?lerp(.985,.86,smooth(.9,2.3,l)):l<-1.7?lerp(1.0,1.04,smooth(-1.7,-2.4,l)):.985;
  const line=[[1.02,.98],[.62,1.22],[.2,1.41],[-.1,1.465],[-.6,1.475],[-1.05,1.44],[-1.5,1.3],[-2.02,1.03]];
  const S=shell(K,C,{W:.935,F,R,A:.385,wy:.345,sill:.24,belt:.98,wide:.66,barrel:.11,flare:.02,edge:.07,crown:.05,nl:1.9,nd:.72,nn:2.9,tl:-2.0,td:.56,tn:3.6,top,ridge:(l,x)=>l>.9?.014*Math.exp(-(((Math.abs(x)-.4)/.09)**2))*smooth(.9,1.3,l):0,cab:{wb:.84,wr:.6,roof:1.475,crown:.03,f1:.1,line}});
  S.across(M.glass,.96,.22,.07);S.across(M.glass,-1.42,-1.98,.09);S.side(M.glass,-.24,.78,1.0,.07);S.side(M.glass,-1.42,-.32,1.0,.07);
  for(const l of[-.28])patch(M.gap,(u,v)=>{const y=lerp(.99,1.4,v),L=l+(u-.5)*.07;return[S.cx(L,y)+.006,y,L]},1,8);patch(M.chrome,(u,v)=>{const l=lerp(-1.6,.86,u),y=.988+v*.016;return[S.cx(l,y)+.01,y,l]},20,2);patch(M.chrome,(u,v)=>{const l=lerp(-1.5,.3,u),y=S.ct(l)-.062+v*.012;return[S.cx(l,y)+.008,y,l]},20,1);
  S.seam(.86,.3,.97);S.seam(-.28,.28,.97);S.seam(-1.3,.55,.97);S.stripe(M.chrome,-1.0,1.1,.36,.375,.016);S.stripe(C,-1.0,1.1,.28,.36,.02);
  for(const l of[-.12,-1.12])for(const q of[-1,1])put(M.chrome,new THREE.CapsuleGeometry(.014,.17,4,8).rotateX(Math.PI/2).translate(q*(S.Sx(l,.82)+.024),.82,-l));for(const q of[-1,1]){put(C,new THREE.SphereGeometry(.105,16,12).scale(1,.68,.62).translate(q*1.03,1.05,-.72));box(M.trim,q*.92,1.0,.72,.14,.04,.07)}
  // upright chrome radiator with three broad bars, swept lamps, wide lower intakes
  S.wrap(M.gap,1,0,.36,.5,.83,.012,12,10,.1);for(let i=0;i<3;i++)S.wrap(M.chrome,1,0,.355,.565+i*.085,.59+i*.085,.034,12,4);const pt=[],add=(c,y)=>{const[x,Y,l]=S.at(1,Math.abs(c),y,.024);pt.push(new THREE.Vector3(Math.sign(c)*x,Y,-l))},rt=[[0,.845],[.3,.845],[.375,.82],[.37,.65],[.32,.5],[.26,.485]];for(const[c,y]of rt)add(c+1e-6,y);add(1e-6,.482);for(const[c,y]of rt.slice(1).reverse())add(-c,y);put(M.chrome,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt,true,'centripetal'),90,.018,8,true));
  S.wrap(M.lamp,1,.46,.975,u=>lerp(.63,.7,u),u=>lerp(.8,.84,u),.014,20,8,.15);for(const c of[.6,.76]){const[x,y,l]=S.at(1,c,.735,.01);for(const q of[-1,1])put(M.proj,new THREE.SphereGeometry(.055,14,10).scale(1,1,.5).translate(q*x,y,-l))}S.wrap(C,1,0,.999,.24,.5,.03,28,8,.3);S.wrap(M.gap,1,0,.45,.3,.42,.036,14,5,.2);S.wrap(M.gap,1,.55,.9,.3,.42,.036,10,5,.2);S.wrap(M.chrome,1,.55,.92,.345,.36,.045,10,2);{const l=S.at(1,0,.44,.04)[2];box(M.plate,0,.445,l,.5,.1,.008)}
  S.wrap(tail,-1,.5,.985,.72,.92,.014,16,8,.2);S.wrap(M.chrome,-1,0,.5,.875,.9,.02,12,3);S.wrap(C,-1,0,.999,.26,.6,.03,24,8,.3);S.wrap(M.gap,-1,0,.99,.66,.668,.004,18,1);for(const q of[-1,1])S.wrap(M.chrome,-1,.5,.68,.3,.37,.036,6,4,.2);{const l=S.at(-1,0,.77,.02)[2];box(M.plate,0,.77,l,.5,.11,.008)}
  box(M.trim,0,.3,.05,1.5,.1,4.4);return{list:K.list(),F,R,track:.8,wy:.345,kind:'alloy',ws:.86}}
/* ── upright boxy off-roader, 4.7 m ── */
function boxer(tail,C){const K=kitOf(),{box,patch,cyl,bar,put}=K,F=1.42,R=-1.43,top=l=>l>.75?lerp(1.2,1.18,smooth(.75,2,l)):1.2;
  const S=shell(K,C,{W:.86,F,R,A:.46,wy:.42,sill:.45,belt:1.2,wide:.85,barrel:.012,flare:0,edge:.03,crown:.015,nl:2.02,nd:.16,nn:7,tl:-2.12,td:.12,tn:10,top,cab:{wb:.83,wr:.755,roof:1.93,crown:.02,f1:.3,line:[[.88,1.19],[.72,1.55],[.58,1.86],[.5,1.915],[.3,1.93],[-1.95,1.925],[-2.1,1.89],[-2.2,1.2]]}});
  S.across(M.glass,.85,.61,.06);S.side(M.glass,-.12,.76,1.24,.1);S.side(M.glass,-1.02,-.22,1.24,.1);S.side(M.glass,-1.92,-1.14,1.24,.1);patch(M.glass,(u,v)=>[.6*u,lerp(1.32,1.76,v),-2.18+.035*(1-v)-.02],2,2);
  S.seam(.78,.52,1.19);S.seam(-.17,.52,1.19);S.seam(-1.07,.62,1.19);S.stripe(M.trim,-2,1.95,.86,.93,.02);S.stripe(M.chrome,-2,1.95,.885,.9,.026);
  for(const c of[F,R])patch(M.trim,(u,v)=>{const a=lerp(-.12,Math.PI+.12,u),r=.47+v*.08;return[.86+.075*Math.sin(Math.min(1,v*1.6)*Math.PI/2+.2)*(1-v*.5),.42+Math.sin(a)*r,c+Math.cos(a)*r]},24,6);
  for(const q of[-1,1]){for(const l of[0,-.92]){box(M.trim,q*.885,1.05,l,.03,.05,.16)}put(M.amber,new THREE.SphereGeometry(.055,14,10).scale(1.2,.7,1.6).translate(q*.68,1.215,-1.78));box(C,q*1.0,1.33,.68,.2,.2,.1);box(M.trim,q*.9,1.27,.68,.12,.05,.05);bar(M.trim,[q*.93,.4,.85],[q*.93,.4,-.85],.035);cyl(M.chrome,q*.8,.36,.1,.035,.035,.5,'l')}
  S.wrap(M.gap,1,0,.6,.86,1.13,.012,12,8,.1);for(let i=0;i<3;i++)S.wrap(M.satin,1,0,.59,.9+i*.08,.925+i*.08,.03,12,3);S.wrap(M.chrome,1,0,.62,1.125,1.145,.028,12,3);
  for(const q of[-1,1]){const[x,y,l]=S.at(1,.8,1.0,.012);put(M.chrome,new THREE.TorusGeometry(.115,.014,8,28).translate(q*x,y,-l));put(M.lamp,new THREE.SphereGeometry(.105,20,12).scale(1,1,.3).translate(q*x,y,-l+.01));put(M.proj,new THREE.SphereGeometry(.05,12,8).scale(1,1,.4).translate(q*x,y,-l-.025))}
  S.wrap(C,1,0,.999,.5,.76,.09,20,8,.2);S.wrap(M.gap,1,0,.5,.55,.68,.095,12,4,.2);{const l=S.at(1,0,.7,.1)[2];box(M.plate,0,.72,l,.5,.1,.008);for(const q of[-1,1])box(M.lamp,q*.66,.63,l,.16,.06,.02)}
  S.wrap(C,-1,0,.999,.5,.72,.07,18,6,.2);for(const q of[-1,1])box(tail,q*.7,.8,-2.27,.2,.09,.03);put(M.trim,new THREE.CylinderGeometry(.37,.37,.2,28).rotateX(Math.PI/2).translate(.1,1.08,2.36));put(M.chrome,new THREE.TorusGeometry(.37,.02,8,30).translate(.1,1.08,2.47));put(C,new THREE.CylinderGeometry(.33,.33,.02,28).rotateX(Math.PI/2).translate(.1,1.08,2.475));
  box(M.trim,0,.5,0,1.4,.14,4.2);return{list:K.list(),F,R,track:.76,wy:.405,kind:'alloy'}}
const BUILD={cruiser:t=>wagon(t,M.black),lexus:t=>wagon(t,M.white,true),saloon:t=>saloon(t,M.black),boxer:t=>boxer(t,M.black)};
/* a whole motorcade. Each model exists twice, close-up and simplified; every frame the cars nearest the camera take the detailed one.
   One instanced mesh per material, wheels baked in; escorts carry a flashing light bar. */
export function buildFleet(kinds,near=9){const G=new THREE.Group(),tail=std(0x9c0a0e,.12,.2,{emissive:0xff1408,emissiveIntensity:.6,side:THREE.DoubleSide}),sets={},m4=new THREE.Matrix4(),N=kinds.length;
  for(const k of new Set(kinds))for(const lod of[0,1]){LQ=lod?.24:.5;const n=lod?kinds.filter(q=>q===k).length:Math.min(near,kinds.filter(q=>q===k).length),mark={},c=BUILD[k](mark),W=lod?[[M.tyre,new THREE.CylinderGeometry(.4,.4,.26,14).rotateZ(Math.PI/2)],[M.alloy,new THREE.CylinderGeometry(.24,.24,.275,10).rotateZ(Math.PI/2)]]:wheel(c.kind),by=new Map();
    for(const[m,g]of c.list){if(lod&&[M.leather,M.wood,M.dash,M.gold,M.ash,M.proj,M.gap,M.amber,M.fog,M.clear,M.satin,M.plate].includes(m))continue;by.set(m,[g])}
    for(const l of[c.F,c.R])for(const q of[1,-1])for(const[m,g]of W){const h=g.clone().applyMatrix4(m4.makeScale(q*(c.ws||1),c.ws||1,c.ws||1).setPosition(q*c.track,c.wy,-l));if(q<0){const I=h.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}}(by.get(m)||by.set(m,[]).get(m)).push(h)}
    const ims=[...by].map(([m,l])=>{const im=new THREE.InstancedMesh(merge(l),m===mark?tail:m,n);im.castShadow=lod?[M.black,M.white].includes(m):!m.transparent;im.receiveShadow=!lod;im.frustumCulled=false;for(let i=0;i<n;i++)im.setColorAt(i,new THREE.Color(1,1,1));if(m.transparent)im.renderOrder=2;G.add(im);return im});sets[k+lod]={ims,n,used:0}}LQ=1;
  // roof bars: housing, a blue half and a red half that take turns
  const bar=kinds.map((k,i)=>k!=='saloon'&&i%3===0),nb=bar.filter(Boolean).length,L=[[new THREE.BoxGeometry(1.1,.07,.24),M.trim,0],[new THREE.BoxGeometry(.5,.1,.2).translate(-.27,.05,0),new THREE.MeshBasicMaterial({color:new THREE.Color(.3,1.1,9)}),1],[new THREE.BoxGeometry(.5,.1,.2).translate(.27,.05,0),new THREE.MeshBasicMaterial({color:new THREE.Color(9,.4,.3)}),2]].map(([g,m,t])=>{const im=new THREE.InstancedMesh(g,m,nb);im.frustumCulled=false;G.add(im);return{im,t}});
  const sc=new THREE.Vector3(1.7,1.7,1.7),col=new THREE.Color(),P=kinds.map(()=>new THREE.Vector3()),Q=kinds.map(()=>new THREE.Quaternion()),shade=new Float32Array(N).fill(1),up=new THREE.Vector3(),order=kinds.map((_,i)=>i),D=new Float32Array(N);
  return{G,tail,place(j,p,q){P[j].copy(p);Q[j].copy(q)},burn(j,v){shade[j]=v},
    draw(eye,t){for(let i=0;i<N;i++)D[i]=P[i].distanceToSquared(eye);order.sort((a,b)=>D[a]-D[b]);for(const s of Object.values(sets))s.used=0;let nl=0;
      order.forEach((j,r)=>{const hi=r<near&&D[j]<32400&&sets[kinds[j]+0].used<sets[kinds[j]+0].n,s=sets[kinds[j]+(hi?0:1)],i=s.used++;m4.compose(P[j],Q[j],sc);col.setScalar(shade[j]);for(const im of s.ims){im.setMatrixAt(i,m4);im.setColorAt(i,col)}
        if(bar[j]&&shade[j]>.5){up.set(0,(kinds[j]==='boxer'?1.99:2.02)*1.7,.1).applyQuaternion(Q[j]).add(P[j]);m4.compose(up,Q[j],sc);for(const{im}of L)im.setMatrixAt(nl,m4);nl++}});
      for(const s of Object.values(sets))for(const im of s.ims){im.count=s.used;im.visible=s.used>0;im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}
      const f=Math.floor(t*7)%4;for(const{im,t:k}of L){im.count=nl;im.visible=nl>0&&(k===0||(k===1?f===0||f===1:f===2||f===3));im.instanceMatrix.needsUpdate=true}}}}
const made={};
export function buildCar(kind,color='black'){const tail=std(0x9c0a0e,.12,.2,{emissive:0xff1408,emissiveIntensity:.25,side:THREE.DoubleSide}),id=kind+color,c=made[id]||(made[id]=(()=>{const mark={},p=kind==='cruiser'?wagon(mark,color==='white'?M.white:M.black):pickup(mark);return{...p,mark}})());
  const g=new THREE.Group(),wheels=[];const add=(m,geo,p)=>{const o=new THREE.Mesh(geo,m===c.mark?tail:m);o.castShadow=o.receiveShadow=!m.transparent;if(m.transparent)o.renderOrder=2;p.add(o)};for(const[m,geo]of c.list)add(m,geo,g);
  const W=made['w'+c.kind]||(made['w'+c.kind]=wheel(c.kind));for(const l of[c.F,c.R])for(const q of[1,-1]){const s=new THREE.Group(),r=new THREE.Group();s.position.set(q*c.track,c.wy,-l);if(q<0)s.scale.x=-1;s.add(r);for(const[m,geo]of W)add(m,geo,r);g.add(s);wheels.push({s,r,front:l>0,q})}
  return{g,wheels,tail,base:c.F-c.R,F:c.F,R:c.R}}
