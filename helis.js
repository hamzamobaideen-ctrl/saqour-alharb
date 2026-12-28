/* attack and transport helicopters in real metres: nose toward -z, the rotor mast stands over the origin */
import {THREE} from './core.js';
import {merge,hull,aero,ROUNDS} from './models.js';
import {livery,roundMat} from './jets.js';
export const HELIS={
  apache:{name:'AH-64 أباتشي',role:'هليكوبتر هجومية',price:0,hp:170,mis:10,dmg:7,rof:.085,misCd:.9,speed:62,armor:.85,stealth:0,muzzles:[[0,-1.9,-5.4]],perk:'رشاش 30 ملم تحت المقدمة وصواريخ هلفاير',disc:7.3,mast:2.55},
  hawk:{name:'UH-60 بلاك هوك',role:'نقل مسلّح',price:12,hp:240,mis:8,dmg:4.2,rof:.05,misCd:1,speed:66,armor:.75,stealth:0,muzzles:[[-1.75,-.9,-1.6],[1.75,-.9,-1.6]],perk:'أكثر وحدة بتتحمل ضرب، ورشاشين عالجناب',disc:8.1,mast:2.35},
  hind:{name:'Mi-24 هايند',role:'دبابة طايرة',price:20,hp:210,mis:14,dmg:5.2,rof:.06,misCd:.7,speed:72,armor:.7,stealth:0,muzzles:[[-.2,-1.55,-7.4],[.2,-1.55,-7.4]],perk:'أسرع هليكوبتر ومعها 14 صاروخ',disc:8.6,mast:2.6}};
const std=(c,r,m,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const dark=std(0x17191b,.6,.4),glass=std(0x1a2a30,.04,.9,{envMapIntensity:1.5,transparent:true,opacity:.78}),steel=std(0x6d7276,.35,.8),tyre=std(0x111213,.95,0),blade=std(0x1b1c1e,.7,.2),tip=std(0xd8b21c,.6,0),blur=new THREE.MeshBasicMaterial({color:0x15181a,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide}),red=new THREE.MeshBasicMaterial({color:new THREE.Color(9,.5,.3)});
const cache={};
function parts(kind){if(cache[kind])return cache[kind];const by={skin:[],dark:[],glass:[],steel:[],tyre:[],arms:[]};
  const put=(k,g)=>{by[k].push(g);return g},box=(k,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>put(k,new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)),cyl=(k,x,y,z,a,b,l,ax='y',n=16)=>{const g=new THREE.CylinderGeometry(a,b,l,n);if(ax==='z')g.rotateX(Math.PI/2);if(ax==='x')g.rotateZ(Math.PI/2);return put(k,g.translate(x,y,z))},
    H=(k,st,seg=28,sub=4)=>put(k,hull(st,seg,sub)),bar=(k,a,b,r)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A);put(k,new THREE.CylinderGeometry(r,r,d.length(),8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize())).translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2))};
  const wheel=(x,y,z,r,w=.24)=>{put('tyre',new THREE.TorusGeometry(r*.68,r*.32,10,22).scale(1,1,w/r/.6).rotateY(Math.PI/2).translate(x,y,z));cyl('steel',x,y,z,r*.42,r*.42,w*.8,'x')};
  const pod=(x,y,z,r,l)=>{H('skin',[[z-l/2,r*.9,r*.9],[z-l/2+.1,r,r],[z+l/2-.2,r,r],[z+l/2,r*.8,r*.8]],18,2);cyl('dark',x*0,-99,0,.01,.01,.01);const g=by.skin.pop();by.skin.push(g.translate(x,y,0));cyl('dark',x,y,z-l/2-.005,r*.88,r*.88,.02,'z',18);for(let i=0;i<7;i++){const a=i*1.0472,q=i<6?r*.55:0;cyl('steel',x+Math.cos(a)*q,y+Math.sin(a)*q,z-l/2-.02,r*.17,r*.17,.03,'z',8)}},
    rack=(x,y,z)=>{box('dark',x,y+.02,z,.12,.5,1.1);for(const a of[-1,1])for(const b of[-1,1])by.arms.push(ROUNDS.ground().scale(.62,.62,.62).translate(x+a*.24,y+b*.2,z))};
  let D;
  if(kind==='apache'){
    H('skin',[[-5.35,.12,.12,.12,2,2,-.55],[-5.1,.36,.34,.34,2.4,2.4,-.5],[-4.4,.5,.42,.55,2.6,2.6,-.4],[-3,.56,.46,.72,2.8,3,-.3],[-1.2,.62,.62,.8,2.8,3,-.2],[.4,.68,.95,.8,2.6,3,-.1],[1.8,.62,.95,.72,2.4,2.8,0],[3,.42,.62,.5,2.2,2.4,.2],[5,.3,.36,.34,2.2,2.2,.32],[8.4,.17,.2,.2,2,2,.52]]);
    // stepped tandem cockpit with flat panes in a frame
    H('glass',[[-4.35,.3,.06,.1,3,2,.02],[-3.7,.42,.62,.1,4,2,.02],[-2.75,.45,.74,.1,4,2,.02],[-2.5,.46,.98,.1,4,2,.05],[-1.55,.47,1.08,.1,4,2,.08],[-.95,.44,.95,.1,4,2,.1]],24,3);for(const[z,h]of[[-3.72,.62],[-2.72,.76],[-2.52,.98],[-1.55,1.1],[-1,.98]])for(const s of[-1,1]){bar('skin',[s*.46,.06,z],[s*.36,h+.02,z],.028)}for(const[z,h]of[[-3.72,.64],[-2.52,1.02],[-1,1.05]])box('skin',0,h+.03,z,.74,.05,.06);for(const s of[-1,1])bar('skin',[s*.36,.64,-3.72],[s*.37,.78,-2.6],.022);
    for(const s of[-1,1]){H('skin',[[-.7,.3,.3],[-.5,.4,.42],[.9,.42,.44],[2.1,.34,.36],[2.9,.2,.24]],20,3);by.skin.push(by.skin.pop().translate(s*1.02,.72,0));cyl('dark',s*1.02,.72,-.62,.27,.3,.12,'z');cyl('dark',s*1.12,.8,2.85,.2,.24,.5,'z');
      put('skin',aero([[.6,-.35,-.9,.7,.14],[2.55,-.42,-.75,.55,.13]],0,1,s));H('skin',[[-1.4,.12,.18,.5],[-.6,.2,.26,.62],[1.6,.16,.22,.5],[2.2,.05,.08,.1]],14,2);by.skin.push(by.skin.pop().translate(s*.78,-.75,0));
      pod(s*1.65,-.85,-.1,.25,1.75);rack(s*2.4,-.9,-.1);box('steel',s*1.65,-.55,0,.08,.24,.7);box('steel',s*2.4,-.55,0,.08,.24,.7);
      bar('steel',[s*.5,-.6,-1.6],[s*1.02,-1.75,-1.3],.075);bar('steel',[s*.55,-.55,-.4],[s*1.02,-1.72,-1.25],.05);wheel(s*1.16,-1.86,-1.3,.33)}
    // chain gun and sensor turret
    cyl('dark',0,-1.12,-3.3,.26,.3,.3);bar('dark',[0,-1.22,-2.9],[0,-1.25,-5.25],.05);cyl('dark',0,-1.24,-5.15,.075,.075,.24,'z');box('dark',0,-1.2,-3.1,.24,.24,.7);cyl('dark',0,-.62,-5.42,.22,.22,.44,'x');put('dark',new THREE.SphereGeometry(.24,16,12).translate(0,-.28,-5.3));cyl('glass',0,-.62,-5.6,.12,.12,.06,'z');
    H('skin',[[8.05,.1,.1],[8.4,.14,.2],[9,.05,.05]],10,2);put('skin',aero([[0,0,7.6,8.9,.12],[2.3,0,8.6,9.5,.1]]).rotateZ(Math.PI/2).translate(0,.5,0));for(const s of[-1,1])put('skin',aero([[0,.18,8.5,9.4,.1],[1.65,.18,8.55,9.35,.1]],0,1,s));bar('steel',[0,.35,8],[0,-.6,8.35],.05);wheel(0,-.7,8.4,.22,.16);
    cyl('dark',0,2.35,0,.1,.12,.5);cyl('skin',0,2.62,0,.5,.62,.2,'y',26);cyl('skin',0,2.86,0,.36,.6,.28,'y',26);H('skin',[[-.7,.3,.2],[0,.42,.36],[1.2,.3,.26],[1.9,.05,.05]],18,3);by.skin.push(by.skin.pop().translate(0,1.3,0));
    D={R:7.3,n:4,mast:2.18,my:1.4,tail:{x:.42,y:2.35,z:9.05,r:1.38,n:4},c:.53,ground:2.2,flag:[.32,.42,6.2,.72]}}
  else if(kind==='hawk'){
    H('skin',[[-5.6,.2,.16,.2,2,2,-.75],[-5.2,.62,.38,.42,2.4,2.6,-.72],[-4.4,.9,.62,.6,2.8,3,-.6],[-3.4,1.05,1.18,.72,3.4,3.6,-.5],[-2,1.12,1.32,.78,4,4,-.45],[1.2,1.12,1.32,.78,4,4,-.45],[2.6,.8,1.1,.6,3,3,-.25],[4,.45,.68,.5,2.4,2.4,0],[8,.24,.3,.3,2,2,.35]]);
    H('glass',[[-5.02,.5,.1,.05,3,2,-.36],[-4.4,.86,.6,.05,4,2,-.34],[-3.75,1.02,.98,.05,5,2,-.3],[-3.45,1.0,.94,.05,5,2,-.3]],26,3);for(const x of[-.92,-.32,.32,.92])bar('skin',[x*.72,-.24,-5],[x,.68,-3.8],.035);
    for(const s of[-1,1]){box('glass',s*1.125,.28,-2.75,.03,.55,.75);box('dark',s*1.13,-.1,-.4,.03,1.35,1.9);box('glass',s*1.145,.3,-.85,.02,.5,.6);box('glass',s*1.145,.3,.05,.02,.5,.6);bar('steel',[s*1.15,.62,-1.4],[s*1.15,.62,1.7],.025);
      H('skin',[[-1.4,.3,.28],[-1.1,.4,.38],[.8,.42,.4],[2.4,.3,.3]],20,3);by.skin.push(by.skin.pop().translate(s*.78,1.22,0));cyl('dark',s*.78,1.22,-1.36,.28,.3,.1,'z');cyl('dark',s*.9,1.26,2.45,.22,.26,.45,'z');
      // stub pylons with missile racks, door gun
      put('skin',aero([[1.05,.55,-.3,.7,.14],[2.7,.3,-.2,.6,.13]],0,1,s));rack(s*2.35,-.25,.1);box('steel',s*2.35,.12,.1,.08,.3,.6);box('dark',s*1.62,-.75,-1.35,.16,.2,.5);for(let i=0;i<6;i++){const a=i*1.0472;bar('dark',[s*1.62+Math.cos(a)*.05,-.75+Math.sin(a)*.05,-1.5],[s*1.62+Math.cos(a)*.05,-.75+Math.sin(a)*.05,-2.5],.015)}bar('steel',[s*1.1,-.9,-1.3],[s*1.62,-.8,-1.3],.04);
      bar('steel',[s*.95,-.75,-2.2],[s*1.35,-1.55,-2],.08);wheel(s*1.42,-1.62,-2,.33)}
    H('skin',[[-1.6,.5,.2],[-.8,.72,.52],[.8,.7,.55],[2.6,.3,.25],[3.2,.05,.05]],22,3);by.skin.push(by.skin.pop().translate(0,1.12,0));put('skin',aero([[0,0,7.4,9,.14],[2.5,0,8.9,10.1,.12]]).rotateZ(Math.PI/2).translate(0,.4,0));for(const s of[-1,1])put('skin',aero([[0,.35,8.2,9.3,.1],[2.1,.35,8.3,9.2,.1]],0,1,s));bar('steel',[0,.1,7.4],[0,-.95,7.9],.06);wheel(0,-1,7.95,.24,.18);
    D={R:8.1,n:4,mast:2.05,my:1.5,tail:{x:.4,y:2.75,z:9.75,r:1.65,n:4},c:.55,ground:1.95,flag:[.42,.32,4.9,.8]}}
  else{
    H('skin',[[-6.9,.14,.14,.14,2,2,-.7],[-6.5,.42,.36,.36,2.2,2.2,-.68],[-5.4,.56,.44,.52,2.4,2.4,-.6],[-3.8,.72,.66,.72,2.6,2.8,-.45],[-2.4,.95,1.2,.86,3,3.4,-.35],[1,1.0,1.28,.88,3.2,3.6,-.32],[2.6,.75,1.05,.66,2.6,3,-.1],[4.2,.42,.6,.46,2.2,2.2,.2],[9,.2,.24,.24,2,2,.62]]);
    // two separate bubble canopies, one behind and above the other
    for(const[z,y,w,h,l]of[[-5.35,-.32,.46,.72,1.75],[-3.6,.08,.52,.9,1.8]]){H('glass',[[z-l*.5,.1,.08,.05,2,2,y],[z-l*.28,w*.8,h*.72,.06,2,2,y],[z,w,h,.06,2,2,y],[z+l*.3,w*.9,h*.82,.06,2,2,y],[z+l*.5,w*.5,h*.4,.05,2,2,y]],26,4);put('skin',new THREE.TorusGeometry(1,.045,6,22,Math.PI).scale(w*1.02,h*1.02,1).translate(0,y,z+.12))}
    for(const s of[-1,1]){for(let i=0;i<4;i++){box('glass',s*1.0,.18,-1.7+i*.72,.05,.42,.5);}
      H('skin',[[-2.1,.24,.24],[-1.8,.34,.34],[.4,.38,.38],[1.8,.26,.28]],18,3);by.skin.push(by.skin.pop().translate(s*.42,1.28,0));put('dark',new THREE.SphereGeometry(.27,16,12).scale(1,1,.8).translate(s*.42,1.28,-2.15));cyl('dark',s*1.0,1.1,.9,.2,.2,.6,'x');
      // drooped wings with rocket pods and tip rails
      put('skin',aero([[.9,.25,-.6,1.5,.13],[3.1,-.42,-.1,1.1,.12]],0,1,s));pod(s*1.75,-.52,.35,.3,2.1);pod(s*2.45,-.7,.35,.3,2.1);for(const x of[1.75,2.45])box('steel',s*x,-.18-(x-1.75)*.25,.4,.08,.34,.8);box('dark',s*3.12,-.7,.4,.08,.6,.9);for(const b of[-.2,.18])by.arms.push(ROUNDS.ground().scale(.62,.62,.62).translate(s*3.12,-.75+b,.3));
      bar('steel',[s*.7,-1,1.3],[s*1.2,-1.75,1.45],.08);wheel(s*1.34,-1.78,1.45,.38)}
    cyl('dark',0,-1.15,-6.3,.2,.24,.24);for(const x of[-.05,.05])bar('dark',[x,-1.2,-6.2],[x,-1.22,-7.35],.028);bar('steel',[0,-1,-4.9],[0,-1.7,-5],.07);for(const s of[-.16,.16])wheel(s,-1.8,-5,.28,.15);
    H('skin',[[-1.6,.3,.2],[-.6,.55,.5],[.8,.5,.48],[2.4,.2,.2],[2.8,.04,.04]],20,3);by.skin.push(by.skin.pop().translate(0,1.25,0));put('skin',aero([[0,0,8.2,10,.14],[2.6,0,9.7,10.9,.12]]).rotateZ(Math.PI/2).translate(0,.6,0));for(const s of[-1,1])put('skin',aero([[.1,.62,7.6,8.7,.1],[1.7,.62,7.9,8.6,.1]],0,1,s));
    D={R:8.6,n:5,mast:2.2,my:1.6,tail:{x:-.4,y:2.95,z:10.35,r:1.95,n:3},c:.58,ground:2.2,flag:[.4,.45,5.6,.8]}}
  cyl('dark',0,(D.my+D.mast)/2,0,.13,.17,D.mast-D.my+.1);cyl('steel',0,D.mast,0,.3,.3,.16,'y',20);
  const blades=(R,n,c,k)=>{const L=[],T=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=new THREE.BoxGeometry(R*.92,.045*k,c,10,1,1).translate(R*.54,0,0),p=b.attributes.position;for(let q=0;q<p.count;q++){const u=p.getX(q)/R;p.setY(q,p.getY(q)+(-.012*R*u*u+.004*R*u))}b.computeVertexNormals();L.push(b.rotateY(a));T.push(new THREE.BoxGeometry(R*.045,.05*k,c*1.01).translate(R*.985,-.008*R,0).rotateY(a));L.push(new THREE.BoxGeometry(R*.16,.1*k,.16*k).translate(R*.08,0,0).rotateY(a))}return[merge(L),merge(T)]};
  D.main=blades(D.R,D.n,D.c,1);D.rear=blades(D.tail.r,D.tail.n,.2,.5);D.geo=Object.fromEntries(Object.entries(by).filter(([,l])=>l.length).map(([k,l])=>[k,merge(l,k==='skin'?(x,y,z,ny)=>ny<-.35?1.15:1:undefined)]));return cache[kind]=D}
export const HS=1.35;
export function buildHeli(kind,liv){const D=parts(kind),L=livery(liv),g=new THREE.Group(),body=new THREE.Group();body.scale.setScalar(HS);g.add(body);
  const add=(geo,m,p=body,sh=true)=>{const o=new THREE.Mesh(geo,m);o.castShadow=sh;o.receiveShadow=sh;p.add(o);return o},mat={skin:L.body,dark,glass,steel,tyre,arms:roundMat};
  for(const[k,geo]of Object.entries(D.geo)){const o=add(geo,mat[k]);if(k==='glass'){o.castShadow=false;o.renderOrder=2}}
  const rotor=new THREE.Group();rotor.position.y=D.mast+.05;body.add(rotor);add(D.main[0],blade,rotor);add(D.main[1],tip,rotor);const disc=add(new THREE.CircleGeometry(D.R,48).rotateX(-Math.PI/2),blur,body,false);disc.position.y=D.mast+.06;
  const tail=new THREE.Group();tail.position.set(D.tail.x,D.tail.y,D.tail.z);body.add(tail);const tr=new THREE.Group();tr.rotation.z=Math.PI/2;tail.add(tr);const spin=new THREE.Group();tr.add(spin);add(D.rear[0],blade,spin,false);add(D.rear[1],tip,spin,false);add(new THREE.CircleGeometry(D.tail.r,28).rotateX(-Math.PI/2),blur,tr,false);
  const[fx,fy,fz,fw]=D.flag;for(const s of[-1,1]){const f=add(new THREE.PlaneGeometry(fw*1.3,fw*.86),L.flag,body,false);f.position.set(s*(fx+.02),fy,fz);f.rotation.y=s*Math.PI/2}
  const lamp=add(new THREE.SphereGeometry(.07,8,6),red,body,false);lamp.position.set(0,D.geo?-1.0:0,1.5);
  return{g,body,rotor,tail:spin,lamp,ground:D.ground*HS,kind}}
export function spinHeli(h,dt,k=1){h.rotor.rotation.y+=dt*31*k;h.tail.rotation.y+=dt*74*k;h.lamp.visible=(performance.now()%1100)<160}
