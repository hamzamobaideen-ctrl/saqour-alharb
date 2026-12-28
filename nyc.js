/* the big city: a long island between two rivers. Numbered-street grid (a street every 90 m, an avenue every 270 m), a great park,
   brick and limestone blocks with setbacks and water tanks, glass towers, a square of giant screens, bridges, ferries and yellow cabs.
   Everything is built from code; the screens carry invented adverts. */
import {THREE,V,clamp,lerp,smooth,hash2,canvasTex,camera} from './core.js';
import {collapse,LOTS} from './wfc.js';
export const TL=90,COLS=27,ROWS=94,Y=12,px=i=>1890+i*TL,pz=j=>-7050+j*TL;
const PARK={i0:7,i1:16,j0:9,j1:38}; // columns of the bounding avenues, rows of the bounding streets
const SQ={i:7,j0:48,j1:53};         // the square of screens: a wide plaza on the east side of this avenue
const colMin=j=>pz(j)>1000?7:pz(j)>620?4:1,colMax=j=>pz(j)>1000?16:pz(j)>620?19:pz(j)>150?22:25;
const inPark=(i,j)=>i>PARK.i0&&i<PARK.i1&&j>PARK.j0&&j<PARK.j1;
const road=(i,j)=>j>=0&&j<ROWS&&i>=colMin(j)&&i<=colMax(j)&&!inPark(i,j)&&(i%3===1||(j>0||i%3===1));
/* N=1 E=2 S=4 W=8 */
export const mask=(i,j)=>{if(!road(i,j))return 0;let m=0;if(i%3===1){if(road(i,j-1))m|=1;if(road(i,j+1))m|=4}if(road(i+1,j))m|=2;if(road(i-1,j))m|=8;return m};
/* ── the ground under it ── */
const west=z=>1826+smooth(560,1500,z)*560,east=z=>4292-smooth(60,1500,z)*900,Z0=-7170,Z1=1560;
const box=(x,z,x0,x1,z0,z1)=>{const dx=Math.max(x0-x,x-x1),dz=Math.max(z0-z,z-z1);return dx>0&&dz>0?Math.hypot(dx,dz):Math.max(dx,dz)};
export function lay(x,z,hills){
  const land=box(x,z,west(z),east(z),Z0,Z1),far=smooth(1700,5200,z)*900;
  const water=Math.max(box(x,z,1255-far*.6,4990+far,-9400,7000),-land);
  if(land<0)return 7*smooth(0,-60,land);
  const wet=smooth(12,-70,water);
  return lerp(12+hills*flat(x,z),-26,wet)}
export const flat=(x,z)=>smooth(150,2400,box(x,z,-1500,8700,-9000,3200))*smooth(4200,7500,Math.hypot(x-1500,z+2100));
/* Broadway: the old road that cuts across the grid from the corner of the park */
export const BW={z0:-3630,z1:620,k:.235,x:z=>2310+.235*(z+3630)};
/* ── facades ── one material, seven ways of building a wall, chosen per building with `sty`:
   0 curtain wall: glass hung on metal mullions   1 brick with sash windows   2 limestone piers with recessed spandrels   3 square concrete grid
   4 ribbon windows   5 as 2 but floodlit after dark   6 limestone with punched windows
   Everything in the wall has depth: `bh` is its relief in metres (feeds the normal) and `cast` the shadow a pier or lintel throws into the recess. */
export function facades(night,sunC,sunD){
  const m=new THREE.MeshStandardMaterial({envMapIntensity:1.2});m.customProgramCacheKey=()=>'nyc-wall2';
  m.onBeforeCompile=s=>{s.uniforms.night=night;s.uniforms.sunC=sunC;s.uniforms.sunD=sunD;
  s.vertexShader='attribute float sty;varying vec3 wP,wN,vL,vZ,vO;varying float vT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 wp4=modelMatrix*instanceMatrix*vec4(position,1.);wP=wp4.xyz;wN=normal;vL=position;vZ=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vO=instanceMatrix[3].xyz;vT=sty;`);
  s.fragmentShader=`varying vec3 wP,wN,vL,vZ,vO;varying float vT;uniform float night;uniform vec3 sunC,sunD;
   float nk(){return night*night*smoothstep(.35,1.,night);}float r1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   float r2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(r1(i),r1(i+vec2(1,0)),f.x),mix(r1(i+vec2(0,1)),r1(i+1.),f.x),f.y);}\n`+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
   int st=int(vT+.5);bool sx=abs(wN.x)>.5,office=st==0||st==3||st==4,lime=st==2||st==5||st==6;float W=sx?vZ.z:vZ.x,uu=((sx?vL.z:vL.x)+.5)*W,yy=vL.y*vZ.y,bs=r1(floor(vO.xz*.37));
   float pitch=st==0?1.55:st==1?3.3:st==3?6.:st==4?5.:st==6?3.5:2.9;float nx=max(1.,floor(W/pitch+.5)),pw=W/nx,fh=st==3?4.8:st==0?3.9:3.6;
   vec2 cell=vec2(uu/pw,yy/fh),f=fract(cell),fw=fwidth(vec2(uu,yy));
   vec4 op=st==0?vec4(.035,.965,.26,.985):st==1?vec4(.27,.73,.24,.78):st==3?vec4(.13,.87,.13,.87):st==4?vec4(.01,.99,.4,.88):st==6?vec4(.29,.71,.2,.78):vec4(.24,.76,.3,.86);
   float aa=clamp(max(fw.x/pw,fw.y/fh)*1.6-.3,0.,1.),nr=1.-aa,cov=(op.y-op.x)*(op.w-op.z);
   float roof=step(.5,wN.y),top=vZ.y-yy;
   float inx=step(op.x,f.x)*step(f.x,op.y),iny=step(op.z,f.y)*step(f.y,op.w),win=mix(inx*iny,cov,aa)*(1.-roof);
   if(st!=0)win*=step(1.8,top);
   vec3 tint=diffuseColor.rgb,room=vec3(0.),flood=vec3(0.);float glass=0.,bh=0.,shd=0.,frame=0.,span=0.;
   /* who is home: offices light whole floors in cool white, flats light single rooms in warm colours */
   float dusk=.34*(1.-smoothstep(.3,1.,night)),litK=min(.97,mix(.42,.8,bs)+dusk);vec2 rid=st==0?vec2(floor(cell.x*.5),floor(cell.y)):floor(cell);
   float lit=office?step(mix(.55,.85,bs)+dusk,r1(vec2(floor(cell.y),bs*77.)))*step(.12,r1(floor(rid/vec2(3.,1.))+bs*9.)):0.;lit=max(lit,step(litK+(office?.1:0.),r1(rid+bs*91.)));
   vec3 lampC=office?mix(vec3(1.,.86,.62),vec3(.84,.93,1.),r1(vec2(floor(cell.y),bs*13.)))*(.2+.55*r1(vec2(floor(cell.y),bs*31.)))*(.6+.4*r1(rid+3.)):mix(vec3(1.,.6,.27),vec3(1.,.82,.58),r1(rid+bs*3.));
   bool shop=vO.y<13.&&yy<4.6&&vZ.y>12.&&roof<.5;float bay=floor(uu/6.),bx=fract(uu/6.),sign_=0.;
   if(shop){win=step(.06,bx)*step(bx,.94)*step(.55,yy)*step(yy,3.25);sign_=step(.02,bx)*step(bx,.98)*step(3.45,yy)*step(yy,4.25);lit=step(.25,r1(vec2(bay,bs*50.)));bh=win>.5?-.35:0.;}
   else if(roof<.5&&aa<1.){
     /* depth of the wall, and the shadow its edges throw */
     float dep=st==0?-.1:st==3?.75:st==4?.18:.32,Sn=max(dot(sunD,wN),0.),Su=sx?sunD.z:sunD.x;vec2 so=dep*vec2(abs(Su),sunD.y)/max(Sn,.12);
     bool rec=st==2||st==5?inx>.5&&top>1.8:inx*iny>.5&&(st==0||top>1.8);
     if(dep>0.&&rec){float du=(Su>0.?op.y-f.x:f.x-op.x)*pw,dy=(op.w-f.y)*fh;shd=max(step(du,so.x),(st==2||st==5)?0.:step(dy,so.y))*step(.02,Sn);bh=-dep;}
     else if(st==0)bh=inx*iny>.5?0.:.12;
     if(inx*iny>.5&&st!=0){vec2 g=min(vec2(f.x-op.x,f.y-op.z),vec2(op.y-f.x,op.w-f.y))*vec2(pw,fh);frame=step(min(g.x,g.y),.09);if(st==1||st==6||st==2||st==5)frame=max(frame,step(abs((f.y-op.z)*fh-(op.w-op.z)*fh*.52),.05));if(st==3||st==4)frame=max(frame,step(abs(fract((f.x-op.x)*3./(op.y-op.x))-.5),.02));frame*=nr;}
     if(st==2||st==5)span=inx*(1.-iny)*step(1.8,top);}
   if(win>0.&&aa<1.&&!shop){vec3 rd=normalize(wP-cameraPosition);vec3 ray=vec3(sx?rd.z:rd.x,rd.y,max(-dot(rd,wN),.02));
     vec3 size=vec3(st==0?pw*4.:pw*2.,fh,office?9.:5.);vec2 id=floor(vec2(uu,yy)/size.xy);float seed=r1(id+bs*37.);
     vec3 p=vec3(vec2(uu,yy)-id*size.xy,0.);vec3 t=(step(0.,ray)*size-p)/(ray+vec3(1e-5)*sign(ray+1e-6));
     float k=min(t.x,min(t.y,t.z));vec3 q=(p+ray*k)/size;
     vec3 wall=office?mix(vec3(.62,.63,.62),vec3(.5,.56,.6),fract(seed*7.)):mix(vec3(.66,.55,.42),mix(vec3(.42,.52,.55),vec3(.7,.66,.6),fract(seed*7.)),step(.4,fract(seed*3.)));vec3 li=vec3(0.);
     if(k==t.y){if(ray.y>0.){room=vec3(.72);li=vec3(2.6)*(office?step(abs(fract(q.x*2.)-.5),.3)*step(abs(fract(q.z*4.)-.5),.16):smoothstep(.2,.05,length(q.xz-.5)));}else room=office?vec3(.2,.22,.25):vec3(.3,.2,.13);}
     else if(k==t.x)room=wall*.8;
     else{room=wall;float pic=step(abs(q.x-.3-fract(seed*11.)*.4),.12)*step(abs(q.y-.62),.13);room=mix(room,vec3(fract(seed*13.),fract(seed*17.),fract(seed*19.))*.6,pic*.8);
       room*=1.-.75*step(q.y,office?.27:.34)*step(abs(fract(q.x*(office?3.:1.)+seed)-.5),.3);float hx=(q.x-fract(seed*43.))*size.x,hy=q.y*fh;room*=1.-.85*step(.7,fract(seed*47.))*step(length(vec2(hx*1.6,(hy-1.)*.55)),.42);}
     room*=1.-.3*q.z*(1.-lit);
     float bl=fract(seed*31.),blind=step(1.-fract(seed*29.)*.75,(f.y-op.z)/(op.w-op.z))*step(.5,bl);room=mix(room,office?vec3(.55,.56,.55)*(.8+.2*step(.5,fract(yy*9.))):vec3(.66,.6,.5),blind);li*=1.-blind;
     float fres=.05+.95*pow(1.-ray.z,5.);glass=nr*(1.-fres);
     float fall=office?1.:.55+.9*exp(-dot(q.xy-vec2(.5,.7),q.xy-vec2(.5,.7))*5.);
     room=room*(sunC*.1+vec3(.05))*(1.-.4*lit)+(room*fall+li)*lampC*lit*(.07+nk()*.9);
     if(!office&&fract(seed*53.)>.93)room+=vec3(.12,.25,.6)*night*(.6+.4*step(.5,fract(seed*7.+night)));
     room*=1.-.9*frame;}
   if(aa>0.&&!shop){ /* far away single panes blur together: light whole groups of rooms instead, so the skyline keeps its sparkle */
     float A=max(fw.x/pw,fw.y/fh),L=exp2(floor(log2(max(A*2.2,1.))));vec2 gid=floor(cell/vec2(L*(st==0?2.:1.),L));lit=mix(lit,pow(r1(gid+bs*91.),4.+litK*3.)*(office?1.7:2.6),aa);}
   /* the wall itself */
   float stain=mix(1.,.84+.32*r2(vec2(uu*.22+bs*50.,yy*.045)),step(.5,vT));vec3 wall=tint*stain;
   if(st==0)wall=mix(vec3(.36,.37,.39),tint,.35);
   if(lime){ /* limestone ashlar: staggered blocks, thin joints, each stone its own tone, fossils and streaks */
     float bhh=yy<9.?1.1:.8,bw=yy<9.?2.2:1.6,row=floor(yy/bhh);vec2 bk=vec2(uu/bw+.5*mod(row,2.),yy/bhh),bf=fract(bk);vec2 e=min(bf,1.-bf)*vec2(bw,bhh);float jw=yy<9.?.05:.018,j=1.-smoothstep(jw,jw+max(fw.x,fw.y)*1.2,min(e.x,e.y));
     float jn=clamp(1.-max(fw.x/bw,fw.y/bhh)*2.5,0.,1.);wall*=mix(1.,.9+.2*r1(floor(bk)+bs*17.),jn);wall*=mix(vec3(1.),mix(vec3(1.03,1.,.94),vec3(.95,.97,1.),r1(floor(bk)*1.7+3.)),jn);
     wall*=1.-.42*j*jn;wall*=.95+.1*r2(vec2(uu,yy)*2.3)*nr;bh-=j*.04*jn*(1.-inx*iny);
     wall*=1.-.22*smoothstep(.55,.9,r2(vec2(uu*1.3+bs*9.,yy*.05)))*(1.-smoothstep(0.,60.,top)*.6);}
   else if(st==1){vec2 br=vec2(uu/.42+.5*mod(floor(yy/.15),2.),yy/.15);float bn=clamp(1.4-max(fw.x/.42,fw.y/.15)*3.,0.,1.);vec2 bf=fract(br);wall*=mix(1.,(.8+.35*r1(floor(br)))*(1.-.35*max(step(bf.x,.05),step(bf.y,.12))),bn);wall*=.95+.1*r1(floor(vec2(uu/1.1,yy/.55)))*nr;}
   else if(st==3||st==4)wall*=1.-.25*step(fract(yy/fh),.02)*nr;
   if(st==2||st==5){wall=mix(wall,mix(tint*.42,vec3(.2,.21,.22),.35),mix(span,.4*(op.y-op.x),aa));wall*=1.-.16*step(.9,fract(cell.x/3.))*nr;if(span>.5)wall*=1.-.25*step(.8,fract(f.y*7.))*nr;}
   if(st==1||st==6){float sil=inx*step(op.z-.05,f.y)*step(f.y,op.z)+step(op.x-.03,f.x)*step(f.x,op.y+.03)*step(op.w,f.y)*step(f.y,op.w+.07);wall=mix(wall,vec3(.62,.59,.53)*stain,sil*nr*step(1.8,top));bh+=sil*.08;
     float run=step(op.x,f.x)*step(f.x,op.y)*step(f.y,op.z-.05);wall*=1.-.13*run*nr;
     if(yy<12.&&yy>11.4||top<1.6&&top>.5){wall*=1.2;bh+=.25;}wall*=1.-.3*step(1.6,top)*step(top,2.1);}
   if(lime&&top<1.4){wall*=1.08;bh+=.2;}
   if(shop)wall*=.6;
   vec3 rf=mix(vec3(.1,.1,.105),mix(vec3(.2,.19,.18),vec3(.42,.41,.39),step(.6,fract(bs*9.))),step(.35,fract(bs*5.)))*(.7+.6*r2(wP.xz*.16));
   vec2 ed=(.5-abs(vL.xz))*vZ.xz;float par=1.-step(.7,min(ed.x,ed.y));rf=mix(rf,tint*.9,par);rf*=1.-.35*smoothstep(2.6,.7,min(ed.x,ed.y))*(1.-par);
   float pr=r1(floor(cell)+bs*23.);vec3 pane=st==0?tint*mix(.24+.1*pr,.6,aa):mix(vec3(.05,.06,.07),vec3(.1,.11,.12),aa);
   if(st==0&&inx>.5&&iny<.5)wall=mix(wall,tint*.32,.75*nr); /* spandrel glass between floors */
   pane=mix(pane,st==1||st==6?vec3(.5,.48,.44):vec3(.12,.12,.13),frame);
   if(st==1&&r1(floor(cell)+bs*61.)>.86&&abs(f.x-.5)<.13&&f.y<op.z+.12&&f.y>op.z-.02&&aa<.5&&top>4.){pane=vec3(.45,.45,.43)*(.7+.3*step(.4,fract(yy*14.)));win=0.;wall=pane;bh+=.3;}
   diffuseColor.rgb=mix(mix(wall,pane,win)*(1.-.55*shd*nr),rf,roof);
   if(st==5)flood=tint*vec3(2.3,.4,.07)*(1.-win*.7)*smoothstep(.5,1.1,night)*1.1*(.55+.6*smoothstep(0.,18.,yy))*(1.-roof*.7);
   if(shop){vec3 sc=mix(mix(vec3(.75,.12,.1),vec3(.1,.35,.7),r1(vec2(bay,3.))),mix(vec3(.95,.7,.15),vec3(.1,.55,.35),r1(vec2(bay,7.))),step(.5,r1(vec2(bay,bs*5.))));
     float shelf=.45+.55*step(.3,fract(yy*1.4))*r1(vec2(floor(uu*2.2),floor(yy*1.4)));room=mix(vec3(1.,.76,.45),vec3(.95,.95,1.),r1(vec2(bay,11.)))*shelf*lit*(.05+nk()*.55);
     diffuseColor.rgb=mix(diffuseColor.rgb,sc*.6,sign_);float tx=step(.18,bx)*step(bx,.82)*step(3.65,yy)*step(yy,4.05)*step(.35,r1(vec2(floor(uu*3.),bay)));flood+=sign_*(sc*.35+vec3(1.,.95,.85)*tx*.9)*night*night*1.1;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),tx*sign_);}`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(st==0?.38:.88,st==0?.05:.12,win*(1.-frame));')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=st==0?mix(.7,mix(.5,.9,aa),win):win*.3;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(roof<.5&&aa<1.){vec3 qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition),R1=cross(qy,normal),R2=cross(normal,qx);float det=dot(qx,R1);vec2 dh=clamp(vec2(dFdx(bh),dFdy(bh)),-.13,.13);
     normal=normalize(abs(det)*normal-sign(det)*(dh.x*R1+dh.y*R2)*.55*nr);
     if(st==0&&win>.3){ /* no two panes hang quite true, so each one catches a slightly different piece of sky */
       vec3 tl=vec3(r1(floor(cell)+bs*5.)-.5,r1(floor(cell)+bs*8.)-.5,r1(floor(cell)+bs*3.)-.5);normal=normalize(normal+(viewMatrix*vec4(tl*.028,0.)).xyz*nr);}}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=room*(shop?1.:glass)*win+flood+lampC*lit*win*nk()*aa*1.05*(shop?0.:1.);')
   .replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=win>.5?3.+.75*win:1.;')};
  return m}
const BRICK=[0xa58d78,0x9a7462,0x74493c,0xb9b0a3,0x8a8680,0x5c4840,0xc8c2b6,0x8f6555,0xa89b8b,0x6e6b69,0x9c9389],STONE=[0xbdb3a2,0xb3a593,0xcac4b8,0xa9a196,0xa3917f],GLASS=[0x6f97b8,0x2f6f6c,0x22303c,0x171b20,0x7fa39c,0x4f6b8c,0x9aa9b8,0x33505f];
/* adds light without touching the alpha channel, which carries the mirror marks */
const ADD={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,premultipliedAlpha:true};
const plain=(c,r=.8,m=0,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
/* bars and boxes gathered into one mesh */
function kit(){const pos=[],nor=[],cl=[],M=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color(),up=V(0,1,0);
  const add=(g0,color)=>{const g=g0.index?g0.toNonIndexed():g0;c.set(color);const p=g.attributes.position.array,n=g.attributes.normal.array;for(let i=0;i<p.length;i++){pos.push(p[i]);nor.push(n[i])}for(let i=0;i<p.length/3;i++)cl.push(c.r,c.g,c.b)};
  return{add,box:(x,y,z,w,h,d,color)=>add(new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),color),
    bar(a,b,r,color){const d=b.clone().sub(a),l=d.length();add(new THREE.BoxGeometry(r,l,r).applyMatrix4(M.compose(a.clone().addScaledVector(d,.5),q.setFromUnitVectors(up,d.normalize()),V(1,1,1))),color)},
    geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));return g}}}
const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
/* sixteen invented adverts */
function adverts(){return paint(1024,1024,g=>{const N=256;g.textAlign='center';g.textBaseline='middle';
  const T=(s,x,y,z,c,w=900)=>{g.fillStyle=c;g.font=`${w} ${z}px "Segoe UI",Tahoma,Arial,sans-serif`;g.fillText(s,x,y,236)};
  const G=(a,b,h)=>{const q=h?g.createLinearGradient(0,0,N,0):g.createLinearGradient(0,0,0,N);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,0,N,N)};
  const disc=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
  const A=[()=>{G('#ff2d55','#7a0bd6');T('صقور الحرب',128,110,50,'#fff');T('WAR FALCONS',128,172,28,'#ffe14d')},
   ()=>{G('#00d0c0','#0060ff');disc(128,118,64,'#ff3b30');disc(106,96,16,'#ffb0a8');T('POMELO',128,216,40,'#fff')},
   ()=>{G('#fff','#ffd9ec');for(let i=0;i<5;i++)disc(52+i*38,110+(i%2)*26,28,['#ff5fa2','#ffc93c','#5ad1ff','#8f6bff','#62d26f'][i]);T('CANDY LAB',128,212,34,'#d6247a')},
   ()=>{G('#0a0a12','#1a1040');for(let i=0;i<16;i++){g.fillStyle=`hsl(${i*22},100%,58%)`;const h=40+90*Math.abs(Math.sin(i*1.3));g.fillRect(14+i*14.4,170-h,10,h)}T('RADIO 99',128,214,38,'#fff')},
   ()=>{G('#ffcc00','#ff7a00');T('قهوة',128,96,84,'#3a1400');T('الصبح بدري',128,182,36,'#3a1400',700)},
   ()=>{G('#e30613','#a00010');T('SALE',128,104,92,'#fff');T('70% OFF',128,186,42,'#ffe14d')},
   ()=>{G('#021b3a','#0b4fa0');g.fillStyle='#fff';g.beginPath();g.moveTo(40,150);g.lineTo(216,96);g.lineTo(150,128);g.lineTo(160,166);g.lineTo(128,140);g.closePath();g.fill();T('FLY AMMAN',128,212,38,'#fff')},
   ()=>{G('#f29cb7','#f7c9a5');g.fillStyle='#a5402d';g.fillRect(48,60,160,120);g.fillStyle='#f7c9a5';for(let i=0;i<4;i++)g.fillRect(64+i*36,84,16,96);g.fillStyle='#a5402d';g.beginPath();g.moveTo(38,62);g.lineTo(128,20);g.lineTo(218,62);g.fill();T('PETRA',128,216,44,'#7a2416')},
   ()=>{G('#00e676','#007a4d');T('LUMO',128,100,72,'#fff');T('phone 12',128,168,34,'#d8ffe9',600)},
   ()=>{G('#111','#333');disc(128,110,70,'#f5f5f5');disc(128,110,58,'#111');g.strokeStyle='#ffcf5a';g.lineWidth=7;g.beginPath();g.moveTo(128,110);g.lineTo(128,66);g.moveTo(128,110);g.lineTo(160,124);g.stroke();T('ORBIT WATCH',128,216,28,'#ffcf5a')},
   ()=>{G('#5b2bff','#ff3dbb',1);T('THE MOON',128,90,44,'#fff');T('MUSICAL',128,140,44,'#ffe14d');T('★ ★ ★ ★ ★',128,196,28,'#fff')},
   ()=>{G('#ffffff','#cfe8ff');g.fillStyle='#1769ff';g.fillRect(36,120,184,38);disc(76,160,18,'#111');disc(182,160,18,'#111');g.fillStyle='#1769ff';g.fillRect(72,86,104,40);T('VOLTRA EV',128,214,36,'#0a2a66')},
   ()=>{G('#ff6a00','#ee0979');T('BURGER',128,72,46,'#fff');g.fillStyle='#ffc46b';g.beginPath();g.arc(128,144,58,Math.PI,0);g.fill();g.fillStyle='#4a1a08';g.fillRect(66,146,124,18);g.fillStyle='#6fd43b';g.fillRect(62,164,132,8);g.fillStyle='#ffc46b';g.fillRect(70,172,116,20);T('BARN',128,222,40,'#fff')},
   ()=>{G('#001018','#00384a');for(let i=0;i<40;i++)disc(hash2(i,1)*256,hash2(i,2)*150,1+hash2(i,3)*2,'#bff');T('OCEAN',128,120,62,'#5ff');T('IN CINEMAS',128,186,30,'#fff',600)},
   ()=>{G('#7bd8ff','#2a8fe0');disc(70,70,30,'#ffe14d');T('SODA',128,120,76,'#fff');T('باردة!',128,196,52,'#ffe14d')},
   ()=>{G('#0d0d0d','#0d0d0d');T('BREAKING',128,60,40,'#ff3b30');T('NEWS',128,110,56,'#fff');g.fillStyle='#ff3b30';g.fillRect(0,170,256,40);T('WELCOME TO THE CITY',128,191,20,'#fff',700)}];
  A.forEach((f,i)=>{g.save();g.translate((i%4)*N,(i>>2)*N);g.beginPath();g.rect(0,0,N,N);g.clip();f();g.restore()})})}
export function buildIsland(X){
  const{solid,night,sunC,sunD,mirror,TREES,bases,roadTex}=X,G=new THREE.Group(),mat=facades(night,sunC,sunD),cells=new Map(),R=(a,b)=>hash2(a|0,b|0);
  const unit=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V(0,1,0),one=V(1,1,1),tc=new THREE.Color();
  const cell=(x,z)=>{const k=Math.floor(x/1200)+','+Math.floor(z/1200);let c=cells.get(k);if(!c)cells.set(k,c={x:(Math.floor(x/1200)+.5)*1200,z:(Math.floor(z/1200)+.5)*1200,b:[],oct:[],tl:[],tr:[],roof:[],tank:[],cone:[],tree:[],park:[]});return c};
  const put=(x,y,z,w,h,d,t,s=1,hit=true)=>{cell(x,z).b.push([x,y,z,w,h,d,t,s]);if(hit)solid(x,z,w/2,d/2,y+h)};
  /* other footprints: a tower with cut corners, and the two wedges a slanting road leaves behind */
  const octo=(x,y,z,w,h,d,t,s=1)=>{cell(x,z).oct.push([x,y,z,w,h,d,t,s]);solid(x,z,w/2,d/2,y+h)};
  const wedge=(k,xa,xb,z0,z1,y,h,t,s)=>{const x=(xa+xb)/2,z=(z0+z1)/2;cell(x,z)[k].push([x,y,z,xb-xa,h,z1-z0,t,s]);for(let i=0;i<5;i++){const f=(i+.5)/5,w=(xb-xa)*(k==='tl'?f:1-f),dz=(z1-z0)/5;solid(k==='tl'?xa+w/2:xb-w/2,z0+dz*(i+.5),w/2,dz/2,y+h)}};
  const pick=(L,r)=>L[(r*L.length)|0];
  /* plans: solid block, L, U round a court, H and dumbbell with light wells, T */
  const plan=(x,z,w,d,r)=>{if(w<17||d<17||r<.3)return[[x,z,w,d]];const a=w*.36,b=d*.42;
    if(r<.46)return[[x,z-d/2+b/2,w,b],[x-w/2+a/2+(r<.38?0:w-a),z+b/2,a,d-b]];
    if(r<.64)return[[x,z-d/2+b/2,w,b],[x-w/2+a/2,z+b/2,a,d-b],[x+w/2-a/2,z+b/2,a,d-b]];
    if(r<.82)return[[x,z-d/2+d*.17,w,d*.34],[x,z,w*.62,d*.32],[x,z+d/2-d*.17,w,d*.34]];
    if(r<.92)return[[x-w/2+a/2,z,a,d],[x,z,w-2*a,d*.44],[x+w/2-a/2,z,a,d]];
    return[[x,z-d/2+b/2,w,b],[x,z+b/2,w*.5,d-b]]};
  const cone=(x,y,z,w,h,d,t)=>{cell(x,z).cone.push([x,y,z,w,h,d,t]);solid(x,z,w*.3,d*.3,y+h*.7)};
  /* what stands on roofs: stair heads, cooling plant, timber water tanks */
  const roof=(x,y,z,w,d,r,old)=>{const c=cell(x,z);if(w<9||d<9)return;
    c.roof.push([x+w*(r-.5)*.45,y,z+d*(R(r*991,3)-.5)*.45,Math.min(9,w*.35),3.4,Math.min(7,d*.35),old?0x8d7a66:0x9a9c9c]);
    const n=1+(w*d/420|0);for(let i=0;i<Math.min(n,5);i++){const a=R(r*7919+i,7),b=R(r*6007+i,11);c.roof.push([x+(a-.5)*w*.74,y,z+(b-.5)*d*.74,2.5+b*3,1.4+a*1.4,2+a*2.5,a>.5?0xb4b6b4:0x6d7072])}
    if(old)for(let i=0;i<(R(r*4099,6)>.8?2:1);i++)if(R(r*4099,5+i)>.3)c.tank.push([x+w*(R(r*313,1+i)-.5)*.5,y,z+d*(R(r*717,2+i)-.5)*.5,.85+r*.4])};
  /* brick or stone, stepping back as it climbs: the law wanted light in the street, so walls retreat floor by floor, not always evenly */
  const setback=(x,z,w,d,h,r,s)=>{const t=pick(s===1?BRICK:STONE,R(r*7e3,1)),n=h>170?6:h>120?5:h>75?4:h>45?3:h>30&&R(r*4e3,8)>.5?2:1,base=n>1?h*(.3+.16*R(r*5e3,7)):h;let y=Y,cw=w,cd=d,cx=x,cz=z,rest=h-base;
    for(const[a,b,c,e]of plan(x,z,w,d,R(r*6e3,6)))put(a,y,b,c,base,e,t,s);y+=base;
    for(let i=1;i<n;i++){const last=i===n-1,th=last?rest:i===1?rest*.3:i>n-3?rest*.24:rest*(.3+.2*R(r*5e3,i)),kx=.72+.2*R(r*3e3,i+9),kz=.74+.18*R(r*2e3,i+5),px_=cw*(1-kx)/2*(R(r*1e3,i+2)>.7?(R(r*900,i)>.5?1:-1):0),pz_=cd*(1-kz)/2*(R(r*1e3,i+4)>.75?1:0);cw*=kx;cd*=kz;cx+=px_;cz+=pz_;
      if(last&&n>3&&R(r*6e3,3)>.55)octo(cx,y,cz,cw,th,cd,t,s);else put(cx,y,cz,cw,th,cd,t,s);
      if(n>3&&i===1)for(const a of[-1,1])put(cx+a*cw*.34,y,cz,cw*.18,th*1.35,cd*1.08,t,s);y+=th;rest-=th}
    const k=R(r*8e3,4);if(h>85&&k<.4){const cw2=Math.min(24,cw*.62),cd2=Math.min(24,cd*.62);octo(cx,y,cz,cw2+3,8,cd2+3,t,s);cone(cx,y+8,cz,cw2,cw2*(.7+k),cd2,pick([0x5d8a74,0x77896a,0xa88a4c,0x5a636b,0x587d6c],R(r*9e3,2)))}
    else if(h>110&&k<.66){octo(cx,y,cz,cw*.6,h*.06,cd*.6,t,s);octo(cx,y+h*.06,cz,cw*.38,h*.05,cd*.38,t,s);put(cx,y+h*.11,cz,1.2,h*.13,1.2,0x9aa0a4,1,false)}else{roof(cx,y,cz,cw,cd,k,h<150);if(n>1)roof(x,Y+base,z,w,d,R(r*77,2),false)}};
  const modern=(x,z,w,d,h,r)=>{const s=r<.62?0:r<.75?4:r<.87?3:0,t=s===0?pick(GLASS,R(r*7e3,2)):s===3?0xcfcac0:pick([0x3a3e42,0xb9b2a6,0x8b8f92,0x23272b],R(r*6e3,3)),k=R(r*5e3,5);
    if(h>90){const a=w*(.72+.2*R(r*5e3,1)),b=d*(.76+.2*R(r*5e3,2)),F=k<.3?octo:put;put(x,Y,z,w,16,d,t,s);
      if(k>.78){/* stacked volumes sliding over each other */let y=Y+16;const n=3+(h>180);for(let i=0;i<n;i++){const q=R(r*3e3,i);put(x+(q-.5)*(w-a)*.9,y,z+(R(r*2e3,i)-.5)*(d-b)*.9,a*(1-i*.09),(h-16)/n,b*(1-i*.07),t,s);y+=(h-16)/n}}
      else{F(x,Y+16,z,a,h-16,b,t,s);if(k>.55)F(x,Y+h,z,a*.7,h*.1,b*.74,t,s)}
      const y=Y+h+(k>.55&&k<=.78?h*.1:0);put(x,y,z,a*.5,7,b*.5,0x6a6e72,4);if(R(r*4e3,7)>.7)put(x,y+7,z,1.4,h*.16,1.4,0xb8bcc0,1,false)}
    else{for(const[a,b,c,e]of plan(x,z,w,d,k*.7))put(a,Y,b,c,h,e,t,s);roof(x,Y+h,z,w,d,R(r*8e3,1),false)}};
  const pencil=(x,z,w,h,s,t,cut)=>{put(x,Y,z,w*1.7,26,w*1.7,t,s);put(x,Y+26,z,w,h-26,w,t,s);if(cut)for(let i=1;i<5;i++)put(x+w*.08*i,Y+h+(i-1)*9,z,w*(1-.17*i),9,w,t,s)};
  const gauss=(z,c,w)=>Math.exp(-(((z-c)/w)**2));
  /* one block between two avenues and two streets */
  const zone=(x,z)=>{const mid=gauss(z,-2650,820)*(1-.35*Math.abs(x-3000)/1200),down=gauss(z,850,430);return Math.max(mid,down)};
  const taken=[];const claim=(x,z,w,d)=>taken.push([x,z,w,d]),free=(x,z,w,d)=>!taken.some(t=>Math.abs(x-t[0])<(w+t[2])/2+2&&Math.abs(z-t[1])<(d+t[3])/2+2);
  const block=(i,j)=>{const x0=px(i)+18,x1=px(i+3)-18,z0=pz(j)+14,z1=pz(j+1)-14,zc=(z0+z1)/2,xc=(x0+x1)/2,k=zone(xc,zc),side=zc>PARK_N&&zc<PARK_S,seed=i*97+j*13,cut=zc>BW.z0&&zc<BW.z1&&BW.x(z1)+17>x0&&BW.x(z0)-17<x1;
    if(!cut)lots(x0,x1);
    else{ /* the slanting road leaves a wedge on each side */
      const sq=i===SQ.i&&j>=SQ.j0&&j<SQ.j1,l0=BW.x(z0)-17,l1=BW.x(z1)-17,r0=l0+34,r1=l1+34,zAt=v=>z0+v/BW.k,e=R(seed,901),e2=R(seed,902),flat_=i===13&&j===76;
      const slab=(xa,xb,za,zb,h,t,ss,r)=>{if(xb-xa>1&&zb-za>1&&free((xa+xb)/2,(za+zb)/2,xb-xa,zb-za)){put((xa+xb)/2,Y,(za+zb)/2,xb-xa,h,zb-za,t,ss);roof((xa+xb)/2,Y+h,(za+zb)/2,xb-xa,zb-za,r,ss!==0)}},tri=(k_,xa,xb,za,zb,h,t,ss)=>{if(xb-xa>1&&zb-za>1&&free((xa+xb)/2,(za+zb)/2,xb-xa,zb-za))wedge(k_,xa,xb,za,zb,Y,h,t,ss)};
      if(!sq&&l1>x0+1){const h=flat_?88:k>.3?46+e*70+k*70:22+e*34,ss=flat_?6:e>.35?6:1,t=flat_?0xc9bda6:pick(ss===6?STONE:BRICK,e),A=Math.max(l0-20,x0);
        if(l0>=x1)lots(x0,x1);else{if(A-x0>10)lots(x0,A);slab(A-x0>10?A:x0,Math.min(l0,x1),z0,z1,h,t,ss,e);
          const za=l0<x0?zAt(x0-l0):z0,zb=l1>x1?zAt(x1-l0):z1;tri('tl',Math.max(l0,x0),Math.min(l1,x1),za,zb,h,t,ss);if(l1>x1)slab(Math.max(l0,x0),x1,zb,z1,h,t,ss,e)}}
      if(r0<x1-1){const h=sq?44+e2*50:k>.3?46+e2*90+k*60:22+e2*30,ss=sq?(e2>.5?0:2):e2>.4?6:1,t=pick(ss===0?GLASS:ss===1?BRICK:STONE,e2),B=Math.min(r1+22,x1);
        if(r1<=x0)lots(x0,x1);else{if(x1-B>10)lots(B,x1);slab(Math.max(r1,x0),x1-B>10?B:x1,z0,z1,h,t,ss,e2);
          const za=r0<x0?zAt(x0-r0):z0,zb=r1>x1?zAt(x1-r0):z1;tri('tr',Math.max(r0,x0),Math.min(r1,x1),za,zb,h,t,ss);if(r0<x0)slab(x0,Math.min(r1,x1),z0,za,h,t,ss,e2)}}}
    function lots(xa,xb){let a=xa,n=0;
    while(xb-a>10){const r=R(seed+(xa|0)%7,n*7+1),r3=R(seed,n*7+2),r4=R(seed,n*7+3);let w=k>.55?38+r*42:k>.25?26+r*34:15+r*20;if(xb-a-w<14)w=xb-a;w=Math.min(w,96);const x=a+w/2;a+=w;n++;
      const deep=k>.45?r3<.62:r3<.16,rows=deep?[[zc,z1-z0]]:[[z0+14.6,29],[z1-14.6,29]];
      rows.forEach(([z,d],m)=>{const e=R(seed+m*31,n*7+4),ww=w-.6;if(!free(x,z,ww,d))return;if(e<.025&&k<.3){for(let t=0;t<4;t++)cell(x,z).tree.push([x+(t%2?1:-1)*w*.2,z+(t>1?6:-6),.75+e*8]);return}
        const edge=x-x0<45||x1-x<45;let h=16+e*16;if(k<.25){if(side&&edge)h=44+e*34;else if(e>.93)h=50+r4*60;else if(edge)h+=8+r4*14}h+=k*k*(60+r4*170)*(deep?1.25:.75)+k*e*46;
        const old=R(seed+m*17,n*7+5)<(zc<-3300||k<.3?.86:zc>300?.45:.5);
        if(old)setback(x,z,ww,d,h,e*.9+r4*.09,h>105?2:e>.8?2:e>.5||side&&edge?6:1);else modern(x,z,ww,d,h,r4)})}}
    if(k<.5)for(let t=0;t<7;t++){const r=R(seed,t+300);if(r<.35)continue;for(const z of[z0-2.6,z1+2.6]){const tx=x0+16+t*33+r*8;if(!cut||Math.abs(tx-BW.x(z))>19)cell(xc,z).tree.push([tx,z,.5+r*.35])}}};
  const PARK_N=pz(PARK.j0),PARK_S=pz(PARK.j1);
  /* ── the landmarks claim their ground first ── */
  const at=(i,j)=>[px(i)+135,pz(j)+45];
  {/* the great stone tower: five-storey base, stepped shoulders, ribbed shaft, floodlit crown and mast */
    const[x,z]=at(10,61),t=0xb9aa95;claim(x,z,140,64);put(x,Y,z,128,24,62,t,2);put(x,Y+24,z,96,66,56,t,2);put(x,Y+90,z,80,22,50,t,2);put(x,Y+112,z,58,190,42,t,2);for(const s of[-1,1])put(x+s*32,Y+112,z,8,160,30,t,2);put(x,Y+112,z,40,176,48,t,2);
    put(x,Y+302,z,50,20,36,t,5);put(x,Y+322,z,40,16,29,t,5);put(x,Y+338,z,28,9,22,t,5);
    const K=kit(),cy=(r0,r1,h,y,c,n=14)=>K.add(new THREE.CylinderGeometry(r1,r0,h,n).translate(x,y+h/2,z),c);cy(8,7,30,Y+347,0xd9d2c0);for(let i=0;i<4;i++){const a=i*Math.PI/2;K.add(new THREE.BoxGeometry(2,26,5).translate(0,Y+360,8.4).rotateY(a).translate(x,0,z),0xe6dfcd)}cy(7.4,5,6,Y+377,0xe6dfcd);cy(4.6,1.4,7,Y+383,0xcfd3d6);cy(1.4,.8,28,Y+390,0xbfc4c8,8);cy(.7,.25,30,Y+418,0xbfc4c8,6);
    solid(x,z,8,8,Y+390);const m=plain(0xffffff,.5,.3,{vertexColors:true,emissive:0xff4a10});m.customProgramCacheKey=()=>'nyc-mast';const o=new THREE.Mesh(K.geo(),m);o.castShadow=true;G.add(o);G.userData.mast=m}
  {/* the art deco needle: white brick shaft, then a steel crown of seven arches, one inside the next, each with a fan of triangular windows, and a spire */
    const[x,z]=at(19,56),t=0xc9c6bd;claim(x,z,72,64);put(x,Y,z,66,46,60,t,6);put(x,Y+46,z,56,22,50,t,2);put(x,Y+68,z,46,34,46,t,2);for(const a of[-1,1])for(const b of[-1,1])octo(x+a*15,Y+102,z+b*15,8,26,8,0x9aa0a4,1);put(x,Y+102,z,32,112,32,t,2);put(x,Y+102,z,24,122,34.5,t,2);put(x,Y+102,z,34.5,122,24,t,2);
    const K=kit(),L=kit(),y0=Y+220,N=7,arch=(w,h,dep)=>{const S=new THREE.Shape();S.moveTo(-w/2,-9);S.lineTo(-w/2,0);S.bezierCurveTo(-w/2,h*.62,-w*.2,h*.93,0,h);S.bezierCurveTo(w*.2,h*.93,w/2,h*.62,w/2,0);S.lineTo(w/2,-9);return new THREE.ExtrudeGeometry(S,{depth:dep,bevelEnabled:false,curveSegments:10})};
    for(let i=0;i<N;i++){const f=i/N,w=31*(1-f*.8),h=20-i*.6,y=y0+i*8.6,hd=17.2*(1-f*.86);for(let q4=0;q4<4;q4++){const ry=q4*Math.PI/2;K.add(arch(w,h,hd).rotateY(ry).translate(x,y,z),i%2?0xaeb6bc:0xdfe4e8);
        const n=Math.max(3,7-i);for(let c=0;c<n;c++){const a=Math.PI*(c+.5)/n,rx=w*.36,rh=h*.7,g=new THREE.BufferGeometry(),cx=Math.cos(a)*rx,cy=Math.sin(a)*rh,s_=1.75*(1-f*.6),nx=Math.cos(a),ny=Math.sin(a),p=[[cx+ny*s_,cy-nx*s_],[cx+nx*s_*2.3,cy+ny*s_*2.3],[cx-ny*s_,cy+nx*s_]];g.setAttribute('position',new THREE.Float32BufferAttribute(p.flatMap(v=>[v[0],v[1],hd+.12]),3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));L.add(g.rotateY(ry).translate(x,y,z),0x2a2c30)}}}
    K.add(new THREE.CylinderGeometry(.25,3.4,52,8).translate(x,y0+N*8.6+24,z),0xe6eaee);K.add(new THREE.CylinderGeometry(3.6,5.4,10,8).translate(x,y0+N*8.6,z),0xcdd3d8);
    for(const a of[-1,1])for(const b of[-1,1])K.bar(V(x+a*16,y0-14,z+b*16),V(x+a*21,y0-12,z+b*21),1.3,0xdfe4e8);
    solid(x,z,13,13,Y+262);const o=new THREE.Mesh(K.geo(),plain(0xffffff,.24,.92,{vertexColors:true,side:THREE.DoubleSide,envMapIntensity:1.5}));o.castShadow=true;const lm=plain(0xffffff,.4,.2,{vertexColors:true,side:THREE.DoubleSide,emissive:0xffd9a0});lm.customProgramCacheKey=()=>'nyc-fan';G.add(o,new THREE.Mesh(L.geo(),lm));G.userData.fan=lm}
  for(const[i,j,dx,w,h,s,t,cut]of[[10,38,-50,27,425,3,0xdedad0],[7,38,40,22,435,0,0x9c8f7d,1],[13,39,10,30,300,0,0x4f6b8c],[4,39,30,34,330,0,0x7fa39c,1],[13,38,-70,24,390,2,0xd8d2c4]]){const[x,z]=at(i,j);claim(x+dx,z,w*1.75,62);pencil(x+dx,z,w,h,s,t,cut)}
  {/* the tall glass tower downtown: a square that turns into an octagon and back */
    const[x,z]=at(4,83),g=new THREE.BufferGeometry(),a=[[-1,-1],[1,-1],[1,1],[-1,1]],b=[[0,-1],[1,0],[0,1],[-1,0]],P=[],N=[],tri=(p,q2,r)=>{const u=V().subVectors(q2,p),v=V().subVectors(r,p),n=u.cross(v).normalize();for(const s of[p,q2,r]){P.push(s.x,s.y,s.z);N.push(n.x,n.y,n.z)}};
    const A=a.map(c=>V(c[0]*.5,0,c[1]*.5)),B=b.map(c=>V(c[0]*.5,1,c[1]*.5));for(let i=0;i<4;i++){const n=(i+1)%4;tri(A[i],B[i],A[n]);tri(B[i],B[n],A[n])}tri(B[0],B[2],B[1]);tri(B[0],B[3],B[2]);
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('sty',new THREE.InstancedBufferAttribute(new Float32Array(1),1));
    claim(x,z,76,64);put(x,Y,z,61,56,61,0x9fb3c0,0);const o=new THREE.InstancedMesh(g,mat,1);o.setMatrixAt(0,M.makeScale(61,361,61).setPosition(x,Y+56,z));o.setColorAt(0,tc.set(0x7f9db4));o.castShadow=o.receiveShadow=true;o.computeBoundingSphere();G.add(o);solid(x,z,24,24,Y+417);put(x,Y+417,z,16,8,16,0xb8bcc0,4);put(x,Y+425,z,3,116,3,0xc8ccd0,1,false)}
  {/* a white slab with a slanted top, a broad slab across an avenue block, a bronze one */
    let[x,z]=at(16,50);claim(x,z,60,62);put(x,Y,z,50,240,48,0xd3d6d8,4);const o=new THREE.Mesh(new THREE.CylinderGeometry(.01,33.9,40,4,1).rotateY(Math.PI/4).scale(1,1,1),plain(0xd3d6d8,.6,.2));o.position.set(x,Y+260,z);o.castShadow=true;G.add(o);
    [x,z]=at(13,52);claim(x,z,110,62);put(x,Y,z,104,30,60,0xa89e90,3);put(x,Y+30,z,92,210,34,0xb2a898,3);[x,z]=at(10,45);claim(x,z,110,62);put(x,Y,z,100,40,60,0xb58a6a,2);put(x,Y+40,z,84,200,30,0xb58a6a,2);put(x,Y+240,z,60,20,26,0xb58a6a,2)}
  /* ── the square of screens ── */
  const ads=[],ad=(x,y,z,w,h,ry)=>ads.push([x,y,z,w,h,ry]),sx0=px(SQ.i)-18,sx1=px(SQ.i)+90,th=Math.atan(BW.k);
  {const x=px(SQ.i)+40,z=pz(SQ.j0)-31;claim(x,z,34,62);put(x,Y,z,26,112,40,0x2a2d31,0);put(x,Y+112,z,1.6,34,1.6,0xb8bcc0,1,false);let y=Y+16;for(const h of[16,20,22,18,14]){ad(x,y+h/2,z+20.7,24,h-1.5,0);y+=h}for(const s of[-1,1])for(let i=0;i<3;i++)ad(x+s*13.7,Y+24+i*26,z,34,22,s*Math.PI/2);
    const x2=px(SQ.i)+40,z2=pz(SQ.j1)+31;claim(x2,z2,36,62);put(x2,Y,z2,28,66,40,0x1e2226,0);for(let i=0;i<3;i++)ad(x2,Y+15+i*18,z2-20.7,26,15,Math.PI)}
  for(let j=SQ.j0;j<SQ.j1;j++)for(const s of[0,1])for(let c=0;c<3;c++){const r=R(j*7+c,s+40),z=pz(j)+14+10.5+c*20.5,w=16+r*4,h0=Y+7;let y=h0;const n=1+(R(j+c,s+50)*3|0);for(let i=0;i<n;i++){const h=8+R(j*5+c*3+i,s+60)*16;if(s){const X_=BW.x(z)+17;ad(X_-.75,y+h/2,z,w,h,-Math.PI/2+th)}else ad(sx0+.7,y+h/2,z,w,h,Math.PI/2);y+=h+1.5}}
  /* red steps in the middle of the square */
  {const K=kit(),x=px(SQ.i)+42,z=pz(SQ.j0+4)+30;for(let i=0;i<9;i++)K.box(x,Y+.2,z-10+i*1.6,20,5-i*.55,1.6,0xc3141c);const m=plain(0xffffff,.5,0,{vertexColors:true,emissive:0x90060a});m.customProgramCacheKey=()=>'nyc-steps';G.add(new THREE.Mesh(K.geo(),m));G.userData.steps=m}
  for(let j=0;j<ROWS-1;j++)for(let i=1;i<25;i+=3){if(i<colMin(j+1)||i+3>colMax(j+1)||i<colMin(j)||i+3>colMax(j)||(i>=PARK.i0&&i<PARK.i1&&j>=PARK.j0&&j<PARK.j1))continue;block(i,j)}
  /* waterfront: piers on the west side */
  for(let j=44;j<78;j+=3)put(1752,-4,pz(j)+30,150,13,26,0x8d8a84,1),R(j,9)>.4&&put(1746,9,pz(j)+30,120,9,20,pick([0x6f7a80,0x8d5b48,0xb7b2a6],R(j,8)),1);
  /* ── other shores: neighbourhoods grown with wave function collapse ── */
  const tiles={},QL=110;
  const quarter=(x0,z0,n,ok,core,seed)=>{const X0=i=>x0+i*QL,Z=j=>z0+j*QL,w=collapse(n,(i,j)=>i<n&&ok(X0(i),Z(j)),(i,j)=>core(X0(i),Z(j)),k=>k%7===3,seed);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const t=w.tile(i,j);if(!t)continue;const x=X0(i),z=Z(j),k=core(x,z),r=q=>R(i*31+q*7+seed,j*17-q*13);
      let turn=0,m=t.mask;const base0={straight:5,curve:3,tee:7,cross:15,end:1}[t.type];if(base0)while(m!==base0){m=(m>>1)|((m&1)<<3);turn++}(tiles[t.type]??=[]).push([x,z,turn]);
      const b=(bx,bz,w,h,d,q)=>r(q+7)<.8?(put(bx,Y,bz,w,h,d,pick(BRICK,r(q)),h>30?2:1),r(q+3)>.7&&roof(bx,Y+h,bz,w,d,r(q+5),true)):put(bx,Y,bz,w,h,d,pick(GLASS,r(q)),0);
      if(t.type==='tower'||t.type==='high')modern(x,z,46+r(2)*24,40+r(3)*26,60+k*150*(.5+r(1)),r(4));
      else if(t.type==='mid')for(const a of[-1,1])for(const c of[-1,1])b(x+a*26,z+c*26,42,16+r(a*3+c+30)*26+k*30,42,a*2+c+50);
      else if(t.type==='low')for(let a=-1;a<=1;a++)for(const c of[-1,1])r(a*3+c+60)<.14?cell(x,z).tree.push([x+a*34,z+c*26,.8]):b(x+a*35,z+c*27,31,8+r(a*3+c+80)*9,38,a*3+c+100);
      else if(t.type==='park')for(let q=0;q<14;q++)cell(x,z).tree.push([x+(r(q+110)-.5)*96,z+(r(q+140)-.5)*96,.8+r(q+170)*.8]);
      else if(t.type==='plaza')for(let q=0;q<8;q++)cell(x,z).tree.push([x+Math.cos(q*.785)*40,z+Math.sin(q*.785)*40,.8]);
      else for(let d=0;d<4;d++){if(t.mask>>d&1)continue;const L=t.type==='straight'?104:94,dx=[0,1,0,-1][d],dz=[-1,0,1,0][d];if(t.type==='curve'||t.type==='end')b(x+dx*38,z+dz*38,dx?26:56,10+r(d+210)*14+k*30,dz?26:56,d+220);
        else for(const s of[-1,0,1])b(x+dx*38+dz*s*L*.333,z+dz*38+dx*s*L*.333,dx?26:L*.32,10+r(d*3+s+230)*14+k*40,dz?26:L*.32,d*3+s+240)}}};
  const ramp=(x,z)=>x<5330&&[BR[0],BR[1]].some(b=>Math.abs(z-b)<80),BR=[pz(51),pz(77)];
  quarter(5085,-2790,46,(x,z)=>x<8300&&z<2300&&!ramp(x,z),(x,z)=>Math.max(0,.9*Math.exp(-(((x-5300)/420)**2+((z+1750)/480)**2)),.95*Math.exp(-(((x-5600)/480)**2+((z-500)/420)**2))),7);
  quarter(-1500,-7600,33,(x,z)=>x<1130&&z<-4000,(x,z)=>.8*Math.exp(-(((x-1050)/380)**2+((z+5200)/900)**2)),19);
  /* ── slab, seawall, roads ── */
  {const S=new THREE.Shape(),E=[];for(let k=0;k<=40;k++){const z=lerp(Z0,Z1,k/40);E.push([west(z),z])}for(let k=40;k>=0;k--){const z=lerp(Z0,Z1,k/40);E.push([east(z),z])}E.forEach(([x,z],k)=>k?S.lineTo(x,-z):S.moveTo(x,-z));
    const g=new THREE.ExtrudeGeometry(S,{depth:20,bevelEnabled:false,curveSegments:1}).rotateX(-Math.PI/2).translate(0,Y-20,0);const o=new THREE.Mesh(g,plain(0x85827b,.95));o.receiveShadow=true;G.add(o);
    for(let j=-1;j<=ROWS+1;j++){const z=pz(j),a=Math.max(west(z-45),west(z+45)),b=Math.min(east(z-45),east(z+45));solid((a+b)/2,z,(b-a)/2,45,Y)}}
  for(const[x,z0,z1]of[[1289,-9000,1680],[4970,-9000,1680]]){const o=new THREE.Mesh(new THREE.BoxGeometry(96,20,z1-z0),plain(0x7d7b75,.95));o.position.set(x,Y-9.9,(z0+z1)/2);o.receiveShadow=true;G.add(o);solid(x,(z0+z1)/2,48,(z1-z0)/2,Y+.1)}
  const W=512,S=W/TL,lamp=(g,x,y,r,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(255,196,120,${a})`);q.addColorStop(1,'rgba(255,170,80,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)};
  const tile=(kind,glow)=>paint(W,W,g=>{const c=W/2,A=13*S,B=9*S,cross=kind==='cross';g.fillStyle=glow?'#000':'#8b8983';g.fillRect(0,0,W,W);
    const way=()=>{g.fillRect(0,c-B,W,2*B);if(cross)g.fillRect(c-A,0,2*A,W)};
    if(glow){g.fillStyle='#5a3c1e';g.fillRect(0,0,W,W);for(let i=0;i<4;i++)for(const s of[-1,1]){lamp(g,W*(i+.5)/4,c+s*(B+4),95,.4);if(cross)lamp(g,c+s*(A+4),W*(i+.5)/4,110,.5)}return}
    g.fillStyle='#303236';way();for(let i=0;i<900;i++){const x=hash2(i,1)*W,y=hash2(i,2)*W;g.fillStyle=`rgba(${hash2(i,3)>.5?'255,255,255':'0,0,0'},${.03+hash2(i,4)*.05})`;g.fillRect(x,y,2+hash2(i,5)*14,2+hash2(i,6)*5)}
    g.strokeStyle='rgba(235,235,225,.8)';g.lineWidth=2;g.setLineDash([16,22]);const L=(x0,y0,x1,y1)=>{g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()};
    if(cross){for(const o of[-7,0,7]){L(c+o*S,0,c+o*S,c-B-26);L(c+o*S,c+B+26,c+o*S,W)}g.setLineDash([]);g.fillStyle='#e4e3dc';for(let o=-A+6;o<A-6;o+=13)for(const s of[-1,1])g.fillRect(c+o,c+s*(B+13)-10,7,20);for(let o=-B+5;o<B-6;o+=13)for(const s of[-1,1])g.fillRect(c+s*(A+13)-10,c+o,20,7);
      g.fillStyle='#b8342b';g.globalAlpha=.5;g.fillRect(c-A,0,3.2*S,c-B-26);g.fillRect(c-A,c+B+26,3.2*S,W);g.globalAlpha=1}
    else{L(0,c,W,c)}});
  const roadM=[],roads={cross:[],street:[]};for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++)if(road(i,j))roads[i%3===1?'cross':'street'].push([px(i),pz(j)]);
  const pg=new THREE.PlaneGeometry(TL,TL).rotateX(-Math.PI/2),inst=(g,m,list,f)=>{const o=new THREE.InstancedMesh(g,m,list.length);list.forEach((v,k)=>f(o,v,k));o.computeBoundingSphere();return o};
  for(const[k,list]of Object.entries(roads)){const m=mirror(new THREE.MeshStandardMaterial({map:tile(k),emissiveMap:tile(k,1),emissive:0xffffff,roughness:.8,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),.4);roadM.push(m);const o=inst(pg,m,list,(o,[x,z],n)=>o.setMatrixAt(n,M.makeTranslation(x,Y+.05,z)));o.receiveShadow=true;G.add(o)}
  const pg2=new THREE.PlaneGeometry(QL,QL).rotateX(-Math.PI/2);for(const[type,list]of Object.entries(tiles)){const o=inst(pg2,mirror(new THREE.MeshStandardMaterial({map:roadTex(type),roughness:.85,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),.4),list,(o,[x,z,t],n)=>o.setMatrixAt(n,M.compose(V(x,Y+.12,z),q.setFromAxisAngle(up,-t*Math.PI/2),one)));o.receiveShadow=true;G.add(o)}
  /* Broadway: cut to the outline of each block it crosses */
  const bwP=[],bwU=[];for(let j=0;j<ROWS-1;j++)for(let i=1;i<25;i+=3){const z0=pz(j)+9,z1=pz(j+1)-9;if(z0<BW.z0||z1>BW.z1)continue;const xa=px(i)+13,xb=px(i+3)-13;let P=[[BW.x(z0)-11,z0],[BW.x(z0)+11,z0],[BW.x(z1)+11,z1],[BW.x(z1)-11,z1]];
    for(const[lim,sg]of[[xa,1],[xb,-1]]){const Q=[];for(let k=0;k<P.length;k++){const a=P[k],b=P[(k+1)%P.length],da=(a[0]-lim)*sg,db=(b[0]-lim)*sg;if(da>=0)Q.push(a);if(da*db<0){const t=da/(da-db);Q.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)])}}P=Q}
    for(let k=1;k<P.length-1;k++)for(const v of[P[0],P[k+1],P[k]]){bwP.push(v[0],Y+.31,v[1]);bwU.push(v[0]-BW.x(v[1]),v[1])}}
  const bwG=new THREE.BufferGeometry();bwG.setAttribute('position',new THREE.Float32BufferAttribute(bwP,3));bwG.setAttribute('normal',new THREE.Float32BufferAttribute(bwP.map((_,i)=>i%3===1?1:0),3));bwG.setAttribute('uv',new THREE.Float32BufferAttribute(bwU.map((v,i)=>i%2?v/44:v/22+.5),2));
  {const tx=glow=>{const t=paint(128,256,g=>{g.fillStyle=glow?'#5a3c1e':'#303236';g.fillRect(0,0,128,256);if(glow){for(const x of[4,124])for(const y of[40,168])lamp(g,x,y,70,.45);return}g.fillStyle='#8f3a30';g.globalAlpha=.55;g.fillRect(4,0,16,256);g.globalAlpha=1;g.fillStyle='#c9c6bd';g.fillRect(0,0,3,256);g.fillRect(125,0,3,256);g.fillStyle='rgba(235,235,225,.85)';for(const x of[50,84])for(const y of[0,64,128,192])g.fillRect(x,y,2,28)});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
    const m=mirror(new THREE.MeshStandardMaterial({map:tx(0),emissiveMap:tx(1),emissive:0xffffff,roughness:.8,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),.4);roadM.push(m);const o=new THREE.Mesh(bwG,m);o.receiveShadow=true;G.add(o)}
  /* pavements: one raised pad per block */
  {const pads=[];for(let j=0;j<ROWS-1;j++)for(let i=1;i<25;i+=3)if(i>=colMin(j+1)&&i+3<=colMax(j+1)&&i>=colMin(j)&&i+3<=colMax(j)&&!(i>=PARK.i0&&i<PARK.i1&&j>=PARK.j0&&j<PARK.j1))pads.push([px(i)+135,pz(j)+45]);
    const m=new THREE.MeshStandardMaterial({color:0x9a978f,roughness:.92,emissive:0x6a4520}),o=inst(unit,m,pads,(o,[x,z],n)=>o.setMatrixAt(n,M.makeScale(244,.28,72).setPosition(x,Y,z)));o.receiveShadow=true;G.add(o);G.userData.pad=m}
  /* ── the park ── */
  {const x0=px(PARK.i0)+18,x1=px(PARK.i1)-18,z0=PARK_N+14,z1=PARK_S-14,w=x1-x0,d=z1-z0,PW=768,PH=2048,sx=PW/w,sz=PH/d,lakes=[[.52,.36,.36,.085],[.34,.68,.22,.045],[.7,.86,.13,.02],[.62,.08,.2,.025]],lawns=[[.45,.55,.2,.045],[.36,.8,.24,.04],[.6,.22,.3,.045]];
    const tex=paint(PW,PH,g=>{g.fillStyle='#33491f';g.fillRect(0,0,PW,PH);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${hash2(i,1)>.5?'92,120,48':'22,40,14'},.16)`;g.beginPath();g.arc(hash2(i,2)*PW,hash2(i,3)*PH,6+hash2(i,4)*26,0,7);g.fill()}
      g.fillStyle='#6f8f3e';for(const[a,b,c,e]of lawns){g.beginPath();g.ellipse(a*PW,b*PH,c*PW,e*PH,.1,0,7);g.fill()}
      g.strokeStyle='#4b4b4a';g.lineWidth=12;g.beginPath();g.ellipse(PW/2,PH/2,PW*.42,PH*.46,0,0,7);g.stroke();g.strokeStyle='#b9a987';g.lineWidth=4;for(let i=0;i<16;i++){g.beginPath();g.moveTo(0,PH*(i+.4)/16);g.bezierCurveTo(PW*.3,PH*(i+hash2(i,8)*2)/16,PW*.6,PH*(i-hash2(i,9))/16,PW,PH*(i+.6)/16);g.stroke()}g.fillStyle='#c6a47a';for(let i=0;i<5;i++){g.beginPath();g.arc(PW*(.25+.1*(i%3)),PH*(.79+.012*i),13,0,7);g.fill()}});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w+22,d+16).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:tex,roughness:.95}));m.position.set((x0+x1)/2,Y+.32,(z0+z1)/2);m.receiveShadow=true;G.add(m);
    const lake=(x,z)=>lakes.some(([a,b,c,e])=>(((x-x0)/w-a)/c)**2+(((z-z0)/d-b)/e)**2<1.08),lawn=(x,z)=>lawns.some(([a,b,c,e])=>(((x-x0)/w-a)/c)**2+(((z-z0)/d-b)/e)**2<1),wm=mirror(plain(0x16323a,.06,.2,{envMapIntensity:1.5}),.9);
    for(const[a,b,c,e]of lakes){const o=new THREE.Mesh(new THREE.CircleGeometry(1,40).rotateX(-Math.PI/2).scale(c*w,1,e*d),wm);o.position.set(x0+a*w,Y+.5,z0+b*d);G.add(o)}
    for(let i=0;i<4600;i++){const x=x0+R(i,701)*w,z=z0+R(i,702)*d;if(lake(x,z)||(lawn(x,z)&&R(i,703)<.93))continue;cell(x,z).park.push([x,z,1.15+R(i,704)*.95])}
    /* the green tip at the south end */
    for(let i=0;i<260;i++){const z=1000+R(i,801)*540,a=west(z)+14,b=east(z)-14,x=a+R(i,802)*(b-a),j=Math.round((z+7050)/TL);if(j<ROWS&&x>px(colMin(j))-22&&x<px(colMax(j))+22&&z<1345)continue;cell(x,z).tree.push([x,z,.8+R(i,803)*.7])}}
  /* ── bridges ── */
  const steel=0xa79a86,x0=4262,x1=5010,span=x1-x0,DY=40;
  {const K=kit(),z=BR[0];K.box((x0+x1)/2,DY,z,span,2.4,24,0x55565a);K.box((x0+x1)/2,DY+10,z,span,1.2,20,0x6a6b6e);
    const piers=[.2,.5,.8].map(f=>x0+f*span),top=x=>{let h=16;for(const p of piers)h=Math.max(h,60-Math.abs(x-p)*.42);return DY+h};
    for(const p of piers){K.box(p,-8,z,15,DY+8,32,0x8d8576);solid(p,z,8,16,DY+60);for(const s of[-1,1]){K.box(p,DY,z+s*12,4,64,3,steel);K.add(new THREE.ConeGeometry(2.6,13,6).translate(p,DY+70,z+s*12),steel)}K.box(p,DY+56,z,3,4,24,steel)}
    const n=44;for(const s of[-1,1]){const Z=z+s*12;for(let i=0;i<n;i++){const a=x0+span*i/n,b=x0+span*(i+1)/n;K.bar(V(a,top(a),Z),V(b,top(b),Z),1.5,steel);K.bar(V(a,DY+1,Z),V(b,DY+1,Z),1.5,steel);K.bar(V(a,DY,Z),V(a,top(a),Z),.8,steel);K.bar(i%2?V(a,DY,Z):V(a,top(a),Z),i%2?V(b,top(b),Z):V(b,DY,Z),.7,steel)}}
    ramps(K,z,24,0x8d8576);const o=new THREE.Mesh(K.geo(),plain(0xffffff,.7,.25,{vertexColors:true}));o.castShadow=o.receiveShadow=true;G.add(o)}
  function ramps(K,z,w,c){for(const[a,b,y]of[[4150,x0,Y],[x1,5320,Y]]){const L=Math.abs(b-a),up_=a<4500,g=new THREE.BoxGeometry(Math.hypot(L,DY-Y),2.4,w).rotateZ((up_?1:-1)*Math.atan2(DY-Y,L)).translate((a+b)/2,(DY+Y)/2+1,z);K.add(g,0x55565a);for(let i=1;i<5;i++){const f=i/5,x=up_?b-f*L:a+f*L,h=(DY-Y)*(1-f);if(h>3)K.box(x,Y,z,5,h,w*.8,c)}}}
  {const K=kit(),z=BR[1],stone=0xa58f72,p=[x0+span*.22,x0+span*.78],cab=0x6b6459;K.box((x0+x1)/2,DY,z,span,2.6,26,0x55504a);
    for(const P of p){K.box(P,-8,z,22,DY+8,38,stone);for(const s of[-1,0,1])K.box(P,DY,z+s*14.5,13,42,7,stone);K.box(P,DY+42,z,14,16,38,stone);K.box(P,DY+58,z,17,3,41,0xb9a486);solid(P,z,11,19,DY+60);for(const s of[-1,1])K.add(new THREE.ConeGeometry(5.6,11,4,1).rotateY(Math.PI/4).translate(P,DY+36.5,z+s*7.2),stone)}
    const cy=x=>{const T=DY+58;if(x<p[0])return lerp(DY,T,((x-x0)/(p[0]-x0))**1.35);if(x>p[1])return lerp(DY,T,((x1-x)/(x1-p[1]))**1.35);const t=(x-p[0])/(p[1]-p[0])*2-1;return DY+6+t*t*52};
    for(const s of[-1,-.34,.34,1]){const Z=z+s*12.5,n=66;for(let i=0;i<n;i++){const a=x0+span*i/n,b=x0+span*(i+1)/n;K.bar(V(a,cy(a),Z),V(b,cy(b),Z),1,cab);K.bar(V(a,DY,Z),V(a,cy(a),Z),.35,cab)}}
    ramps(K,z,26,stone);const o=new THREE.Mesh(K.geo(),plain(0xffffff,.85,.05,{vertexColors:true}));o.castShadow=o.receiveShadow=true;G.add(o)}
  /* prisms for the other plans */
  const prism=pts=>{const P=[],N=[],T=(a,b,c,n)=>{for(const v of[a,b,c]){P.push(...v);N.push(...n)}},m=pts.length;for(let i=0;i<m;i++){const a=pts[i],b=pts[(i+1)%m],n=[-(b[1]-a[1]),0,b[0]-a[0]],l=Math.hypot(n[0],n[2]);n[0]/=l;n[2]/=l;const A=[a[0],0,a[1]],B=[b[0],0,b[1]],C=[b[0],1,b[1]],D=[a[0],1,a[1]];T(A,B,C,n);T(A,C,D,n)}
    for(let i=1;i<m-1;i++)T([pts[0][0],1,pts[0][1]],[pts[i][0],1,pts[i][1]],[pts[i+1][0],1,pts[i+1][1]],[0,1,0]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2),2));return g};
  const u=.5,o_=.27,shapes={b:unit,oct:prism([[-o_,u],[o_,u],[u,o_],[u,-o_],[o_,-u],[-o_,-u],[-u,-o_],[-u,o_]]),tl:prism([[-u,u],[u,u],[-u,-u]]),tr:prism([[u,u],[u,-u],[-u,-u]])};
  /* ── everything gathered per 1200 m square ── */
  const bm=plain(0xffffff,.85,.1),pyr=new THREE.CylinderGeometry(.08,.7071,1,4,1).rotateY(Math.PI/4).translate(0,.5,0),pm=plain(0xffffff,.6,.25),fine=[];
  const tank=(()=>{const K=kit(),w=0x77533a;K.add(new THREE.CylinderGeometry(1.95,2.08,4.3,12,1,true).translate(0,6.15,0),w);for(let i=0;i<4;i++)K.add(new THREE.CylinderGeometry(2.12-i*.03,2.13-i*.03,.12,12,1,true).translate(0,4.5+i*1.1,0),0x2c2a29);K.add(new THREE.ConeGeometry(2.4,1.7,12).translate(0,9.1,0),0x4d3d31);K.box(0,3.75,0,4.3,.25,4.3,0x4a4036);K.box(0,9.7,0,.3,.5,.3,0x3a3a3a);
    for(const a of[-1,1])for(const b of[-1,1])K.box(a*1.6,0,b*1.6,.24,3.8,.24,0x3d3f42);for(const a of[-1,1]){K.bar(V(-1.6,.3,a*1.6),V(1.6,3.5,a*1.6),.12,0x3d3f42);K.bar(V(1.6,.3,a*1.6),V(-1.6,3.5,a*1.6),.12,0x3d3f42);K.bar(V(a*1.6,.3,-1.6),V(a*1.6,3.5,1.6),.12,0x3d3f42)}K.box(2.2,0,.4,.16,9,.5,0x55585b);K.box(0,0,0,.4,3.8,.4,0x55585b);return K.geo()})(),tm=plain(0xffffff,.9,0,{vertexColors:true});
  const treeM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,envMapIntensity:.5});
  const place=(o,[x,y,z,w,h,d,t],k)=>{o.setMatrixAt(k,M.makeScale(w,h,d).setPosition(x,y,z));o.setColorAt(k,tc.set(t))};
  const grow=(o,[x,z,s],k)=>{o.setMatrixAt(k,M.compose(V(x,Y,z),q.setFromAxisAngle(up,k*2.4),V(s,s*(.9+R(k,5)*.3),s)));o.setColorAt(k,tc.set(R(k,6)>.7?0x4a6a26:0x2f5520).multiplyScalar(.75+R(k,3)*.5))};
  for(const c of cells.values()){const add=(o,far)=>{G.add(o);if(far)fine.push([o,c.x,c.z,far])};
    for(const[k,src]of Object.entries(shapes)){if(!c[k].length)continue;const g=new THREE.BufferGeometry();if(src.index)g.index=src.index;for(const n of['position','normal','uv'])g.setAttribute(n,src.attributes[n]);g.setAttribute('sty',new THREE.InstancedBufferAttribute(new Float32Array(c[k].map(b=>b[7])),1));const o=inst(g,mat,c[k],place);o.castShadow=o.receiveShadow=true;add(o)}
    if(c.cone.length){const o=inst(pyr,pm,c.cone,place);o.castShadow=true;add(o)}
    if(c.roof.length)add(inst(unit,bm,c.roof,place),2300);
    if(c.tank.length){const o=inst(tank,tm,c.tank,(o,[x,y,z,s],k)=>o.setMatrixAt(k,M.makeScale(s,s,s).setPosition(x,y,z)));add(o,1700)}
    if(c.tree.length)add(inst(TREES.round,treeM,c.tree,grow),2600);
    if(c.park.length){const o=inst(TREES.round,treeM,c.park,grow);o.castShadow=true;add(o,7000)}}
  /* ── screens ── */
  const U={t:{value:0},k:{value:1},tA:{value:adverts()},closed:{value:0},reach:{value:130},cam:{value:V()},night};
  {const g=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));g.instanceCount=ads.length;const o=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({uniforms:U,vertexShader:`attribute vec4 inf;varying vec2 u;varying vec4 I;void main(){u=uv;I=inf;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D tA;uniform float t,k;varying vec2 u;varying vec4 I;vec3 A(float n,vec2 p){n=mod(n,16.);return texture2D(tA,(vec2(mod(n,4.),3.-floor(n/4.))+clamp(p,.01,.99))/4.).rgb;}
      void main(){vec2 p=u;float a=I.x/I.y;vec2 rep=vec2(max(1.,floor(a+.4)),max(1.,floor(1./a+.4)));p=fract(u*rep);float s=t/(4.+I.z*4.)+I.w*16.,n=floor(s)*5.+floor(I.w*16.),w=smoothstep(.88,1.,fract(s));
       vec2 q=(p-.5)*(1.-.08*sin(t*.7+I.w*20.))+.5;vec3 c=mix(A(n,q),A(n+5.,q),step(1.-w,I.z>.5?u.x:u.y));float px=fwidth(u.x*I.x*4.);c*=mix(.72+.5*step(.25,fract(u.x*I.x*4.))*step(.25,fract(u.y*I.y*4.)),1.,clamp(px*2.,0.,1.));
       vec2 e=min(u,1.-u)*I.xy;c*=step(.25,min(e.x,e.y));gl_FragColor=vec4(c*k,1.);}`}),ads.length);
    const inf=new Float32Array(ads.length*4);ads.forEach(([x,y,z,w,h,ry],i)=>{o.setMatrixAt(i,M.compose(V(x,y,z),q.setFromAxisAngle(up,ry),V(w,h,1)));inf.set([w,h,R(i,1),R(i,2)],i*4)});o.geometry.setAttribute('inf',new THREE.InstancedBufferAttribute(inf,4));o.computeBoundingSphere();G.add(o);
    /* coloured light spilling on the square */
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(130,540).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:paint(64,256,g=>{for(let i=0;i<34;i++){const x=hash2(i,1)*64,y=hash2(i,2)*256,r=14+hash2(i,3)*22,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`hsla(${[330,280,200,20,350][i%5]},90%,55%,.5)`);q.addColorStop(1,'transparent');g.fillStyle=q;g.fillRect(0,0,64,256)}for(const[x,y,w,h]of[[0,0,64,14],[0,242,64,14]])g.clearRect(x,y,w,h)}),transparent:true,...ADD,depthWrite:false}));gl.position.set((sx0+sx1)/2,Y+.45,(pz(SQ.j0)+pz(SQ.j1))/2);G.add(gl);G.userData.spill=gl.material}
  /* the crowd */
  {const P=[];for(let i=0;i<900;i++){const x=px(SQ.i)+21+R(i,31)*40,z=pz(SQ.j0)+48+R(i,32)*400;if(x>BW.x(z)+16||Math.abs(x-px(SQ.i)-42)<12&&Math.abs(z-pz(SQ.j0+4)-30)<12)continue;const f=((z-pz(0))/TL+.5)%1;if(Math.abs(f-.5)*TL<11)continue;P.push([x,z,R(i,33)])}const K=kit();K.box(0,.75,0,.52,.75,.3,0xffffff);K.box(0,0,0,.4,.78,.26,0x22242c);K.box(0,1.5,0,.24,.28,.24,0xb98a68);fine.push([(()=>{const o=inst(K.geo(),plain(0xffffff,.9,0,{vertexColors:true}),P,(o,[x,z,r],k)=>{o.setMatrixAt(k,M.compose(V(x,Y+.28,z),q.setFromAxisAngle(up,r*6.28),V(1,.92+r*.16,1)));o.setColorAt(k,tc.setHSL(r*7%1,.5,.35+r*.3))});G.add(o);return o})(),px(SQ.i),pz(50),1500])}
  /* ── traffic: moves in the vertex shader and wraps round the camera, so a few hundred cars fill every street near you ── */
  {const K=kit(),n=[],wh=0xffffff,dk=0x101418;K.box(0,.35,0,1.85,.72,4.7,wh);K.box(0,1.05,.25,1.62,.62,2.5,dk);K.box(0,1.62,.25,1.5,.08,2.1,wh);K.box(0,.06,0,1.9,.34,3.9,0x0a0a0b);const body=K.geo();
    const A=[],S_=[],C=[],todo=[];const cab=0xffb400,cols=[0xe8e8e6,0x1a1c20,0x8b9096,0x2b3d5c,0x6e1518,0x3b3f44,0xd9d9d9];
    const car=(...a)=>todo.push([hash2(todo.length,77),...a]),make=([,k,lane,base,phase,v,dir])=>{A.push(k,lane,base,phase);S_.push(v,dir,R(A.length,3),0);tc.set(R(A.length,1)<.36?cab:pick(cols,R(A.length,2)));C.push(tc.r,tc.g,tc.b)};
    for(let i=1;i<=25;i+=3)for(let c=0;c<104;c++)car(0,[-10,-3.5,3.5,10][c&3],i,(c+.7*R(i,c))/104,11+R(i*3,c)*4,(i/3|0)%2?1:-1);
    for(let r=0;r<26;r++)for(let c=0;c<24;c++)car(1,c&1?4.5:-4.5,r,(c+.7*R(r,c+50))/24,8+R(r,c+90)*3,r%2?1:-1);
    for(let c=0;c<110;c++)todo.push([hash2(c,78),2,c&1?-3.4:3.4,0,(c+.7*R(c,71))/110,10+R(c,72)*4,1]);todo.sort((a,b)=>a[0]-b[0]).forEach(make); // shuffled, so fewer can be drawn on a weak phone without emptying whole streets
    const head=`attribute vec4 lane,run;attribute vec3 tone;uniform float t,closed,reach;uniform vec3 cam;varying vec3 tn;varying float fr,sh;
     vec3 place(out float yaw){float L=lane.x<.5||lane.x>1.5?2700.:2340.,s=run.y*(closed>.5?0.:run.x*t)+lane.w*L;float off=closed>.5?(lane.x<.5?11.7:7.7)*sign(lane.y):lane.y;vec3 P;sh=1.;
      if(lane.x>1.5){off=closed>.5?9.5*sign(lane.y):lane.y;P=vec3(0.,12.32,cam.z-L*.5+mod(s-cam.z+L*.5,L));P.x=2310.+.235*(P.z+3630.)+off;yaw=.2308;if(P.z<-3625.||P.z>600.)sh=0.;if(closed>.5&&abs(fract((P.z+7050.)/90.+.5)-.5)<.2)sh=0.;}
      else if(lane.x<.5){float c=lane.z;P=vec3(1890.+c*90.+off,12.1,0.);P.z=cam.z-L*.5+mod(s-cam.z+L*.5,L);yaw=run.y>0.?0.:3.14159265;
       if(P.z<-7060.||P.z>1330.)sh=0.;if(c>7.5&&c<15.5&&P.z>-6250.&&P.z<-3620.)sh=0.;if((c<3.5||c>19.5)&&P.z>600.)sh=0.;if(c>22.5&&P.z>130.)sh=0.;if((c<6.5||c>16.5)&&P.z>980.)sh=0.;if(closed>.5&&abs(fract((P.z+7050.)/90.+.5)-.5)<.24)sh=0.;}
      else{float r0=floor((cam.z+7050.)/90.+.5),r=r0-13.+mod(lane.z-r0+13.,26.);P=vec3(1980.+mod(s,2160.),12.1,-7050.+r*90.+off);yaw=run.y>0.?1.5707963:-1.5707963;if(r<0.||r>93.)sh=0.;if(P.x>2500.&&P.x<3350.&&r>9.5&&r<37.5)sh=0.;
       if(P.z>130.&&P.x>3870.)sh=0.;if(P.z>600.&&(P.x<2250.||P.x>3600.))sh=0.;if(P.z>980.&&(P.x<2520.||P.x>3330.))sh=0.;if(closed>.5&&abs(fract((P.x-1980.)/270.+.5)-.5)<.12)sh=0.;}
      return P;}
     bool close_(vec3 P){return distance(P,cam)<reach;}\n`,move=`float yaw;vec3 P=place(yaw);float cy=cos(yaw),sy=sin(yaw);tn=tone;fr=position.z;`;
    const mk=(g,m)=>{const o=new THREE.InstancedMesh(g,m,C.length/3);for(let i=0;i<o.count;i++)o.setMatrixAt(i,M.identity());g.setAttribute('lane',new THREE.InstancedBufferAttribute(new Float32Array(A),4));g.setAttribute('run',new THREE.InstancedBufferAttribute(new Float32Array(S_),4));g.setAttribute('tone',new THREE.InstancedBufferAttribute(new Float32Array(C),3));o.frustumCulled=false;G.add(o);return o};
    const m=plain(0xffffff,.35,.35,{vertexColors:true});m.customProgramCacheKey=()=>'nyc-cars';m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=head+s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\n${move}objectNormal=vec3(cy*objectNormal.x+sy*objectNormal.z,objectNormal.y,-sy*objectNormal.x+cy*objectNormal.z);`).replace('#include <begin_vertex>','if(close_(P))sh=0.;vec3 lp0=position*sh;vec3 transformed=vec3(cy*lp0.x+sy*lp0.z,lp0.y,-sy*lp0.x+cy*lp0.z)+P;');
      s.fragmentShader='uniform float night;varying vec3 tn;varying float fr,sh;\n'+s.fragmentShader.replace('#include <color_fragment>','if(sh<.5)discard;\n#include <color_fragment>\nif(diffuseColor.r>.8)diffuseColor.rgb=tn;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=(step(2.34,fr)*vec3(4.,3.7,3.)+step(fr,-2.34)*vec3(3.,.12,.05))*(.12+night);')};
    G.userData.cars=mk(body,m);
    /* pools of head- and tail-light on the road */
    const pl=new THREE.PlaneGeometry(4.6,17).rotateX(-Math.PI/2);G.userData.near=nearCars({A,S_,C,cols,cab});G.userData.beam=mk(pl,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,...ADD,vertexShader:head+`varying vec2 vu;void main(){${move}vec3 p=vec3(position.x,.16,position.z)*sh;vu=vec2(position.x/2.3,position.z/8.5);gl_Position=projectionMatrix*viewMatrix*vec4(vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z)+P,1.);}`,fragmentShader:`uniform float night,closed;varying vec2 vu;varying float sh;void main(){float a=(1.-vu.x*vu.x);a*=a;float f=smoothstep(.2,.35,vu.y)*(1.-smoothstep(.35,1.,vu.y)),b=smoothstep(-.8,-.3,vu.y)*(1.-smoothstep(-.3,-.2,vu.y));gl_FragColor=vec4((vec3(1.,.86,.62)*f*.9+vec3(1.,.08,.03)*b*.7)*a*min(night*night,1.)*(closed>.5?0.:1.),0.);}`}))}
  /* the cars closest to you are proper models: the same lane sum is done here in plain numbers, and the nearest seventy get placed */
  function nearCars({A,S_,C}){const MAX=70,side=(pts,w,b)=>{const S=new THREE.Shape();pts.forEach((p,i)=>i?S.lineTo(...p):S.moveTo(...p));return new THREE.ExtrudeGeometry(S,{depth:w-2*b,bevelEnabled:true,bevelSize:b*.8,bevelThickness:b,bevelSegments:2,curveSegments:2}).translate(0,0,-w/2+b).rotateY(-Math.PI/2)};
    const body=kit(),trim=kit(),lights=kit();
    body.add(side([[-2.3,.42],[-2.36,.86],[-2.2,1],[-1.3,1.04],[1,1.02],[2.05,.9],[2.32,.74],[2.34,.42]],1.84,.1),0xffffff);body.add(side([[-1.35,1.42],[-1.1,1.5],[.05,1.5],[.3,1.42]],1.36,.08),0xffffff);
    for(const a of[-1,1]){body.bar(V(a*.76,1,-1.72),V(a*.64,1.46,-1.2),.09,0xffffff);body.bar(V(a*.76,1,.98),V(a*.64,1.46,.2),.08,0xffffff);body.bar(V(a*.78,1,-.42),V(a*.66,1.46,-.42),.09,0xffffff)}
    trim.add(side([[-1.7,1],[-1.2,1.43],[.2,1.43],[.95,1]],1.5,.09),0x0c1216);for(const a of[-1,1])for(const b of[-1.42,1.42]){trim.add(new THREE.CylinderGeometry(.34,.34,.24,14).rotateZ(Math.PI/2).translate(a*.82,.34,b),0x0d0d0e);trim.add(new THREE.CylinderGeometry(.2,.2,.26,10).rotateZ(Math.PI/2).translate(a*.83,.34,b),0x9a9da0)}
    trim.box(0,.3,2.33,1.7,.26,.12,0x15171a);trim.box(0,.3,-2.33,1.7,.26,.12,0x15171a);trim.box(0,.6,2.34,.9,.18,.06,0x202326);for(const a of[-1,1])trim.box(a*1,1,.72,.16,.14,.1,0x15171a);trim.box(0,.02,0,1.7,.3,3.9,0x080808);
    for(const a of[-1,1]){lights.box(a*.68,.68,2.3,.36,.15,.1,0xfff4dc);lights.box(a*.7,.74,-2.33,.34,.16,.08,0xff1a0c)}
    const signT=paint(128,32,g=>{g.fillStyle='#fff3c4';g.fillRect(0,0,128,32);g.fillStyle='#111';g.font='900 26px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('TAXI',64,17)}),mats=[plain(0xffffff,.28,.25,{vertexColors:true,envMapIntensity:1.4}),plain(0xffffff,.3,.3,{vertexColors:true}),new THREE.MeshBasicMaterial({vertexColors:true}),new THREE.MeshBasicMaterial({map:signT})];
    /* taxi: lit roof sign and a chequered line along the doors */
    const sg=new THREE.BoxGeometry(.8,.2,.26).translate(0,1.68,-.5),chk=kit();for(const a of[-1,1])for(let i=0;i<14;i++)chk.box(a*.925,.8+(i%2)*.07,-1.2+i*.17,.02,.07,.17,0x111111);
    const M4=[body.geo(),trim.geo(),lights.geo(),sg,chk.geo()].map((g,i)=>{const o=new THREE.InstancedMesh(g,mats[i]||plain(0xffffff,.6,0,{vertexColors:true}),MAX);o.frustumCulled=false;o.castShadow=i<2;o.receiveShadow=i<2;G.add(o);return o});M4[0].setColorAt(0,tc.set(1));
    const n=A.length/4,md=(a,b)=>a-b*Math.floor(a/b),fr=v=>v-Math.floor(v),E=new THREE.Euler(),P=V();
    return(t,c,count,shut)=>{let k=0,x=0;const D=U.reach.value;for(let i=0;i<count&&k<MAX;i++){const kind=A[i*4],ly=A[i*4+1],b=A[i*4+2],L=kind===1?2340:2700,dir=S_[i*4+1],s=dir*(shut?0:S_[i*4]*t)+A[i*4+3]*L;let yaw,off=shut?(kind===1?7.7:kind===2?9.5:11.7)*Math.sign(ly):ly;
        if(kind===1){const r0=Math.floor((c.z+7050)/90+.5),r=r0-13+md(b-r0+13,26);P.set(1980+md(s,2160),12.1,-7050+r*90+off);if(Math.abs(P.z-c.z)>D||Math.abs(P.x-c.x)>D)continue;yaw=dir>0?Math.PI/2:-Math.PI/2;if(r<0||r>93||P.x>2500&&P.x<3350&&r>9.5&&r<37.5||P.z>130&&P.x>3870||P.z>600&&(P.x<2250||P.x>3600)||P.z>980&&(P.x<2520||P.x>3330)||shut&&Math.abs(fr((P.x-1980)/270+.5)-.5)<.12)continue}
        else{P.z=c.z-L/2+md(s-c.z+L/2,L);if(Math.abs(P.z-c.z)>D)continue;if(kind===2){P.x=BW.x(P.z)+off;P.y=12.32;yaw=.2308;if(P.z<-3625||P.z>600||shut&&Math.abs(fr((P.z+7050)/90+.5)-.5)<.2)continue}
          else{P.x=1890+b*90+off;P.y=12.1;yaw=dir>0?0:Math.PI;const z=P.z;if(z<-7060||z>1330||b>7.5&&b<15.5&&z>-6250&&z<-3620||(b<3.5||b>19.5)&&z>600||b>22.5&&z>130||(b<6.5||b>16.5)&&z>980||shut&&Math.abs(fr((z+7050)/90+.5)-.5)<.24)continue}}
        if(P.distanceTo(c)>=D)continue;q.setFromEuler(E.set(0,yaw,0));M.compose(P,q,one);const taxi=C[i*3]>.9&&C[i*3+2]<.1;for(let j=0;j<3;j++)M4[j].setMatrixAt(k,M);M4[0].setColorAt(k,tc.setRGB(C[i*3],C[i*3+1],C[i*3+2]));if(taxi){M4[3].setMatrixAt(x,M);M4[4].setMatrixAt(x,M);x++}k++}
      M4.forEach((o,j)=>{o.count=j<3?k:x;o.visible=o.count>0;o.instanceMatrix.needsUpdate=true});M4[0].instanceColor.needsUpdate=true;const n_=night.value;mats[2].color.setScalar(.5+n_*3.2);mats[3].color.setScalar(.7+n_*1.1)}}
  /* ── light trails: what a long exposure sees after sunset. Two threads per lane, white where the traffic comes at you and red where it leaves ── */
  {const trail=(bw)=>new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,...ADD,
      vertexShader:bw?`varying vec3 wp;varying vec2 tc;void main(){tc=vec2((uv.x-.5)*22.,uv.y*44.);wp=position+vec3(0.,.12,0.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`:`varying vec3 wp;varying vec2 tc;void main(){vec4 p=instanceMatrix*vec4(position,1.);tc=instanceMatrix[3].xz;wp=p.xyz+vec3(0.,.14,0.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`uniform float t,night,closed;varying vec3 wp;varying vec2 tc;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n1(float x,float s){float i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f);}
      vec3 lane(float p,float s,float off,float id,float dir,float away,float px){float d=abs(abs(p-off)-.72),w=max(.14,px*.75),k=exp(-d*d/(w*w))*sqrt(.14/w);float fl=.25+smoothstep(.3,.85,n1((s-dir*t*13.)/70.,id+off))*1.1+.5*smoothstep(.55,.9,n1((s-dir*t*13.)/17.,id*3.+off));return (away>0.?vec3(1.,.05,.015)*1.7:vec3(1.,.8,.52)*1.9)*k*fl;}
      void main(){vec3 v=wp-cameraPosition;float D=length(v),far=smoothstep(70.,330.,D);vec3 c=vec3(0.);if(far>0.){
       ${bw?`float px=fwidth(tc.x);for(int i=0;i<2;i++)c+=lane(tc.x,tc.y,i==0?-3.4:3.4,31.,1.,v.z,px);`:
       `float col=floor((tc.x-1890.)/90.+.5),row=floor((tc.y+7050.)/90.+.5);float pa=wp.x-tc.x,ps=wp.z-tc.y;
        if(mod(col,3.)>.5&&mod(col,3.)<1.5&&abs(pa)<13.){float dir=mod(floor(col/3.+.01),2.)>.5?1.:-1.,px=fwidth(wp.x);for(int i=0;i<4;i++)c+=lane(pa,wp.z,i==0?-10.:i==1?-3.5:i==2?3.5:10.,col,dir,dir*v.z,px);}
        if(abs(ps)<9.){float dir=mod(row,2.)>.5?1.:-1.,px=fwidth(wp.z);for(int i=0;i<2;i++)c+=lane(ps,wp.x,i==0?-4.5:4.5,row+40.,dir,dir*v.x,px)*.55;}`}}
       gl_FragColor=vec4(c*far*smoothstep(.45,1.,night)*(closed>.5?0.:1.),0.);}`});
    const lists=[...roads.cross,...roads.street],a=inst(pg,trail(false),lists,(o,[x,z],n)=>o.setMatrixAt(n,M.makeTranslation(x,Y+.05,z))),b=new THREE.Mesh(bwG,trail(true));a.renderOrder=b.renderOrder=1;G.add(a,b);G.userData.trails=[a,b]}
  /* ── ferries, barges and their wakes ── */
  const boats=[];{const wake=paint(64,256,g=>{const q=g.createLinearGradient(0,0,0,256);q.addColorStop(0,'rgba(255,255,255,.85)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(26,0);g.lineTo(38,0);g.lineTo(64,256);g.lineTo(46,256);g.lineTo(32,60);g.lineTo(18,256);g.lineTo(0,256);g.fill();for(let i=0;i<500;i++){g.clearRect(hash2(i,1)*64,hash2(i,2)*256,2,1+hash2(i,3)*5)}}),wm=new THREE.MeshBasicMaterial({map:wake,transparent:true,depthWrite:false,opacity:.75,color:0xcfd8dc}),bmtl=plain(0xffffff,.6,.1,{vertexColors:true});
    const ferry=(c)=>{const K=kit();K.box(0,-1,0,13,4.4,52,c);K.add(new THREE.CylinderGeometry(6.5,6.5,4.4,12,1,false,0,Math.PI*2).translate(0,1.2,-26),c);K.box(0,3.4,2,11.6,3.4,44,0xf1f1ec);K.box(0,4,2,11.8,1.3,42,0x1b242c);K.box(0,6.8,2,10.6,3,34,0xf1f1ec);K.box(0,7.4,2,10.8,1.2,32,0x1b242c);K.box(0,9.8,-8,7,2.8,7,0xf1f1ec);K.box(0,9.8,8,2.4,5,3,c);return K.geo()};
    const barge=(()=>{const K=kit();K.box(0,-1,0,15,4,70,0x5b3a2c);K.box(0,3,2,12,2.4,56,0xb8a27c);K.box(0,-1,46,9,5,17,0x1d3b5a);K.box(0,4,46,6,6,7,0xe8e4d8);return K.geo()})();
    const gs=[ferry(0xe07a1a),ferry(0x1e5fa8),barge,ferry(0xf0f0f0)];
    for(let i=0;i<11;i++){const g=new THREE.Group(),b=new THREE.Mesh(gs[i%4],bmtl),w=new THREE.Mesh(new THREE.PlaneGeometry(34,190).rotateX(-Math.PI/2),wm);b.castShadow=true;w.position.set(0,.9,120);w.renderOrder=2;g.add(b,w);G.add(g);boats.push({g,ax:i%2?1540+(i%3)*50:4560+(i%3)*90,ph:R(i,61),v:i%4===2?3.5:8,d:i%3?1:-1})}}
  /* red aviation lights */
  let reach=1;const T=G.userData,all=T.cars.count;T.quality=k=>{reach=k<.35?.45:k<.8?.7:1;U.reach.value=k<.35?70:k<.8?100:130;T.cars.count=T.beam.count=all*(k<.35?.4:k<.8?.65:1)|0};T.tick=t=>{const c=camera.position,n=night.value;U.t.value=t;U.cam.value.copy(c);U.k.value=1.05+n*.9;for(const m of roadM)m.emissiveIntensity=n*.42;T.pad.emissiveIntensity=n*.22;T.spill.opacity=n*.3;T.spill.visible=T.beam.visible=n>.05;for(const o of T.trails)o.visible=n>.46&&!U.closed.value;T.near(t,c,T.cars.count,U.closed.value>.5);T.mast.emissiveIntensity=Math.max(0,n-.5)*2.4;T.steps.emissiveIntensity=.2+n;T.fan.emissiveIntensity=n*n*2.2;
    for(const[o,x,z,far]of fine)o.visible=Math.hypot(c.x-x,c.z-z)<far*reach;
    for(const b of boats){const L=8200,s=(b.ph*L+b.v*t)%L,z=b.d>0?-7600+s:-7600+L-s;b.g.position.set(b.ax+Math.sin(z/700)*18,Math.sin(t*.9+b.ph*9)*.25,z);b.g.rotation.set(Math.sin(t*.7+b.ph*5)*.012,b.d>0?Math.PI:0,Math.sin(t*.8+b.ph*7)*.02);b.g.visible=Math.hypot(c.x-b.ax,c.z-z)<6000}};
  T.closed=v=>{U.closed.value=v?1:0};
  return G}
