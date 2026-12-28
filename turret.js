/* air-defence systems, proportioned after real truck-mounted gun/missile vehicles, box-canister
   launchers and radar-dome close-in guns. All share one aiming pivot 4 m above the ground. */
import {THREE} from './core.js';
import {livery,white} from './jets.js';
import {buildCar} from './cars.js';
import {manGeo} from './carrier.js';
export const AA_SYSTEMS={
  mobile:{name:'منظومة متحركة',desc:'شاحنة 8×8 فيها مدفعين و12 صاروخ ورادارين',price:0,hp:260,mis:12,rate:.07,dmg:4.5,range:3800,muzzles:[[-1.55,-.1,-6.6],[1.55,-.1,-6.6]]},
  ciws:{name:'المدفع الدوّار',desc:'قبة رادار وسبطانات دوّارة، رمي سريع جداً',price:12,hp:220,mis:4,rate:.032,dmg:3,range:3400,muzzles:[[0,-.35,-5.2]]},
  battery:{name:'بطارية بعيدة المدى',desc:'16 صاروخ بحاويات ومدى قفل طويل',price:25,hp:320,mis:16,rate:.11,dmg:4,range:6500,muzzles:[[-.6,-.9,-4],[.6,-.9,-4]]},
  cruiser:{name:'لاندكروزر VXR 2013',drive:52,desc:'أقوى نظام وبتمشي: مدفعين دوّارين عالسقف و20 صاروخ',price:45,hp:420,mis:20,rate:.045,dmg:6,range:7200,muzzles:[[-.52,.02,-3.5],[.52,.02,-3.5]]},
  shas:{name:'شاص',drive:44,desc:'بيك أب بيمشي: رشاش مزدوج 23 ملم بالصندوق و8 صواريخ',price:32,hp:340,mis:8,rate:.06,dmg:7,range:5600,muzzles:[[-.42,.05,-4.6],[.42,.05,-4.6]]}
};
const dark=new THREE.MeshStandardMaterial({color:0x1c1f22,roughness:.4,metalness:.85}),rubber=new THREE.MeshStandardMaterial({color:0x121212,roughness:.95}),
  glass=new THREE.MeshStandardMaterial({color:0x2b4c60,roughness:.05,metalness:1}),pale=new THREE.MeshStandardMaterial({color:0xdfe1dc,roughness:.4,metalness:.25}),
  dirt=new THREE.MeshStandardMaterial({color:0x8a7c5a,roughness:.95});
const alloy=new THREE.MeshStandardMaterial({color:0xb9bec3,roughness:.25,metalness:.95});
export function buildTurret(kind,liv,color){
  const L=livery(liv),root=new THREE.Group(),yaw=new THREE.Group(),pitch=new THREE.Group(),radars=[],spin=[];
  const add=(g,m,x,y,z,p=root)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const box=(w,h,d,m,x,y,z,p)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,p);
  const cyl=(r0,r1,h,m,x,y,z,p,seg=18)=>add(new THREE.CylinderGeometry(r0,r1,h,seg),m,x,y,z,p);
  const along=o=>(o.rotation.x=Math.PI/2,o),across=o=>(o.rotation.z=Math.PI/2,o);
  const flag=(x,y,z,p,ry)=>{const f=add(new THREE.PlaneGeometry(1.2,.8),L.flag,x,y,z,p);f.rotation.y=ry;f.castShadow=false;return f};
  const wheel=(x,z)=>{across(cyl(.85,.85,.7,rubber,x,.85,z,root,24));across(cyl(.45,.45,.74,L.skin,x,.85,z,root,16));across(cyl(.16,.16,.8,dark,x,.85,z,root,10))};
  const jacks=(z)=>{for(const s of[-1,1]){box(1.6,.25,.3,dark,s*2.2,1.15,z);cyl(.16,.16,1.15,dark,s*2.9,.58,z,root,10);cyl(.55,.6,.14,dark,s*2.9,.07,z,root,16)}};
  let car=null;
  if(kind==='cruiser'||kind==='shas'){car=buildCar(kind,color);car.g.scale.setScalar(1.7);car.g.position.z=kind==='shas'?-2.75:0;root.add(car.g);
    for(const s of[-1,1]){const f=flag(s*(kind==='shas'?.862:.985),kind==='shas'?.86:.8,kind==='shas'?-.35:-.3,car.g,s*Math.PI/2);f.scale.setScalar(.3)}}
  else if(kind!=='ciws'){ // 8x8 carrier with armoured cab
    for(const z of[-5.2,-3.1,2.2,4.3])for(const s of[-1,1])wheel(s*1.75,z);
    box(2.6,.55,13.4,dark,0,1.35,0);box(3.9,.3,10,L.skin,0,1.85,1.5);
    box(3.7,1.5,2.7,L.skin,0,2.45,-5.6);const roof=box(3.6,.9,2.2,L.skin,0,3.55,-5.4);roof.scale.set(.96,1,1);
    for(const x of[-.88,.88]){const w=box(1.5,.7,.1,glass,x,3.55,-6.53);w.rotation.x=-.12}
    for(const s of[-1,1]){box(.08,.6,1.5,glass,s*1.75,3.55,-5.4);box(.5,.14,.3,dark,s*2.2,3.6,-6.4);flag(s*1.87,2.4,-5.5,root,s*Math.PI/2);for(const z of[1,3.4,5.6])box(.35,.7,1.6,L.skin,s*1.85,2.35,z)}
    box(3.8,.5,.3,dark,0,1.7,-7.05);for(const x of[-1.4,1.4])box(.45,.3,.08,pale,x,2.2,-6.98);
    jacks(-1);jacks(6.2)}
  else{ // fixed armoured pedestal
    cyl(4.6,5.2,.5,dirt,0,.25,0,root,40);cyl(2.2,2.5,1.7,L.skin,0,1.1,0,root,28);cyl(2.6,2.6,.22,dark,0,.6,0,root,28);
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2;if(i>10&&i<14)continue;for(let k=0;k<2;k++){const s=add(new THREE.CapsuleGeometry(.5,1.1,6,10),dirt,Math.cos(a+k*.13)*7.4,.5+k*.82,Math.sin(a+k*.13)*7.4);s.rotation.set(Math.PI/2,0,-a-k*.13)}}
    box(1.4,1.6,1.1,L.skin,4,1.3,2.5);flag(4.72,1.5,2.5,root,Math.PI/2)}
  root.add(yaw);yaw.position.y=2;pitch.position.y=2;yaw.add(pitch);
  if(!car)cyl(1.7,1.9,.45,dark,0,.1,0,yaw,32);
  if(kind==='cruiser'){
    // roof ring, armoured yoke, two rotary cannons, two missile racks, sight and a small search radar
    cyl(.86,.94,.16,dark,0,1.36,0,yaw,40);cyl(.74,.74,.1,alloy,0,1.47,0,yaw,40);for(let i=0;i<16;i++){const a=i*.3927;cyl(.03,.03,.05,alloy,Math.cos(a)*.86,1.46,Math.sin(a)*.86,yaw,8)}
    for(const s of[-1,1]){box(.12,.85,.7,L.skin,s*.98,1.86,.1,yaw);across(cyl(.2,.2,.2,dark,s*.98,2,0,yaw,20));}box(1.9,.12,.8,dark,0,1.52,.1,yaw);
    box(1.5,.5,1.2,L.skin,0,0,.25,pitch);box(1.2,.34,.12,dark,0,.02,-.4,pitch);
    for(const s of[-1,1]){const B=new THREE.Group();B.position.set(s*.52,.02,-2);pitch.add(B);spin.push(B);for(let i=0;i<6;i++){const a=i/6*6.283;along(cyl(.035,.035,2.9,dark,Math.cos(a)*.105,Math.sin(a)*.105,0,B,8))}for(const z of[-1.35,-.3,.8])along(cyl(.165,.165,.07,alloy,0,0,z,B,20));
      along(cyl(.22,.22,.85,dark,s*.52,.02,-.55,pitch,20));box(.3,.26,.5,L.skin,s*.52,-.27,.05,pitch);
      box(.14,1.5,.5,dark,s*1.12,.3,.1,pitch);for(let r=0;r<5;r++)for(let c=0;c<2;c++){const x=s*(1.34+c*.3),y=-.22+r*.29;along(cyl(.125,.125,2.3,L.skin,x,y,.05,pitch,14));along(cyl(.135,.135,.08,dark,x,y,-1.1,pitch,14));along(cyl(.1,.1,.03,pale,x,y,-1.15,pitch,12));along(cyl(.135,.135,.08,dark,x,y,1.15,pitch,14))}}
    box(.46,.34,.5,dark,0,.44,-.05,pitch);for(const x of[-.11,.11])along(cyl(.085,.085,.04,glass,x,.45,-.31,pitch,16));
    cyl(.05,.06,1.1,dark,0,2.3,.95,yaw,10);const r=new THREE.Group();r.position.set(0,2.95,.95);yaw.add(r);radars.push(r);box(1.3,.42,.12,pale,0,0,0,r);box(1.2,.34,.03,dark,0,0,-.07,r)}
  else if(kind==='shas'){
    // twin 23 mm on a pedestal in the bed: cradle, ammunition drums, gunner on a saddle, missile rails either side
    cyl(.62,.72,.14,dark,0,-.62,0,yaw,28);cyl(.2,.32,1.5,L.skin,0,.15,0,yaw,18);for(const s of[-1,1]){const b=box(.1,1.25,.14,dark,s*.42,1.4,.1,yaw);b.rotation.z=s*-.28;box(.1,.75,.5,L.skin,s*.74,1.95,.05,yaw);across(cyl(.13,.13,.16,alloy,s*.74,2,0,yaw,16))}box(1.4,.12,.4,dark,0,.95,.1,yaw);
    const m=new THREE.MeshStandardMaterial({vertexColors:true,color:0x7a7a5c,roughness:.9}),man=add(manGeo(),m,0,-.35,1.7,yaw);man.scale.setScalar(1.62);man.rotation.y=Math.PI;box(.5,.1,.5,dark,0,1.05,1.25,yaw);
    box(1.25,.34,1.1,L.skin,0,0,.1,pitch);for(const s of[-1,1]){along(cyl(.062,.08,3.9,dark,s*.42,.05,-2.4,pitch,14));along(cyl(.12,.12,1,dark,s*.42,.05,-.7,pitch,16));along(cyl(.12,.075,.36,dark,s*.42,.05,-4.42,pitch,16));for(let i=0;i<5;i++)along(cyl(.135,.135,.03,alloy,s*.42,.05,-.35-i*.17,pitch,16));
      const d=across(cyl(.36,.36,.34,L.skin,s*.86,-.05,.15,pitch,24));for(const e of[-.18,.18])across(cyl(.3,.3,.02,dark,s*.86+e,-.05,.15,pitch,24));
      for(let r=0;r<2;r++)for(let c=0;c<2;c++){along(cyl(.12,.12,2.2,L.skin,s*(1.28+c*.29),.02+r*.29,.1,pitch,14));along(cyl(.13,.13,.08,dark,s*(1.28+c*.29),.02+r*.29,-1,pitch,14));along(cyl(.095,.095,.03,pale,s*(1.28+c*.29),.02+r*.29,-1.05,pitch,12))}}
    // slotted armour plate with a ring sight
    for(const s of[-1,1]){const p=box(.6,1,.05,L.skin,s*.5,.42,-.55,pitch);p.rotation.y=s*.12;p.rotation.x=-.12}const t=add(new THREE.TorusGeometry(.13,.012,6,24),dark,0,.62,-.75,pitch);add(new THREE.BoxGeometry(.25,.01,.01),dark,0,.62,-.75,pitch);add(new THREE.BoxGeometry(.01,.25,.01),dark,0,.62,-.75,pitch);cyl(.02,.02,.4,dark,0,.4,-.75,pitch,8)}
  else if(kind==='mobile'){
    box(2.3,1.9,3,L.skin,0,1.2,.3,yaw);box(2.1,.7,1.4,L.skin,0,1.1,-1.6,yaw).rotation.x=.45;
    // tracking radar face and electro-optical ball
    const face=along(cyl(.72,.72,.22,pale,0,1.55,-1.45,yaw,32));along(cyl(.8,.8,.16,dark,0,1.55,-1.33,yaw,32));
    add(new THREE.SphereGeometry(.3,18,12),dark,.95,2.35,-1.1,yaw);add(new THREE.SphereGeometry(.13,10,8),glass,.95,2.35,-1.38,yaw);
    // rotating search array on a mast
    cyl(.14,.18,1.6,dark,0,2.9,1.2,yaw);const r=new THREE.Group();r.position.set(0,3.95,1.2);yaw.add(r);radars.push(r);
    box(2.9,1,.18,L.skin,0,0,0,r);for(let i=-6;i<=6;i++)box(.04,.9,.05,dark,i*.21,0,-.11,r);
    for(const s of[-1,1]){box(.5,.7,1.1,L.skin,s*1.4,0,.2,pitch);
      for(const dx of[-.09,.09])along(cyl(.065,.065,4.6,dark,s*1.55+dx,-.1,-3.9,pitch,10));
      along(cyl(.24,.24,.5,dark,s*1.55,-.1,-1.7,pitch));for(const z of[-3.2,-6.2])box(.34,.14,.14,dark,s*1.55,-.1,z,pitch);
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){const x=s*(2.3+i*.48),y=.3+j*.5;along(cyl(.21,.21,3.8,L.skin,x,y,-.3,pitch,16));along(cyl(.225,.225,.14,dark,x,y,-2.15,pitch,16));along(cyl(.225,.225,.14,dark,x,y,1.5,pitch,16))}}}
  else if(kind==='ciws'){
    for(const s of[-1,1])box(.5,2.5,1.7,pale,s*1.15,1.55,0,yaw);
    box(1.6,1.3,2.2,pale,0,0,.2,pitch);
    // the white radome that gives this type its silhouette
    cyl(.86,.86,1.9,pale,0,1.7,.15,pitch,32);add(new THREE.SphereGeometry(.86,32,16,0,7,0,Math.PI/2),pale,0,2.65,.15,pitch);
    cyl(.9,.9,.14,dark,0,.82,.15,pitch,32);
    add(new THREE.SphereGeometry(.34,16,12),dark,1.05,.55,-.6,pitch);
    const barrels=new THREE.Group();barrels.position.set(0,-.35,-2.8);pitch.add(barrels);spin.push(barrels);
    for(let i=0;i<6;i++){const a=i/6*6.283;along(cyl(.07,.07,4.4,dark,Math.cos(a)*.22,Math.sin(a)*.22,0,barrels,10))}
    for(const z of[-1.9,-.3,1.6])along(cyl(.34,.34,.14,dark,0,0,z,barrels,24));
    along(cyl(.46,.46,1.2,dark,0,-.35,-.9,pitch));box(1.1,.8,1.5,dark,0,-.9,.6,pitch);
    for(const s of[-1,1])for(const y of[0,.55])along(cyl(.22,.22,2.4,pale,s*1.8,y,-.2,pitch,14))}
  else{
    box(3.2,.5,4,dark,0,.55,.5,yaw);for(const s of[-1,1])box(.3,1.8,.8,L.skin,s*1.3,1.4,.6,yaw);
    for(const x of[-1.65,-.55,.55,1.65])for(const y of[-.1,1]){box(1,1,6,L.skin,x,y,-.4,pitch);box(1.06,1.06,.16,dark,x,y,-3.45,pitch);for(const z of[-2,0,2])box(1.04,1.04,.12,dark,x,y,z,pitch);
      along(cyl(.36,.36,.05,pale,x,y,-3.55,pitch,20))}
    // flat phased-array panel behind the launcher
    cyl(.2,.3,3.2,dark,0,1.8,5.4,root);const r=box(3.4,2.6,.35,L.skin,0,4.4,5.4,root);r.rotation.x=-.3;const f=box(3,2.2,.06,dark,0,0,-.2,r);f.castShadow=false}
  return{root,yaw,pitch,radars,spin,kind,car}}
