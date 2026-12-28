/* the aircraft carrier: hull with sponsons and lifts, painted flight deck, island, deck gear, crew and two escorts.
   Everything still is merged into a few coloured meshes, so the detail costs only a handful of draw calls. x -22..10 stays clear for take-off and landing. */
import {THREE} from './core.js';
import {hull,merge} from './models.js';
const C=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const GREY='#7b868e',DARK='#4b555c',DECKC='#33373b',BLACK='#15181b',RED='#5a1c1c',WHITE='#dfe3e4',YEL='#d9a514',ORANGE='#c4511c',GLASS='#0e2430';
/* weathered painted steel: plate seams, streaks of rust and salt */
export const steel=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.35});
steel.onBeforeCompile=s=>{s.vertexShader='varying vec3 lp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlp=position;');
  s.fragmentShader=`varying vec3 lp;float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {float u=lp.z+lp.x*.7;float fw=clamp(fwidth(u)*1.5,0.,1.);float seam=max(step(.985,fract(u/7.)),step(.97,fract(lp.y/3.1)))*(1.-fw);
   float st=n2(vec2(u*1.9,lp.y*.13))*n2(vec2(u*.31,lp.y*.05));diffuseColor.rgb*=(.86+.26*n2(vec2(u*.6,lp.y*.6)))*(1.-seam*.3);
   diffuseColor.rgb*=.55+.45*smoothstep(-.2,2.4,lp.y);diffuseColor.rgb*=1.-.13*(.5+.5*sin((lp.z+lp.x*.31)*14.))*(1.-clamp(fwidth(lp.z+lp.x*.31)*5.,0.,1.));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.075,.035),smoothstep(.42,.72,st)*.5*step(diffuseColor.b*.6,diffuseColor.r));}`)};
const lights={w:new THREE.MeshBasicMaterial({color:new THREE.Color(6,5,3)}),r:new THREE.MeshBasicMaterial({color:new THREE.Color(7,.5,.3)}),g:new THREE.MeshBasicMaterial({color:new THREE.Color(.5,7,2)}),y:new THREE.MeshBasicMaterial({color:new THREE.Color(8,4,.3)})};
export function kit(){const list=[],lamps={w:[],r:[],g:[],y:[]};
  const put=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=C(c);for(let i=0;i<n;i++)a.set(k,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));list.push(g);return g};
  const box=(w,h,d,c,x,y,z,ry=0)=>put(new THREE.BoxGeometry(w,h,d).rotateY(ry).translate(x,y,z),c);
  const cyl=(r0,r1,h,c,x,y,z,s=12)=>put(new THREE.CylinderGeometry(r0,r1,h,s).translate(x,y,z),c);
  const bar=(a,b,r,c)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),L=d.length();return put(new THREE.CylinderGeometry(r,r,L,5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2),c)};
  const ball=(r,c,x,y,z,sy=1)=>put(new THREE.SphereGeometry(r,16,12).scale(1,sy,1).translate(x,y,z),c);
  const lamp=(k,x,y,z,r=.22)=>lamps[k].push(new THREE.SphereGeometry(r,6,5).translate(x,y,z));
  const done=(G,shadow=true,skin=steel)=>{const m=new THREE.Mesh(merge(list),skin);m.castShadow=m.receiveShadow=shadow;G.add(m);for(const k in lamps)if(lamps[k].length)G.add(new THREE.Mesh(merge(lamps[k]),lights[k]))};
  /* build something round the origin, then turn and move it into place */
  const at=(x,y,z,ry,fn)=>{const n=list.length,q={};for(const k in lamps)q[k]=lamps[k].length;fn();const m=new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z);for(let i=n;i<list.length;i++)list[i].applyMatrix4(m);for(const k in lamps)for(let i=q[k];i<lamps[k].length;i++)lamps[k][i].applyMatrix4(m)};
  return{put,box,cyl,bar,ball,lamp,done,at,list}}
/* 1024 px = 79 m across, 4096 px = 342 m along; the bow is at the top */
function deckMap(number){const W=1024,H=4096,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),X=x=>(x+39.5)/79*W,Z=z=>(z+171)/342*H,m=W/79;
  g.fillStyle='#35393d';g.fillRect(0,0,W,H);let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<9000;i++){const v=r();g.fillStyle=v>.5?`rgba(255,255,255,${.018*r()})`:`rgba(0,0,0,${.06*r()})`;g.fillRect(r()*W,r()*H,20+r()*90,8+r()*60)}
  g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=1.5;for(let y=0;y<H;y+=m*9){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}for(let x=0;x<W;x+=m*9.9){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  g.fillStyle='rgba(15,16,18,.85)';for(let z=-168;z<170;z+=4.5)for(let x=-37;x<38;x+=4.6){g.beginPath();g.arc(X(x),Z(z),2.6,0,7);g.fill()} // tie-down points
  // rubber and oil on the landing lane, scorch behind the catapults
  for(let i=0;i<260;i++){g.strokeStyle=`rgba(8,8,9,${.05+r()*.1})`;g.lineWidth=2+r()*7;const x=-7+(r()-.5)*(r()<.7?7:16),z=35+r()*80,l=20+r()*70;g.beginPath();g.moveTo(X(x),Z(z));g.lineTo(X(x+(r()-.5)*1.2),Z(z-l));g.stroke()}
  for(let i=0;i<120;i++){const x=(r()-.5)*74,z=(r()-.5)*330,R=6+r()*34,q=g.createRadialGradient(X(x),Z(z),0,X(x),Z(z),R);q.addColorStop(0,`rgba(0,0,0,${.1+r()*.22})`);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(X(x)-R,Z(z)-R,2*R,2*R)}
  const line=(a,b,w,col,dash)=>{g.strokeStyle=col;g.lineWidth=w*m;g.setLineDash((dash||[]).map(q=>q*m));g.beginPath();g.moveTo(X(a[0]),Z(a[1]));g.lineTo(X(b[0]),Z(b[1]));g.stroke();g.setLineDash([])},wh='#dcdcd4',ye='#d6a51e',rd='#b3261f';
  line([-38.4,-170],[-38.4,170],.5,wh);line([38.4,-170],[38.4,170],.5,wh);line([-38.4,-170],[38.4,-170],.5,wh);
  // landing lane with its dashed centreline, threshold bars and touch-down box
  line([-21,170],[-21,-60],.9,wh);line([7,170],[7,-60],.9,wh);line([-7,168],[-7,-166],.7,ye,[7,4]);for(let i=0;i<9;i++)line([-19.2+i*3.05,168],[-19.2+i*3.05,156],1.2,wh);
  line([10,170],[10,-130],.35,rd,[2.5,1.5]);line([12.4,170],[12.4,-130],.35,wh);line([-24,170],[-24,-60],.35,rd,[2.5,1.5]);
  // catapult slots with their shuttles, blast deflectors behind them
  for(const[x,z0,z1]of[[-7,58,-168],[17,-62,-168],[-29,28,-120]]){line([x-.9,z0],[x-.9,z1],.16,'#0c0d0e');line([x+.9,z0],[x+.9,z1],.16,'#0c0d0e');line([x,z0],[x,z1],.34,'#565c60');line([x-2.2,z0],[x-2.2,z1],.18,wh);line([x+2.2,z0],[x+2.2,z1],.18,wh)}
  const plate=(x,z,w,d,col)=>{g.fillStyle='rgba(20,21,23,.8)';g.fillRect(X(x-w/2),Z(z-d/2),w*m,d*m);g.strokeStyle=col;g.lineWidth=.35*m;g.setLineDash([m,m]);g.strokeRect(X(x-w/2),Z(z-d/2),w*m,d*m);g.setLineDash([])};
  plate(-7,71,12,7,ye);plate(17,-49,12,7,ye);plate(-29,41,11,7,ye);
  // lifts, elevators for weapons, hatching round the island
  for(const[x,z]of[[31,-34],[31,72],[31,120],[-32,118]]){g.strokeStyle=ye;g.lineWidth=.5*m;g.strokeRect(X(x-8),Z(z-10),16*m,20*m);line([x-8,z-10],[x+8,z+10],.15,'rgba(214,165,30,.5)');line([x+8,z-10],[x-8,z+10],.15,'rgba(214,165,30,.5)')}
  g.save();g.beginPath();g.rect(X(21.5),Z(-6),17.5*m,54*m);g.clip();for(let i=-80;i<140;i+=5){line([18,i],[42,i+24],1.1,i%2?ye:rd)}g.restore();g.strokeStyle=rd;g.lineWidth=.5*m;g.strokeRect(X(21.5),Z(-6),17.5*m,54*m);
  for(let i=0;i<10;i++){const z=-150+i*8.5;line([24,z],[37,z-6],.22,wh);line([24,z],[24,z-3],.22,wh)}
  // helicopter spots, hull number at the bow
  for(const z of[-88,-50]){g.strokeStyle=wh;g.lineWidth=.3*m;g.beginPath();g.arc(X(-30),Z(z),6*m,0,7);g.stroke();line([-31.6,z-2],[-31.6,z+2],.5,wh);line([-28.4,z-2],[-28.4,z+2],.5,wh);line([-31.6,z],[-28.4,z],.5,wh)}
  g.fillStyle=wh;g.font=`900 ${17*m}px system-ui,Tahoma`;g.textAlign='center';g.textBaseline='middle';g.fillText(number,X(6),Z(-146));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t}
/* a deck hand: legs, coloured vest, helmet */
export const manGeo=()=>{const p=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g},T=[.07,.08,.1],B=[.03,.03,.03],K=[.42,.27,.17];
  const limb=(r0,r1,h,x,y,z,rx,rz,c)=>p(new THREE.CylinderGeometry(r0,r1,h,7).translate(0,-h/2,0).rotateX(rx).rotateZ(rz).translate(x,y,z),c);
  return merge([limb(.1,.075,.86,-.11,.92,0,.12,-.05,T),limb(.1,.075,.86,.11,.92,0,-.14,.05,T),p(new THREE.BoxGeometry(.11,.09,.27).translate(-.13,.05,.06),B),p(new THREE.BoxGeometry(.11,.09,.27).translate(.13,.05,-.08),B),
    p(new THREE.CapsuleGeometry(.17,.36,3,9).scale(1.12,1,.78).translate(0,1.2,0),[1,1,1]),p(new THREE.BoxGeometry(.42,.05,.29).translate(0,1.12,0),[1.6,1.6,1.4]),
    limb(.065,.05,.32,-.23,1.42,0,.2,-.5,[.9,.9,.9]),limb(.05,.042,.3,-.37,1.14,.06,-.9,-.1,[.9,.9,.9]),limb(.065,.05,.32,.23,1.42,0,-.2,.35,[.9,.9,.9]),limb(.05,.042,.3,.34,1.12,-.06,-1.3,.1,[.9,.9,.9]),
    p(new THREE.SphereGeometry(.105,10,8).scale(.92,1.15,1).translate(0,1.66,.01),K),p(new THREE.SphereGeometry(.125,10,6,0,6.3,0,1.7).translate(0,1.69,-.01),[1,1,1]),p(new THREE.TorusGeometry(.125,.028,5,12,Math.PI).translate(0,1.67,0),B)])};
function island(K,D){const{box,cyl,bar,ball,lamp}=K,x=32,z=20;
  // stepped tiers, each with a walkway, railing and window band
  const tiers=[[12,9,44,0],[11,4.2,36,9],[12.5,3.6,28,13.2],[11,3.4,22,16.8],[9,3,14,20.2]];
  tiers.forEach(([w,h,d,y],i)=>{box(w,h,d,GREY,x,D+y+h/2,z-i*1.5);box(w+1.6,.18,d+1.8,DARK,x,D+y+h,z-i*1.5);
    for(const s of[-1,1]){for(const q of[.55,1.05])bar([x+s*(w/2+.75),D+y+h+q,z-i*1.5-d/2-.8],[x+s*(w/2+.75),D+y+h+q,z-i*1.5+d/2+.8],.035,WHITE);for(let k=-d/2;k<=d/2;k+=2.4)bar([x+s*(w/2+.75),D+y+h,z-i*1.5+k],[x+s*(w/2+.75),D+y+h+1.05,z-i*1.5+k],.03,WHITE)}
    if(i>1){box(w+.12,1.25,d*.94,GLASS,x,D+y+h*.62,z-i*1.5);box(w*.94,1.25,d+.12,GLASS,x,D+y+h*.62,z-i*1.5);for(let k=-d/2+1;k<d/2;k+=1.5)box(w+.2,1.35,.12,GREY,x,D+y+h*.62,z-i*1.5+k)}});
  // doors, ladders, pipes and lockers on the lower sides
  for(const s of[-1,1])for(let k=-19;k<=19;k+=4.7){const X=x+s*6.02;box(.12,2.1,1,DARK,X,D+1.15,z+k);bar([X,D+3.2,z+k+1.6],[X,D+8.6,z+k+1.6],.09,WHITE);box(.5,.8,1.3,WHITE,X+s*.2,D+5.5,z+k-1.2);lamp('y',X+s*.15,D+2.7,z+k,.12)}
  box(6.5,6,9,GREY,x+.5,D+21,z+13);box(5.4,3,7.6,BLACK,x+.5,D+25.2,z+13);for(const q of[-2,0,2])cyl(.55,.55,2,BLACK,x+.5,D+27,z+13+q); // funnel
  // flat radar arrays
  for(const s of[-1,1]){box(.25,3.4,3.6,'#a9b2b6',x+s*4.62,D+21.6,z-9);}box(3.4,3.2,.25,'#a9b2b6',x,D+21.6,z-13.1);
  // mast with yards, aerials and domes
  const mz=z-4;cyl(.45,.9,24,DARK,x,D+35,mz);for(const[y,w]of[[30,13],[35,10],[40,7],[44,4]]){bar([x-w/2,D+y,mz],[x+w/2,D+y,mz],.14,DARK);for(const s of[-1,1]){bar([x+s*w/2,D+y,mz],[x,D+y+3.2,mz],.05,DARK);bar([x+s*w/2,D+y-.2,mz],[x+s*w/2,D+y+2.6,mz],.05,WHITE);ball(.32,WHITE,x+s*w*.32,D+y+.45,mz)}}
  for(const[a,b]of[[-1.6,-1.6],[1.6,-1.6],[0,2]])bar([x+a*1.5,D+23,mz+b*1.5],[x,D+38,mz],.2,DARK);
  for(const[X,y,Z,r]of[[x-3.4,24.5,z-10.5,1.15],[x+3.4,24.5,z-10.5,1.15],[x+3,28.7,z+13,.9],[x-3.6,18.2,z+9,1.3],[x+3.6,18.2,z+9,1.3]]){cyl(.5,.6,1.2,GREY,X,D+y,Z);ball(r,WHITE,X,D+y+1.2,Z)}
  for(let i=0;i<8;i++)bar([x-4+i*1.15,D+23.2,z-1+(i%2)*2],[x-4+i*1.15+(i-4)*.12,D+28+(i%3),z-1+(i%2)*2],.035,WHITE);
  lamp('r',x,D+47.4,mz,.45);lamp('r',x-6.4,D+30.3,mz,.2);lamp('g',x+6.4,D+30.3,mz,.2);for(const k of[-16,-6,6,16])lamp('w',x-6.4,D+9.6,z+k,.28)}
function ciws(K,x,y,z,s){const{box,cyl,put}=K;cyl(1.1,1.3,.9,GREY,x,y+.45,z);box(1.5,1.7,1.5,GREY,x,y+1.7,z);cyl(.72,.72,1.9,WHITE,x,y+3.2,z);K.ball(.72,WHITE,x,y+4.15,z);put(new THREE.CylinderGeometry(.16,.2,2.6,8).rotateZ(-s*1.35).translate(x+s*1.7,y+2.2,z),BLACK)}
/* a slim guided-missile destroyer for the escort */
function escort(G,x,z){const g=new THREE.Group();g.position.set(x,0,z);const K=kit(),{put,box,cyl,bar,ball,lamp}=K;
  put(hull([[-76,.3,9.4,2],[-66,3.2,8.6,4],[-46,7.4,7.4,4],[-10,9,6.4,4],[40,9,6,4],[70,7.8,6,4],[75,7.4,6,3]],24,4),GREY);put(hull([[-72,.3,.4,3],[-46,6.8,.5,4],[60,8.4,.5,4],[75,7.3,.4,3]],20,2),RED);
  box(13,.3,70,DARK,0,6.4,32);box(12,7,22,GREY,0,9.6,-18);box(10,4,14,GREY,0,15,-19);box(10.2,1.1,13,GLASS,0,16,-19.4);box(9,8,16,GREY,0,9.6,8);box(5,6,7,BLACK,0,15.5,6);box(11,6.5,22,GREY,0,9.4,33);
  cyl(.5,1,20,DARK,0,26,-12);for(const y of[24,29,33])bar([-4.5,y,-12],[4.5,y,-12],.13,DARK);ball(1.2,WHITE,0,20.5,27);box(3.2,2.6,.3,'#a9b2b6',0,14.5,-26.3);
  cyl(1.7,2,2,GREY,0,8.8,-45);put(new THREE.CylinderGeometry(.16,.2,7,8).rotateX(Math.PI/2-.12).translate(0,9.8,-50),DARK);box(6,.5,8,DARK,0,7.4,-35);ciws(K,0,13,40,1);
  for(const s of[-1,1])for(let k=-60;k<74;k+=3){const w=k<-46?3+(k+66)*.22:8.3;bar([s*w,6.4,k],[s*w,7.5,k],.04,WHITE)}lamp('r',0,36.5,-12,.4);K.done(g,false);G.add(g)}
export function buildCarrier({D,mirror,spinners,buildJet,number='14'}){
  const G=new THREE.Group(),K=kit(),{put,box,cyl,bar,ball,lamp}=K;
  /* hull: flared bow, straight sides, transom; red below the waterline */
  put(hull([[-171,.6,D-3,4],[-160,6,D-3,6],[-138,14.5,D-3,8,4,2.4],[-100,19.5,D-3,8,5,3],[60,20.5,D-3,8,6,4],[140,19.5,D-3,8,6,4],[170,17,D-3,7,6,4]],40,4),GREY);
  put(hull([[-160,1,.9,6],[-138,14.7,.9,8,4,2.4],[-100,19.8,.9,8,5,3],[60,20.8,.9,8,6,4],[140,19.8,.9,8,6,4],[170.5,17.2,.9,7,6,4]],32,2),RED);ball(3.4,RED,0,-2.4,-166,.8);
  // flare that carries the wide deck, then the deck edge itself
  put(hull([[-171,31,1.4,7,6,1.5,D-3.4],[-140,37,1.4,9,8,1.5,D-3.4],[150,38,1.4,9,8,1.5,D-3.4],[171,37,1.4,7,8,1.6,D-3.4]],40,3),GREY);
  box(80,1.5,344,DARK,0,D-1,0);box(79.4,.5,343,DECKC,0,D-.42,0);
  /* hangar doors and lifts hung on the deck edge */
  for(const[s,z]of[[1,-34],[1,72],[1,120],[-1,118]]){box(2,9,22,BLACK,s*37.6,D-8.6,z);box(1,.6,23,YEL,s*38.6,D-3.9,z);box(15,1.1,20,DECKC,s*47,D-.62,z);box(15.2,.5,.4,YEL,s*47,D-.15,z-10);box(15.2,.5,.4,YEL,s*47,D-.15,z+10);
    for(const q of[-8,8]){bar([s*40,D-1.2,z+q],[s*53,D-1.2,z+q],.35,DARK);bar([s*39,D-9,z+q],[s*52,D-1.4,z+q],.28,DARK)}for(let i=0;i<=8;i++)lamp('y',s*54.4,D+.1,z-10+i*2.5,.12)}
  /* sponsons with guns, missile boxes, boats and rafts under the deck edge */
  for(const[s,z]of[[-1,-128],[1,-120],[-1,152],[1,156]]){box(9,1,15,DARK,s*42,D-4.2,z);bar([s*37,D-10,z],[s*45,D-4.6,z],.5,DARK);ciws(K,s*44,D-3.7,z-3.6,s);box(2.4,2.2,3.4,GREY,s*43,D-1.9,z+3.5);for(let i=0;i<4;i++)for(let j=0;j<2;j++)box(.5,.86,.12,BLACK,s*43-.85+i*.57,D-2.4+j,z+1.75)}
  for(const s of[-1,1]){for(let z=-150;z<166;z+=3.1){if([[1,-34],[1,72],[1,120],[-1,118]].some(([q,a])=>q===s&&Math.abs(z-a)<13))continue;
      bar([s*40,D-2.6,z],[s*42.3,D-2.6,z],.06,DARK);bar([s*42.2,D-2.6,z],[s*42.2,D-1.4,z],.045,WHITE);bar([s*40,D-.7,z],[s*43.2,D-.2,z],.05,WHITE) // catwalk and safety net arms
      }
    for(const[a,b]of[[-150,-48],[-20,58],[86,105],[134,166]]){if(s<0&&a===86)continue;box(2.3,.16,b-a,DARK,s*41.1,D-2.7,(a+b)/2);for(const y of[-1.4,-1.95])bar([s*42.2,D+y,a],[s*42.2,D+y,b],.04,WHITE);for(const q of[.4,1.6,2.8])bar([s*(40.3+q),D-.68+q*.15,a],[s*(40.3+q),D-.68+q*.15,b],.03,WHITE)}
    for(let i=0;i<26;i++){const z=-108+i*4.3+(i>12?60:0);put(new THREE.CylinderGeometry(.42,.42,1.5,10).rotateX(Math.PI/2).translate(s*39.8,D-5.4,z),WHITE)}
    for(const z of[-70,20,50]){box(3,2,8.5,ORANGE,s*36.8,D-11.6,z);box(3.1,.5,8.7,WHITE,s*36.8,D-10.5,z)}
    for(let z=-130;z<160;z+=9)for(const y of[-13,-16.5])cyl(.01,.01,.01,BLACK,0,0,0,3);
    for(let z=-120;z<160;z+=6.5)put(new THREE.CylinderGeometry(.3,.3,.3,10).rotateZ(Math.PI/2).translate(s*(z<-90?18:20.4),D-12.6,z),BLACK); // portholes
    bar([s*7,D-6,-164],[s*9.5,D-13,-156],.55,BLACK);box(2.4,1.2,3,BLACK,s*8.6,D-12.6,-157.5)}
  /* arresting wires, landing aid, blast deflectors standing up */
  for(const z of[70,82,94,106]){bar([-22,D+.1,z],[8,D+.1,z],.07,'#8d9499');for(const x of[-22,8])box(1.2,.24,1.2,YEL,x,D+.1,z)}
  box(1.2,3.2,1.2,GREY,-41.5,D+.2,66);box(.5,2.6,7,BLACK,-41.5,D+2.4,66);for(let i=0;i<9;i++)lamp('g',-41.1,D+2.4,62.8+i*.8,.17);for(let i=0;i<4;i++)lamp('y',-41.1,D+1.4+i*.65,66,.2);for(const y of[1.4,3.4])lamp('r',-41.1,D+y,64.6,.18);
  put(new THREE.BoxGeometry(11,.35,5).rotateX(.95).translate(17,D+1.9,-48),DARK);for(const x of[13.5,17,20.5])bar([x,D,-44.6],[x,D+2.2,-47],.12,WHITE);
  put(new THREE.BoxGeometry(10,.35,5).rotateX(.95).translate(-30.5,D+1.9,42),DARK);
  /* vehicles and stores */
  const tug=(x,z,r,c=YEL)=>{const m=new THREE.Matrix4().makeRotationY(r).setPosition(x,D,z),q=(w,h,d,C,a,b,e)=>K.put(new THREE.BoxGeometry(w,h,d).translate(a,b,e).applyMatrix4(m),C);q(1.7,.75,3.4,c,0,.72,0);q(1.3,.6,.9,BLACK,0,1.3,.7);q(1.5,.1,1.2,c,0,1.75,.7);for(const s of[-1,1])for(const e of[-1.1,1.1])K.put(new THREE.CylinderGeometry(.42,.42,.35,12).rotateZ(Math.PI/2).translate(s*.85,.42,e).applyMatrix4(m),BLACK)};
  tug(22,96,.4);tug(18.5,60,1.9);tug(20,-20,.1);tug(-27,72,2.6);tug(19,-84,1.2);tug(23,134,-.6);tug(21,-6.5,0,ORANGE);tug(-31,20,.3,ORANGE);
  // crash crane
  box(4,1.6,9,YEL,25,D+1.4,55);box(3,2.6,3,YEL,25,D+3.4,57);bar([25,D+4,56],[25,D+10.5,46],.4,YEL);bar([25,D+10.5,46],[25,D+4.6,46],.05,BLACK);for(const s of[-1,1])for(const e of[-3,0,3])put(new THREE.CylinderGeometry(.8,.8,.7,12).rotateZ(Math.PI/2).translate(25+s*2,D+.8,55+e),BLACK);
  for(const[x,z]of[[23,28],[23,36],[36,49],[-34,56],[24,-24],[34,-80]])for(let i=0;i<3;i++){box(1.1,.3,3,YEL,x,D+.5,z+i*3.6);for(const s of[-.3,.3])put(new THREE.CylinderGeometry(.17,.17,2.9,8).rotateX(Math.PI/2).translate(x+s,D+.85,z+i*3.6),s<0?WHITE:'#5d6b4c')}
  for(let i=0;i<14;i++)box(1.6,1.3,1.6,i%3?DARK:'#5d6b4c',35.8-(i%2)*1.8,D+.65,-108-(i>>1)*2.1);
  // helicopter with folded rotor on the port side
  {const X=-31,Z=-88;put(hull([[Z-4.6,.2,.2],[Z-3.8,.95,.8,.9],[Z-1.5,1.15,1.15,1.05],[Z+1.6,1.1,1.1,1],[Z+3.6,.5,.7,.3],[Z+8.6,.2,.3,.2]],18,3).translate(X,D+1.9,0),'#8b959b');box(1.7,.75,1.3,GLASS,X,D+2.35,Z-3.1);box(.18,2.2,1.3,GREY,X,D+3.4,Z+8.4);box(3,.12,.9,GREY,X,D+2.6,Z+8);cyl(.22,.22,1,BLACK,X,D+3.5,Z);for(const a of[-.35,-.12,.12,.35])bar([X,D+3.95,Z],[X+Math.sin(a)*7.6,D+3.8,Z+Math.cos(a)*7.6],.11,BLACK);for(const[a,b]of[[-1.2,-1.8],[1.2,-1.8],[0,7]])put(new THREE.CylinderGeometry(.35,.35,.3,10).rotateZ(Math.PI/2).translate(X+a,D+.35,Z+b),BLACK)}
  island(K,D);
  for(let z=-168;z<=168;z+=8)for(const x of[-39.2,39.2])lamp('w',x,D+.12,z,.16);for(let z=-60;z<=168;z+=12){lamp('w',-21.6,D+.06,z,.13);lamp('w',7.6,D+.06,z,.13)}for(let i=0;i<9;i++)lamp('g',-19+i*3,D+.06,169.4,.18);for(let y=0;y<6;y++)lamp('r',-7,D-2.5-y*1.6,171.6,.24);
  K.done(G);
  const deck=new THREE.Mesh(new THREE.PlaneGeometry(79,342).rotateX(-Math.PI/2),mirror(new THREE.MeshStandardMaterial({map:deckMap(number),roughness:.82,metalness:.15,polygonOffset:true,polygonOffsetFactor:-2}),.6));deck.position.y=D-.12;deck.receiveShadow=true;G.add(deck);
  // turning radars
  for(const[x,y,z,w,h]of[[32,D+30.5,6,9.5,2.6],[32,D+28.4,33,6,1.6]]){const L=kit();L.box(w,h,.3,DARK,0,0,0);for(let i=-w/2;i<=w/2;i+=.8)L.bar([i,-h/2,.25],[i,h/2,.25],.05,WHITE);L.cyl(.3,.4,1.6,GREY,0,-h/2-.6,0);const g=new THREE.Group();g.position.set(x,y,z);L.done(g);G.add(g);spinners.push(g)}
  // crew in their coloured vests
  const vests=['#d9a514','#2f7d3a','#1f4fa0','#b3261f','#e8e8e4','#6d3d8c','#6b4a2a'],spots=[];let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(const[cx,cz,n]of[[24,82,5],[22,112,4],[21,-58,5],[-27,90,4],[19.5,20,5],[21,-96,4],[-28,48,4],[-27,-40,3],[23,140,3],[14.5,-46,3],[-26,-82,3]])for(let i=0;i<n;i++)spots.push([cx+(r()-.5)*4,cz+(r()-.5)*10,r()*6.28,(r()*7)|0]);
  const crew=new THREE.InstancedMesh(manGeo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),spots.length),M=new THREE.Matrix4(),col=new THREE.Color();
  spots.forEach(([x,z,a,v],i)=>{crew.setMatrixAt(i,M.makeRotationY(a).setPosition(x,D-.1,z));crew.setColorAt(i,col.set(vests[v]))});crew.castShadow=true;crew.computeBoundingSphere();G.add(crew);
  // the air wing, parked clear of the lane
  for(const[x,z,k,a]of[[28,82,'falcon',.9],[28,101,'hawk',.9],[28,150,'eagle',.7],[-31,100,'falcon',-.9],[-32,140,'hawk',-.7],[29,-62,'eagle',.9],[29,-98,'falcon',.9],[47,-34,'falcon',1.57],[47,120,'hawk',1.57],[-31,-10,'falcon',-.8]]){const j=buildJet(k,'jo');j.position.set(x,D+3.2,z);j.rotation.y=a;j.userData.flames.forEach(f=>f.visible=false);(G.userData.fine||=[]).push(j);G.add(j)}
  escort(G,-560,-330);escort(G,620,180);
  return G}
