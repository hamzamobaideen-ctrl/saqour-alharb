import {SHAPES,ROUNDS,shapeOf,merge,geo,aero,hull} from './models.js';
import {THREE,V,clamp,smooth,fbm,hash2,makePBR,std,metalDark,canvasTex} from './core.js';

/* ── planes: stats, price in tokens, shape ── */
export const PLANES={
  falcon:{name:'F-16 فالكون',role:'متعددة المهام',price:0,speed:215,boost:360,turn:1.0,hp:100,mis:6,dmg:3,vmin:100,vs:72,acc:1.15,roll:1.3,lift:1.0,aoa:1.0,ab:1.0,armor:1.0,rof:0.07,misCd:0.8,stealth:0,perk:'دوران حول نفسها سريع ومتوازنة بكل شي',
    fus:[[-9.6,.03,.03],[-8.4,.34,.32],[-6.4,.66,.62],[-4,.86,.86],[-1.5,1.05,.92],[1,1.2,.82],[4,1.05,.82],[6.6,.82,.8]],canopyZ:-4.3,bubble:1.22,
    wing:[[1.05,-1.9],[6.2,2.2],[6.2,3.3],[1.05,3.7]],tail:[[.8,4.6],[3.7,6.5],[3.7,7.4],[.8,7.3]],lerx:[[.5,-5.6],[1.5,-1.4],[.5,-.6]],fins:1,engines:[0],intake:true,ventral:true,finH:1.18},
  hawk:{name:'F-5 تايغر',role:'خفيفة ورشيقة',price:8,speed:200,boost:320,turn:1.08,hp:80,mis:4,dmg:2.8,vmin:95,vs:74,acc:1.0,roll:1.45,lift:0.92,aoa:1.0,ab:0.8,armor:1.0,rof:0.065,misCd:0.9,stealth:0.2,perk:'صغيرة وصعب القفل عليها، بس ضعيفة',
    fus:[[-10.5,.02,.02],[-9,.2,.2],[-6,.46,.5],[-3,.62,.68],[0,.86,.66],[3,1.05,.66],[6.6,.95,.55]],canopyZ:-4.6,
    wing:[[.8,-.6],[4.6,1.9],[4.6,3],[.8,3.4]],tail:[[.8,4.8],[3.1,6.4],[3.1,7.2],[.8,7.2]],lerx:[[.4,-3.6],[1.1,-.5],[.4,0]],fins:1,engines:[-.5,.5],engS:.62},
  eagle:{name:'يوروفايتر تايفون',role:'جناح دلتا سريع',price:18,speed:250,boost:430,turn:1.17,hp:105,mis:6,dmg:3.5,vmin:100,vs:64,acc:1.35,roll:1.15,lift:1.2,aoa:1.0,ab:1.1,armor:1.0,rof:0.07,misCd:0.75,stealth:0,perk:'أقوى تسارع وبتطلع لفوق بسرعة',
    fus:[[-10,.02,.02],[-8.6,.3,.3],[-6,.72,.68],[-3,1,.88],[0,1.25,.82],[3,1.25,.8],[6.4,.9,.78]],canopyZ:-4.6,
    wing:[[.9,-3],[6.8,4.6],[6.8,5.5],[.9,5.6]],canard:[[.8,-5.6],[3.2,-4],[3.2,-3.4],[.8,-3.2]],fins:1,engines:[-.55,.55],engS:.68,intake:true,finH:1.15},
  vulture:{name:'A-10 ثندربولت',role:'ثقيلة مدرعة',price:30,speed:160,boost:215,turn:0.9,hp:190,mis:10,dmg:7,vmin:80,vs:48,acc:0.65,roll:0.72,lift:1.9,aoa:1.1,ab:0.5,armor:0.6,rof:0.045,misCd:1.1,stealth:0,perk:'مدرعة ومدفعها مدمّر وبتلف عالبطيء، بس بطيئة',
    fus:[[-9.5,.02,.02],[-8.8,.5,.5],[-6,.9,.9],[-3,1.05,1],[1,1,.95],[5,.7,.65],[8.4,.3,.35]],canopyZ:-5,
    wing:[[.9,-1.2],[10,-.4],[10,1.1],[.9,1.9]],tail:[[.3,6.6],[3.8,7],[3.8,8.4],[.3,8.6]],fins:2,finX:3.6,engines:[-1.85,1.85],podZ:3,podY:.9},
  storm:{name:'Su-57',role:'اعتراضية ثقيلة',price:45,speed:255,boost:440,turn:1.25,hp:125,mis:8,dmg:4,vmin:95,vs:55,acc:1.2,roll:1.05,lift:1.15,aoa:1.45,ab:0.9,armor:0.9,rof:0.07,misCd:0.7,stealth:0.15,perk:'مناورة خارقة: بترفع مقدمتها أكثر من الكل',
    fus:[[-11.5,.02,.02],[-10,.42,.22],[-7,.8,.55],[-4,1,.75],[-2,1.9,.6],[2,2.3,.55],[6,2.1,.5],[7.4,1.7,.4]],canopyZ:-5.6,
    wing:[[1.8,-2.8],[8.2,3],[8.2,4.3],[1.8,5.4]],tail:[[1.8,5.6],[5,7.9],[5,8.9],[2.2,9.2]],lerx:[[.7,-7.4],[2.6,-2.8],[1.2,-1.6]],fins:2,engines:[-1.3,1.3],engS:.85,finH:.82,cant:.46},
  ghost:{name:'F-22 رابتور',role:'خفية متطورة',price:70,speed:265,boost:450,turn:1.22,hp:120,mis:8,dmg:4,vmin:100,vs:58,acc:1.3,roll:1.2,lift:1.12,aoa:1.15,ab:1.2,armor:0.9,rof:0.065,misCd:0.6,stealth:0.55,perk:'شبح: العدو نادرًا ما بيطلق عليها صواريخ',power:1.7,
    fus:[[-10.5,.02,.02],[-9,.55,.26],[-6,1.1,.62],[-3,1.6,.82],[1,2,.75],[4,2.05,.62],[6.8,1.6,.45]],canopyZ:-4.6,bubble:1.12,
    wing:[[1.7,-3],[6.9,1.7],[6.9,2.7],[2.6,5.2]],tail:[[1.6,4.8],[4.6,7],[4.6,8],[2.9,9],[1.5,7.8]],lerx:[[.8,-6.6],[2.1,-3],[1.6,-2.4]],fins:2,engines:[-.75,.75],engS:.75,cant:.5,finH:1.05},
  fishbed:{name:'MiG-21',role:'كلاسيكية وسريعة',price:5,speed:225,boost:400,turn:.92,hp:85,mis:4,dmg:3.2,vmin:105,vs:84,acc:1.1,roll:1.35,lift:.85,aoa:.9,ab:.7,armor:1,rof:.07,misCd:1,stealth:.2,perk:'سريعة عالخط المستقيم ورخيصة، بس لفّتها واسعة'},
  mirage:{name:'ميراج 2000',role:'دلتا فرنسية',price:14,speed:235,boost:410,turn:1.1,hp:95,mis:5,dmg:3.4,vmin:100,vs:66,acc:1.2,roll:1.4,lift:1.12,aoa:1.1,ab:1,armor:1,rof:.068,misCd:.8,stealth:.05,perk:'جناح دلتا: بتلف بقوة أول اللفة وبتدور حول نفسها بسرعة'},
  hornet:{name:'F/A-18 هورنت',role:'مقاتلة حاملات',price:22,speed:220,boost:370,turn:1.14,hp:115,mis:8,dmg:3.4,vmin:90,vs:54,acc:1.1,roll:1.15,lift:1.2,aoa:1.35,ab:1,armor:.95,rof:.065,misCd:.75,stealth:0,perk:'ثابتة عالسرعات البطيئة وممتازة للهبوط عالحاملة'},
  fulcrum:{name:'MiG-29',role:'قتال قريب',price:26,speed:240,boost:425,turn:1.2,hp:105,mis:6,dmg:4.4,vmin:95,vs:58,acc:1.3,roll:1.2,lift:1.15,aoa:1.3,ab:.75,armor:1,rof:.075,misCd:.8,stealth:0,perk:'مدفع 30 ملم قوي ومناورة قريبة، بس وقودها قليل'},
  tomcat:{name:'F-14 تومكات',role:'اعتراض بعيد المدى',price:36,speed:245,boost:435,turn:1.08,hp:130,mis:8,dmg:3.6,vmin:95,vs:52,acc:1.15,roll:.9,lift:1.25,aoa:1.05,ab:1.2,armor:.9,rof:.06,misCd:.5,stealth:0,perk:'صواريخها بتتجهز بسرعة، وجناحها واسع وثابت'},
  rafale:{name:'رافال',role:'متعددة المهام متطورة',price:40,speed:245,boost:420,turn:1.23,hp:115,mis:9,dmg:4,vmin:92,vs:54,acc:1.28,roll:1.3,lift:1.25,aoa:1.25,ab:1.1,armor:.95,rof:.062,misCd:.65,stealth:.2,perk:'كنارد ودلتا: رشيقة ومحمّلة صواريخ'},
  strike:{name:'F-15 إيغل',role:'سيادة جوية',price:52,speed:260,boost:460,turn:1.18,hp:140,mis:10,dmg:3.8,vmin:98,vs:56,acc:1.4,roll:1.05,lift:1.2,aoa:1.1,ab:1.15,armor:.85,rof:.055,misCd:.6,stealth:0,perk:'أعلى سرعة قصوى، ومتينة، وبتحمل 10 صواريخ'},
  phantom:{name:'F-35 لايتنينغ',role:'خفية متعددة المهام',price:60,speed:235,boost:385,turn:1.15,hp:120,mis:8,dmg:4.2,vmin:95,vs:58,acc:1.25,roll:1.1,lift:1.1,aoa:1.25,ab:1.1,armor:.9,rof:.07,misCd:.55,stealth:.65,perk:'أقل طيارة بتنكشف للرادار، وقفلها سريع'}
};
/* cockpit eye point and wing tip come from the real shape */
for(const[k,p]of Object.entries(PLANES))if(!p.canopyZ){const D=SHAPES[k],w=D.wing[D.wing.length-1],z0=D.L*.53;p.canopyZ=(D.seat-z0)*D.s;p.wing=[[1,0],[w[0]*D.s,(w[2]-z0)*D.s],[w[0]*D.s,(w[3]-z0)*D.s]]}

/* ── liveries: camo colours, roundel rings, tail flag ── */
const stripes=(g,w,h,c)=>c.forEach((col,i)=>{g.fillStyle=col;g.fillRect(0,i*h/c.length,w,Math.ceil(h/c.length))});
const tri=(g,w,h,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,0);g.lineTo(w*.45,h/2);g.lineTo(0,h);g.fill()};
const star=(g,x,y,r,c,n=5,inner=.42)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n-Math.PI/2,k=i%2?r*inner:r;g.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}g.fill()};
const crescent=(g,x,y,r,c,bg)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle=bg;g.beginPath();g.arc(x+r*.32,y,r*.8,0,7);g.fill()};
export const LIVERIES={
  jo:{name:'الأردن',a:[138,143,150],b:[116,121,130],num:'١٤٧',ring:['#000','#fff','#007a3d','#ce1126'],flag(g,w,h){stripes(g,w,h,['#000','#fff','#007a3d']);tri(g,w,h,'#ce1126');star(g,w*.15,h/2,h*.09,'#fff',7,.5)}},
  ps:{name:'فلسطين',a:[104,112,90],b:[78,84,66],ring:['#000','#fff','#009639','#ed2e38'],flag(g,w,h){stripes(g,w,h,['#000','#fff','#009639']);tri(g,w,h,'#ed2e38')}},
  sa:{name:'السعودية',a:[150,160,170],b:[122,134,148],ring:['#006c35','#fff','#006c35'],flag(g,w,h){stripes(g,w,h,['#006c35']);g.fillStyle='#fff';g.fillRect(w*.2,h*.66,w*.6,h*.06);g.fillRect(w*.48,h*.22,w*.045,h*.34);for(const s of[-1,1])for(let i=0;i<3;i++){g.beginPath();g.ellipse(w*.5+s*w*.09,h*(.25+i*.1),w*.1,h*.035,s*.5,0,7);g.fill()}}},
  eg:{name:'مصر',a:[182,158,116],b:[128,104,72],ring:['#000','#fff','#ce1126'],flag(g,w,h){stripes(g,w,h,['#ce1126','#fff','#000']);star(g,w/2,h/2,h*.12,'#c09300',4,.5)}},
  ae:{name:'الإمارات',a:[138,150,162],b:[108,120,134],ring:['#000','#fff','#00732f','#f00'],flag(g,w,h){stripes(g,w,h,['#00732f','#fff','#000']);g.fillStyle='#f00';g.fillRect(0,0,w*.26,h)}},
  iq:{name:'العراق',a:[150,142,120],b:[100,104,82],ring:['#000','#fff','#ce1126'],flag(g,w,h){stripes(g,w,h,['#ce1126','#fff','#000']);g.fillStyle='#007a3d';for(let i=0;i<3;i++)g.fillRect(w*(.3+i*.15),h*.42,w*.09,h*.16)}},
  ma:{name:'المغرب',a:[160,140,108],b:[100,112,84],ring:['#006233','#c1272d','#c1272d'],flag(g,w,h){stripes(g,w,h,['#c1272d']);g.strokeStyle='#006233';g.lineWidth=h*.05;g.beginPath();for(let i=0;i<6;i++){const a=i*4*Math.PI/5-Math.PI/2;g.lineTo(w/2+Math.cos(a)*h*.28,h/2+Math.sin(a)*h*.28)}g.stroke()}},
  dz:{name:'الجزائر',a:[126,138,150],b:[92,104,120],ring:['#d21034','#fff','#006233'],flag(g,w,h){stripes(g,w,h,['#fff']);g.fillStyle='#006233';g.fillRect(0,0,w/2,h);crescent(g,w/2,h/2,h*.27,'#d21034','#fff');g.fillStyle='#006233';g.save();g.beginPath();g.rect(0,0,w/2,h);g.clip();g.beginPath();g.arc(w/2+h*.09,h/2,h*.21,0,7);g.fill();g.restore();star(g,w*.57,h/2,h*.11,'#d21034')}},
  tr:{name:'تركيا',a:[112,122,132],b:[90,98,110],ring:['#e30a17','#fff','#e30a17'],flag(g,w,h){stripes(g,w,h,['#e30a17']);crescent(g,w*.38,h/2,h*.26,'#fff','#e30a17');star(g,w*.6,h/2,h*.13,'#fff')}},
  us:{name:'أمريكا',a:[132,142,154],b:[108,118,130],ring:['#0a3161','#fff','#b31942'],flag(g,w,h){stripes(g,w,h,Array.from({length:13},(_,i)=>i%2?'#fff':'#b31942'));g.fillStyle='#0a3161';g.fillRect(0,0,w*.45,h*7/13);for(let i=0;i<4;i++)for(let j=0;j<5;j++)star(g,w*(.05+j*.087),h*(.07+i*.13),h*.035,'#fff')}},
  saShow:{name:'السعودية · أزرق احتفالي',a:[18,32,86],b:[214,206,180],pattern:'zig',ring:['#006c35','#fff','#006c35'],flag(g,w,h){LIVERIES.sa.flag(g,w,h)}},
  joSand:{name:'الأردن · صحراوي',a:[170,148,110],b:[118,100,74],ring:['#000','#fff','#007a3d','#ce1126'],flag(g,w,h){LIVERIES.jo.flag(g,w,h)}},
  digi:{name:'تمويه رقمي أزرق',a:[206,212,220],b:[40,84,128],pattern:'digi',ring:['#24507c','#fff','#24507c'],flag(g,w,h){stripes(g,w,h,['#24507c','#e8edf2','#24507c'])}},
  /* fictional opposing squadrons */
  foeA:{name:'',a:[62,52,50],b:[128,34,28],ring:['#111','#d8231c','#111'],flag(g,w,h){stripes(g,w,h,['#181414']);star(g,w/2,h/2,h*.34,'#d8231c',3,.4)}},
  foeB:{name:'',a:[46,48,58],b:[28,28,36],ring:['#111','#e8a21c','#111'],flag(g,w,h){stripes(g,w,h,['#181414']);star(g,w/2,h/2,h*.34,'#e8a21c',4,.35)}}
};

const liveryCache=new Map();
const ROWS=[0,.12,.31,.47,.66,.83,1.001];
export function livery(key){
  let L=liveryCache.get(key);if(L)return L;const D=LIVERIES[key];
  const tex=makePBR(512,(u,v,x,y)=>{
    let row=0;while(v>=ROWS[row+1])row++;let ex=1e9,cell=0;for(let q=0;q<3;q++){const c=((q+.2+hash2(row*5+q,11)*.6)/3)*512,d=Math.abs(x-c);if(Math.min(d,512-d)<ex)ex=Math.min(d,512-d);if(x>c)cell=q+1}
    const ey=Math.min((v-ROWS[row])*512,(ROWS[row+1]-v)*512),line=ex<.8||ey<.8,col=cell;
    const hx=(u*4+hash2(3,1))%1-.5,hy=(v*3+.37)%1-.5,box=Math.max(Math.abs(hx)*128,Math.abs(hy)*170.6),hatch=box>15&&box<16.4&&hash2(Math.floor(u*4+hash2(3,1)),Math.floor(v*3+.37))>.45;
    const rivet=(ex>4&&ex<6&&y%10<2)||(ey>4&&ey<6&&x%10<2);
    const camo=D.pattern==='digi'?(fbm(Math.floor(u*40)/10,Math.floor(v*40)/10,3,4)>.5?1:0):D.pattern==='zig'?((Math.abs((u*6%1)-.5)*2+v*9)%1<.5&&(v*3%1)>.45?1:0):smooth(.485,.505,fbm(u*4,v*4,4,4));
    const dirt=fbm(u*8,v*8,4,8),wear=smooth(.7,.84,fbm(u*24,v*24,3,24)),streak=fbm(u*64,v*4,2,64);
    const k=(.975+hash2(col%3,row)*.05)*(.9+dirt*.2)*(.96+streak*.08)*(line||hatch?.72:1);
    return{c:D.a.map((q,i)=>(q+(D.b[i]-q)*camo)*k+wear*(D.pattern?6:28)),h:(line||hatch?-1:0)+(rivet?.3:0)+dirt*.25,r:clamp(.38+dirt*.25-wear*.2+(line?.3:0),0,1),m:clamp(.42+wear*.5,0,1)}
  },1.6);
  const mk=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    return new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.5,metalness:.1,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide,depthWrite:false})};
  L={skin:std(tex),body:std(tex),
    round:mk(128,128,g=>D.ring.forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(64,64,62*(1-i/D.ring.length),0,7);g.fill()})),
    flag:mk(192,128,(g,w,h)=>D.flag(g,w,h)),
    num:D.num?mk(128,64,g=>{g.fillStyle='#1c1f26';g.font='700 44px system-ui,Tahoma';g.textAlign='center';g.textBaseline='middle';g.fillText(D.num,64,34)}):null};
  L.body.vertexColors=true;liveryCache.set(key,L);return L}

/* ── geometry ── */
export function loft(st,seg=40,power=2.4){const pos=[],uv=[],idx=[];
  st.forEach(([z,w,h,y=0],i)=>{for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a),e=2/power;
    pos.push(Math.sign(c)*Math.abs(c)**e*w,y+Math.sign(s)*Math.abs(s)**e*h,z);uv.push(j/seg*2,z/5)}});
  for(let i=0;i<st.length-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,b,a+1,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
export function slab(pts,th){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
  const g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:true,bevelThickness:th*.6,bevelSize:.08,bevelSegments:3});
  g.translate(0,0,-th/2);g.rotateX(Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/6,p.getZ(i)/6);return g}

export const glass=new THREE.MeshStandardMaterial({color:0xc28a3a,metalness:1,roughness:.04,envMapIntensity:1.3});
export const white=new THREE.MeshStandardMaterial({color:0xd8d8d2,roughness:.35,metalness:.4});
const tyre=new THREE.MeshStandardMaterial({color:0x141414,roughness:.9});
const dark=std(metalDark,{side:THREE.DoubleSide});
const navR=new THREE.MeshBasicMaterial({color:new THREE.Color(8,.3,.2)}),navG=new THREE.MeshBasicMaterial({color:new THREE.Color(.2,8,1)});
export const missileGeo=ROUNDS.radar(),heatGeo=ROUNDS.heat();
export const roundMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.35});
const dotGeo=new THREE.SphereGeometry(.11,8,6),decal=new THREE.PlaneGeometry(1,1);

const cockMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.1});
const clear=(c,o)=>new THREE.MeshStandardMaterial({color:c,metalness:.85,roughness:.03,envMapIntensity:1.5,transparent:true,opacity:o});
const goldGlass=clear(0xc98f35,.62),greyGlass=clear(0x5f7480,.62),strip=new THREE.MeshBasicMaterial({color:new THREE.Color(.55,.9,.3)});
export const flameMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},k:{value:.4}},
  vertexShader:`varying float vY;varying vec3 vN,vP;uniform float t,k;void main(){vec3 p=position;vY=clamp(p.z/4.,0.,1.);p.z*=.35+k*1.3+.06*sin(t*71.+p.x*9.);vec4 m=modelViewMatrix*vec4(p,1.);vP=m.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*m;}`,
  fragmentShader:`varying float vY;varying vec3 vN,vP;uniform float t,k;void main(){float e=pow(abs(dot(normalize(vN),normalize(-vP))),1.5);float d=.75+.25*sin(vY*34.-t*60.);vec3 c=mix(vec3(.35,.55,1.6),vec3(1.8,.55,.12),vY);gl_FragColor=vec4(c*e*(1.-vY)*d*(.5+k*5.),1.);}`});
const flameGeo=loft([[0,.45,.45],[.7,.38,.38],[4,.01,.01]],16,2);

/* undercarriage: oleo legs, torque links, wheels with hubs and doors */
const gearCache=new Map(),TRACK=k=>({vulture:2.62,tomcat:2.1,strike:1.6,hornet:1.45,fulcrum:1.5})[k]||1.35;
function gearGeo(key,R){let G=gearCache.get(key);if(G)return G;const m=[],t=[],d=[],s=R.s,floor=-3.2,low=key==='vulture'?1.05:1;
  const leg=(x,z,top,r,twin,lean)=>{const w=floor+r,h=top-w;m.push(new THREE.CylinderGeometry(.13,.13,h*.6,14).translate(x,top-h*.3,z),new THREE.CylinderGeometry(.085,.085,h,12).translate(x,top-h/2,z),new THREE.BoxGeometry(.08,.08,h*.55).rotateX(.9).translate(x,top-h*.35,z+h*.2),new THREE.CylinderGeometry(.065,.065,.55,8).rotateZ(Math.PI/2).translate(x+lean*.1,w,z));
    for(const q of twin?[-1,1]:[1]){const X=x+(twin?q*.15:lean*.2);t.push(new THREE.TorusGeometry(r*.68,r*.32,12,28).scale(1,1,1.25).rotateY(Math.PI/2).translate(X,w,z));m.push(new THREE.CylinderGeometry(r*.5,r*.5,r*.42,18).rotateZ(Math.PI/2).translate(X,w,z))}
    d.push(new THREE.BoxGeometry(.03,h*.42,.95).translate(x+(lean||.0)*.34+(lean?0:.3),top-h*.2,z-.1));if(!lean)d.push(new THREE.BoxGeometry(.03,h*.42,.95).translate(x-.3,top-h*.2,z-.1))};
  leg(0,R.seat+(key==='falcon'?2.2:key==='fishbed'?.9:.3),-.5*s,.36,!['falcon','hawk','fishbed','mirage','phantom'].includes(key),0);for(const q of[-1,1])leg(q*TRACK(key)*s,key==='vulture'?-1.4:1.6,key==='vulture'?-.75*s:-.35*s,.52,false,q);
  G={m:merge(m),t:merge(t),d:merge(d)};gearCache.set(key,G);return G}
export function buildJet(key,liv){
  const P=PLANES[key],R=shapeOf(key),L=livery(liv),g=new THREE.Group();
  const add=(geom,m,x=0,y=0,z=0,parent=g)=>{const o=new THREE.Mesh(geom,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
  add(R.skin,L.body);add(R.dark,dark);add(R.cock,cockMat);if(R.arms)add(R.arms,roundMat);
  const canopy=add(R.glass,R.D.gold?goldGlass:greyGlass);canopy.castShadow=canopy.receiveShadow=false;canopy.renderOrder=2;
  // flaps, ailerons and all-moving tails sit in their own hinge frames
  const surf={tail:[],ail:[],flap:[]};
  for(const f of R.surf){const h=new THREE.Group();h.position.set(...f.pos);h.rotation.y=f.yaw;g.add(h);surf[f.kind].push({m:add(f.geo,L.body,0,0,0,h),s:f.s})}
  const flames=[];for(const[x,y,z,a,b]of R.flames){const f=new THREE.Mesh(flameGeo,flameMat);f.position.set(x,y,z);f.scale.set(a,b,Math.max(a,.7)*1.15);g.add(f);flames.push(f)}
  // flag and number on the fin, roundels on the wings
  for(const f of R.fins){const F=new THREE.Group();F.position.set(f.x,f.y,0);F.rotation.z=f.rot;g.add(F);
    for(const d of[-1,1]){const m=add(decal,L.flag,d*f.t,f.h,f.z,F);m.rotation.y=d*Math.PI/2;m.scale.set(f.w,f.w*.66,1);m.castShadow=false;
      if(L.num){const n=add(decal,L.num,d*f.t*1.15,f.h-f.w*.72,f.z-.1*f.w,F);n.rotation.y=d*Math.PI/2;n.scale.set(f.w,f.w*.5,1);n.castShadow=false}}}
  const rx=R.root[0]+(R.tip[0]-R.root[0])*.6,wa=R.wingAt(rx/R.s),rs=Math.min(1.5,wa.c*.42);
  for(const s of[-1,1])for(const q of[1,-1]){const m=add(decal,L.round,s*rx,wa.y+q*(wa.t+.02),wa.z);m.rotation.x=-q*Math.PI/2;m.scale.set(rs,rs,1);m.castShadow=false}
  add(dotGeo,navR,-R.tip[0]-.02,R.tip[1]+.06,R.tip[3]-.3).scale.setScalar(.8);add(dotGeo,navG,R.tip[0]+.02,R.tip[1]+.06,R.tip[3]-.3).scale.setScalar(.8);
  const gear=new THREE.Group();g.add(gear);const U=gearGeo(key,R);add(U.m,white,0,0,0,gear);add(U.t,tyre,0,0,0,gear);add(U.d,L.skin,0,0,0,gear);
  g.userData={wheel:[TRACK(key)*R.s,key==='vulture'?-1.4:1.6],flames,gear,plane:P,surf,exhaust:R.flames.map(f=>[f[0],f[1],f[2]+.5]),tip:R.tip};return g}
/* roll and pitch are -1..1 stick demands, flap 0..1; angles are eased so they look hydraulic */
export function moveSurfaces(o,roll,pitch,flap,dt){const S=o.userData.surf;if(!S)return;const u=o.userData,k=1-Math.exp(-dt*10);
  u.sr=(u.sr||0)+(roll-(u.sr||0))*k;u.sp=(u.sp||0)+(pitch-(u.sp||0))*k;u.sf=(u.sf||0)+(flap-(u.sf||0))*(1-Math.exp(-dt*2));
  for(const t of S.tail)t.m.rotation.x=-clamp(u.sp*.38-t.s*u.sr*.16,-.45,.45);
  for(const a of S.ail)a.m.rotation.x=-a.s*u.sr*.4+u.sf*.2;for(const f of S.flap)f.m.rotation.x=u.sf*.6-u.sp*.1}

/* four-engined transport used by the escort mission */
export function buildTransport(liv){
  const L=livery(liv),g=new THREE.Group(),skin=L.skin;
  const add=(geo,m,x=0,y=0,z=0,p=g)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  add(loft([[-15,.05,.05,-.4],[-14.2,1.1,1,-.4],[-12,2,2,0],[-9,2.4,2.4],[5,2.4,2.4],[10,1.7,1.7,.7],[15,.7,.8,1.7],[18,.15,.2,2.2]],48,2.1),skin);
  add(loft([[-13.6,1.1,.3,.62],[-12.6,1.7,.55,.9],[-11.4,1.8,.3,1.15]],32,2.6),glass);
  for(const s of[-1,1]){
    add(slab(s>0?[[1,-4],[21,-2.6],[21,-.4],[1,1.4]]:[[-1,1.4],[-21,-.4],[-21,-2.6],[-1,-4]],.34),skin,0,2.45,0);
    add(slab(s>0?[[.5,13.6],[8,15.4],[8,17],[.5,17.4]]:[[-.5,17.4],[-8,17],[-8,15.4],[-.5,13.6]],.18),skin,0,1.9,0);
    add(loft([[-3,.05,.05],[-2.4,.7,.7],[2.5,.75,.75],[5,.3,.3]],24,2),skin,s*2.55,-1.3,1);
    for(const x of[6.2,11.6]){add(loft([[-6.6,.35,.35],[-5.8,.72,.82],[-2,.7,.75],[1.6,.3,.3]],24,2),skin,s*x,1.9,-.6);
      const prop=new THREE.Group();prop.position.set(s*x,1.9,-7.3);g.add(prop);
      add(loft([[-.7,.02,.02],[0,.28,.28],[.3,.3,.3]],16,2),dark,0,0,0,prop);
      for(let i=0;i<4;i++){const b=add(new THREE.BoxGeometry(.26,2.3,.06),tyre,0,0,0,prop);b.geometry.translate(0,1.15,0);b.rotation.z=i*Math.PI/2}
      const disc=add(new THREE.CircleGeometry(2.4,32),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}),0,0,.05,prop);disc.castShadow=false;(g.userData.props||=[]).push(prop)}
    const r=add(decal,L.round,s*2.42,.2,7);r.rotation.y=s*Math.PI/2;r.scale.set(1.8,1.8,1);r.castShadow=false}
  const fin=slab([[0,-3.4],[8.4,1.6],[8.4,3.8],[0,3.4]],.3);fin.rotateZ(Math.PI/2);const f=add(fin,skin,0,3,14.4);
  for(const d of[-1,1]){const m=add(decal,L.flag,d*.42,4.6,1.4,f);m.rotation.y=d*Math.PI/2;m.scale.set(3.3,2.2,1);m.castShadow=false}
  // undercarriage: twin nose wheels, tandem main wheels under the side sponsons; tyres touch the ground at y -3
  const gear=new THREE.Group();g.add(gear);const M=[],T=[],wheel=(x,z,r,w)=>{T.push(new THREE.TorusGeometry(r*.66,r*.34,12,28).scale(1,1,w).rotateY(Math.PI/2).translate(x,-3+r,z));M.push(new THREE.CylinderGeometry(r*.48,r*.48,r*.6,20).rotateZ(Math.PI/2).translate(x,-3+r,z))},rod=(r,h,x,y,z,rx=0)=>M.push(new THREE.CylinderGeometry(r,r,h,12).rotateX(rx).translate(x,y,z));
  for(const s of[-1,1]){wheel(s*.36,-10.4,.55,1.2);for(const z of[.1,2]){wheel(s*2.75,z,.8,1.35);rod(.17,1.5,s*2.35,-1.75,z);M.push(new THREE.BoxGeometry(.6,.2,.2).translate(s*2.5,-2.2,z))}M.push(new THREE.BoxGeometry(.18,.2,2.1).translate(s*2.35,-2.2,1.05))}
  rod(.16,1.6,0,-2,-10.4);rod(.08,1.5,0,-1.9,-9.8,.75);M.push(new THREE.CylinderGeometry(.09,.09,.9,10).rotateZ(Math.PI/2).translate(0,-2.45,-10.4));
  add(merge(M),white,0,0,0,gear);add(merge(T),tyre,0,0,0,gear);for(const s of[-1,1])add(new THREE.BoxGeometry(.05,.5,1.5),skin,s*.85,-1.95,-10.5,gear);g.userData.gear=gear;
  g.userData.plane={engines:[],wing:[[2,0],[21,-2],[21,0]]};g.userData.flames=[];return g}
