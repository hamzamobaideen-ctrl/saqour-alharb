import {VOICES as VOICES_AR} from './voices.js';
import {tr,setLang,getLang,LANGS,missing} from './i18n.js';
import {THREE,$,clamp,lerp,rnd,smooth,V,renderer,scene,camera} from './core.js';
import {sun,sunDir,TOD,tod,setTime,skyPhoto,sunShafts,ssrRT,ssrMat,rayA,rayB,sunColor,ambSky,noise3D,depthTex,sceneRT,cloudRT,compRT,bloomA,bloomB,glowRT,wideBloom,timeP,U,cloudMat,compMat,brightMat,blurMat,finalMat,pass,pMat,pScene,emit,flushParticles,now,tick,tv,tp,rv,sfx} from './gfx.js';
import {moveSurfaces,PLANES,LIVERIES,buildJet,buildTransport,flameMat,missileGeo,heatGeo,roundMat,white,loft} from './jets.js';
import {MAPS,map,setMap,height,groundAt,spawnPoint,toLocal,toWorld,halfLen,updateTerrain,resetTerrain,sea,seaU,spin,DECK,night} from './world.js';
import {renderCockpit} from './cockpit.js';
import {shapeOf} from './models.js';
import {buildTurret,AA_SYSTEMS} from './turret.js';
import {wind} from './wind.js';
import {warmTrees} from './trees.js';
import {updateTrees,allTrees} from './world.js';
import {sand} from './sand.js';
import {sss,terrainHole,loadErosion,clip} from './world.js';
import {grass} from './grass.js';
import {blocked,streets,closeStreets} from './world.js';
import {HELIS,buildHeli,spinHeli,HS} from './helis.js';
import {buildFleet} from './cars.js';
import {MODES,net,num,cleanName,connect,rooms,online as here,newId,enter,leave,SITE,quick,inviteLink,readInvite} from './net.js';
import {acct,touchAcct,openAcct,useCode,showCode,dropAcct} from './acct.js';
import {callsign,loadPack} from './callsigns.js';

/* inside the Android app the page has no clipboard or share sheet of its own, so the app lends its own */
const APP=globalThis.FalconApp||null;
if(APP)try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{APP.copy(String(t))},readText:async()=>APP.paste()||''}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{APP.share([d.text,d.url].filter(Boolean).join('\n'))}})}catch(e){}

renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
/* soft shadows with contact hardening (PCSS): sharp where a caster touches, softer with distance */
{const fn=`float pcss(sampler2D map,vec2 size,vec3 c){
  float ang=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,sum=0.,n=0.;vec2 px=1./size;
  for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.),a=float(i)*2.3999+ang;float z=unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(a),sin(a))*r*px*14.));if(z<c.z){sum+=z;n+=1.;}}
  if(n<.5)return 1.;
  float w=clamp((c.z-sum/n)*1400.*.35,1.,14.),s=0.;
  for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.),a=float(i)*2.3999+ang;s+=texture2DCompare(map,c.xy+vec2(cos(a),sin(a))*r*px*w,c.z);}
  return s/16.;}
float getShadow(`;
 const C=THREE.ShaderChunk;C.shadowmap_pars_fragment=C.shadowmap_pars_fragment.replace('float getShadow(',fn).replace('#if defined( SHADOWMAP_TYPE_PCF )','#if defined( SHADOWMAP_TYPE_PCF )\n\t\t\treturn pcss(shadowMap,shadowMapSize,shadowCoord.xyz);')}

/* ── saved progress (this browser only) ── */
const S={tokens:0,owned:['falcon'],plane:'falcon',liv:'jo',map:'islands',base:'a',mission:'free',time:'auto',q:1,invert:true,best:0,role:'pilot',wing:2,view:'chase',aaMission:'waves',xp:0,fog:1,blur:1,aaSys:'mobile',aaOwned:['mobile'],refl:1,cine:1,music:1,lang:'ar',admin:0,carColor:'black',heli:'apache',heliOwned:['apache'],nick:'',netMode:'ffa'};
const has=k=>!!S.admin||S.owned.includes(k),hasAA=k=>!!S.admin||S.aaOwned.includes(k),tag=(o,p)=>S.admin?'<span class="ok">ببلاش</span>':o?'<span class="ok">عندك</span>':`<span class="price">${p} ◉</span>`;
const HELIS_OK=['apache','hawk','hind'];
try{Object.assign(S,JSON.parse(localStorage.getItem('horizon-save')||'{}'));S.best=Math.max(S.best,+localStorage.getItem('horizon-best')||0)}catch(e){}
if(!PLANES[S.plane])S.plane='falcon';if(!LIVERIES[S.liv])S.liv='jo';if(!MAPS[S.map])S.map='islands';if(!HELIS_OK.includes(S.heli))S.heli='apache';if(S.role==='pilot'&&S.mission==='convoy')S.map='city';
/* radio calls exist in all three languages; the other two are fetched when chosen */
let VOICES=VOICES_AR;
async function useLang(l){S.lang=l;setLang(l);let v=VOICES_AR;if(l!=='ar')try{v=(await import(`./voices_${l}.js`)).VOICES}catch(e){}if(S.lang===l){VOICES=v;sfx.voices(v);loadPack(l,'x')}}
const save=()=>{try{localStorage.setItem('horizon-save',JSON.stringify(S))}catch(e){}touchAcct()};

const MISSIONS={
  convoy:{name:'حماية الموكب',desc:'بالمدينة: طير هليكوبتر واحمي موكب من 50 سيارة من 5 هليكوبترات معادية',bonus:15,goal:5,img:'m_city'},
  escort:{name:'الحماية',desc:'رافق طيارة النقل وامنع المهاجمين يسقطوها',bonus:15,img:'p_escort'},
  free:{name:'دورية حرة',desc:'أعداء بلا نهاية، اجمع توكنات قد ما بدك',bonus:0,img:'p_free'},
  ace:{name:'صيد الأبطال',desc:'أسقط 10 مقاتلات',bonus:6,goal:10,img:'p_ace'},
  strike:{name:'ضرب الدفاعات',desc:'دمّر 5 منصات صواريخ أرضية',bonus:8,goal:5,img:'p_strike'},
  intercept:{name:'اعتراض القاذفات',desc:'أسقط 3 قاذفات قبل ما توصل قاعدتك',bonus:10,goal:3,img:'p_intercept'},
  rings:{name:'سباق الحلقات',desc:'مر من 12 حلقة بأسرع وقت',bonus:4,goal:12,img:'m_islands'}
};

const AAMISSIONS={
  waves:{name:'صد الهجوم',desc:'اصمد قدام 5 موجات وحمي القاعدة',bonus:12,goal:5},
  siege:{name:'صمود بلا نهاية',desc:'موجات ما بتخلص، لحد ما تسقط',bonus:0}
};
/* the online match in progress, if any: see «playing together» below */
let online=null;
const aa=()=>!online&&S.role==='aa';
const flying=()=>!online&&S.role==='pilot'&&S.mission==='convoy',craft=()=>flying()?HELIS[S.heli]:PLANES[S.plane],hasHeli=k=>!!S.admin||S.heliOwned.includes(k);
const sys=()=>AA_SYSTEMS[S.aaSys]||AA_SYSTEMS.mobile;
let previewAA=null;
const mission=()=>online?MODES[online.mode]:aa()?AAMISSIONS[S.aaMission]||AAMISSIONS.waves:MISSIONS[S.mission];
/* ── ranks ── */
const RANKS=[['مستجد',0],['جندي أول',60],['عريف',150],['رقيب',300],['ملازم',550],['ملازم أول',900],['نقيب',1400],['رائد',2100],['مقدم',3000],['عقيد',4200],['عميد',6000],['لواء',9000]];
const rankOf=x=>RANKS.reduce((r,v,i)=>x>=v[1]?i:r,0);
/* admin mode shows the top rank; the earned one is kept underneath and comes back afterwards */
const myRank=()=>S.admin?RANKS.length-1:rankOf(S.xp);
const insignia=i=>i<4?'❯'.repeat(i)||'•':i<7?'★'.repeat(i-3):i<10?'✦'+'★'.repeat(i-7):'⚔'+'★'.repeat(i-10);
function gainXP(n){const before=rankOf(S.xp);S.xp+=n;const after=rankOf(S.xp);if(after>before){S.tokens+=5;if(!S.admin)say(`ترقية! صرت ${RANKS[after][0]} · +5 توكن`,3.5);sfx.beep(1100,.15,.08);setTimeout(()=>sfx.beep(1600,.3,.08),160)}save()}

/* ── state ── */
let allies=[],allyWait=[],turret=null,aimYaw=0,aimPitch=.2,wave=0,waveT=0,hitT=0,warn=false;
let state='hangar',enemies=[],missiles=[],bullets=[],flares=[],rings=[],respawns=[],score=0,kills=0,progress=0,earned=0,time=0,airTime=0;
let escort=null,escortT=0,sortie={kills:0,coins:0,t:0},enemyShot=0;
let lockT=0,lockTarget=null,hurt=0,shake=0,banner='',bannerT=0,deadT=0,previewPlane=S.plane;
const player={obj:null,vel:V(),speed:0,hp:100,gunCd:0,misCd:0,flareCd:0,missiles:6,boost:1,thr:.8,roll:0,pitch:0,phase:'parked',t:0};
/* ── radio: tower clearance and the other pilots ── */
const RADIO_WHO={convoy:'الموكب',atc:'برج المراقبة',two:'صقر اثنين',three:'صقر ثلاثة',cargo:'طيارة النقل'};
const radioSaid={};let radioQ=[],radioT=0,radioGap=0,cleared=false,asked=false;
/* cd: seconds before the same call may repeat; urgent calls cut in. mate: the real pilot who is calling, in an online match */
function radio(k,cd=25,urgent=false,mate=null){const v=VOICES[k],id=mate?k+mate.peer:k;if(!v||(radioSaid[id]!==undefined&&simT-radioSaid[id]<cd))return;radioSaid[id]=simT;const c={k,mate};
  if(urgent){radioQ=[c];radioT=0;radioGap=0;sfx.hush()}else if(radioQ.length<2)radioQ.push(c)}
/* the clip that says a pilot's name in a caller's voice: fetched ahead of need, plain «يا صقر» until it is here */
function csClip(name,who){const c=callsign(name,S.lang),ask=q=>{const d=loadPack(S.lang,q.pack).data?.[q.key]?.[who];return d&&{dur:d[0],buf:sfx.clip(S.lang+q.key+who,d[1])}},r=ask(c);return r?.buf?r:ask({key:'x',pack:'x'})||r||null}
const csReady=name=>{const c=callsign(name,S.lang),go=()=>{for(const w of['atc','two','three'])csClip(name,w)};loadPack(S.lang,'x').wait.then(go);loadPack(S.lang,c.pack).wait.then(go)};
/* is the right clip there yet? (a first call waits for it a moment) */
const csThere=(name,who)=>{const c=callsign(name,S.lang),d=loadPack(S.lang,c.pack).data?.[c.key]?.[who];return !!d&&!!sfx.clip(S.lang+c.key+who,d[1])};
function radioStep(dt){
  if(radioT>0){radioT-=dt;if(radioT<=0){$('radio').hidden=true;radioGap=.7}return}
  if(radioGap>0){radioGap-=dt;return}
  const c=radioQ[0];if(!c)return;const v=VOICES[c.k],name=v.cs===1?nick():v.cs===2?c.mate?.name:'';if(name&&!csThere(name,v.who)&&(c.w=(c.w||0)+dt)<1.2)return;radioQ.shift();const clip=name?csClip(name,v.who):null;radioT=v.dur+(clip?.buf?clip.dur:0);sfx.speak(c.k,clip?.buf);
  const R=$('radio'),b=el('b'),who=el('span'),own=(n,t)=>{n.textContent=t;if(callsign(t,'ar').num===undefined)n.dataset.keep=''};R.hidden=false;R.textContent='';b.append('📻 ',who);if(c.mate&&v.cs!==2)own(who,c.mate.name);else who.textContent=c.mate?RADIO_WHO.atc:c.k==='request'?'إنت':RADIO_WHO[v.who];
  if(c.mate&&v.cs===2&&v.who!=='atc')own(who,c.mate.name);R.append(b,' ');if(name){const n=el('span');own(n,name);R.append(n,S.lang==='ar'?'، ':', ')}R.append(document.createTextNode(v.text))}
function radioReset(){radioQ=[];radioT=0;radioGap=0;simT=0;for(const k in radioSaid)delete radioSaid[k];sfx.hush();$('radio').hidden=true}
let simT=0,chatterT=12,escHp=700;
const ON={two:{missile:'missile',six:'six',splash:'splash',bravo:'on2_bravo',help:'on2_help',cover:'on2_cover'},three:{missile:'on3_missile',six:'on3_six',splash:'on3_splash',bravo:'bravo',help:'on3_help',cover:'on3_cover'},atc:{missile:'ona_missile',six:'ona_six',splash:'ona_splash',bravo:'ona_bravo',down:'ona_down'}};
const voiceOf=m=>m.peer.charCodeAt(0)%2?'three':'two';
function call(t,cd,urgent,mate){const m=mate||(online&&t!=='down'?[...online.R.values()].filter(e=>e.up&&!e.foe).sort((a,b)=>a.obj.position.distanceToSquared(player.obj.position)-b.obj.position.distanceToSquared(player.obj.position))[0]:null);
  if(!online){radio(t,cd,urgent);return}if(radioSaid['on_'+t]!==undefined&&simT-radioSaid['on_'+t]<cd)return;radioSaid['on_'+t]=simT;radio(ON[t==='down'||!m?'atc':voiceOf(m)][t],0,urgent,m)}
function chatter(dt){
  simT+=dt;radioStep(dt);
  if(state!=='play'||turret)return;
  if(asked&&!cleared&&simT-radioSaid.request>VOICES.request.dur+VOICES.clear.dur*.85){cleared=true;say('البرج أعطاك الإذن · اضغط «إقلاع»',30)}
  if(player.phase!=='air')return;
  if(radioSaid.airborne===undefined){say('',0);if(cineOK()&&!cine){const f=fwd(player.obj),P=player.obj.position,at=P.clone().addScaledVector(player.vel,1.25);at.x+=-f.z*20;at.z+=f.x*20;at.y=groundAt(at.x,at.z)+3;playCine([{d:2.9,fov:48,dof:0,ramp:[[0,1.2],[.85,1],[1.1,.2],[1.9,.18],[2.2,1.6],[2.9,1.2]],cam:()=>{cPos.copy(at);cLook.copy(player.obj.position)}}],{})}}
  radio('airborne',1e9);
  const p=player.obj.position,P=craft(),agl=p.y-groundAt(p.x,p.z);
  if(!player.gearDown&&agl<130&&player.vel.y<-28){if(!(simT-radioSaid.pull<3)){radioSaid.pull=simT;sfx.pullup()}}
  if(player.hp<P.hp*.35){if(!(simT-radioSaid.warn<12)){radioSaid.warn=simT;sfx.warn();radio('hit',40)}}
  const inbound=missiles.some(m=>!m.friendly&&m.target===player);
  if(inbound){if(!(simT-radioSaid.rwr<1.1)){radioSaid.rwr=simT;sfx.rwr()}call('missile',18,true)}
  if(enemies.some(e=>e.type==='fighter'))radio('bandits',1e9);
  if(enemies.some(e=>{if(e.type!=='fighter')return false;const to=e.obj.position.clone().sub(p),d=to.length();return d<550&&to.dot(fwd(player.obj))<-d*.5}))call('six',20);
  if(escort){if(escort.hp<escHp-20){escHp=escort.hp;radio(escort.hp<300?'cargo2':'cargo',22)}}
  if(online){for(const e of online.R.values())if(e.up&&!e.foe){if(e.h<.35&&!e.asked){e.asked=true;call('help',12,false,e)}else if(e.h>.7)e.asked=false;const n=e.M.length;if(n>(e.shots||0))call('cover',35,false,e);e.shots=n}return}
  chatterT-=dt;if(chatterT<=0&&enemies.length){chatterT=rnd(13,22);const pool=allies.length?['help1','help2','cover','attack','winchester']:['help1','help2'];radio(pool[(Math.random()*pool.length)|0],45)}}
const base=()=>map.bases.find(b=>b.id===S.base)||map.bases[0];
const fwd=o=>V(0,0,-1).applyQuaternion(o.quaternion);
const say=(t,s=2.5)=>{banner=t;bannerT=s};

function makePlayer(plane=S.plane){if(player.obj)scene.remove(player.obj);if(turret){scene.remove(turret.root);turret=null}
  if(aa()){turret=buildTurret(previewAA||S.aaSys,S.liv,S.carColor);scene.add(turret.root);player.obj=new THREE.Object3D();player.obj.userData={plane:craft(),flames:[],gear:new THREE.Object3D()}}else if(flying()){player.obj=new THREE.Object3D();player.obj.userData={plane:craft(),flames:[],gear:new THREE.Object3D()}}else player.obj=buildJet(plane,S.liv);
  if(heli){scene.remove(heli.g);heli=null}if(flying()){heli=buildHeli(previewHeli||S.heli,S.liv);scene.add(heli.g)}
  scene.add(player.obj);park()}
let heli=null,previewHeli=null;
const maxHp=()=>aa()?sys().hp:craft().hp,maxMis=()=>aa()?sys().mis:craft().mis;
function turretSpot(b){return b.carrier?V(b.x-18,DECK,b.z-70):toWorld(b,-150,250,b.y)}
function setAim(){player.obj.quaternion.setFromEuler(new THREE.Euler(aimPitch,aimYaw,0,'YXZ'));
  // a vehicle leans with the ground, so the mount turns by whatever is left after the body's own attitude
  if(turret.car){const e=new THREE.Euler().setFromQuaternion(turret.root.quaternion.clone().invert().multiply(player.obj.quaternion),'YXZ');turret.yaw.rotation.y=e.y;turret.pitch.rotation.x=e.x}else{turret.yaw.rotation.y=aimYaw;turret.pitch.rotation.x=aimPitch}}
/* ── driving ── speed along the body, steering angle, attitude taken from the ground under the four wheels */
const car={v:0,yaw:0,steer:0,spin:0,pit:0,rol:0,y:0,load:0,aimT:9};
const roadAt=(x,z)=>{const g=groundAt(x,z);return sand.active&&sand.contains(x,z)?Math.max(sand.surface(x,z),g-2):g};
function placeCar(dt){const r=turret.root,p=r.position,C=turret.car,k=1.7,off=C.g.position.z,f=V(-Math.sin(car.yaw),0,-Math.cos(car.yaw)),R=V(Math.cos(car.yaw),0,-Math.sin(car.yaw)),q=dt?1-Math.exp(-dt*11):1;
  const h=(l,s)=>roadAt(p.x+f.x*l+R.x*s,p.z+f.z*l+R.z*s),a=C.F*k-off,b=C.R*k-off,w=1.35,fl=h(a,-w),fr=h(a,w),bl=h(b,-w),br=h(b,w);
  const front=(fl+fr)/2,back=(bl+br)/2,L=a-b;car.pit=lerp(car.pit,Math.atan2(front-back,L)+clamp(-car.load*.022,-.03,.03),q);car.rol=lerp(car.rol,Math.atan2((fl+bl)-(fr+br),4*w)+clamp(car.steer*car.v*car.v*.00016,-.06,.06),q);car.y=lerp(car.y,back+(front-back)*(-b/L),dt?1-Math.exp(-dt*16):1);
  p.y=car.y+.09;r.quaternion.setFromEuler(new THREE.Euler(car.pit,car.yaw,-car.rol,'YXZ'));player.obj.position.copy(V(0,4,0).applyQuaternion(r.quaternion).add(p));
  for(const o of C.wheels){o.r.rotation.x=-car.spin;o.s.rotation.y=o.front?-car.steer:0}}
function driveCar(dt,sx,sy){const p=turret.root.position,S0=sys(),top=S0.drive;
  const gas=-sy,want=gas>.08?gas*top:gas<-.08?gas*top*.3:0,braking=Math.sign(want)!==Math.sign(car.v)&&Math.abs(car.v)>1,acc=!want?7:braking?32:16*(1-Math.min(.75,Math.abs(car.v)/top));
  const v0=car.v;car.v+=clamp(want-car.v,-acc*dt,acc*dt);car.load=lerp(car.load,(car.v-v0)/Math.max(dt,.001)/16,1-Math.exp(-dt*6));
  const max=lerp(.56,.09,clamp(Math.abs(car.v)/top,0,1));car.steer=lerp(car.steer,sx*max,1-Math.exp(-dt*7));
  const wb=turret.car.base*1.7;car.yaw-=car.v/wb*Math.tan(car.steer)*dt;car.spin+=car.v*dt/(.405*1.7);
  // look ahead of the bumper: water, walls, cliffs and the edge of a deck all stop the car
  const f=V(-Math.sin(car.yaw),0,-Math.cos(car.yaw)),d=Math.sign(car.v)||1,nose=(d>0?turret.car.F*1.7+1.6:-turret.car.R*1.7+1.6)-turret.car.g.position.z*d,nx=p.x+f.x*car.v*dt,nz=p.z+f.z*car.v*dt,ax=nx+f.x*d*nose,az=nz+f.z*d*nose,g0=groundAt(p.x,p.z),g1=groundAt(ax,az),deck=map.bases.some(b=>b.carrier&&Math.abs(p.x-b.x)<40&&Math.abs(p.z-b.z)<172);
  const stop=(!deck&&height(ax,az)<.4)||Math.abs(g1-g0)>nose*.85||(car.v&&blocked(ax,az,1.2)&&!blocked(p.x,p.z,.2));
  if(stop&&Math.abs(car.v)>.01){if(Math.abs(car.v)>14){shake=.45;sfx.touch()}car.v*=-.18;if(Math.abs(car.v)<.6)car.v=0}else{p.x=nx;p.z=nz}
  placeCar(dt);player.vel.set(f.x*car.v,0,f.z*car.v);player.speed=Math.abs(car.v);
  turret.car.tail.emissiveIntensity=braking||gas<-.08?2.6:night.value>.3?.9:.25;
  // dust thrown up behind the rear wheels, more on loose ground and in hard turns
  const warm=['rum','deadsea','jordan'].includes(S.map),spd=Math.abs(car.v);if(!deck&&spd>5&&Math.random()<dt*(warm?46:18)*Math.min(1,spd/28)){const s=Math.random()<.5?-1:1,b=turret.car.R*1.7-turret.car.g.position.z;tp.set(p.x+f.x*b+Math.cos(car.yaw)*s*1.4,p.y+.4,p.z+f.z*b-Math.sin(car.yaw)*s*1.4);emit(warm?9:S.map==='snow'?6:1,tp,V(-f.x*spd*.18+rnd(-2,2),rnd(1,4),-f.z*spd*.18+rnd(-2,2)),rnd(.8,1.9),1.2,rnd(4,8))}
  shake=Math.max(shake,Math.min(.035,spd*.0009));const gear=spd/top*4.2,rev=spd<.5?.06:.22+(gear%1)*.55+Math.min(.2,gear*.04);sfx.car(rev,clamp(Math.abs(want-car.v)/top,0,1)*(want?1:0))}
function park(){const b=base(),o=player.obj;
  if(turret){const p=turretSpot(b);turret.root.position.copy(p);o.position.copy(p).y+=4;aimYaw=0;aimPitch=.22;if(turret.car){Object.assign(car,{v:0,yaw:-(b.hdg||0),steer:0,load:0,y:p.y,aimT:9});aimYaw=car.yaw;placeCar(0)}setAim();
    Object.assign(player,{speed:0,hp:maxHp(),missiles:maxMis(),boost:1,roll:0,pitch:0,phase:'air',t:0,gunCd:0,misCd:0,flareCd:0});player.vel.set(0,0,0);camQ.identity();return}o.position.copy(spawnPoint(b));o.quaternion.setFromAxisAngle(V(0,1,0),-(b.hdg||0));o.visible=true;
  o.userData.gear.visible=true;o.userData.gear.scale.y=1;player.gearDown=true;cleared=false;asked=false;escHp=700;chatterT=12;radioReset();o.userData.flames.forEach(f=>f.visible=false);
  if(heli){o.position.y+=heli.ground-3.34+.1;aimYaw=-(b.hdg||0);aimPitch=0;heli.g.position.copy(o.position);heli.body.rotation.set(0,aimYaw,0)}
  const P=craft();Object.assign(player,{speed:0,hp:P.hp,missiles:P.mis,boost:1,roll:0,pitch:0,phase:'parked',t:0,gunCd:0,misCd:0,flareCd:0});player.vel.set(0,0,0);player.p=player.q=0;player.g=1;player.alpha=0;player.stall=false;setThrottle(.8);camQ.identity()}

/* ══ helicopters and the motorcade ══ */
const hv=V(),h1=V(),h2=V(),HE=new THREE.Euler(0,0,0,'YXZ');
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
/* a route through the streets: walks from tile to tile, mostly straight on, and is stored as points a few metres apart in the right-hand lane */
let convoy=null;
/* fifty cars: escorts at both ends, the VIP saloon in the middle with matching saloons around it */
const VIP=25,GAP=18,CARS=Array.from({length:50},(_,i)=>i===VIP||i===VIP-3||i===VIP+3||i===12||i===38?'saloon':i<4||i>45?'boxer':['cruiser','lexus','cruiser','boxer','lexus'][i%5]),CAR_HP=CARS.map((_,i)=>i===VIP?460:150);
const DIR=[[0,-1],[1,0],[0,1],[-1,0]];
function growRoute(R){const C=streets,{TL}=C,{i,j,from}=R,m=C.mask(i,j);let best=-1,bw=-1;
  for(let d=0;d<4;d++){if(d===from||!(m>>d&1))continue;const x=i+DIR[d][0],y=j+DIR[d][1],n=C.mask(x,y);if(!n||!(n&~(1<<((d+2)%4))))continue;const far=C.far(x,y),w=(d===(from+2)%4?2.4:.8)+Math.random()+(far>13?(far<C.far(i,j)?3:-3):0)-(R.seen.includes(x+','+y)?6:0);if(w>bw){bw=w;best=d}}
  if(best<0)best=from; // a dead end: turn round
  const cx=C.px(i),cz=C.pz(j),r=C.turn,a=[cx+DIR[from][0]*r,cz+DIR[from][1]*r],b=[cx+DIR[best][0]*r,cz+DIR[best][1]*r],N=24,off=5.6;
  R.add(cx+DIR[from][0]*TL/2+DIR[from][1]*off,cz+DIR[from][1]*TL/2-DIR[from][0]*off);
  for(let k=1;k<=N;k++){const t=k/N,u=1-t,x=u*u*a[0]+2*u*t*cx+t*t*b[0],z=u*u*a[1]+2*u*t*cz+t*t*b[1];let dx=u*(cx-a[0])+t*(b[0]-cx),dz=u*(cz-a[1])+t*(b[1]-cz);const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;R.add(x-dz*off,z+dx*off)}
  R.seen.push(i+','+j);if(R.seen.length>14)R.seen.shift();R.i=i+DIR[best][0];R.j=j+DIR[best][1];R.from=(best+2)%4}
function newRoute(){const C=streets,R={P:[],L:[0],seen:[],add(x,z){const n=this.P.length;if(n){const p=this.P[n-1],d=Math.hypot(x-p[0],z-p[1]);if(d<.05)return;this.L.push(this.L[n-1]+d)}this.P.push([x,z])}};
  const[i,j]=C.start;Object.assign(R,{i,j,from:2});while(R.L[R.L.length-1]<1500)growRoute(R);return R}
function onRoute(s){const R=convoy.R;while(R.L[R.L.length-1]<s+420)growRoute(R);let a=0,b=R.L.length-1;while(b-a>1){const m=(a+b)>>1;R.L[m]<=s?a=m:b=m}const t=clamp((s-R.L[a])/(R.L[b]-R.L[a]),0,1),p=R.P[a],q=R.P[b];return[lerp(p[0],q[0],t),lerp(p[1],q[1],t),Math.atan2(-(q[0]-p[0]),-(q[1]-p[1]))]}
function spawnConvoy(){const f=buildFleet(CARS);scene.add(f.G);convoy={R:null,f,s:CARS.length*GAP+60,v:0,wave:0,waveT:3,call:0,cars:CARS.map((k,i)=>({k,hp:CAR_HP[i],max:CAR_HP[i],d:i*GAP,pos:V(),yaw:null,q:new THREE.Quaternion(),dead:false,drop:0}))};convoy.R=newRoute();closeStreets(1);moveConvoy(0)}
function moveConvoy(dt){const C=convoy,y=streets.y;const bend=Math.abs(wrapA(onRoute(C.s+26)[2]-onRoute(C.s)[2]));C.v=lerp(C.v,bend>.25?10:19,1-Math.exp(-dt*.9));C.s+=C.v*dt;
  C.cars.forEach((c,i)=>{if(c.dead){if(c.drop>.2){c.drop*=Math.exp(-dt*1.1);c.at+=c.drop*dt}}else c.at=C.s-c.d;const[x,z,h]=onRoute(c.at);c.yaw=c.yaw===null?h:c.yaw+wrapA(h-c.yaw)*(dt?1-Math.exp(-dt*7):1);c.pos.set(x,y+.14,z);C.f.place(i,c.pos,c.q.setFromEuler(HE.set(0,c.yaw,0)));
    if(c.dead){if(Math.random()<dt*22)emit(3,hv.copy(c.pos).setY(y+2.2).add(rv(1.4)),V(rnd(-1,1),rnd(3,7),rnd(-1,1)),.5,1.4,4.5);if(Math.random()<dt*14)emit(2,hv.copy(c.pos).setY(y+4),V(rnd(-2,2),rnd(7,12),rnd(-2,2)),3.6,3,14)}
    else if(c.hp<c.max*.45&&Math.random()<dt*9)emit(2,hv.copy(c.pos).setY(y+2.6),V(0,rnd(3,6),0),1.6,1,5)})}
const convoyHp=()=>convoy?convoy.cars.reduce((a,c)=>a+Math.max(0,c.hp),0)/CAR_HP.reduce((a,b)=>a+b):0;
function hurtCar(c,n){if(!convoy||c.dead||state!=='play')return;c.hp-=n;if(time-convoy.call>16){convoy.call=time;radio('convoy',14)}
  if(c.hp<=0){c.hp=0;c.dead=true;c.drop=convoy.v;explode(c.pos.clone().setY(c.pos.y+2),1.1);const i=convoy.cars.indexOf(c);convoy.f.burn(i,.06);if(i===VIP)finish(false,'سيارة الشخصية المهمة انضربت');else if(convoy.cars.filter(q=>!q.dead).length<=CARS.length*.7)finish(false,'الموكب انضرب');else say('خسرنا سيارة من الموكب!',2.5)}}
/* shared flight: a machine chases a wanted velocity, leaning into the acceleration */
function leanHeli(h,vel,acc,yaw,dt){const f=h.lean||(h.lean=V());f.lerp(acc,1-Math.exp(-dt*4));const c=Math.cos(yaw),s=Math.sin(yaw),ahead=-(f.x*s+f.z*c),right=f.x*c-f.z*s,va=-(vel.x*s+vel.z*c),vr=vel.x*c-vel.z*s;
  h.body.quaternion.slerp(qa.setFromEuler(HE.set(clamp(-ahead*.026-va*.0042,-.5,.42),yaw,clamp(-right*.03-vr*.0062,-.55,.55))),1-Math.exp(-dt*6))}
const rise=(x,z,r=9)=>Math.max(groundAt(x,z),groundAt(x+r,z),groundAt(x-r,z),groundAt(x,z+r),groundAt(x,z-r));
function flyHeli(dt){const o=player.obj,p=o.position,P=craft();
  const tk=(keys.KeyR?1:0)-(keys.KeyZ?1:0);if(tk)setThrottle(player.thr+tk*dt*.45);
  const sx=clamp(input.x+(keys.KeyD?1:0)-(keys.KeyA?1:0),-1,1),sy=clamp(input.y+(keys.KeyS?1:0)-(keys.KeyW?1:0),-1,1),kx=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),ky=(keys.ArrowDown?1:0)-(keys.ArrowUp?1:0);
  if(kx||ky){aimYaw-=kx*1.5*dt;aimPitch=clamp(aimPitch-ky*1.0*dt,-1.1,.75)}
  const boosting=(input.boost||keys.ShiftLeft||keys.ShiftRight)&&player.boost>.03;player.boost=clamp(player.boost+(boosting?-dt*.22:dt*.1),0,1);
  // steer a little toward the locked machine so a thumb is precise enough
  if(lockTarget){const t=h1.copy(lockTarget.obj.position).addScaledVector(lockTarget.vel,lockTarget.obj.position.distanceTo(p)/1100).sub(p),ey=wrapA(Math.atan2(-t.x,-t.z)-aimYaw),ep=Math.atan2(t.y,Math.hypot(t.x,t.z))-aimPitch;if(Math.hypot(ey,ep)<.2){const k=1-Math.exp(-dt*(input.gun||keys.Space?3.4:1.5));aimYaw+=ey*k;aimPitch=clamp(aimPitch+ep*k,-1.1,.75)}}
  const c=Math.cos(aimYaw),s=Math.sin(aimYaw),top=P.speed*(boosting?1.45:1),fw=-sy*top,rt=sx*top*.7;h1.set(-s*fw+c*rt,0,-c*fw-s*rt);
  const old=h2.copy(player.vel),k=1-Math.exp(-dt*1.35);player.vel.x=lerp(player.vel.x,h1.x,k);player.vel.z=lerp(player.vel.z,h1.z,k);
  const base0=streets?streets.y:0,want=Math.max(base0+14+player.thr/1.1*290,rise(p.x+player.vel.x*.35,p.z+player.vel.z*.35,5)>base0+3&&p.y>rise(p.x,p.z,5)+6?groundAt(p.x,p.z)+9:0);player.vel.y=lerp(player.vel.y,clamp((want-p.y)*1.1,-26,26),1-Math.exp(-dt*2.4));
  // walls: slide along them rather than flying through
  const nx=p.x+player.vel.x*dt,nz=p.z+player.vel.z*dt,free=(x,z)=>rise(x,z,8)<p.y-2.5;if(free(nx,nz)){p.x=nx;p.z=nz}else if(free(nx,p.z)){p.x=nx;player.vel.z*=.3}else if(free(p.x,nz)){p.z=nz;player.vel.x*=.3}else{player.vel.x*=-.2;player.vel.z*=-.2}
  p.y+=player.vel.y*dt;const floor=groundAt(p.x,p.z)+4.5;if(p.y<floor){p.y=floor;player.vel.y=Math.max(0,player.vel.y)}
  player.speed=Math.hypot(player.vel.x,player.vel.z);o.quaternion.setFromEuler(HE.set(aimPitch,aimYaw,0));player.g=1;player.alpha=0;player.roll=player.pitch=0;
  leanHeli(heli,player.vel,h1.copy(player.vel).sub(old).multiplyScalar(1/Math.max(dt,.001)),aimYaw,dt);sfx.engine(0,false);sfx.rotor(player.speed/90);
  // downwash lifts dust from the street or roof just below
  const agl=p.y-groundAt(p.x,p.z);if(agl<26&&Math.random()<dt*30*(1-agl/26)){const a=rnd(6.28);emit(1,hv.set(p.x+Math.cos(a)*7,p.y-agl+.8,p.z+Math.sin(a)*7),V(Math.cos(a)*14,rnd(.5,2),Math.sin(a)*14),1,1.5,7)}
  weapons()}
/* hostile and friendly machines: hold a firing spot along the street the motorcade is on, shoot in bursts, slip aside now and then */
const HGAP=[[230,34,58],[-190,-30,66],[300,-60,80],[-260,48,74],[170,70,92]];
function addHeliFoe(n){const h=buildHeli(n%2?'hind':'apache',n%2?'foeA':'foeB'),lead=convoy.cars[VIP].pos,a=rnd(6.28);h.g.position.set(lead.x+Math.sin(a)*900,streets.y+rnd(230,330),lead.z+Math.cos(a)*900);
  addEnemy({obj:h.g,h,type:'heli',hp:135,r:10,speed:46,slot:n,yaw:a,burst:0,rest:rnd(2,4),mis:rnd(9,15),side:1,sT:rnd(3,6),aimCar:null})}
function hoverTo(m,want,face,dt,vmax){const p=m.obj.position,y0=streets.y,ahead=rise(p.x+m.vel.x*1.1,p.z+m.vel.z*1.1,14),here=rise(p.x,p.z,11);want.y=Math.max(want.y,here+14,ahead+16);
  const old=h2.copy(m.vel);hv.copy(want).sub(p);const d=hv.length();hv.multiplyScalar(Math.min(vmax,d*.7)/Math.max(d,.01));if(ahead>p.y-8){hv.x*=.15;hv.z*=.15;hv.y=22}m.vel.lerp(hv,1-Math.exp(-dt*1.1));
  p.addScaledVector(m.vel,dt);const g=here+7;if(p.y<g)p.y=lerp(p.y,g,1-Math.exp(-dt*6));m.yaw+=clamp(wrapA(face-m.yaw),-1.5*dt,1.5*dt);leanHeli(m.h,m.vel,h1.copy(m.vel).sub(old).multiplyScalar(1/Math.max(dt,.001)),m.yaw,dt);spinHeli(m.h,dt)}
function heliFoe(e,dt){const p=e.obj.position,pp=player.obj.position;if(!convoy){hoverTo(e,h1.copy(p).setY(p.y).clone(),e.yaw,dt,10);return}
  e.sT-=dt;if(e.sT<0){e.sT=rnd(3.5,7);e.side*=-1}
  if(!e.aimCar||e.aimCar.dead){const l=convoy.cars.filter((c,i)=>!c.dead&&Math.abs(i-VIP)<8);e.aimCar=Math.random()<.24||!l.length?convoy.cars[VIP]:l[(Math.random()*l.length)|0]}
  const anti=e.slot%2===1,car=e.aimCar,at=onRoute(Math.max(5,convoy.s-VIP*GAP+HGAP[e.slot%5][0]+Math.sin(time*.3+e.slot)*26)),side=HGAP[e.slot%5][1]*e.side,want=V(at[0]+Math.cos(at[2])*side,streets.y+HGAP[e.slot%5][2]+Math.sin(time*.7+e.slot*2)*7,at[1]-Math.sin(at[2])*side);
  // now and then a machine breaks off to hunt the player
  const hunt=anti&&(time+e.slot*5)%19<8&&player.phase==='air',tgt=hunt?pp:car?hv.copy(car.pos).setY(car.pos.y+1.6).clone():pp,to=tgt.clone().sub(p),d=to.length();to.normalize();
  hoverTo(e,want,Math.atan2(-to.x,-to.z),dt,p.distanceTo(want)>420?70:44);if(e.hp<40&&Math.random()<dt*20)emit(2,p,rv(4),2.2,2,9);
  if(state!=='play'||player.phase!=='air')return;
  const faced=Math.abs(wrapA(Math.atan2(-to.x,-to.z)-e.yaw))<.5;e.rest-=dt;
  if(e.rest<0&&faced&&d<620){e.burst+=dt;if(e.burst>1.4){e.burst=0;e.rest=rnd(2,3.8);e.aimCar=null}
    if(e.gun<=0){e.gun=.13;const bp=p.clone().add(hv.set(0,-2.4,0)).addScaledVector(to,8),lead=tgt.clone().addScaledVector(hunt?player.vel:hv.set(-Math.sin(car?.yaw||0)*convoy.v,0,-Math.cos(car?.yaw||0)*convoy.v),d/700),v=lead.sub(bp).normalize().add(rv(hunt?.03:.021)).normalize().multiplyScalar(700);bullets.push({p:bp,v,life:1.5,mine:false});if(now-enemyShot>.2){enemyShot=now;sfx.enemyGun(clamp(.6-p.distanceTo(pp)/1500,.05,.5))}emit(8,bp,v,1.5,.45,.45)}}
  if(e.mis<=0&&d>140&&p.distanceTo(pp)<900&&hunt&&!missiles.some(m=>!m.friendly)){e.mis=rnd(15,24);launch(p.clone().addScaledVector(to,12),pp.clone().sub(p).normalize(),player,false,170)}}
function heliAlly(dt){if(state==='play'&&player.phase==='air'&&!allies.length&&!(allyWait[0]>time)){const h=buildHeli('hawk',S.liv),p=player.obj.position;h.g.position.set(p.x-Math.sin(aimYaw+2.4)*70,p.y+16,p.z-Math.cos(aimYaw+2.4)*70);scene.add(h.g);allies.push({obj:h.g,h,i:0,hp:170,vel:V(),yaw:aimYaw,gun:1,mis:rnd(18,26),burst:0,rest:1})}
  for(const a of allies.slice()){const p=a.obj.position;a.gun-=dt;a.mis-=dt;a.rest-=dt;if(!convoy){hoverTo(a,p.clone(),a.yaw,dt,10);continue}
    let t=null,bd=900;for(const e of enemies){const d=e.obj.position.distanceTo(p);if(d<bd){bd=d;t=e}}
    const at=onRoute(Math.max(5,convoy.s-VIP*GAP-40)),want=V(at[0]+Math.cos(at[2])*-26,streets.y+72+Math.sin(time*.5)*6,at[1]-Math.sin(at[2])*-26),to=t?t.obj.position.clone().sub(p).normalize():null;hoverTo(a,want,to?Math.atan2(-to.x,-to.z):at[2],dt,60);
    if(t&&state==='play'&&Math.abs(wrapA(Math.atan2(-to.x,-to.z)-a.yaw))<.4){if(a.rest<0){a.burst+=dt;if(a.burst>1.2){a.burst=0;a.rest=rnd(2.5,4.5)}if(a.gun<=0){a.gun=.11;const bp=p.clone().addScaledVector(to,8),v=t.obj.position.clone().addScaledVector(t.vel,bd/1000).sub(bp).normalize().add(rv(.026)).normalize().multiplyScalar(1000);bullets.push({p:bp,v,life:1.1,mine:true,ally:true});emit(7,bp,v,1.1,.35,.35)}}
      if(a.mis<=0&&bd>120){a.mis=rnd(30,42);launch(p.clone().addScaledVector(to,9),to,t,true,240,true)}}
    if(a.hp<60&&Math.random()<dt*16)emit(2,p,rv(3),2,2,8);if(a.hp<=0){explode(p,1.2);scene.remove(a.obj);allies.splice(allies.indexOf(a),1);allyWait[0]=time+18;say('خسرنا هليكوبتر الدعم، البديل بالطريق',2)}}}
function updateConvoy(dt){if(!convoy)return;if(state==='play')moveConvoy(dt);if(state!=='play'||player.phase!=='air')return;
  // five machines in all, arriving in three groups
  const C=convoy,left=enemies.length;if(!left&&C.wave<3){C.waveT-=dt;if(C.waveT<=0){const n=[1,2,2][C.wave];const s=[0,1,3][C.wave];for(let i=0;i<n;i++)addHeliFoe(s+i);C.wave++;C.waveT=6;if(C.wave===1)radio('helis',0,true);else say(`الموجة ${C.wave} · ${n} هليكوبترات معادية`,3)}}}
/* the machine drawn on screen follows the aim frame every frame, in every state */
function drawHeli(dt){if(!heli)return;heli.g.position.copy(player.obj.position);heli.g.visible=player.obj.visible&&!(S.view==='cockpit'&&state==='play'&&!cine);if(state==='hangar')heli.body.rotation.set(0,aimYaw,0);if(state!=='paused')spinHeli(heli,dt,state==='hangar'?.32:1)}

/* ── hostiles ── */
const FOES=['fishbed','hawk','mirage','falcon','fulcrum','hornet','eagle','tomcat','rafale','strike','storm'];
function buildSam(){const t=buildTurret('battery','foeA');t.yaw.rotation.y=rnd(6.3);t.pitch.rotation.x=.6;t.root.scale.setScalar(1.5);return t.root}
function addEnemy(e){scene.add(e.obj);enemies.push(Object.assign({hp:30,speed:185,mode:'turn',t:rnd(2,5),gun:rnd(2),mis:rnd(7,13),off:rv(60),vel:V(),type:'fighter',r:13},e))}
function spawnFighter(){const types=FOES,obj=buildJet(types[(Math.random()*Math.min(types.length,4+kills/2))|0],Math.random()<.6?'foeA':'foeB');obj.userData.gear.visible=false;
  const P=player.obj.position,f=fwd(player.obj),a=Math.atan2(f.x,f.z)+rnd(-1.2,1.2),d=rnd(1700,2600),p=V(P.x+Math.sin(a)*d,0,P.z+Math.cos(a)*d);
  p.y=clamp(P.y+rnd(-150,300),Math.max(height(p.x,p.z),0)+300,2600);obj.position.copy(p);obj.lookAt(p.clone().multiplyScalar(2).sub(P));
  addEnemy({obj,speed:175+Math.min(kills*3,60)})}
function spawnRaider(){const types=FOES,obj=buildJet(types[(Math.random()*Math.min(types.length,2+wave*2))|0],Math.random()<.6?'foeA':'foeB');obj.userData.gear.visible=false;
  const P=player.obj.position,a=rnd(-1.4,1.4),d=rnd(2800,4200),p=V(P.x-Math.sin(a)*d,0,P.z-Math.cos(a)*d);p.y=Math.max(height(p.x,p.z),P.y)+rnd(250,600)+(map.city?250:0);
  obj.position.copy(p);obj.lookAt(p.clone().multiplyScalar(2).sub(P));addEnemy({obj,speed:135+wave*9,hp:24})}
function spawnAlly(i){const obj=buildJet(S.plane,S.liv);obj.userData.gear.visible=false;const P=player.obj.position;
  if(aa()){const a=i*2.1;obj.position.set(P.x+Math.cos(a)*900,P.y+420+i*70,P.z+Math.sin(a)*900)}
  else{const f=fwd(player.obj);obj.position.copy(P).addScaledVector(f,-230-i*60).add(V((i-1)*90,30+i*12,0));obj.quaternion.copy(player.obj.quaternion)}
  scene.add(obj);allies.push({obj,i,hp:70,speed:220,vel:V(),gun:rnd(1),mis:rnd(6,14)})}
function updateAllies(dt){if(online)return;
  if(flying()){heliAlly(dt);return}
  const P=player.obj.position;
  if(state==='play'&&S.mission!=='rings'||state==='play'&&aa()){const ready=aa()||(player.phase==='air'&&airTime>1.5);
    if(ready)for(let i=0;i<S.wing;i++)if(!allies.some(a=>a.i===i)&&!(allyWait[i]>time))spawnAlly(i)}
  for(const a of allies.slice()){const o=a.obj,p=o.position,f=fwd(o);a.gun-=dt;a.mis-=dt;
    let t=null,bd=3500;for(const e of enemies){const d=e.obj.position.distanceTo(p)*(e.type==='sam'?1.6:1);if(d<bd&&e.obj.position.distanceTo(P)<4500){bd=d;t=e}}
    let want,sp=player.speed;
    if(t){const d=p.distanceTo(t.obj.position);want=t.obj.position.clone().addScaledVector(t.vel,d/1100).sub(p).normalize();sp=d<350?190:265;
      if(d<250)want=V(f.z,.7,-f.x).normalize();
      const aim=f.dot(want);if(d<1000&&aim>.975&&a.gun<=0){a.gun=.18;const v=want.clone().add(rv(.012)).normalize().multiplyScalar(1100),bp=p.clone().addScaledVector(f,12);bullets.push({p:bp,v,life:1.3,mine:true,ally:true});emit(7,bp,v,1.3,.3,.3)}
      if(d<2200&&d>400&&aim>.95&&a.mis<=0){a.mis=rnd(12,20);launch(p.clone().add(V(0,-2,0)),f,t,true,330,true)}}
    else{const slot=aa()?V(P.x+Math.cos(time*.18+a.i*2.1)*900,P.y+420+a.i*70,P.z+Math.sin(time*.18+a.i*2.1)*900):V([-38,38,0][a.i],[2,2,14][a.i],[26,26,55][a.i]).applyQuaternion(player.obj.quaternion).add(P);
      const delta=slot.clone().sub(p);want=aa()?delta.clone().normalize():delta.clone().addScaledVector(fwd(player.obj),260).normalize();
      sp=aa()?200:clamp(player.speed+delta.dot(f)*.7,120,480)}
    const floor=groundAt(p.x+f.x*350,p.z+f.z*350);if(p.y<floor+(map.city?200:120))want=V(f.x,1,f.z).normalize();
    const ang=f.angleTo(want);if(ang>.008){const ax=f.clone().cross(want).normalize();o.quaternion.premultiply(qa.setFromAxisAngle(ax,Math.min(1.5*dt,ang)))}
    const rt=V(1,0,0).applyQuaternion(o.quaternion),up=V(0,1,0).applyQuaternion(o.quaternion),side=fwd(o).cross(Y).normalize(),target=clamp(want.dot(side)*2.5,-1.2,1.2);
    o.quaternion.multiply(qa.setFromAxisAngle(Z,-(target-Math.atan2(-rt.y,up.y))*Math.min(1,dt*2.5))).normalize();
    a.speed=lerp(a.speed,sp,1-Math.exp(-dt*1.5));a.vel.copy(fwd(o)).multiplyScalar(a.speed);p.addScaledVector(a.vel,dt);o.userData.g=ang;trail(o,dt,false);
    if(a.hp<=0||p.y<groundAt(p.x,p.z)){explode(p,1);scene.remove(o);allies.splice(allies.indexOf(a),1);allyWait[a.i]=time+14;say('خسرنا طيارة دعم، البديل بالطريق',2)}}}
const newSortie=()=>{sortie={kills:0,coins:0,t:0}};
function spawnEscort(){
  const P=player.obj.position,obj=buildTransport(S.liv);obj.userData.gear.visible=false;obj.position.copy(P).add(V(60,110,-520));obj.position.y=Math.max(obj.position.y,Math.max(height(obj.position.x,obj.position.z),0)+(map.city?650:380));
  scene.add(obj);escort={obj,hp:700,max:700,vel:V(0,0,-78),end:obj.position.z-7800,start:obj.position.z};escortT=7;say('رافق طيارة النقل، المهاجمين جايين!',4)}
function spawnAttacker(){const obj=buildJet(FOES[(Math.random()*FOES.length)|0],Math.random()<.6?'foeA':'foeB');obj.userData.gear.visible=false;
  const E=escort.obj.position,side=Math.random()<.5?-1:1,p=V(E.x+side*rnd(1700,2500),E.y+rnd(80,420),E.z+rnd(-1500,500));
  obj.position.copy(p);obj.lookAt(p.clone().multiplyScalar(2).sub(E));addEnemy({obj,speed:150,hp:28,prey:Math.random()<.75,off:rv(25),mis:rnd(10,18)})}
function updateEscort(dt){
  if(online||S.mission!=='escort'||aa()||state!=='play')return;
  if(!escort){if(player.phase==='air'&&airTime>.5)spawnEscort();return}
  const o=escort.obj,p=o.position;let need=Math.max(height(p.x,p.z-200),height(p.x,p.z-700),height(p.x,p.z-1400),0)+(map.city?520:300);
  const climb=clamp((need-p.y)*.2,-6,22);escort.vel.set(Math.sin(time*.15)*4,climb,-78);p.addScaledVector(escort.vel,dt);
  o.rotation.set(climb*.006,0,Math.sin(time*.4)*.03);o.userData.props.forEach((x,i)=>x.rotation.z+=dt*(31+i));
  if(escort.hp<350&&Math.random()<dt*25)emit(2,p,rv(5),2.6,3,14);if(escort.hp<180&&Math.random()<dt*30)emit(3,tv.copy(p).add(rv(3)),rv(4),.3,2,5);
  escortT-=dt;if(escortT<=0&&enemies.length<5){escortT=13;spawnAttacker();spawnAttacker()}
  if(p.z<=escort.end)finish(true,'وصلت طيارة النقل بسلام')}
function hurtEscort(n){if(!escort)return;escort.hp-=n;if(escort.hp<=0){escort.hp=0;explode(escort.obj.position,3);scene.remove(escort.obj);finish(false,'طيارة النقل سقطت');escort=null}}
function spawnMission(){
  if(aa()){wave=0;waveT=3;return}
  const b=base(),m=S.mission;
  if(m==='convoy'){spawnConvoy();const[x,z,h]=onRoute(Math.max(4,convoy.s-VIP*GAP-105));setThrottle(.18);player.obj.position.set(x,streets.y+62,z);aimYaw=h;aimPitch=-.12;player.phase='air';player.gearDown=false;radioSaid.airborne=radioSaid.bandits=0;player.vel.set(-Math.sin(h)*18,0,-Math.cos(h)*18);heli.body.rotation.set(0,h,0)}
  if(m==='strike'){for(let i=0,n=0;i<400&&n<5;i++){const a=rnd(7),d=rnd(1800,5200),x=b.x+Math.sin(a)*d,z=b.z+Math.cos(a)*d,h=height(x,z);
      if((h<8&&i<300)||map.bases.some(o=>Math.hypot(o.x-x,o.z-z)<1500))continue;const obj=buildSam();obj.position.set(x,Math.max(h,0)+.3,z);addEnemy({obj,type:'sam',hp:40,r:22,speed:0,mis:rnd(5,12)});n++}}
  if(m==='intercept')for(let i=0;i<3;i++){const obj=buildJet('vulture','foeB');obj.userData.gear.visible=false;obj.scale.setScalar(2.4);
    obj.position.set(b.x+(i-1)*500,Math.max(b.y||DECK,0)+850+i*60,b.z-8500-i*900);obj.lookAt(obj.position.x,obj.position.y,obj.position.z-100);
    addEnemy({obj,type:'bomber',hp:110,r:28,speed:88})}
  if(m==='rings'){const geo=new THREE.TorusGeometry(42,3.2,12,56);let x=player.obj.position.x,z=player.obj.position.z-900,a=Math.PI;
    for(let i=0;i<12;i++){a+=rnd(-.55,.55);x+=Math.sin(a)*700;z+=Math.cos(a)*700;const y=Math.max(height(x,z),0)+rnd(130,330);
      const o=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:new THREE.Color(.3,2.5,1.4)}));o.position.set(x,y,z);o.lookAt(x+Math.sin(a),y,z+Math.cos(a));scene.add(o);rings.push(o)}}
}
function clearWorld(){closeStreets(0);if(convoy){scene.remove(convoy.f.G);for(const m of convoy.f.G.children){m.geometry.dispose();m.dispose()}convoy=null}rampT=-1;rampCd=0;wrecks=[];later.length=chunks.length=0;boomLight.intensity=0;mano=null;manCd=0;if(escort){scene.remove(escort.obj);escort=null}allies.forEach(a=>scene.remove(a.obj));allies=[];allyWait=[];enemies.forEach(e=>scene.remove(e.obj));missiles.forEach(m=>scene.remove(m.obj));rings.forEach(r=>scene.remove(r));enemies=[];missiles=[];bullets=[];flares=[];rings=[];respawns=[]}
function startMission(){csReady(nick());stopCine(false);timeK=1;clearWorld();score=kills=progress=earned=time=airTime=0;newSortie();lockT=0;lockTarget=null;hurt=0;makePlayer();state='play';spawnMission();havePrev=false;
  if(turret?.car)say('العصا للسواقة، واسحب عاليمين أو من زر المدفع للتصويب',7);else if(aa())say('حرّك العصا للتصويب، والعدو جاي من قدام',5);else if(flying())say('العصا حركة، والذراع ارتفاع، واسحب عاليمين أو من زر المدفع للتصويب',8);else say('اطلب إذن الإقلاع من برج '+base().name,60)}
function respawn(){stopCine(false);timeK=1;mano=null;manCd=0;newSortie();missiles.forEach(m=>scene.remove(m.obj));missiles=[];bullets=[];flares=[];lockTarget=null;hurt=0;airTime=0;makePlayer();state='play';havePrev=false;allies.forEach(a=>scene.remove(a.obj));allies=[];if(flying()&&convoy){const[x,z,h]=onRoute(Math.max(4,convoy.s-VIP*GAP-105));player.obj.position.set(x,streets.y+62,z);aimYaw=h;aimPitch=-.12;player.phase='air';player.gearDown=false;setThrottle(.18);radioSaid.airborne=radioSaid.bandits=0;say('ارجع احمي الموكب!',2.5);return}say(aa()?'ارجع للمدفع!':'اضغط «إقلاع»',aa()?3:60)}

/* ── volumetric fog per map: [density, base, height, tint] ── */
const FOG={islands:[.0009,0,70,[1,1,1.04]],rum:[.0011,50,75,[1.2,.82,.52]],peaks:[.0014,20,150,[.92,.97,1.08]],tropic:[.0006,0,55,[1,1.02,1]],city:[.00032,8,70,[1,.96,.92]],deadsea:[.0008,0,90,[1.1,1,.9]],snow:[.0012,20,90,[.95,.98,1.06]],jordan:[.0008,20,90,[1.15,.9,.66]]};
let wrecks=[];
function updateSand(dt){
  const P=player.obj.position;sand.update(state==='hangar'&&turret?turret.root.position:P);
  if(!sand.active)return;
  // jet wash and turret muzzle blast move real grains
  if(state==='play'){const f=fwd(player.obj);
    if(!turret&&player.phase!=='parked'){const alt=P.y-sand.surface(P.x,P.z);
      if(alt<60)for(let k=0;k<4;k++){const x=P.x-f.x*(10+k*9),z=P.z-f.z*(10+k*9);
        if(sand.blow(x,z,-f.x,-f.z,11,.35*(1-alt/60)*dt*14))for(let n=0;n<3;n++)emit(9,tp.set(x+rnd(-7,7),sand.surface(x,z)+.5,z+rnd(-7,7)),V(-f.x*rnd(10,45)+rnd(-9,9),rnd(3,16),-f.z*rnd(10,45)+rnd(-9,9)),rnd(1,2.6),2,rnd(7,15))}}
    if(turret&&(input.gun||keys.Space)&&sand.blow(P.x+f.x*11,P.z+f.z*11,f.x,f.z,7,dt*.8)&&Math.random()<.5)emit(9,tp.set(P.x+f.x*11+rnd(-4,4),P.y-3,P.z+f.z*11+rnd(-4,4)),V(f.x*14,rnd(2,7),f.z*14),1.4,1.5,7)}
  // wind-blown grains skimming the dunes
  if(Math.random()<dt*30){const x=camera.position.x+rnd(-90,90),z=camera.position.z+rnd(-90,90);if(sand.contains(x,z)){sand.blow(x,z,.92,.39,4,.04);emit(9,tp.set(x,sand.surface(x,z)+.4,z),V(rnd(9,18),rnd(.5,3),rnd(3,8)),2.2,.5,3)}}}
function impact(p,r,depth,grains){if(!sand.active||p.y>sand.surface(p.x,p.z)+depth*3+4)return;
  if(!sand.crater(p.x,p.z,r,depth))return;const y=sand.surface(p.x,p.z)+1;
  for(let i=0;i<grains;i++)emit(9,tp.set(p.x+rnd(-r,r)*.5,y,p.z+rnd(-r,r)*.5),V(rnd(-r,r)*2.2,rnd(r,r*5),rnd(-r,r)*2.2),rnd(1,2.8),1,rnd(3,4+r*.8))}
/* shot-down aircraft fall burning and dig a crater where they hit */
function updateWrecks(dt){boomStep(dt);for(let i=wrecks.length-1;i>=0;i--){const w=wrecks[i];w.v.y-=26*dt;w.p.addScaledVector(w.v,dt);w.life-=dt;
  emit(3,w.p,rv(4),.35,3,8);if(Math.random()<dt*40)emit(2,w.p,rv(5),2.5,3,16);
  const floor=sand.contains(w.p.x,w.p.z)?sand.surface(w.p.x,w.p.z):groundAt(w.p.x,w.p.z);
  if(w.p.y<=floor+1||w.life<=0){if(w.life>0){w.p.y=floor+1;explode(w.p,.9);impact(w.p,14,4.5,90)}wrecks.splice(i,1)}}}

/* ── combat ── */
/* fireball pictures first, then secondary bursts a moment later, burning pieces that trail smoke, a flash of light and a shock ring */
const boomLight=new THREE.PointLight(0xffa04a,0,1600,1.4);scene.add(boomLight);
const later=[],chunks=[];
function boomStep(dt){boomLight.intensity*=Math.exp(-dt*5.5);
  for(let i=later.length-1;i>=0;i--)if((later[i].t-=dt)<=0){later[i].f();later.splice(i,1)}
  for(let i=chunks.length-1;i>=0;i--){const c=chunks[i];c.v.y-=30*dt;c.v.multiplyScalar(1-dt*.35);c.p.addScaledVector(c.v,dt);c.life-=dt;
    if(Math.random()<dt*32){emit(3,c.p,rv(2),.3,1.2*c.s,2.6*c.s);emit(2,c.p,rv(3),rnd(1.2,2.4),1.4*c.s,5.5*c.s)}
    if(c.life<=0||c.p.y<groundAt(c.p.x,c.p.z))chunks.splice(i,1)}}
function explode(p,big=1){
  const at=p.clone(),near=at.y-groundAt(at.x,at.z)<16,R=30*Math.pow(big,.75),T=2.1+big*.9;
  emit(5,at,V(),.16,R*.9,R*1.7);emit(10+(Math.random()<.3?1:0),at,near?V(0,9,0):rv(5),T,R*1.05,R*1.3);emit(13,at,V(),.55,4,R*2.6);
  const n=big<.5?1:big<1?2:Math.min(6,2+big*1.6|0);
  for(let i=0;i<n;i++)later.push({t:.05+i*.1+Math.random()*.09,f:()=>{const o=at.clone().add(rv(R*.42));if(near)o.y=Math.max(o.y,at.y+R*.2);emit(11+(Math.random()*2|0),o,near?V(rnd(-6,6),12,rnd(-6,6)):rv(14),T*rnd(.7,1.05),R*rnd(.45,.6),R*rnd(.7,.95))}});
  if(big>=.8)for(let i=0;i<Math.min(12,4+big*4);i++)chunks.length<40&&chunks.push({p:at.clone(),v:rv(75).add(V(0,near?45:18,0)),life:rnd(1.2,3),s:rnd(.6,1.3)});
  for(let i=0;i<90*big;i++)emit(4,at,rv(150),rnd(.8,2.2),.5,.15);
  if(near)for(let i=0;i<26*big;i++){const a=Math.random()*6.28,v=rnd(18,50)*big;emit(groundAt(at.x,at.z)<1?6:9,tp.copy(at),V(Math.cos(a)*v,rnd(5,28),Math.sin(a)*v),rnd(1.4,3),3,rnd(9,18)*big)}
  boomLight.position.copy(at);boomLight.intensity=Math.max(boomLight.intensity,60000*big);
  shake=Math.max(shake,clamp(big*.8*(1-at.distanceTo(camera.position)/900),0,.9));
  sfx.boom(clamp(1.3-at.distanceTo(player.obj.position)/2500,.08,1));
  impact(p,7+big*5,1.8+big*1.4,40*big)}
function reward(n){S.tokens+=n;earned+=n;sortie.coins+=n;save()}
function finish(win,why){if(state!=='play')return;state='over';const M=mission();
  if(win&&M.bonus){reward(M.bonus);gainXP(60)}if(score>S.best)S.best=score;save();
  sfx.quiet();radioReset();if(win&&S.mission==='escort')sfx.speak('safe');if(win&&flying())sfx.speak('convoyok');const show=(...a)=>{const go=()=>overlay(...a);sfx.sting(win?'win':'lose');if(!win||!cineOK()||player.phase!=='air')return go();const P=player.obj,h=Math.atan2(player.vel.x,player.vel.z),L=[];
    if(killAt)L.push(killShot(killAt));L.push({d:4,fov:40,dof:.8,cam:orbit(()=>P.position,24,17,3.5,h+2.6,h+.7)});cine=null;titleCard('نجحت المهمة',M.name);playCine(L,{slow:.3,skip:true,end:go})};killAt=null;
  show(win?'نجحت المهمة':'فشلت المهمة',(why||M.name)+(!aa()&&S.mission==='rings'?` · الوقت ${time.toFixed(1)} ث`:'')+` · ربحت ${earned} توكن · رتبتك ${RANKS[myRank()][0]}`,
    [['العب كمان',()=>startMission(),true],['للحظيرة',toHangar]],statsHTML(aa()?kills:sortie.kills,earned,time))}
function damage(d){if(state!=='play')return;if(!turret)d*=craft().armor;player.hp-=d;hurt=Math.min(1,hurt+d/30);shake=Math.min(1,shake+d/25);
  if(player.hp<=0){player.hp=0;state='dead';deadT=2.2;explode(player.obj.position,1.6);player.obj.visible=false;sfx.sting('lose');if(online)netDied();if(cineOK()){const p=player.obj.position.clone();cine=null;playCine([{d:3.2,fov:46,dof:0,cam:orbit(()=>p,48,95,20,1,2)}],{slow:.55})}if(score>S.best){S.best=score;save()}}}
function kill(e,byMe=true,gun=false){if(online){aiDown(e,byMe?online.me:'',gun);return}if(!enemies.includes(e))return;const p=e.obj.position;explode(p,e.type==='bomber'?3:e.type==='sam'?2:1.2);scene.remove(e.obj);enemies.splice(enemies.indexOf(e),1);
  if(e.type!=='sam')wrecks.push({p:p.clone(),v:e.vel.clone().multiplyScalar(.65),life:14});
  const t=e.type==='bomber'?2:1,coin=gun?5:t;if(byMe){sortie.kills++;radio(Math.random()<.5?'splash':'bravo',15);reward(coin);score+=100*t;say(gun?`أسقطته بالمدفع! +${coin} توكن`:`أسقطته! +${coin} توكن`,1.8);sfx.beep(1800,.12,.07);gainXP(t*10)}else say('طيارة الدعم أسقطت واحد',1.4);kills++;
  if(byMe&&cineOK()&&state==='play'&&e.type!=='sam'){killAt=p.clone();const P=player.obj.position;sfx.sting('kill');
    if(!cine&&killCd<=0&&!mano&&P.y-groundAt(P.x,P.z)>140&&!missiles.some(m=>!m.friendly&&m.target===player)&&p.distanceTo(P)<4000){killCd=16;playCine([killShot(p)],{slow:.2})}}
  if(aa()){}else if(e.type==='fighter'&&S.mission!=='escort'){respawns.push(time+rnd(5,8));if(S.mission==='ace')progress++}else if((e.type==='sam'&&S.mission==='strike')||(e.type==='bomber'&&S.mission==='intercept')||(e.type==='heli'&&S.mission==='convoy'))progress++;
  if(lockTarget===e){lockTarget=null;lockT=0}
  if(!aa()){const g=MISSIONS[S.mission].goal;if(g&&progress>=g)finish(true)}}
function launch(from,dir,target,friendly,speed,ally){const obj=new THREE.Mesh(turret||friendly?missileGeo:heatGeo,roundMat);obj.scale.setScalar(1.35);obj.position.copy(from);scene.add(obj);
  missiles.push({obj,dir:dir.clone().normalize(),speed:speed??(friendly?330:250),target,friendly,ally,life:friendly?9:8});if(!ally)sfx.missile()}

const MOVES={roll:'لفّة',loop:'لوب',immel:'إيملمان',split:'سبليت إس',cobra:'كوبرا',low:'مرور واطي',bank:'ميلان حاد',slow:'سلو موشن'};
/* ── input ── */
const input={x:0,y:0,gun:false,mis:false,flare:false,boost:false},keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(state==='play'&&/Arrow|Space/.test(e.code))e.preventDefault();if(e.code==='KeyP'||e.code==='Escape')pause();if(e.code==='KeyC'&&!e.repeat)toggleView();if(e.code==='KeyG'&&!e.repeat)toggleGear();const mv={Digit1:'roll',Digit2:'loop',Digit3:'immel',Digit4:'split',Digit5:'cobra',Digit6:'low',Digit7:'bank',Digit8:'slow'}[e.code];if(mv&&!e.repeat)startMove(mv)});
addEventListener('keyup',e=>keys[e.code]=false);
let stickId=null,sx0=0,sy0=0;const pad=$('pad'),knob=$('knob'),stickEl=$('stick');
pad.addEventListener('pointerdown',e=>{const t=e.target.closest('button'),id=t?.id;
  if(id==='bPause'){pause();return}
  if(id==='bCam'){toggleView();return}
  if(id==='bGear'){toggleGear();return}
  if(id==='bMove'){$('moves').hidden=!$('moves').hidden;return}
  if(t?.dataset.move){startMove(t.dataset.move);$('moves').hidden=true;return}
  const m={bGun:'gun',bMis:'mis',bBoost:'boost',bFlare:'flare'}[id];
  if(m==='gun'&&(turret?.car||flying())&&aimDrag.id===null){aimDrag.id=e.pointerId;aimDrag.px=e.clientX;aimDrag.py=e.clientY}
  if(m){t.setPointerCapture(e.pointerId);input[m]=true;t.classList.add('on');
    const up=()=>{input[m]=false;t.classList.remove('on');t.removeEventListener('pointerup',up);t.removeEventListener('pointercancel',up)};t.addEventListener('pointerup',up);t.addEventListener('pointercancel',up);return}
  if(stickId===null&&e.clientX<innerWidth*(turret?.car||flying()?.45:.6)){stickId=e.pointerId;const r=stickEl.getBoundingClientRect();sx0=r.left+r.width/2;sy0=r.top+r.height/2;
    if(Math.hypot(e.clientX-sx0,e.clientY-sy0)>80){sx0=e.clientX;sy0=e.clientY}pad.setPointerCapture(e.pointerId);moveStick(e)}
  else if((turret?.car||flying())&&aimDrag.id===null){aimDrag.id=e.pointerId;aimDrag.px=e.clientX;aimDrag.py=e.clientY;pad.setPointerCapture(e.pointerId)}
  else if(look.id===null&&e.clientX>=innerWidth*.6){look.id=e.pointerId;look.px=e.clientX;look.py=e.clientY;pad.setPointerCapture(e.pointerId)}});
pad.addEventListener('pointermove',e=>{if(e.pointerId!==look.id)return;look.x=clamp(look.x-(e.clientX-look.px)*.009,-3.1,3.1);look.y=clamp(look.y-(e.clientY-look.py)*.006,-1.1,1.1);look.px=e.clientX;look.py=e.clientY});
for(const n of['pointerup','pointercancel'])pad.addEventListener(n,e=>{if(e.pointerId===look.id)look.id=null;if(e.pointerId===aimDrag.id)aimDrag.id=null});
/* vehicles: the stick drives, dragging elsewhere (or from the gun button) turns the gun */
const aimDrag={id:null,px:0,py:0};pad.addEventListener('pointermove',e=>{if(e.pointerId!==aimDrag.id||!(turret?.car||flying())||state!=='play')return;const k=.0052*(lockTarget?.75:1);aimYaw-=(e.clientX-aimDrag.px)*k;aimPitch=clamp(aimPitch-(e.clientY-aimDrag.py)*k*.8,flying()?-1.1:-.06,flying()?.75:1.45);aimDrag.px=e.clientX;aimDrag.py=e.clientY;car.aimT=0});
for(const[k,n]of Object.entries(MOVES)){const b=document.createElement('button');b.dataset.move=k;b.textContent=n;$('moves').append(b)}
function moveStick(e){if(e.pointerId!==stickId)return;let dx=(e.clientX-sx0)/58,dy=(e.clientY-sy0)/58;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}input.x=dx;input.y=dy;knob.style.transform=`translate(${dx*40}px,${dy*40}px)`}
function endStick(e){if(e.pointerId===stickId){stickId=null;input.x=input.y=0;knob.style.transform=''}}
pad.addEventListener('pointermove',moveStick);pad.addEventListener('pointerup',endStick);pad.addEventListener('pointercancel',endStick);
addEventListener('contextmenu',e=>e.preventDefault());
const thrEl=$('thr');let thrId=null;
function setThrottle(v){player.thr=clamp(v,0,1.1);const n=Math.round(Math.min(1,player.thr)*100);thrEl.style.setProperty('--v',(player.thr/1.1*100)+'%');thrEl.classList.toggle('ab',player.thr>1.001);thrEl.dataset.t=flying()?Math.round(14+player.thr/1.1*290)+'m':player.thr>1.001?'AB':n+'%'}
function moveThrottle(e){if(e.pointerId!==thrId)return;const r=thrEl.getBoundingClientRect();let v=clamp((r.bottom-e.clientY)/r.height,0,1)*1.1;if(v>1&&v<1.04)v=1;setThrottle(v)}
thrEl.addEventListener('pointerdown',e=>{e.stopPropagation();thrId=e.pointerId;thrEl.setPointerCapture(e.pointerId);moveThrottle(e)});
thrEl.addEventListener('pointermove',moveThrottle);
for(const n of['pointerup','pointercancel'])thrEl.addEventListener(n,e=>{if(e.pointerId===thrId)thrId=null});
function waterFx(dt){
  const o=player.obj,p=o.position,over=!turret&&state==='play'&&player.phase==='air'&&p.y<60&&player.speed>40&&height(p.x,p.z)<-.5&&groundAt(p.x,p.z)===0;
  const k=over?clamp(1-(p.y-6)/54,0,1):0;seaU.wakeK.value=lerp(seaU.wakeK.value,k,1-Math.exp(-dt*(k>seaU.wakeK.value?8:1.2)));
  if(!over||k<=0)return;const f=fwd(o).setY(0).normalize();seaU.wake.value.set(p.x,p.z,f.x,f.z);
  /* two sheets of spray thrown up beside and behind the plane, fast enough forward to stay in view */
  const n=Math.ceil(k*30);for(let i=0;i<n;i++){const side=i%2?1:-1,back=rnd(-3,5)+rnd(0,player.speed*dt),off=side*rnd(1.5,7);
    tp.set(p.x-f.x*back-f.z*off,.5,p.z-f.z*back+f.x*off);const fw=player.speed*rnd(.55,.92),out=side*rnd(5,24);
    emit(6,tp,V(f.x*fw-f.z*out,rnd(8,34)*k,f.z*fw+f.x*out),rnd(.35,1),1,rnd(3,8))}
  shake=Math.max(shake,k*.12)}
const VIEWS={chase:'خلفي',close:'قريب',cockpit:'داخلي',wing:'الجناح',nose:'أمامي',flyby:'عابر',target:'الهدف'};
if(!VIEWS[S.view])S.view='chase';
function toggleView(){if(state!=='play')return;const l=turret||flying()?['chase','cockpit']:Object.keys(VIEWS);S.view=l[(l.indexOf(S.view)+1)%l.length];flyAt=null;look.x=look.y=0;save();havePrev=false}
/* free look: drag on the empty side of the screen */
const look={id:null,x:0,y:0,px:0,py:0};let flyAt=null,fovNow=0;
function setFov(want,dtk=1){const base=W<H?80:64;fovNow=fovNow?lerp(fovNow,want,dtk):want;if(Math.abs(camera.fov-fovNow)>.02){camera.fov=fovNow;camera.updateProjectionMatrix()}return base}
function clearInput(){input.x=input.y=0;input.gun=input.mis=input.flare=input.boost=false;for(const k in keys)keys[k]=false;stickId=null;knob.style.transform=''}

/* ── playing together ──
   Each pilot flies his own aircraft and is the only judge of his own damage. What the others need is kept in one presence object:
   p place, attitude and speed · c aircraft and colours · s 0 down, 1 flying, 2 just arrived (cannot be hit), z away · H damage done so far to each other pilot ·
   M missiles in the air · F flares used · d [times shot down, by whom] · k kills · r round · j arrival time.
   In co-op the earliest arrival also flies the computer's aircraft (E), takes the damage others report on them (A) and names who got each (X). */
let netBusy=false,netNote='';const AIK=Object.keys(PLANES),r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000,clock=()=>performance.now()/1000,isKey=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v);
const nick=()=>cleanName(S.nick)||(S.nick='صقر '+(10+Math.random()*89|0));
function netStart(info){online={id:info.id,mode:MODES[info.mode]?info.mode:'ffa',me:'',team:0,teamT:1.2,round:1,kills:0,deaths:0,D:[0,''],F:0,H:{},A:{},X:[],gotX:new Set(),R:new Map(),P:new Map(),feed:[],last:null,send:0,shield:4,j:Date.now(),host:false,aiN:0,aiT:3,regen:0,mid:0};
  clearInput();csReady(nick());$('hangar').hidden=true;$('pad').hidden=false;$('over').hidden=true;clearWorld();score=kills=progress=earned=time=0;newSortie();netSpawn();frameCamera();say(MODES[online.mode].desc,5)}
async function netJoin(info){if(netBusy||online||net.state!=='on')return;sfx.init();netBusy=true;netNote='';renderMenu();
  try{await enter({id:info.id,mode:info.mode,map:info.map,who:nick()},()=>{if(online){netNote='انقطع الاتصال بالغرفة';toHangar()}});
    if(!PLANES[S.plane]||!has(S.plane))S.plane='falcon';previewAA=previewHeli=null;
    if(S.map!==info.map){S.map=info.map;setMap(S.map);applyTime()}if(S.mission==='convoy'&&S.map!=='city')S.mission='free';if(!map.bases.some(b=>b.id===S.base))S.base='a';save();netBusy=false;netStart(info)}
  catch(e){netBusy=false;netNote='ما قدرنا ندخل الغرفة، جرّب كمان مرة';renderMenu()}}
const netCreate=()=>netJoin({id:newId(),mode:S.netMode,map:S.map});
/* one press and you are playing: a friend's room if his link brought you, else the busiest open room, else a new one with computer aircraft to fight until somebody comes */
let invite=SITE?readInvite(MAPS):null;
const netQuick=()=>{const r=invite||quick(MAPS);invite=null;netJoin(r||{id:newId(),mode:'coop',map:S.map})};
async function sendLink(){const url=inviteLink(),title=tr('صقور الحرب');try{if(navigator.share){await navigator.share({title,text:tr('تعال العب معي'),url});return}}catch(e){if(e?.name==='AbortError')return}try{await navigator.clipboard.writeText(url);netNote='';say('انتسخ الرابط، ابعثه لصحابك',3);const b=$('inv');if(b)b.textContent='انتسخ الرابط ✓'}catch(e){prompt(tr('انسخ الرابط'),url)}}
function netEnd(){const O=online;online=null;for(const e of O.R.values())scene.remove(e.obj);for(const e of O.P.values())scene.remove(e.obj);enemies=enemies.filter(e=>!e.net);allies=allies.filter(e=>!e.net);leave()}
function netPause(){if(state!=='play'&&state!=='dead')return;state='paused';sfx.suspend();netSend(true);const back=()=>{sfx.init();if(online)netSpawn()},menu=()=>online&&overlay('إيقاف مؤقت','الباقي لسا بيلعبوا، وطيارتك بتختفي لحد ما ترجع',[['ارجع للمعركة',back,true],...(SITE?[['ابعث رابط الغرفة لصحابك',()=>{menu();sendLink()}]]:[]),['اطلع من الغرفة',()=>{sfx.init();toHangar()}]]);menu()}
/* start in the air on a wide ring round the middle of the map, as far as possible from the others */
function netSpawn(){const O=online;stopCine(false);timeK=1;mano=null;manCd=0;hurt=0;lockTarget=null;lockT=0;missiles=missiles.filter(m=>m.ghost||m.vic||(scene.remove(m.obj),false));bullets=[];flares=[];
  if(O.mode==='team'&&O.teamT<=0){const n=[0,0];for(const e of O.R.values())n[e.team]++;if(n[O.team]>n[1-O.team])O.team=1-O.team}
  makePlayer(S.plane);const c=map.city?V(3060,0,-2100):V(map.bases[0].x,0,map.bases[0].z-600),foes=[...O.R.values()].filter(e=>e.up&&e.foe);let best=0,bs=-1;
  for(let i=0;i<10;i++){const a=O.mode==='team'?O.team*Math.PI+rnd(-.6,.6):O.mode==='coop'?rnd(-.4,.4):rnd(6.28),x=c.x+Math.sin(a)*2700,z=c.z+Math.cos(a)*2700,d=foes.reduce((m,e)=>Math.min(m,Math.hypot(e.obj.position.x-x,e.obj.position.z-z)),1e5)+rnd(200);if(d>bs){bs=d;best=a}}
  const o=player.obj,p=o.position.set(c.x+Math.sin(best)*2700,0,c.z+Math.cos(best)*2700);let top=0;for(let i=0;i<=8;i++)top=Math.max(top,groundAt(p.x+(c.x-p.x)*i/16,p.z+(c.z-p.z)*i/16));p.y=Math.max(top+420,760)+rnd(160);
  o.quaternion.setFromAxisAngle(Y,Math.atan2(p.x-c.x,p.z-c.z));player.phase='air';player.gearDown=false;o.userData.gear.scale.y=0;o.userData.gear.visible=false;o.userData.flames.forEach(f=>f.visible=true);setThrottle(.85);player.speed=230;player.vel.copy(fwd(o)).multiplyScalar(230);player.boost=1;player.roll=player.pitch=player.p=player.q=0;airTime=0;cleared=asked=true;radioSaid.airborne=0;
  O.shield=Math.max(O.shield,3);O.last=null;state='play';havePrev=false}
const netFeed=t=>{online.feed.push({t,at:time});if(online.feed.length>4)online.feed.shift()};
const nameOf=id=>id===online.me?nick():online.R.get(id)?.name||'';
function credit(n,coins,xp){online.kills++;kills++;sortie.kills++;score+=100;reward(coins);say(`أسقطت ${n}! +${coins} توكن`,2);sfx.beep(1800,.12,.07);gainXP(xp);call(Math.random()<.5?'splash':'bravo',12)}
function netDied(){const O=online,by=O.last&&time-O.last.t<12?O.last.by:'';O.deaths++;O.D=[O.deaths,by];O.last=null;deadT=3.2;netFeed(by?`${by==='ai'?'طيارة كمبيوتر':nameOf(by)} أسقط ${nick()}`:`${nick()} تحطّم`);say(by&&by!=='ai'?`${nameOf(by)} أسقطك`:'طيارتك سقطت',3);netSend()}
/* damage to somebody else's aircraft is only reported; his page, or the host's for computer aircraft, takes it off */
function strike(e,n,gun){const O=online;if(!O)return;if(e.puppet){O.A[e.nid]=r1((O.A[e.nid]||0)+n);return}if(e.shield||!e.up)return;O.H[e.peer]=r1((O.H[e.peer]||0)+n*(gun?.55:.9))}
const flag=(b)=>b?1:0;
function netSend(away){const O=online,o=player.obj,p=o.position,q=o.quaternion,v=player.vel,up=state==='play'&&!away;O.send=.066;if(!net.room)return;
  const d={p:[r1(p.x),r1(p.y),r1(p.z),r3(q.x),r3(q.y),r3(q.z),r3(q.w),r1(v.x),r1(v.y),r1(v.z)],w:Math.round(performance.now()),c:[S.plane,S.liv],n:nick(),s:up?O.shield>0?2:1:0,z:flag(away),h:Math.round(clamp(player.hp/maxHp(),0,1)*100),
    f:flag(up&&(input.gun||keys.Space))+2*flag(up&&(input.boost||player.thr>1.001)&&player.boost>.03),t:O.team,k:O.kills,d:O.D,r:O.round,j:O.j,H:O.H,F:O.F,
    M:missiles.filter(m=>!m.ghost&&(m.friendly||m.vic)).slice(-5).map(m=>{const a=m.obj.position;return[m.nid||(m.nid=++O.mid),r1(a.x),r1(a.y),r1(a.z),r3(m.dir.x),r3(m.dir.y),r3(m.dir.z),Math.round(m.speed),m.lost?'':(m.vic||m.target)?.peer||'']})};
  if(O.mode==='coop'){for(const k in O.A)if(O.gotX.has(k)||!O.P.has(k))delete O.A[k];d.A=O.A;d.X=O.X;d.E=O.host&&!away?enemies.filter(e=>e.nid&&!e.puppet).map(e=>{const a=e.obj.position,b=e.obj.quaternion;return[e.nid,e.kind,r1(a.x),r1(a.y),r1(a.z),r3(b.x),r3(b.y),r3(b.z),r3(b.w),r1(e.vel.x),r1(e.vel.y),r1(e.vel.z),Math.max(0,Math.round(e.hp)),flag(time-(e.fireT||-9)<.25)]}):null}
  net.room.presence(d).catch(()=>{})}
/* dead reckoning: carry on along the last known course, then ease onto the newest report */
const course=()=>({P:V(),V:V(),Q:new THREE.Quaternion(),at:0,off:1e9,fresh:true});
function report(C,a,i,w){const n=a.slice(i,i+10);if(n.length<10||n.some(v=>typeof v!=='number'||!isFinite(v)||Math.abs(v)>9e4))return false;C.P.set(n[0],n[1],n[2]);C.Q.set(n[3],n[4],n[5],n[6]);if(C.Q.lengthSq()<.5)return false;C.Q.normalize();C.V.set(clamp(n[7],-900,900),clamp(n[8],-900,900),clamp(n[9],-900,900));const t=clock();C.off=Math.min(C.off+.002,t-w);C.at=w+C.off;return true}
function sail(C,o,vel,dt){const age=clamp(clock()-C.at,0,.7);tv.copy(C.P).addScaledVector(C.V,age);if(C.fresh||tv.distanceToSquared(o.position)>9e4){o.position.copy(tv);o.quaternion.copy(C.Q);C.fresh=false}else{o.position.addScaledVector(C.V,dt).lerp(tv,1-Math.exp(-dt*9));o.quaternion.slerp(C.Q,1-Math.exp(-dt*11))}vel.copy(C.V)}
function tracers(o,vel,e,dt,mine){e.tr=(e.tr||0)-dt;if(e.tr>0)return;e.tr=.09;for(const s of[-5.6,5.6]){const p=V(s,-.7,-2).applyQuaternion(o.quaternion).add(o.position),v=fwd(o).add(rv(.004)).normalize().multiplyScalar(1000).add(vel);bullets.push({p,v,life:1.3,mine,fx:true});emit(mine?7:8,p,v,1.3,.5,.5)}const d=o.position.distanceTo(player.obj.position);if(d<1800&&now-enemyShot>.2){enemyShot=now;sfx.enemyGun(clamp(.6-d/2500,.04,.5))}}
function netPilot(peer,q){const O=online;let e=O.R.get(peer);const c=Array.isArray(q.c)?q.c:[],kind=Object.hasOwn(PLANES,c[0])?c[0]:'falcon',liv=Object.hasOwn(LIVERIES,c[1])?c[1]:'jo',first=!e;
  if(!e){e={net:true,peer,obj:null,type:'fighter',r:13,hp:999,vel:V(),C:course(),up:false,h:1,name:'',kills:0,deaths:0,team:0,round:1,hs:num(q.H?.[O.me],0,1e7),dn:num(q.d?.[0],0,1e6),fl:num(q.F,0,1e6),hx:{},M:[]};O.R.set(peer,e);netFeed(`${cleanName(q.n)||'لاعب'} دخل الغرفة`)}
  if(e.kind!==kind||e.liv!==liv){if(e.obj)scene.remove(e.obj);e.kind=kind;e.liv=liv;e.obj=buildJet(kind,liv);e.obj.userData.gear.visible=false;e.obj.visible=false;scene.add(e.obj);e.C.fresh=true}
  if(!report(e.C,q.p,0,num(q.w,0,1e12)/1000))return;
  {const n=cleanName(q.n)||'لاعب';if(n!==e.name){e.name=n;csReady(n)}}e.kills=num(q.k,0,9999)|0;e.team=q.t===1?1:0;e.round=num(q.r,1,9999,1)|0;e.h=num(q.h,0,100)/100;e.shield=q.s===2;e.away=!!q.z;e.j=num(q.j,0,1e15);e.f=num(q.f,0,3)|0;e.M=Array.isArray(q.M)?q.M.slice(0,5):[];e.E=Array.isArray(q.E)?q.E.slice(0,8):null;
  const up=q.s===1||q.s===2;if(e.up&&!up){if(!e.away){explode(e.obj.position,1.4);wrecks.push({p:e.obj.position.clone(),v:e.vel.clone().multiplyScalar(.65),life:14})}}if(up&&!e.up)e.C.fresh=true;e.up=up;
  /* what he has done to me */
  const h=num(q.H?.[O.me],0,1e7),hurt_=clamp(h-e.hs,0,160);e.hs=h;if(hurt_>0&&state==='play'&&O.shield<=0){O.last={by:O.mode==='coop'?'ai':peer,t:time};damage(hurt_)}
  const dn=num(q.d?.[0],0,1e6),by=isKey(q.d?.[1])?q.d[1]:'';e.deaths=dn;if(dn>e.dn&&!first){if(!e.foe)call('down',10,false,e);if(by===O.me){netFeed(`${nick()} أسقط ${e.name}`);if(O.mode!=='coop')credit(e.name,3,15)}else netFeed(by&&nameOf(by)?`${nameOf(by)} أسقط ${e.name}`:`${e.name} تحطّم`)}e.dn=dn;
  const fl=num(q.F,0,1e6);if(fl>e.fl){for(let i=0;i<8;i++)emit(5,e.obj.position,V(rnd(-45,45),rnd(-35,5),rnd(20,70)).applyQuaternion(e.obj.quaternion).addScaledVector(e.vel,.5),2.5,3.5,1);for(const m of missiles)if((m.target===e||m.vic===e)&&!m.lost&&m.obj.position.distanceTo(e.obj.position)<1700&&Math.random()<.85){m.lost=true;m.bait=e.obj.position.clone().add(rv(160)).add(V(0,-140,0))}}e.fl=fl;
  if(O.mode==='coop'){if(O.host&&q.A&&typeof q.A==='object')for(const a of enemies.slice())if(a.nid&&!a.puppet){const v=num(q.A[a.nid],0,1e6),was=e.hx[a.nid]||0;if(v>was){e.hx[a.nid]=v;a.hp-=Math.min(v-was,90);if(a.hp<=0)aiDown(a,peer)}}
    if(Array.isArray(q.X))for(const x of q.X.slice(-10)){if(!Array.isArray(x)||!isKey(x[0])||O.gotX.has(x[0]))continue;O.gotX.add(x[0]);const a=O.P.get(x[0]);if(a){explode(a.obj.position,1.2);wrecks.push({p:a.obj.position.clone(),v:a.vel.clone().multiplyScalar(.65),life:14});dropPuppet(a)}if(!first&&x[1]===O.me)credit('طيارة',1,10)}}}
const dropPuppet=a=>{scene.remove(a.obj);online.P.delete(a.nid);const i=enemies.indexOf(a);if(i>=0)enemies.splice(i,1)};
function aiDown(e,by,gun){const O=online,i=enemies.indexOf(e);if(i<0||e.puppet||e.net)return;explode(e.obj.position,1.2);scene.remove(e.obj);enemies.splice(i,1);wrecks.push({p:e.obj.position.clone(),v:e.vel.clone().multiplyScalar(.65),life:14});O.X.push([e.nid,by]);if(O.X.length>10)O.X.shift();O.gotX.add(e.nid);if(by===O.me)credit('طيارة',gun?5:1,10)}
/* the computer's pilots go for whoever is nearest */
function aiTarget(e){if(!(e.tt>time)){e.tt=time+4;let bd=state==='play'?e.obj.position.distanceTo(player.obj.position):1e9;e.tg=null;for(const a of online.R.values())if(a.up&&!a.shield){const d=a.obj.position.distanceTo(e.obj.position);if(d<bd){bd=d;e.tg=a}}}return e.tg&&e.tg.up?e.tg:null}
function aiWing(dt){const O=online,all=[...O.R.values()].filter(e=>!e.away),host=state!=='paused'&&!all.some(e=>e.j<O.j||e.j===O.j&&e.peer<O.me);
  if(host&&!O.host)for(const a of[...O.P.values()]){O.P.delete(a.nid);Object.assign(a,{puppet:false,speed:185,mode:'turn',t:rnd(2,5),gun:1,mis:rnd(7,13),off:rv(60)})}
  if(!host&&O.host)for(const a of enemies.filter(e=>e.nid&&!e.puppet)){scene.remove(a.obj);enemies.splice(enemies.indexOf(a),1)}O.host=host;
  if(host){O.aiT-=dt;const n=enemies.filter(e=>e.nid).length,want=Math.min(6,2+all.length);if(O.aiT<=0&&n<want&&O.teamT<=0){O.aiT=n?2.2:.6;const kind=(Math.random()*Math.min(AIK.length,5+O.kills/2))|0,seats=[...O.R.values()].filter(e=>e.up),P=(seats.length&&Math.random()<.5?seats[Math.random()*seats.length|0].obj:player.obj).position,a=rnd(6.28),d=rnd(1900,2900),p=V(P.x+Math.sin(a)*d,0,P.z+Math.cos(a)*d),obj=buildJet(AIK[kind],kind%2?'foeB':'foeA');p.y=clamp(P.y+rnd(-150,300),Math.max(groundAt(p.x,p.z),0)+320,2600);obj.userData.gear.visible=false;obj.position.copy(p);obj.lookAt(p.clone().multiplyScalar(2).sub(P));addEnemy({obj,kind,nid:O.me.slice(0,24)+'_'+(++O.aiN),speed:175+Math.min(O.kills*3,50)})}return}
  const h=all.filter(e=>e.E).sort((a,b)=>a.j-b.j||(a.peer<b.peer?-1:1))[0];if(!h)return;if(h.E!==h.oldE){h.oldE=h.E;const seen=new Set();
    for(const x of h.E){if(!Array.isArray(x)||!isKey(x[0])||O.gotX.has(x[0]))continue;const id=x[0];let a=O.P.get(id);if(!a){const k=num(x[1],0,AIK.length-1)|0,obj=buildJet(AIK[k],k%2?'foeB':'foeA');obj.userData.gear.visible=false;scene.add(obj);a={puppet:true,nid:id,kind:k,obj,type:'fighter',r:13,hp:30,vel:V(),C:course()};O.P.set(id,a);enemies.push(a)}
      if(report(a.C,x,2,h.C.at-h.C.off)){a.hp=Math.max(1,num(x[12],0,999,30));a.f=x[13]===1;seen.add(id)}}
    for(const a of[...O.P.values()])if(!seen.has(a.nid))dropPuppet(a)}
  for(const a of O.P.values()){sail(a.C,a.obj,a.vel,dt);if(a.obj.position.distanceTo(player.obj.position)<2500)trail(a.obj,dt,false);if(a.f)tracers(a.obj,a.vel,a,dt,false);if(a.hp<15&&Math.random()<dt*30)emit(2,a.obj.position,rv(4),2.2,2,11)}}
/* missiles fired on other pages: shown here so they can be seen, warned about and dodged */
function ghostStep(m,dt){m.life-=dt;const p=m.obj.position,a=p.clone();p.addScaledVector(m.dir,m.speed*dt).lerp(m.at.addScaledVector(m.dir,m.speed*dt),1-Math.exp(-dt*8));m.obj.quaternion.setFromUnitVectors(V(0,0,-1),m.dir);for(let k=0;k<4;k++)emit(1,tp.copy(a).lerp(p,k/4),rv(3),rnd(2,3),1,7);emit(0,tp.copy(p).addScaledVector(m.dir,-3.5),rv(5),.12,2,.8);
  if(m.life<=0){if(m.quiet>.0)explode(p,.45);scene.remove(m.obj);missiles.splice(missiles.indexOf(m),1)}}
function ghosts(e){for(const x of e.M){if(!Array.isArray(x)||x.slice(0,8).some(v=>typeof v!=='number'||!isFinite(v)||Math.abs(v)>9e4))continue;const key=e.peer+x[0],me=x[8]===online.me;let m=missiles.find(m=>m.ghost===key);const dir=V(x[4],x[5],x[6]);if(dir.lengthSq()<.5)continue;dir.normalize();
    if(!m){const obj=new THREE.Mesh(missileGeo,roundMat);obj.scale.setScalar(1.35);obj.position.set(x[1],x[2],x[3]);scene.add(obj);m={ghost:key,from:e.peer,obj,at:V(),dir,speed:0,life:0};missiles.push(m)}
    m.at.set(x[1],x[2],x[3]);m.dir.copy(dir);m.speed=clamp(x[7],0,700);m.friendly=!me;m.target=me?player:null;m.life=1.1;m.quiet=1}
  for(const m of missiles)if(m.ghost&&m.from===e.peer&&!e.M.some(x=>Array.isArray(x)&&e.peer+x[0]===m.ghost))m.life=0}
function netStep(dt){const O=online;if(!net.room)return;O.shield=Math.max(0,O.shield-dt);const peers=net.room.peers();if(!O.me){O.me=peers.find(p=>p.sameTab)?.peer||'';if(!O.me)return}
  const seen=new Set();for(const p of peers){if(p.sameTab||p.kind!=='viewer')continue;const q=p.presence;if(!q||!Array.isArray(q.p))continue;seen.add(p.peer);const e=O.R.get(p.peer);if(!e||e.src!==q){netPilot(p.peer,q);if(!online)return;const n=O.R.get(p.peer);if(n){n.src=q;ghosts(n)}}}
  for(const[id,e]of[...O.R])if(!seen.has(id)){scene.remove(e.obj);O.R.delete(id);for(const L of[enemies,allies]){const i=L.indexOf(e);if(i>=0)L.splice(i,1)}netFeed(`${e.name} طلع من الغرفة`)}
  const all=[...O.R.values()];
  if(O.teamT>0){O.teamT-=dt;if(O.teamT<=0){const n=[0,0];for(const e of all)if(e.j<O.j)n[e.team]++;const t=n[0]>n[1]?1:0;if(O.mode==='team'&&t!==O.team){O.team=t;netSpawn()}if(O.mode==='team')say(O.team?'انت بالفريق الأحمر':'انت بالفريق الأزرق',3)}}
  for(const e of all){sail(e.C,e.obj,e.vel,dt);e.foe=O.mode==='ffa'||O.mode==='team'&&e.team!==O.team;e.obj.visible=e.up;const L=e.foe?enemies:allies,N=e.foe?allies:enemies;let i=N.indexOf(e);if(i>=0)N.splice(i,1);i=L.indexOf(e);if(e.up&&i<0)L.push(e);else if(!e.up&&i>=0)L.splice(i,1);
    if(!e.up)continue;const near=e.obj.position.distanceTo(player.obj.position);e.obj.userData.flames?.forEach(f=>f.visible=true);if(near<3500)trail(e.obj,dt,!!(e.f&2));if(e.f&1)tracers(e.obj,e.vel,e,dt,!e.foe);if(e.h<.35&&Math.random()<dt*28)emit(2,e.obj.position,rv(4),2.2,2,11);
    if(state==='play'&&e.round>O.round){O.round=e.round;O.kills=O.deaths=0;O.D=[0,'']}}
  if(O.mode==='coop')aiWing(dt);
  if(state==='play'){O.regen+=dt;if(O.regen>8){O.regen=0;player.missiles=Math.min(maxMis(),player.missiles+1)}}
  /* the score: everybody adds it up from the same numbers */
  const same=all.filter(e=>e.round===O.round),goal=MODES[O.mode].goal;let won=null;
  if(O.mode==='ffa'){progress=O.kills;const b=same.reduce((m,e)=>e.kills>m.k?{k:e.kills,n:e.name}:m,{k:O.kills,n:''});if(b.k>=goal)won=[!b.n,b.n||nick()]}
  else if(O.mode==='team'){const n=[0,0];n[O.team]+=O.kills;for(const e of same)n[e.team]+=e.kills;O.sum=n;progress=n[O.team];if(Math.max(...n)>=goal){const w=n[1]>n[0]?1:0;won=[w===O.team,w?'الفريق الأحمر':'الفريق الأزرق']}}
  else{progress=O.kills+same.reduce((a,e)=>a+e.kills,0);if(progress>=goal)won=[true,'']}
  O.send-=dt;if(O.send<=0)netSend();
  if(won&&time<3){O.round++;return} // walked in on a round that is already over
  if(won&&state!=='over'&&state!=='paused')netOver(...won)}
function netOver(win,who){const O=online;state='over';sfx.quiet();radioReset();reward(win?10:2);gainXP(win?60:15);sfx.sting(win?'win':'lose');if(score>S.best)S.best=score;save();player.obj.visible=false;
  overlay(win?'فزت!':'خلصت الجولة',O.mode==='coop'?'خلّصتوا على كل الطيارات مع بعض':`الفائز: ${who}`,[['جولة جديدة',()=>{if(!online)return;const r=Math.max(online.round+1,...[...online.R.values()].map(e=>e.round));online.round=r;online.kills=online.deaths=0;online.D=[0,''];netSpawn()},true],['اطلع من الغرفة',toHangar]],statsHTML(O.kills,earned,sortie.t));netSend()}
function netHUD(txt){const O=online,rows=[{n:nick(),k:O.kills,d:O.deaths,t:O.team,me:1},...[...O.R.values()].map(e=>({n:e.name,k:e.round===O.round?e.kills:0,d:e.deaths,t:e.team}))].sort((a,b)=>b.k-a.k),x=W-16,c=r=>O.mode==='team'?r.t?'#ff9a8a':'#8fd0ff':r.me?'#ffc45e':'#fff';
  rows.slice(0,5).forEach((r,i)=>txt(`${r.k}   \u2068${r.n}\u2069`,x,116+i*15,r.me?13:12,c(r),'right'));
  O.feed.filter(f=>time-f.at<7).forEach((f,i)=>txt(f.t,16,156+i*15,11,'#e6fff2','left'));
  if(O.shield>0&&state==='play')txt(`محمي ${Math.ceil(O.shield)}`,W/2,H*.7,14,'#9dffd0');if(!O.R.size&&time>4&&state==='play')txt(SITE?'انت لحالك هسه. اضغط إيقاف وابعث الرابط لصحابك':'انت لحالك بالغرفة، ناديهم يدخلوا من تبويب أونلاين',W/2,H*.2,13,'#ffc45e');
  if(state==='dead')txt(`بترجع بعد ${Math.max(1,Math.ceil(deadT))}`,W/2,H/2,18,'#fff')}
const netGo=()=>{const go=$('go'),r=invite||quick(MAPS);go.textContent=netBusy?'عم ندخل…':net.state!=='on'?'عم نتصل…':invite?'ادخل غرفة صاحبك':'العب أونلاين هسه';go.disabled=net.state!=='on'||netBusy;$('sum').textContent=r?`${MODES[r.mode].name} · ${MAPS[r.map].name}`:`${map.name} · ${PLANES[S.plane].name}`};
/* the lobby tab */
function netMenu(box,chips){const h=(t)=>el('h3','',t),st=el('p','help');st.style.marginTop='2px';st.id='netSt';box.append(st);if(SITE&&!standalone())box.append(installBtn());
  const f=el('input');f.id='nick';f.maxLength=14;f.value=nick();f.autocomplete='off';f.enterKeyHint='done';f.setAttribute('aria-label',tr('اسمك باللعبة'));f.dataset.keep='';f.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')f.blur()};f.onkeyup=e=>e.stopPropagation();f.onchange=()=>{S.nick=cleanName(f.value);f.value=nick();save()};box.append(h('اسمك باللعبة'),f);
  box.append(h('الغرف المفتوحة'));const L=el('div');L.id='rooms';box.append(L);
  box.append(h('اعمل غرفة'));for(const[k,m]of Object.entries(MODES)){const c=card(m.name,m.desc,S.netMode===k,()=>{S.netMode=k;save();renderMenu()});shot(c,m.img);box.append(c)}
  const mk=el('button','chip','اعمل غرفة جديدة');mk.onclick=()=>{sfx.init();netCreate()};box.append(mk,el('p','help','الخريطة والطيارة بتختارهم من تبويب الخرائط وتبويب الطيارات.'));
  if(SITE){const v=el('button','chip','ابعث الرابط لصحابك');v.id='inv';v.onclick=sendLink;box.append(v,el('p','help','أي حدا بيفتح الرابط بيلعب دغري، بدون تسجيل دخول.'));netList();return}
  const inv=document.createElement('claude-share'),b=el('button','chip','ادعُ صحابك');inv.append(b);box.append(inv);
  box.append(el('p','help','ابعث لصاحبك دعوة بإيميله من زر المشاركة، وبتلاقوا بعض هون.'));netList()}
function netList(){const st=$('netSt'),L=$('rooms');if(!st||!L)return;st.textContent=netNote||{load:'عم نتصل…',wait:'عم نتصل…',on:`متصل · ${here()} باللعبة هسه`,none:''}[net.state];st.style.color=netNote||net.state==='none'?'#ffb3a8':net.state==='on'?'#9dffd0':'';
  L.innerHTML='';const R=net.state==='on'?rooms(MAPS):[];if(!R.length)L.append(el('p','help',net.state==='on'?'ما في غرف مفتوحة، اعمل وحدة انت.':'—'));
  for(const r of R){const c=card(MODES[r.mode].name+' · '+MAPS[r.map].name,'',false,()=>netJoin(r)),s=c.querySelector('small'),w=el('span');w.dataset.keep='';w.textContent=r.who;s.append(w,document.createTextNode(` · ${r.n===1?'لاعب واحد':r.n+' لاعبين'} · اضغط للدخول`));shot(c,r.map==='deadsea'?'p_deadsea':r.map==='snow'?'p_snow':'m_'+r.map);L.append(c)}}
/* where this view cannot connect, there is no online tab at all: a tab that can only say no is just a nuisance */
const netTab=()=>{const off=net.state==='none',b=document.querySelector('#tabs [data-tab="net"]');if(b)b.hidden=off;if(off&&tab==='net'&&state==='hangar')__game.tab('mission')};
let netSig='';connect(()=>{netTab();if(state==='hangar'&&tab==='net'){const sig=net.state+here()+JSON.stringify(rooms(MAPS));if(sig===netSig&&$('rooms')?.childNodes.length)return;netSig=sig;netList();netGo()}});

/* the back button of the Android app: closes what is open, pauses a flight, and only leaves from the hangar */
let backTo=0;
function appBack(){if(!$('over').hidden){$('oBtns').querySelectorAll('button')[backTo]?.click();return 1}if(state!=='hangar'){pause();return 1}return 0}
if(APP)globalThis.falconBack=appBack;
/* ── as an app on the phone ── Android offers its own install sheet; on an iPhone the way is Share → Add to Home Screen.
   An iPhone gives the installed app a storage of its own, so the account code is copied first and the app asks for it when it opens. */
const standalone=()=>!!APP||navigator.standalone===true||matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;let installAsk=null;
async function installApp(){if(installAsk){const e=installAsk;installAsk=null;e.prompt();try{await e.userChoice}catch(x){}if(state==='hangar')renderMenu();return}
  let copied=false;try{await navigator.clipboard.writeText(showCode());copied=true}catch(e){}
  overlay('نزّلها تطبيق','',[['فهمت',()=>{},true]]);const b=$('oMsg');b.textContent='';const ol=el('ol','steps');
  for(const t of isIOS?['اكبس زر المشاركة تبع المتصفح (مربع فيه سهم لفوق). إذا ما شفته، اكبس النقاط الثلاث أول','اختار «إضافة إلى الشاشة الرئيسية»، وبعدها «إضافة»',copied?'افتح اللعبة من الأيقونة، واكبس «رجّع حسابي». كود حسابك نسخناه إلك':'افتح اللعبة من الأيقونة، واكتب كود حسابك من الإعدادات']:['افتح قائمة المتصفح (النقاط الثلاث)','اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»'])ol.append(el('li','',t));b.append(ol)}
const installBtn=()=>{const b=el('button','chip app','📲 نزّلها تطبيق');b.onclick=installApp;return b};
/* first opening of the installed app on an iPhone */
function welcomeApp(){overlay('أهلاً بصقور الحرب','إذا إلك حساب من المتصفح، رجّعه هسه عشان توكناتك وطياراتك',[['رجّع حسابي',async()=>{let r='short';try{r=await useCode(await navigator.clipboard.readText())}catch(e){}if(r==='ok'){say('رجع حسابك',2);return}tab='set';renderMenu();$('ain')?.scrollIntoView({block:'center'})},true],['أنا جديد، ابدأ',()=>{}]]);backTo=1}
if(SITE){addEventListener('beforeinstallprompt',e=>{e.preventDefault();installAsk=e;if(state==='hangar'&&tab==='net')renderMenu()});addEventListener('appinstalled',()=>{installAsk=null;if(state==='hangar')renderMenu()});
  /* the files are kept on the phone; a new version is fetched quietly and swapped in from the hangar, never mid-flight */
  if('serviceWorker'in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('./sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});let due=false;const swap=()=>{if(due&&state==='hangar'&&!document.activeElement?.matches?.('input'))location.reload()};navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had)return;due=true;swap();setInterval(swap,3000)})}}

/* the account panel: who you are, the code that is the account, and a way in for a code from another phone */
function acctPanel(box){const p=el('p','help'),c=el('p','help'),n=el('b');box.append(el('h3','','حسابك'));p.style.marginTop='2px';n.dataset.keep='';n.textContent=nick();p.append(n,document.createTextNode(` · ${S.tokens} ◉ · `+(acct.state==='ok'?'محفوظ':'بينحفظ أول ما يرجع النت')));
  c.dataset.keep='';c.id='acode';c.textContent=showCode();const cp=el('button','chip','انسخ كود حسابك');cp.onclick=async()=>{try{await navigator.clipboard.writeText(showCode());cp.textContent='انتسخ ✓'}catch(e){prompt(tr('انسخ كود حسابك'),showCode())}};
  const f=el('input');f.id='ain';f.maxLength=24;f.autocomplete='off';f.autocapitalize='characters';f.spellcheck=false;f.placeholder='XXXX-XXXX-XXXX-XXXX';f.dir='ltr';f.setAttribute('aria-label',tr('كود حساب ثاني'));f.onkeydown=e=>e.stopPropagation();f.onkeyup=e=>e.stopPropagation();
  const b=el('button','chip','رجّع حسابي'),m=el('p','help');b.onclick=async()=>{b.disabled=true;const r=await useCode(f.value);b.disabled=false;if(r==='ok'){renderMenu();return}m.textContent={short:'الكود لازم يكون 16 حرف ورقم',same:'هاد هو حسابك الحالي',net:'ما في اتصال، جرّب كمان مرة',none:'ما في حساب بهالكود'}[r]};
  if(!standalone())box.append(installBtn());box.append(p,c,cp,el('p','help','هاد الكود هو حسابك: اللي معه الكود بيقدر يفتحه، فلا تعطيه لحدا. احفظه عندك، واكتبه على أي تلفون ثاني عشان ترجع توكناتك وطياراتك.'),f,b,m);
  const x=el('button','chip','احذف حسابي نهائياً');x.style.marginTop='10px';x.onclick=askDrop;const pv=el('a','help','سياسة الخصوصية');pv.href='./privacy.html';pv.target='_blank';pv.rel='noopener';pv.style.cssText='display:block;color:inherit;margin-top:10px';box.append(x,pv)}
function askDrop(note=''){overlay('احذف حسابي نهائياً',note||'بتروح توكناتك وطياراتك ورتبتك من السيرفر ومن هالجهاز، وما في رجعة',[['لا، خليه',()=>{},true],['احذف نهائياً',async()=>{if(!await dropAcct()){askDrop('ما في اتصال، جرّب كمان مرة');return}try{localStorage.removeItem('horizon-save');localStorage.removeItem('horizon-best')}catch(e){}location.reload()}]])}
if(SITE){openAcct(SITE,S,()=>{for(const k of['owned','aaOwned','heliOwned'])S[k]=S[k].filter(x=>k==='owned'?PLANES[x]:k==='aaOwned'?AA_SYSTEMS[x]:HELIS[x]);if(!S.owned.length)S.owned=['falcon'];if(!S.aaOwned.length)S.aaOwned=['mobile'];if(!S.heliOwned.length)S.heliOwned=['apache'];
  if(!PLANES[S.plane]||!has(S.plane))S.plane='falcon';if(!LIVERIES[S.liv])S.liv='jo';if(!hasAA(S.aaSys))S.aaSys='mobile';if(!hasHeli(S.heli))S.heli='apache';S.nick=cleanName(S.nick);try{localStorage.setItem('horizon-save',JSON.stringify(S))}catch(e){}if(state==='hangar'){previewPlane=S.plane;makePlayer();havePrev=false;renderMenu()}})}

/* ── simulation ── */
const qa=new THREE.Quaternion(),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
function trail(o,dt,boosting){
  const p=o.position,f=fwd(o),P=o.userData.plane,sc=o.scale.x;
  if(boosting)for(const e of o.userData.exhaust||[])for(let i=0;i<3;i++){tp.set(...e).multiplyScalar(sc).applyQuaternion(o.quaternion).add(p).addScaledVector(f,-i*player.speed*dt/3);
    emit(0,tp,tv.copy(f).multiplyScalar(player.speed*.8).add(rv(3)),.12,.5,1.1)}
  if(p.y>900||Math.abs(o.userData.g||0)>.55)for(const s of[-1,1]){const T=o.userData.tip||[P.wing[1][0],0,0,P.wing[1][1]+1],a=V(s*T[0],T[1],T[3]).multiplyScalar(sc).applyQuaternion(o.quaternion).add(p);
    for(let i=0;i<3;i++)emit(1,tp.copy(a).addScaledVector(f,-i*220*dt/3),rv(1),1.6,.45*sc,2.6*sc)}}
function takeoff(dt){
  const o=player.obj,b=base(),p=o.position,thr=input.boost||keys.ShiftLeft||keys.ShiftRight||keys.Space;
  if(player.phase==='land'){rollout(dt);return}
  if(player.phase==='parked'){flameMat.uniforms.k.value=0;sfx.engine(.1,true);if(thr&&!cleared){if(!asked){asked=true;radio('request',0,true);radio('clear',0);say('بانتظار إذن برج المراقبة…',4)}}
    else if(thr){player.phase='roll';o.userData.flames.forEach(f=>f.visible=true);say(b.carrier?'المنجنيق… انطلق!':'إقلاع… اسحب العصا لما تسرع',3);sfx.gear()}return}
  flameMat.uniforms.k.value=1;sfx.engine(1,true);
  player.speed=Math.min(player.speed+(b.carrier?58:34*craft().acc)*dt,210);
  if(player.phase==='roll'){
    const rdir=V(Math.sin(b.hdg||0),0,-Math.cos(b.hdg||0));p.addScaledVector(rdir,player.speed*dt);shake=Math.max(shake,.12);
    const pull=(input.y*(S.invert?1:-1)>.25)||keys.ArrowDown||keys.KeyS;
    if(b.carrier?p.z<b.z-150:(player.speed>150||(player.speed>105&&pull))){player.phase='climb';player.t=0}
    for(let i=0;i<2;i++)emit(0,tp.set(p.x+rnd(-1,1),p.y-.4,p.z+10),rdir.clone().multiplyScalar(player.speed*.6),.16,.7,1.8);
  }else{player.t+=dt;
    if(player.t<1)o.quaternion.multiply(qa.setFromAxisAngle(X,.24*dt));
    p.addScaledVector(fwd(o),player.speed*dt);trail(o,dt,true);
    if(player.t>2){player.phase='air';player.gearDown=false;sfx.gear();say(S.mission==='rings'?'مر من الحلقات!':'بالتوفيق يا بطل',2.5);player.speed=Math.max(player.speed,Math.min(190,craft().speed))}}
  player.vel.copy(fwd(o)).multiplyScalar(player.speed)}
/* wind strength per map, m/s */
const WIND={islands:7,rum:10,peaks:14,tropic:6,city:5,deadsea:6,snow:11,jordan:8};
/* ── aerobatics ── a manoeuvre is a list of [seconds, roll, pitch] steps flown exactly, then the stick takes over again */
let mano=null,manCd=0;
function startMove(k){
  if(state!=='play'||turret||player.phase!=='air'||mano||manCd>0||player.auto)return false;
  if(player.gearDown){say('ارفع العجال أول',2);return false}
  if(k==='slow'){if(online){say('السلو موشن مش متاحة بالأونلاين',1.6);return false}if(rampCd>0){say('لسا بدها شوي…',1.2);return false}rampT=0;rampCd=16;sfx.sting('rise');return true}
  if(k==='low'||k==='bank'){const o=player.obj,p=o.position;eul.setFromQuaternion(o.quaternion,'YXZ');const e=enemies.length?enemies.reduce((a,b)=>a.obj.position.distanceTo(p)<b.obj.position.distanceTo(p)?a:b):null;
    let side=input.x<-.15?-1:input.x>.15?1:0;if(!side){const d=e?tv.copy(e.obj.position).sub(p):null,r=V(1,0,0).applyQuaternion(o.quaternion);side=d&&d.dot(r)<0?-1:e?1:Math.random()<.5?-1:1}
    // a low pass prefers to run over the nearest airfield ahead
    let aim=null;if(k==='low'){let bd=6500;const f=fwd(o);for(const b of map.bases){const dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz);if(d<bd&&d>700&&(dx*f.x+dz*f.z)/d>.45){bd=d;aim=b}}}
    mano={k,guided:true,t:0,yaw:eul.y,pit:eul.x,bank:-eul.z,side,aim,hold:0,turned:0,shot:false};player.p=player.q=0;say(k==='low'&&aim?MOVES[k]+' فوق '+aim.name:MOVES[k],2);sfx.beep(1100,.07,.05);return true}
  const o=player.obj,P=craft(),v=Math.max(player.speed,110),w=clamp(6.5*9.81*P.turn/v,.8,1.35),pi=Math.PI,r=V(1,0,0).applyQuaternion(o.quaternion),u=V(0,1,0).applyQuaternion(o.quaternion),bank=Math.atan2(r.y,u.y);
  const agl=o.position.y-groundAt(o.position.x,o.position.z),level=[.12+Math.abs(bank)*.3,bank,0];
  if(k==='split'&&agl<2*v/w+160){say('ارتفع أكثر قبل سبليت إس',2.2);return false}
  const inv=bank>0?bank-pi:bank+pi;
  const steps={roll:[[1.5/Math.sqrt(P.roll),(input.x<-.2?-2:2)*pi,.9]],loop:[level,[2*pi/w,0,2*pi]],immel:[level,[pi/w,0,pi],[.85/P.roll,pi,0]],split:[[.2+Math.abs(inv)*.26,inv,0],[pi/w,0,pi]],cobra:[[.55,0,1.95],[.4,0,.05],[.75,0,-2]]}[k];
  mano={k,steps,i:0,t:0,dir:player.vel.clone().normalize()};player.p=player.q=0;say(MOVES[k],1.4);sfx.beep(1100,.07,.05);
  // a hard manoeuvre can throw off a missile that is already close
  for(const m of missiles)if(!m.friendly&&m.target===player&&!m.decoy&&m.obj.position.distanceTo(o.position)<1100&&Math.random()<.65)m.decoy={p:o.position.clone().addScaledVector(player.vel,1.2).add(rv(90))};
  return true}
const eul=new THREE.Euler();let rampT=-1,rampCd=0;
/* speed ramp: drop into slow motion, hold, then snap past normal speed and settle */
const RAMP=[[0,1],[.18,.22],[2.1,.2],[2.5,1.75],[3.1,1.55],[3.7,1]];
const curve=(K,t)=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<=K[i][0]){const a=K[i-1],b=K[i],u=(t-a[0])/(b[0]-a[0]);return lerp(a[1],b[1],u*u*(3-2*u))}return K[K.length-1][1]};
/* low pass and banking hold an attitude instead of flying fixed steps */
function flyGuided(dt){
  const o=player.obj,p=o.position,m=mano,P=craft();m.t+=dt;let want=0,yawTo=null,rate=0,vMax=P.speed*1.25;
  const over=Math.abs(input.x)>.75||input.y>.75;
  if(m.k==='low'){
    let top=-1e9;for(let i=0;i<42;i++){const s=((i/3|0))*player.speed*.3,l=(i%3-1)*26,x=p.x-Math.sin(m.yaw)*s+Math.cos(m.yaw)*l,z=p.z-Math.cos(m.yaw)*s-Math.sin(m.yaw)*l;let y=groundAt(x,z);for(const b of map.bases){const q=toLocal(b,{x,z});if(Math.abs(q.x)>48&&Math.abs(q.x)<470&&Math.abs(q.z)<1350)y+=52}top=Math.max(top,y)}
    const alt=p.y-top,clear=map.city?48:24;if(m.aim&&m.hold<.1){const d=Math.hypot(m.aim.x-p.x,m.aim.z-p.z);if(d>500)yawTo=Math.atan2(-(m.aim.x-p.x),-(m.aim.z-p.z))}
    // line up with the runway when it lies roughly ahead, so the pass runs right down the strip
    if(m.aim&&!m.out&&!m.aim.carrier){const q=toLocal(m.aim,p),f=fwd(o),h=toLocal(m.aim,{x:m.aim.x+f.x,z:m.aim.z+f.z}),dir=h.z<0?-1:1;if(Math.abs(h.z)>.7&&Math.abs(q.x)<900){const t=toWorld(m.aim,0,q.z+dir*Math.max(550,Math.abs(q.x)*2.2));yawTo=Math.atan2(-(t.x-p.x),-(t.z-p.z))}}
    const near=m.aim?Math.hypot(m.aim.x-p.x,m.aim.z-p.z)<1500:true;if(alt<clear+16&&near)m.hold+=dt;
    want=clamp((top+clear-p.y)*.9/player.speed,-.42,.6);if(m.hold>4.2){want=.62;m.bankTo=m.side*1.1;vMax=P.boost;m.out=(m.out||0)+dt}else m.bankTo=0;
    if(yawTo!==null){const e=Math.atan2(Math.sin(yawTo-m.yaw),Math.cos(yawTo-m.yaw));rate=clamp(e*1.2,-.5,.5);m.bankTo=-rate*1.5}
    if(m.hold>.25&&!m.shot){m.shot=true;if(cineOK()&&!cine)lowShots()}
    if(alt<70)vMax=P.boost;
    if(m.out>1.9||m.t>32||(over&&m.t>.6)){mano=null;manCd=2}
  }else{const lim=2.3;m.bankTo=m.turned<lim?m.side*1.36:0;rate=-Math.sin(m.bank)*clamp(.95*P.turn,.7,1.2)*clamp(Math.abs(m.bank)/1.2,0,1);m.turned+=Math.abs(rate)*dt;want=p.y-groundAt(p.x,p.z)<140?.16:.03;
    if(!m.shot&&m.t>.35){m.shot=true;if(cineOK()&&!cine)bankShots(m.side)}
    if((m.turned>=lim&&Math.abs(m.bank)<.12)||m.t>9||(over&&m.t>.9)){mano=null;manCd=2}}
  m.yaw+=rate*dt;m.bank=lerp(m.bank,m.bankTo||0,1-Math.exp(-dt*3.6*P.roll));m.pit=lerp(m.pit,want,1-Math.exp(-dt*(m.k==='low'?3.2:2.5)));
  o.quaternion.setFromEuler(eul.set(m.pit,m.yaw,-m.bank,'YXZ'));player.speed=lerp(player.speed,Math.max(vMax,130),1-Math.exp(-dt*.7));player.vel.copy(fwd(o)).multiplyScalar(player.speed);
  const g=Math.hypot(1,rate*player.speed/9.81);player.g=lerp(player.g,clamp(g,.6,9),1-Math.exp(-dt*5));player.alpha=lerp(player.alpha||0,Math.abs(rate)>.3?12:3,1-Math.exp(-dt*5));player.stall=false;player.p=player.q=0;player.roll=clamp((m.bankTo||0)-m.bank,-1,1);player.pitch=clamp(Math.abs(rate)*.8+want,-1,1);
  p.addScaledVector(player.vel,dt);const fast=vMax===P.boost;o.userData.g=Math.abs(rate)>.35?1:0;trail(o,dt,fast);
  // cloud of condensation over the wings when the air is squeezed hard
  if(Math.abs(rate)>.45||(m.k==='low'&&player.speed>P.boost*.8))for(let i=0;i<3;i++){const s=i%2?1:-1;emit(1,tp.set(s*rnd(1,4.4),.55,rnd(-.5,3)).applyQuaternion(o.quaternion).add(p),player.vel.clone().multiplyScalar(.93).add(rv(2)),.12,.5,1.3)}
  flameMat.uniforms.k.value=lerp(flameMat.uniforms.k.value,fast?1:.6,1-Math.exp(-dt*8));sfx.engine(fast?1:.45,true,player.speed);shake=Math.max(shake,m.k==='low'&&m.hold>0?.16:.07)}
/* dust, sand or grass litter thrown up behind a plane that skims the land */
function landFx(dt){const o=player.obj,p=o.position;if(turret||state!=='play'||player.phase!=='air'||player.speed<90)return;const g=groundAt(p.x,p.z),a=p.y-g;if(a>46||g<1)return;const k=1-a/46,f=fwd(o).setY(0).normalize(),warm=['rum','deadsea','jordan'].includes(S.map);
  if(Math.random()<dt*70*k*(warm?1:.45)){const s=Math.random()<.5?-1:1;tp.set(p.x-f.x*rnd(8,26)-f.z*s*rnd(2,9),g+.6,p.z-f.z*rnd(8,26)+f.x*s*rnd(2,9));emit(warm?9:S.map==='snow'?6:1,tp,V(f.x*player.speed*.25-f.z*s*rnd(6,18),rnd(3,11)*k,f.z*player.speed*.25+f.x*s*rnd(6,18)),rnd(1.4,3),2.5,rnd(8,17))}
  shake=Math.max(shake,k*.1)}
function lowShots(){const tall=W<H,P=player.obj,f=fwd(P).setY(0).normalize(),s=Math.random()<.5?-1:1,at=P.position.clone().addScaledVector(f,player.speed*1.02);at.x+=-f.z*s*31;at.z+=f.x*s*31;at.y=groundAt(at.x,at.z)+2.1;
  playCine([{d:2.5,fov:tall?74:58,dof:0,ramp:[[0,1.25],[.55,1.1],[.8,.16],[1.55,.14],[1.8,1.7],[2.5,1.4]],cam:()=>{cPos.copy(at);cLook.copy(P.position)}},
    {d:1.7,fov:46,dof:.35,ramp:[[0,1.3],[.5,1],[1.7,.55]],cam:local([-13,-2.2,-13],[-15,-.6,7],[0,.2,-3],[0,.4,-4])}])}
function bankShots(s){playCine([{d:2.7,fov:W<H?66:54,dof:.2,ramp:[[0,1.3],[.45,1],[.75,.2],[1.6,.2],[1.95,1.7],[2.7,1.2]],cam:t=>{onPlane(cPos,s*(1.5-t*6),12.5-t*2.5,17-t*24);onPlane(cLook,s*2.2*(1-t),.5,-3)}}])}
function flyMove(dt){
  if(mano.guided){flyGuided(dt);return}
  const o=player.obj,st=mano.steps[mano.i],e=x=>{x=clamp(x,0,1);return x*.55+x*x*(3-2*x)*.45},a=e(mano.t/st[0]);mano.t+=dt;const b=e(mano.t/st[0]);
  o.quaternion.multiply(qa.setFromAxisAngle(Z,-st[1]*(b-a))).multiply(qa.setFromAxisAngle(X,st[2]*(b-a))).normalize();
  const f=fwd(o),rate=Math.abs(st[2])/st[0];
  if(mano.k==='cobra'){player.speed=Math.max(78,player.speed-player.speed*.42*dt);player.alpha=Math.acos(clamp(f.dot(mano.dir),-1,1))*57.3;player.vel.copy(mano.dir).multiplyScalar(player.speed);player.g=lerp(player.g,4.5,dt*6);
    if(Math.random()<dt*60)emit(1,tp.copy(o.position).addScaledVector(f,rnd(-4,5)).add(rv(3)),player.vel.clone().multiplyScalar(.6),.5,1.5,6)}
  else{player.speed=clamp(player.speed-f.y*9.81*dt*.7+(f.y>0?5:0)*dt,95,460);player.vel.copy(f).multiplyScalar(player.speed);player.alpha=rate>.3?13:3;player.g=lerp(player.g,clamp(player.speed*rate/9.81,1,9),1-Math.exp(-dt*6))}
  player.roll=clamp(st[1]/st[0]*.3,-1,1);player.pitch=clamp(st[2]/st[0]*.9,-1,1);player.stall=false;
  o.position.addScaledVector(player.vel,dt);o.userData.g=1;trail(o,dt,true);shake=Math.max(shake,.1);
  flameMat.uniforms.k.value=lerp(flameMat.uniforms.k.value,.8,1-Math.exp(-dt*8));sfx.engine(.5,true,player.speed);
  if(mano.t>=st[0]){mano.i++;mano.t=0}
  if(mano.i>=mano.steps.length||(player.vel.y<-20&&o.position.y-groundAt(o.position.x,o.position.z)<45)){mano=null;manCd=2.5;player.p=player.q=0}}
function fly(dt){
  const o=player.obj,pos=o.position,P=craft();manCd=Math.max(0,manCd-dt);
  let ix=input.x+((keys.ArrowRight||keys.KeyD)?1:0)-((keys.ArrowLeft||keys.KeyA)?1:0);
  let iy=input.y+((keys.ArrowDown||keys.KeyS)?1:0)-((keys.ArrowUp||keys.KeyW)?1:0);
  ix=clamp(ix,-1,1);iy=clamp(iy,-1,1)*(S.invert?1:-1);
  player.roll=lerp(player.roll,ix,1-Math.exp(-dt*9));player.pitch=lerp(player.pitch,iy,1-Math.exp(-dt*8));
  // throttle: 0..1 is dry thrust, the zone above 1 lights the afterburner
  const tk=(keys.KeyR?1:0)-(keys.KeyZ?1:0);if(tk)setThrottle(player.thr+tk*dt*.7);
  const boosting=(input.boost||keys.ShiftLeft||keys.ShiftRight||player.thr>1.001)&&player.boost>.03;
  player.boost=clamp(player.boost+(boosting?-dt*.2/P.ab:dt*.1),0,1);
  const gd=player.gearDown,A=gd?approach(pos):null;
  if(mano){player.auto=false;flyMove(dt)}
  else if(A&&Math.abs(ix)<.12&&Math.abs(iy)<.12&&!boosting&&A.d<5200&&A.along>-(A.b.carrier?60:900)&&!(A.along<350&&Math.abs(A.lat)>160)){
    autoland(dt,A);trail(o,dt,false);flameMat.uniforms.k.value=.1;sfx.engine(.2,true,player.speed);player.auto=true}
  else{player.auto=false;
  if(player.vel.lengthSq()<900)player.vel.copy(fwd(o)).multiplyScalar(Math.max(player.speed,gd?75:200));
  const f=fwd(o),up=V(0,1,0).applyQuaternion(o.quaternion),right=V(1,0,0).applyQuaternion(o.quaternion);
  // everything aerodynamic is measured against the moving air, not the ground
  const air=player.vel.clone().sub(wind.vel),v=Math.max(air.length(),1),vh=air.clone().divideScalar(v);
  const u=vh.dot(f),w=-vh.dot(up),side=vh.dot(right);
  const alpha=Math.atan2(w,u),beta=Math.asin(clamp(side,-1,1));
  const K=.0018,SLOPE=4.5,STALL=.33*P.aoa,KL=K*P.lift;
  let cl=alpha*SLOPE;if(Math.abs(alpha)>STALL)cl=Math.sign(alpha)*STALL*SLOPE*Math.max(.35,1-(Math.abs(alpha)-STALL)*2.2);
  const gMax=9*P.turn,liftA=clamp(KL*v*v*cl,-gMax*9.81*.6,gMax*9.81);
  const liftDir=up.clone().addScaledVector(vh,-up.dot(vh)).normalize();
  // gear down: an auto-throttle holds a landing speed
  const slow=gd&&!boosting;
  const vt=boosting?P.boost:lerp(P.vmin,P.speed,Math.min(1,player.thr));
  const brake=!boosting&&player.thr<.3&&v>vt+15?4:0;
  const thrust=slow?clamp((84-v)*.5,-20,10):.00022*vt*vt+clamp((vt-v)*.12*P.acc,-6,16*P.acc)-brake;
  const drag=slow?0:.00022*v*v+.07*cl*cl*K*v*v;
  const acc=f.clone().multiplyScalar(thrust).addScaledVector(vh,-drag).addScaledVector(liftDir,liftA).addScaledVector(right,-beta*v*v*K*1.6);
  acc.y-=9.81;player.vel.addScaledVector(acc,dt);
  player.g=lerp(player.g||1,liftA/9.81,1-Math.exp(-dt*6));player.alpha=alpha*57.3;player.stall=Math.abs(alpha)>STALL*.97||v<(gd?55:P.vs+12);
  // fly-by-wire: the stick asks for angle of attack, the computer holds it
  const trim=clamp(9.81*Math.max(up.y,.0)/(clamp(Math.hypot(up.y,f.y),.5,1)**2)/(KL*v*v*SLOPE),0,gd?.26:.16);
  const want=clamp(trim+player.pitch*(player.pitch>0?.29:.15),-.14,.285*P.aoa);
  const pathRate=acc.dot(liftDir)/v;
  const q=clamp(pathRate+(want-alpha)*4.2*P.turn,-.9,1.25*P.turn);
  const maxRoll=3.1*P.roll*clamp(v/220,.45,1);
  let p=player.roll*maxRoll;
  if(Math.abs(ix)<.1&&Math.abs(iy)<.35)p=clamp(Math.atan2(right.y,up.y),-.8,.8)*.9*(1-Math.abs(f.y));
  player.p=lerp(player.p||0,p,1-Math.exp(-dt*6));player.q=lerp(player.q||0,q,1-Math.exp(-dt*7));
  // gusts and low-level turbulence
  const agl=pos.y-groundAt(pos.x,pos.z),rough=wind.base/10*(.25+(agl<300?(1-agl/300):0)+(pos.y>1150&&pos.y<1900?1.3:0));
  const tx=Math.sin(now*7.3)+Math.sin(now*12.7+1)*.6,tz=Math.sin(now*5.1+2)+Math.sin(now*9.9)*.7;
  o.quaternion.multiply(qa.setFromAxisAngle(Z,-(player.p+tz*rough*.035)*dt));
  o.quaternion.multiply(qa.setFromAxisAngle(X,(player.q+tx*rough*.014)*dt));
  o.quaternion.multiply(qa.setFromAxisAngle(Y,-beta*2.6*dt));
  o.quaternion.normalize();
  player.vel.y+=Math.sin(now*3.1)*Math.sin(now*1.7)*rough*4*dt;
  shake=Math.max(shake,Math.min(.22,rough*.07+Math.max(0,player.g-5)*.035+(player.stall?.2:0)));
  if(pos.y>3600)player.vel.y-=(pos.y-3600)*.05*dt;
  pos.addScaledVector(player.vel,dt);player.speed=player.vel.length();
  o.userData.g=player.g>3.5?1:0;trail(o,dt,boosting);
  flameMat.uniforms.k.value=lerp(flameMat.uniforms.k.value,boosting?1:.22,1-Math.exp(-dt*8));sfx.engine(boosting?1:gd?.18:.12+.35*player.thr,true,player.speed);
  }
  let floor=groundAt(pos.x,pos.z);
  const strip=gd&&map.bases.find(b=>onStrip(b,pos));
  if(strip){const agl=pos.y-floor;if(agl<40)player.vel.y=Math.max(player.vel.y,-(agl*.3+3)); // cushion the last metres
    const bank=Math.abs(V(1,0,0).applyQuaternion(o.quaternion).y);
    if(agl<3.8&&player.speed<150&&bank<.55){touchdown(strip);return}}
  if(pos.y<floor+2.4){if(height(pos.x,pos.z)<0&&floor===0)for(let i=0;i<120;i++)emit(6,tp.set(pos.x,1,pos.z),V(rnd(-40,40),rnd(10,80),rnd(-40,40)),rnd(1,2.5),4,18);damage(9999);return}
  // fly low over your own base to rearm
  const b=base();if(Math.hypot(pos.x-b.x,pos.z-b.z)<600&&pos.y<(b.y??DECK)+160&&(player.hp<P.hp||player.missiles<P.mis)){player.hp=Math.min(P.hp,player.hp+40*dt);player.rearm=(player.rearm||0)+dt;if(player.rearm>.3){player.rearm=0;player.missiles=Math.min(P.mis,player.missiles+1)}say('تزويد من القاعدة…',.3)}
  weapons()
}
const PHOTO_N=107;const statsHTML=(k,c,t)=>`<div><b>${k}</b><span>إسقاط</span></div><div><b class="price">${c} ◉</b><span>كوين ربحت</span></div><div><b>${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}</b><span>مدة الطلعة</span></div>`;
const onStrip=(b,p)=>{if(b.carrier)return Math.abs(p.x-b.x)<38&&Math.abs(p.z-b.z)<171;const L=toLocal(b,p);return(Math.abs(L.x)<40||(b.par&&Math.abs(L.x-b.par)<40))&&Math.abs(L.z)<halfLen(b)};
function approach(pos){let best=null,bd=1e9;for(const b of map.bases){const L=b.carrier?{x:pos.x-b.x,z:pos.z-b.z}:toLocal(b,pos),s=b.carrier?1:(L.z>0?1:-1),lx=b.carrier?-7:0,tz=b.carrier?95:s*(halfLen(b)-470),
  T=toWorld(b,lx,tz,b.carrier?DECK:b.y),d=Math.hypot(pos.x-T.x,pos.z-T.z);if(d<bd){bd=d;best={b,s,T,d,lx,tz,along:s*(L.z-tz),lat:L.x-lx}}}return best}
function toggleGear(){if(state!=='play'||online||turret||player.phase!=='air'||mano)return;player.gearDown=!player.gearDown;if(player.gearDown&&player.thr>1)setThrottle(.8);if(player.gearDown)radio('landok',30);sfx.gear();say(player.gearDown?'العجال نازلة · قرّب من المدرج وارفع إيدك عن العصا':'العجال طالعة',3)}
/* hands off the stick near a runway with the gear down and the plane flies the approach itself */
function autoland(dt,A){
  const o=player.obj,pos=o.position,{b,s,T,along,lx,tz}=A;
  const aim=toWorld(b,lx,tz+s*(along-(along>500?420:240)),T.y+(b.carrier||along>420?3.1:-2)+Math.max(0,along-260)*.085),want=aim.sub(pos).normalize();
  const dir=player.vel.clone().normalize(),ang=dir.angleTo(want),ax=dir.clone().cross(want);
  if(ang>.002&&ax.lengthSq()>1e-8)dir.applyAxisAngle(ax.normalize(),Math.min(ang,(along<900?.75:.95)*dt));
  player.speed=lerp(player.speed,b.carrier?68:76,1-Math.exp(-dt*.9));player.vel.copy(dir).multiplyScalar(player.speed);
  const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(),dir.clone().setY(dir.y+.11),Y));o.quaternion.slerp(q,1-Math.exp(-dt*3));
  player.p=player.q=0;player.g=1;player.alpha=8;player.stall=false;pos.addScaledVector(player.vel,dt);
  if(b.carrier&&along<600)pos.y=lerp(pos.y,T.y+3.1+Math.max(0,along-60)*.085,1-Math.exp(-dt*(along<250?5:1.5)))} // a deck is short: hold the glide path tightly
function touchdown(b){
  const o=player.obj;player.phase='land';player.landBase=b;const f=fwd(o);player.landDir=b.carrier?-1:(toLocal(b,{x:b.x+f.x,z:b.z+f.z}).z<0?-1:1);
  o.position.y=(b.carrier?DECK+3.2:b.y+3.34);player.vel.set(0,0,0);sfx.touch();shake=.5;if(cineOK())playCine([{d:3.4,fov:44,dof:.7,cam:local([15,-.6,-14],[12,.8,6],[0,0,-2],[0,0,0])}],{});
  missiles.forEach(x=>scene.remove(x.obj));missiles=[];allies.forEach(a=>scene.remove(a.obj));allies=[];
  for(let i=0;i<40;i++)emit(2,tp.copy(o.position).add(V(rnd(-2,2),-2,rnd(-2,4))),V(rnd(-6,6),rnd(1,5),rnd(-6,6)),rnd(.8,1.8),1,6);say(b.carrier?'مسك السلك!':'هبوط ناعم',2)}
function rollout(dt){
  const o=player.obj,p=o.position,b=player.landBase,d=player.landDir;
  player.speed=Math.max(0,player.speed-(b.carrier?70:20)*dt);const h=b.hdg||0,lx=b.carrier?-7:(b.par&&Math.abs(toLocal(b,p).x-b.par)<60?b.par:0),L=toLocal(b,p);
  L.z+=d*player.speed*dt;L.x=lerp(L.x,lx,1-Math.exp(-dt*1.2));L.z=b.carrier?clamp(L.z,-160,165):clamp(L.z,20-halfLen(b),halfLen(b)-20);p.copy(toWorld(b,L.x,L.z,p.y));
  o.quaternion.slerp(qa.setFromAxisAngle(Y,(d<0?0:Math.PI)-h),1-Math.exp(-dt*5));flameMat.uniforms.k.value=0;sfx.engine(.1,true);
  if(player.speed<1){player.speed=0;debrief()}}
function debrief(){
  const b=player.landBase;state='over';sfx.quiet();radioReset();sfx.speak('welcome');S.base=b.id;save();
  overlay('هبطت بسلام','نزلت على '+b.name,[['طلعة جديدة من هون',()=>{newSortie();park();airTime=0;state='play';havePrev=false;say('اضغط «إقلاع»',30)},true],['للحظيرة',toHangar]],statsHTML(sortie.kills,sortie.coins,sortie.t))}
function weapons(){
  const o=player.obj,pos=o.position;
  if((input.gun||keys.Space)&&player.gunCd<=0){player.gunCd=turret?sys().rate:craft().rof;sfx.gun(player.gunCd);shake=Math.max(shake,turret?.14:.09);const dir=fwd(o);
    let bt=null,ba=turret?.9975:.996;for(const e of enemies){const to=e.obj.position.clone().sub(pos),d=to.length();if(d>2000)continue;to.addScaledVector(e.vel,d/1100).normalize();const c=to.dot(dir);if(c>ba){ba=c;bt=to}}
    const aimAt=pos.clone().addScaledVector(bt||dir,700);
    for(const mz of(turret?sys().muzzles:(flying()?craft().muzzles.map(m=>m.map(v=>v*HS)):[[-5.6,-.7,-2],[5.6,-.7,-2]]))){const p=V(...mz).applyQuaternion(o.quaternion).add(pos),v=aimAt.clone().sub(p).normalize().add(rv(.0035)).multiplyScalar(1100);
      bullets.push({p,v,life:1.6,mine:true});emit(7,p,v,1.6,.55,.55);emit(3,p,player.vel,.06,1.2,2.4)}}
  let cand=null,bc=.92;for(const e of enemies){const to=e.obj.position.clone().sub(pos),d=to.length(),c=to.normalize().dot(fwd(o));if(d<(turret?sys().range:3000)&&c>bc){bc=c;cand=e}}
  if(cand!==lockTarget){lockTarget=cand;lockT=0}else if(cand){const before=lockT;lockT+=dt0;if(lockT<1&&Math.floor(before*5)!==Math.floor(lockT*5))sfx.beep(900,.05);if(before<1&&lockT>=1)sfx.beep(1500,.25,.1)}
  if((input.mis||keys.KeyE||keys.Enter)&&player.misCd<=0&&player.missiles>0){player.misCd=turret?.8:craft().misCd;player.missiles--;
    launch(V(player.missiles%2?(turret?3:5):(turret?-3:-5),turret?.2:flying()?-1.4:-1,0).applyQuaternion(o.quaternion).add(pos),fwd(o),lockT>=1?lockTarget:null,true)}
  if((input.flare||keys.KeyF)&&player.flareCd<=0){player.flareCd=3.5;
    for(let i=0;i<10;i++){const v=(turret?V(rnd(-45,45),rnd(30,75),rnd(-45,45)):V(rnd(-45,45),rnd(-35,5),rnd(20,70)).applyQuaternion(o.quaternion)).add(player.vel.clone().multiplyScalar(.5));flares.push({p:pos.clone(),v,life:2.5});emit(5,pos,v,2.5,3.5,1)}sfx.flare();if(online)online.F++}
}
function man(dt){
  if(turret.car){
    const sx=clamp(input.x+(keys.KeyD?1:0)-(keys.KeyA?1:0),-1,1),sy=clamp(input.y+(keys.KeyS?1:0)-(keys.KeyW?1:0),-1,1),kx=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),ky=(keys.ArrowDown?1:0)-(keys.ArrowUp?1:0);
    driveCar(dt,sx,sy);if(kx||ky){aimYaw-=kx*1.5*dt;aimPitch=clamp(aimPitch-ky*1.1*dt,-.06,1.45);car.aimT=0}car.aimT+=dt;
    const fire=input.gun||keys.Space;
    // light aim help toward the plane being fired at; otherwise the gun swings back to face the road
    if(lockTarget){const t=lockTarget.obj.position.clone().addScaledVector(lockTarget.vel,lockTarget.obj.position.distanceTo(player.obj.position)/1100).sub(player.obj.position),ey=Math.atan2(Math.sin(Math.atan2(-t.x,-t.z)-aimYaw),Math.cos(Math.atan2(-t.x,-t.z)-aimYaw)),ep=Math.atan2(t.y,Math.hypot(t.x,t.z))-aimPitch;if(Math.hypot(ey,ep)<.2){const k=1-Math.exp(-dt*(fire?3.2:1.4));aimYaw+=ey*k;aimPitch=clamp(aimPitch+ep*k,-.06,1.45);car.aimT=0}}
    else if(car.aimT>1.4&&!fire&&Math.abs(car.v)>4){const e=Math.atan2(Math.sin(car.yaw-aimYaw),Math.cos(car.yaw-aimYaw));aimYaw+=e*(1-Math.exp(-dt*1.5));aimPitch=lerp(aimPitch,.16,1-Math.exp(-dt))}
    player.roll=player.pitch=0;setAim()}
  else{
  const ix=clamp(input.x+((keys.ArrowRight||keys.KeyD)?1:0)-((keys.ArrowLeft||keys.KeyA)?1:0),-1,1);
  const iy=clamp(input.y+((keys.ArrowDown||keys.KeyS)?1:0)-((keys.ArrowUp||keys.KeyW)?1:0),-1,1);
  player.roll=ix;player.pitch=iy;
  aimYaw-=ix*Math.abs(ix)*1.6*dt+ix*.12*dt;aimPitch=clamp(aimPitch-(iy*Math.abs(iy)*1.1+iy*.08)*dt,-.06,1.45);setAim()}
  player.missiles=Math.min(maxMis(),player.missiles+(Math.floor(time/4)!==Math.floor((time-dt)/4)?1:0));
  sfx.engine(0,false);weapons();
  // raid waves
  if(!enemies.length){waveT-=dt;if(waveT<=0){const M=mission();if(M.goal&&wave>=M.goal){finish(true);return}wave++;progress=wave-1;const n=Math.min(2+wave,8);for(let i=0;i<n;i++)spawnRaider();waveT=4;player.hp=Math.min(maxHp(),player.hp+60);say(`الموجة ${wave} · ${n} طيارات مغيرة`,3)}}
}
let dt0=0;
const seg=V(),rel=V();
const hit=(a,b,c,r)=>{seg.subVectors(b,a);rel.subVectors(c,a);const t=clamp(rel.dot(seg)/(seg.lengthSq()||1),0,1);return rel.addScaledVector(seg,-t).length()<r};
function update(dt){
  const P=player.obj,pos=P.position;
  dt0=dt;hitT-=dt;
  if(state==='play'){time+=dt;player.gunCd-=dt;player.misCd-=dt;player.flareCd-=dt;
    sortie.t+=player.phase==='parked'?0:dt;
    if(turret){airTime+=dt;man(dt)}else if(flying()){airTime+=dt;flyHeli(dt)}else if(player.phase!=='air')takeoff(dt);else{airTime+=dt;fly(dt)}
    updateEscort(dt);updateConvoy(dt);
    const g=P.userData.gear;if(!turret){g.scale.y=clamp(g.scale.y+(player.gearDown?dt:-dt)*1.3,0,1);g.visible=g.scale.y>.02}
    // keep the sky busy: destroyed fighters come back
    if(!online&&!turret&&!flying()&&player.phase==='air'&&airTime>4&&S.mission!=='rings'&&S.mission!=='escort'){const want=S.mission==='free'?Math.min(3+(kills/3|0),6):S.mission==='ace'?3:2,have=enemies.filter(e=>e.type==='fighter').length;
      while(respawns.length&&respawns[0]<=time)respawns.shift();
      if(have+respawns.length<want)spawnFighter()}
    if(rings.length){const r=rings[0];if(pos.distanceTo(r.position)<48){scene.remove(r);rings.shift();progress++;score+=50;sfx.beep(1300,.15,.08);if(!rings.length)finish(true)}else r.rotation.z+=dt}
  }else if(state==='dead'){deadT-=dt;sfx.engine(0,false);if(deadT<=0&&online)netSpawn();else if(deadT<=0){state='choose';
      overlay(aa()?'انضربت منصتك':flying()?'هليكوبترك سقطت':'طيارتك سقطت',flying()?'الموكب لسا محتاجك':aa()?'ارجع للمعركة، وين بدك تنصب المدفع؟':'ارجع للمعركة، من وين بدك تطلع؟',flying()&&convoy?[['ارجع فوق الموكب',respawn,true],['للحظيرة',toHangar]]:[...map.bases.map(b=>[b.name,()=>{S.base=b.id;save();respawn()},b.id===S.base]),['للحظيرة',toHangar]])}}
  else if(state==='hangar'||state==='choose'){sfx.engine(0,false)}
  updateAllies(dt);updateWrecks(dt);if(online)netStep(dt);
  // hostiles
  for(const e of enemies.slice()){if(e.net||e.puppet)continue;if(e.type==='heli'){e.gun-=dt;e.mis-=dt;heliFoe(e,dt);continue}const o=e.obj,p=o.position,prey=e.prey&&escort,foe=online?aiTarget(e):null,tgt=prey?escort.obj.position:foe?foe.obj.position:pos,tvel=prey?escort.vel:foe?foe.vel:player.vel,to=tgt.clone().sub(p),d=to.length();to.normalize();e.t-=dt;e.gun-=dt;e.mis-=dt;
    const live=!!foe||state==='play'&&!(online?.shield>0)&&(prey||player.phase==='air'&&airTime>5&&!player.auto); // base defences cover a final approach
    if(e.type==='sam'){if(live&&d<2600&&pos.y>p.y+60&&e.mis<=0&&missiles.filter(m=>!m.friendly).length<2){e.mis=rnd(9,15);launch(V(p.x,p.y+16,p.z),to,player,false,160)}
      if(e.hp<20&&Math.random()<dt*12)emit(2,tp.copy(p).setY(p.y+8),V(rnd(-4,4),12,0),3,5,22);continue}
    if(e.type==='bomber'){p.addScaledVector(fwd(o),e.speed*dt);e.vel.copy(fwd(o)).multiplyScalar(e.speed);
      const b=base();if(p.z>b.z-500)finish(false,'القاذفة وصلت قاعدتك');else{const w=V(b.x-p.x,0,b.z-p.z).normalize();const ax=fwd(o).cross(w);if(ax.lengthSq()>1e-6)o.quaternion.premultiply(qa.setFromAxisAngle(ax.normalize(),Math.min(.05*dt,fwd(o).angleTo(w))))}
      o.userData.g=0;trail(o,dt,false);if(live&&d<700&&e.gun<=0){e.gun=.3;const v=to.clone().add(rv(.05)).normalize().multiplyScalar(800);bullets.push({p:p.clone(),v,life:1.1,mine:false});emit(8,p,v,1.1,.45,.45)}}
    else{const f=fwd(o);let want=tgt.clone().addScaledVector(tvel,clamp(d/900,0,1)).add(e.off).sub(p).normalize();
      if(!live&&d<2500&&!turret)want=V(to.z,.1,-to.x).normalize();
      if(turret)want=to.clone().add(e.off.clone().multiplyScalar(.0012)).normalize();
      if(e.mode==='break'){want=e.esc;if(e.t<0){e.mode='turn';e.t=rnd(6,11)}}
      else if(d<(turret?480:260)||(e.t<0&&!turret)){e.mode='break';e.t=rnd(2,3.5);e.esc=to.clone().multiplyScalar(-1).add(rv(.9));if(turret)e.esc.y=Math.abs(e.esc.y)+.5;e.esc.normalize()}
      const gr=map.city?Math.max(height(p.x+f.x*500,p.z+f.z*500),260):height(p.x+f.x*500,p.z+f.z*500);if(p.y<Math.max(gr,0)+(turret?90:180)&&!(turret&&d<900&&e.mode!=='break'&&p.y>pos.y+70))want=V(f.x,1,f.z).normalize();if(p.y>3000)want=V(f.x,-.4,f.z).normalize();
      const turn=Math.min(.75+kills*.02,1.3)*dt,ang=f.angleTo(want);
      e.rate=lerp(e.rate||0,Math.min(turn/Math.max(dt,.001),ang*2),1-Math.exp(-dt*2.5));if(ang>.01){const ax=f.clone().cross(want).normalize();o.quaternion.premultiply(qa.setFromAxisAngle(ax,Math.min(e.rate*dt,ang)))}
      const nf=fwd(o),rt=V(1,0,0).applyQuaternion(o.quaternion),up=V(0,1,0).applyQuaternion(o.quaternion);
      const side=nf.clone().cross(Y).normalize(),target=clamp(want.dot(side)*2.5,-1.2,1.2),bank=Math.atan2(-rt.y,up.y);
      o.quaternion.multiply(qa.setFromAxisAngle(Z,-(target-bank)*Math.min(1,dt*2.5))).normalize();
      e.cur=lerp(e.cur||e.speed,e.speed+(d>1800?110:0)-fwd(o).y*70-(e.rate||0)*30,1-Math.exp(-dt*.8));e.vel.copy(fwd(o)).multiplyScalar(e.cur).add(wind.vel);p.addScaledVector(e.vel,dt);o.userData.g=ang;if(d<2500)trail(o,dt,false);
      if(live){const aim=fwd(o).dot(to);
        if(d<(turret?1300:900)&&aim>(turret?.97:.985)&&e.gun<=0){e.gun=turret?.24:.16;e.fireT=time;const v=to.clone().add(rv(.022)).normalize().multiplyScalar(850),bp=p.clone().addScaledVector(fwd(o),12);bullets.push({p:bp,v,life:turret?1.8:1.3,mine:false});if(now-enemyShot>.22){enemyShot=now;sfx.enemyGun(clamp(.6-p.distanceTo(pos)/2500,0,.5))}emit(8,bp,v,turret?1.8:1.3,.45,.45)}
        if(d<2200&&d>500&&aim>(turret?.9:.95)&&e.mis<=0&&!missiles.some(m=>!m.friendly)){e.mis=rnd(12,19)*(turret?1:1+craft().stealth*1.5);launch(p.clone().addScaledVector(fwd(o),14),to,player,false);if(prey)missiles[missiles.length-1].prey=true;if(foe)Object.assign(missiles[missiles.length-1],{vic:foe,target:foe})}}}
    if(e.hp<15&&Math.random()<dt*30)emit(2,p,rv(4),2.2,2,11)}
  const dmg=turret?sys().dmg:craft().dmg;
  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i],a=b.p.clone();b.p.addScaledVector(b.v,dt);b.life-=dt;let gone=b.life<=0;
    if(b.fx){}
    else if(b.mine){for(const e of enemies)if(hit(a,b.p,e.obj.position,e.r+(b.ally?0:2))){gone=true;if(e.net||e.puppet)strike(e,b.ally?1.2:dmg,1);else e.hp-=b.ally?1.2:dmg;for(let k=0;k<8;k++)emit(4,b.p,rv(70),rnd(.3,.8),.6,.2);if(!b.ally){score+=2;hitT=.16;emit(3,e.obj.position,rv(5),.18,3,7)}if(e.hp<=0)kill(e,!b.ally,true);break}}
    else if(convoy&&convoy.cars.some(c=>!c.dead&&hit(a,b.p,tv.copy(c.pos).setY(c.pos.y+1.5),4.2)&&(hurtCar(c,6),true))){gone=true;for(let k=0;k<6;k++)emit(4,b.p,rv(40),rnd(.2,.5),.3,.1)}
    else if(escort&&hit(a,b.p,escort.obj.position,11)){gone=true;hurtEscort(2);for(let k=0;k<6;k++)emit(4,b.p,rv(50),rnd(.3,.7),.3,.1)}
    else if(state==='play'&&player.phase==='air'&&hit(a,b.p,pos,turret?9:8)){gone=true;damage(turret?3:4);for(let k=0;k<8;k++)emit(4,pos,rv(60),rnd(.3,.7),.25,.1)}
    else for(const al of allies)if(hit(a,b.p,al.obj.position,9)){gone=true;if(al.net)strike(al,4);else al.hp-=4;break}
    if(!gone&&sand.active&&sand.contains(b.p.x,b.p.z)&&b.p.y<sand.surface(b.p.x,b.p.z)){gone=true;impact(b.p,3.2,.9,6)}
    if(!gone&&map.city&&b.p.y<groundAt(b.p.x,b.p.z)){gone=true;for(let k=0;k<5;k++)emit(4,b.p,rv(40),rnd(.2,.6),.5,.2)}
    if(gone)bullets.splice(i,1)}
  for(let i=flares.length-1;i>=0;i--){const f=flares[i];f.life-=dt;f.v.multiplyScalar(Math.exp(-.8*dt));f.p.addScaledVector(f.v,dt);if(Math.random()<dt*20)emit(1,f.p,rv(2),1.2,1,5);if(f.life<=0)flares.splice(i,1)}
  for(let i=missiles.length-1;i>=0;i--){const m=missiles[i];if(!m)continue;const p=m.obj.position;if(m.ghost){ghostStep(m,dt);continue}const vs=m.friendly&&m.target?.net;m.life-=dt;m.speed=Math.min(m.speed+260*dt,vs?540:m.friendly?640:430);
    let t=null;
    if(m.friendly){if(m.lost)t=m.bait;else if(m.target&&enemies.includes(m.target))t=m.target.obj.position}
    else if(m.vic){if(m.lost)t=m.bait;else if(m.vic.up)t=m.vic.obj.position}
    else{if(flares.length&&!m.decoy&&p.distanceTo(pos)<1400)m.decoy=flares[(Math.random()*flares.length)|0];t=m.decoy?m.decoy.p:m.prey?escort?.obj.position:(state==='play'?pos:null)}
    if(t){const w=t.clone().sub(p).normalize(),ang=m.dir.angleTo(w),tr=(vs?1.25:m.friendly?2.8:1.05)*dt;if(ang>.001)m.dir.lerp(w,Math.min(1,tr/ang)).normalize()}
    const a=p.clone();p.addScaledVector(m.dir,m.speed*dt);m.obj.quaternion.setFromUnitVectors(V(0,0,-1),m.dir);
    for(let k=0;k<5;k++)emit(1,tp.copy(a).lerp(p,k/5),rv(3),rnd(2,3),1,7);emit(0,tp.copy(p).addScaledVector(m.dir,-3.5),rv(5),.12,2,.8);
    let boom=false;scene.remove(m.obj);
    if(m.friendly){for(const e of enemies)if(!(m.lost&&e===m.target)&&hit(a,p,e.obj.position,e.r+9)){boom=true;if(e.net||e.puppet)strike(e,45);else e.hp-=45;if(e.hp<=0)kill(e,!m.ally);else explode(p,.6);break}}
    else if(m.vic){if(m.vic.up&&!m.lost&&hit(a,p,m.vic.obj.position,14)){boom=true;explode(p,.5);strike(m.vic,34)}}
    else if(m.prey&&escort&&hit(a,p,escort.obj.position,18)){boom=true;explode(p,.7);hurtEscort(60)}
    else if(state==='play'&&hit(a,p,pos,14)){boom=true;explode(p,.5);damage(34)}
    if(!boom&&(m.life<=0||p.y<groundAt(p.x,p.z))){boom=true;explode(p,.35)}
    if(boom){const k=missiles.indexOf(m);if(k>=0)missiles.splice(k,1)}else if(missiles.includes(m))scene.add(m.obj)}
  hurt=Math.max(0,hurt-dt*.9);shake=Math.max(0,shake-dt*1.6);bannerT-=dt;
}

/* ── camera ── */
const camQ=new THREE.Quaternion(),camOff=V();
const tgtDir=V(0,0,-1),lookE=new THREE.Euler();
/* ── cinema ── a scene is a list of shots {d: seconds, cam(t 0..1), fov, dof}; slow stretches game time while it plays */
let cine=null,timeK=1,killAt=null,killCd=0,introDue=false;const cE=t=>t*t*(3-2*t),cA=V(),cB=V(),cPos=V(),cLook=V();
const cineOK=()=>S.cine&&!turret&&!online;
function playCine(shots,{slow=1,skip=false,end=null}={}){cine={shots,i:0,t:0,slow,skip,end};havePrev=false;document.body.classList.add('cine');document.body.classList.toggle('skip',skip)}
function stopCine(run=true){if(!cine)return;const e=cine.end;cine=null;havePrev=false;fovNow=0;document.body.classList.remove('cine','skip');$('card').classList.remove('on');finalMat.uniforms.dof.value=0;if(run&&e)e()}
function titleCard(a,b){const c=$('card');c.children[0].textContent=a;c.children[1].textContent=b;c.classList.add('on')}
/* a point in the plane's own frame */
const onPlane=(o,x,y,z)=>o.set(x,y,z).applyQuaternion(player.obj.quaternion).add(player.obj.position);
const local=(a,b,la,lb)=>t=>{onPlane(cPos,lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));onPlane(cLook,lerp(la[0],lb[0],t),lerp(la[1],lb[1],t),lerp(la[2],lb[2],t))};
const orbit=(p,r0,r1,h,a0,a1)=>t=>{const a=lerp(a0,a1,t),r=lerp(r0,r1,t),c=p();cPos.set(c.x+Math.sin(a)*r,c.y+h,c.z+Math.cos(a)*r);cLook.copy(c)};
function intro(){const tall=W<H,B=base();titleCard(mission().name,B.name+' · '+map.name);sfx.sting('rise');
  playCine([{d:2.8,fov:36,dof:1,cam:local([-8,-1.2,tall?-24:-17],[4,-.9,tall?-22:-15],[0,.2,-4],[0,.4,-4])},{d:2.2,fov:34,dof:1,cam:local([7,.2,tall?22:15],[4,1.6,tall?19:12.5],[0,.1,4],[0,.3,3])},
    {d:3,fov:tall?80:64,dof:.3,on:()=>$('card').classList.remove('on'),cam:local([-17,1.5,10],[0,5.5,tall?36:27],[0,1,-6],[0,0,-90])}],{skip:true})}
function heliIntro(){titleCard(mission().name,map.name);sfx.sting('rise');const c=()=>convoy.cars[VIP].pos;
  playCine([{d:3,fov:50,dof:0,cam:t=>{const[x,z,h]=onRoute(convoy.s-(VIP-2)*GAP+34-t*20);cPos.set(x+Math.cos(h)*7,streets.y+3.2+t*2,z-Math.sin(h)*7);cLook.copy(c()).y+=3}},{d:3,fov:58,dof:0,on:()=>$('card').classList.remove('on'),cam:t=>{const[x,z,h]=onRoute(convoy.s-VIP*GAP+260-t*90);cPos.set(x+Math.cos(h)*4,streets.y+44+t*22,z-Math.sin(h)*4);cLook.copy(c())}},{d:2.6,fov:54,dof:0,on:()=>$('card').classList.remove('on'),cam:t=>{const p=player.obj.position;cPos.set(p.x-Math.sin(aimYaw+.9-t*.5)*30,p.y+3-t*5,p.z-Math.cos(aimYaw+.9-t*.5)*30);cLook.copy(p)}}],{skip:true})}
function killShot(p){const K=p.clone(),P=player.obj.position,d=cA.copy(P).sub(K).setY(0).normalize().clone(),s=Math.random()<.5?-1:1;
  return{d:2.1,fov:42,dof:.35,ramp:[[0,1],[.12,.14],[1.25,.16],[1.6,1.6],[2.1,1.2]],cam:t=>{cPos.copy(K).addScaledVector(d,58-t*10);cPos.x+=-d.z*s*(34-t*16);cPos.z+=d.x*s*(34-t*16);cPos.y+=9+t*5;cLook.copy(K)}}}
/* runs after the normal camera; dt is real time, so slow motion does not slow the camera */
function cineStep(dt){killCd=Math.max(0,killCd-dt);rampCd=Math.max(0,rampCd-dt);if(rampT>=0){rampT+=dt;if(rampT>3.7)rampT=-1}
  {const q=cine&&cine.shots[cine.i];if(q?.ramp)timeK=curve(q.ramp,cine.t);else if(!cine&&rampT>=0)timeK=curve(RAMP,rampT);else timeK=lerp(timeK,cine?q.slow??cine.slow:1,1-Math.exp(-dt*(cine?14:5)))}
  if(state==='over'&&cine)player.obj.position.addScaledVector(player.vel,dt*timeK);
  if(!cine)return;if(state!=='dead')player.obj.visible=true;const q=cine.shots[cine.i];if(q.on){q.on();q.on=null}
  q.cam(cE(clamp(cine.t/q.d,0,1)));const g=groundAt(cPos.x,cPos.z)+1.1;if(cPos.y<g)cPos.y=g;
  cPos.x+=Math.sin(now*1.7)*.05;cPos.y+=Math.sin(now*2.3+1)*.04;camera.position.copy(cPos);camera.up.set(0,1,0);camera.lookAt(cLook);setFov(q.fov*(W<H&&q.fov<60?1.3:1),1);
  const F=finalMat.uniforms;F.dof.value=q.dof||0;const dp=cPos.distanceTo(player.obj.position);F.focus.value=dp<80?dp:cPos.distanceTo(cLook);
  cine.t+=dt;if(cine.t>=q.d){cine.t=0;havePrev=false;if(++cine.i>=cine.shots.length)stopCine()}}
addEventListener('pointerdown',e=>{if(cine?.skip&&state!=='paused'){e.stopPropagation();e.preventDefault();stopCine()}},true);
addEventListener('keydown',e=>{if(cine?.skip&&state!=='paused'){e.stopPropagation();stopCine()}},true);
function scoreLevel(){if(state==='hangar'||state==='over'||state==='choose')return 0;if(turret)return enemies.length?2:1;if(player.phase!=='air')return 1;
  const p=player.obj.position;if(missiles.some(m=>!m.friendly&&m.target===player)||player.hp<craft().hp*.35)return 3;return enemies.some(e=>e.obj.position.distanceToSquared(p)<9e6)?(allies.length||kills>2?3:2):1}
function placeCamera(k){const P=player.obj,asp=camera.aspect;
  if(state==='hangar'&&turret){const a=.75+Math.sin(now*.12)*.6,R=turret.car?.62:1;turret.root.visible=true;camera.position.copy(turret.root.position).add(camOff.set(Math.sin(a+(R<1?2.4:0))*24*R,10*R-(R<1?1.6:0),Math.cos(a+(R<1?2.4:0))*24*R));camera.up.set(0,1,0);camera.lookAt(tv.copy(P.position));return}
  if(state==='hangar'){const a=2.45+Math.sin(now*.12)*.55,r=asp<1?33:27;camera.position.copy(P.position).add(camOff.set(Math.sin(a)*r,6.5,Math.cos(a)*r));camera.up.set(0,1,0);camera.lookAt(tv.copy(P.position));return}
  if(flying()){if(state==='dead'||state==='choose')return;P.visible=true;const f=h1.set(-Math.sin(aimYaw),0,-Math.cos(aimYaw)),tall=asp<1;
    if(S.view==='cockpit'&&!cine){camera.position.copy(P.position).addScaledVector(f,7).y-=1.2;camera.quaternion.copy(P.quaternion);setFov(W<H?70:52,k)}
    else{let d=tall?34:27;const lift=8.5-aimPitch*9;for(let q=0;q<7;q++){camera.position.copy(P.position).addScaledVector(f,-d).y+=lift;if(groundAt(camera.position.x,camera.position.z)<camera.position.y-1.5)break;d*=.72}
      camera.up.set(0,1,0);tv.copy(fwd(P)).multiplyScalar(170).add(P.position).y-=16*Math.cos(aimPitch);camera.lookAt(tv);setFov(W<H?80:64,k)}
    if(shake>0)camera.position.add(rv(shake*.3));return}
  if(!(mano&&mano.k==='cobra'))camQ.slerp(P.quaternion,mano&&mano.k==='roll'?k*.3:k);
  if(look.id===null){look.x*=1-k*.6;look.y*=1-k*.6}
  if(turret){const t=turret.root.position;if(state==='dead'||state==='choose'){turret.root.visible=true;return}
    const inside=S.view==='cockpit';turret.root.visible=!inside;
    if(inside){camera.position.copy(turret.car?P.position:t).y+=turret.car?.9:5.2;camera.quaternion.copy(P.quaternion)}
    else{{const R=turret.car?.74:1;camera.position.set(Math.sin(aimYaw)*21*R,(9.5-Math.max(0,aimPitch)*3.5)*(R<1?.8:1),Math.cos(aimYaw)*21*R)}camera.position.add(t);camera.up.set(0,1,0);tv.copy(fwd(P)).multiplyScalar(160).add(P.position);if(turret.car)tv.y-=24*Math.cos(aimPitch);camera.lookAt(tv)}
    if(turret.car){const g=groundAt(camera.position.x,camera.position.z)+1.6;if(camera.position.y<g)camera.position.y=g}
    if(shake>0)camera.position.add(rv(shake*.25));return}
  if(S.view==='cockpit'&&state==='play'&&!cine){P.visible=false;const pl=craft();camera.position.set(0,1.7,pl.canopyZ-.4).applyQuaternion(P.quaternion).add(P.position);camera.quaternion.copy(P.quaternion);camera.up.set(0,1,0);camQ.copy(P.quaternion);setFov(W<H?80:64);
    if(shake>0)camera.position.add(rv(shake*.12));return}
  if(state==='play')P.visible=true;
  if(state!=='dead'&&state!=='choose'){const ground=player.phase==='parked'||player.phase==='roll';
    const view=ground?'chase':S.view,base=W<H?80:64,rush=clamp((player.speed-230)/200,0,1);let fov=base+rush*9;
    if(view==='wing'){camera.position.copy(P.position).add(camOff.set(asp<1?12:14,3,asp<1?13:9).applyQuaternion(P.quaternion));camera.up.set(0,1,0).applyQuaternion(P.quaternion);camera.lookAt(tv.set(-5,.5,-16).applyQuaternion(P.quaternion).add(P.position))}
    else if(view==='nose'){camera.position.copy(P.position).add(camOff.set(4,3.2,asp<1?-30:-23).applyQuaternion(camQ));camera.up.set(0,1,0).applyQuaternion(camQ);camera.lookAt(tv.set(0,1,12).applyQuaternion(P.quaternion).add(P.position))}
    else if(view==='flyby'){ // a spot ahead on the flight path that the plane roars past
      if(!flyAt||flyAt.distanceTo(P.position)>Math.max(420,player.speed*2.1)){const side=V(1,0,0).applyQuaternion(P.quaternion).setY(0).normalize();flyAt=P.position.clone().addScaledVector(player.vel,1.5).addScaledVector(side,(Math.random()<.5?-1:1)*rnd(16,30));flyAt.y+=rnd(-9,8);flyAt.y=Math.max(flyAt.y,groundAt(flyAt.x,flyAt.z)+4);havePrev=false;fovNow=0}
      camera.position.copy(flyAt);camera.up.set(0,1,0);camera.lookAt(P.position);fov=clamp(2*Math.atan(19/Math.max(flyAt.distanceTo(P.position),1))*57.3*(asp<1?1.5:1),9,base)}
    else if(view==='target'&&(lockTarget||enemies.length)){const e=lockTarget||enemies.reduce((a,b)=>a.obj.position.distanceTo(P.position)<b.obj.position.distanceTo(P.position)?a:b);
      tv.copy(e.obj.position).sub(P.position).normalize();tgtDir.lerp(tv,k*.8).normalize();camera.position.copy(P.position).addScaledVector(tgtDir,asp<1?-38:-29);camera.position.add(tv.set(0,1,0).addScaledVector(tgtDir,-tgtDir.y).normalize().multiplyScalar(9));camera.up.set(0,1,0);camera.lookAt(tv.copy(tgtDir).multiplyScalar(140).add(P.position))}
    else{const near=view==='close',dist=(near?(asp<1?23:17):(asp<1?36:27))+rush*4;camOff.set(0,ground?5.5:near?4:6.2,dist);
      if(look.x||look.y)camOff.applyEuler(lookE.set(look.y,look.x,0,'YXZ'));
      camera.position.copy(P.position).add(camOff.applyQuaternion(camQ));camera.up.set(0,1,0).applyQuaternion(camQ);
      const far=clamp(1-(Math.abs(look.x)+Math.abs(look.y))*2.5,0,1);camera.lookAt(tv.set(0,0,-90*far).applyQuaternion(mano&&mano.k==='cobra'?camQ:P.quaternion).add(P.position))}
    camera.up.set(0,1,0);setFov(fov,view==='flyby'?1:k)}
  if(shake>0)camera.position.add(rv(shake*.6));
  const floor=groundAt(camera.position.x,camera.position.z)+2.5;if(camera.position.y<floor)camera.position.y=floor}

/* ── HUD ── */
const hud=$('hud'),g=hud.getContext('2d');let W=0,H=0,dpr=1;
function project(p){const v=p.clone().applyMatrix4(camera.matrixWorldInverse);const behind=v.z>0;v.applyMatrix4(camera.projectionMatrix);let x=(v.x*.5+.5)*W,y=(-v.y*.5+.5)*H;if(behind){x=W-x;y=H-y}return{x,y,behind}}
function drawHUD(){
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);if(state!=='play'&&state!=='dead')return;
  const P=player.obj,G='#9dffd0',R='#ff5a4d',A='#ffc45e',air=player.phase==='air';g.lineWidth=1.6;g.textBaseline='middle';
  const txt=(s,x,y,size=14,c=G,al='center')=>{s=tr(s);g.font=`700 ${size}px system-ui,Tahoma,sans-serif`;g.textAlign=al;g.direction='rtl';if(al!=='center'||getLang()!=='ar')g.direction='ltr';let L=[s];if(al==='center'&&s.length>22&&g.measureText(s).width>W-20){const m=s.length/2,i=[...s.matchAll(/ /g)].map(q=>q.index).sort((p,q)=>Math.abs(p-m)-Math.abs(q-m))[0];if(i)L=[s.slice(0,i),s.slice(i+1)]}
    L.forEach((l,i)=>{const Y=y+i*size*1.3;g.fillStyle='rgba(0,0,0,.55)';g.fillText(l,x+1,Y+1);g.fillStyle=c;g.fillText(l,x,Y)})};
  const ring=(x,y,r,c)=>{g.strokeStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.stroke()};
  const arrow=(p,c)=>{const a=Math.atan2(p.y-H/2,p.x-W/2),r=Math.min(W,H)*.36;g.save();g.translate(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r);g.rotate(a);g.fillStyle=c;g.beginPath();g.moveTo(11,0);g.lineTo(-6,7);g.lineTo(-6,-7);g.fill();g.restore()};
  const off=p=>p.behind||p.x<0||p.x>W||p.y<0||p.y>H;
  // tracer streaks, drawn over the 3D view so the guns always read on a small screen
  g.lineCap='round';g.globalCompositeOperation='lighter';
  for(const b of bullets){const a=project(b.p),c=project(b.p.clone().addScaledVector(b.v,-Math.min(.055,(b.mine?1.6:1.3)-b.life+.014)));if(a.behind||c.behind||off(a)&&off(c))continue;
    const k=clamp(260/b.p.distanceTo(camera.position),.35,1.6);
    for(const[w,col]of b.mine?[[7,'rgba(255,140,20,.35)'],[2.6,'#ffd24a'],[1,'#fff']]:[[7,'rgba(255,30,20,.35)'],[2.4,'#ff4a36'],[.8,'#ffd0c0']]){g.lineWidth=w*k;g.strokeStyle=col;g.beginPath();g.moveTo(c.x,c.y);g.lineTo(a.x,a.y);g.stroke()}}
  g.globalCompositeOperation='source-over';g.lineWidth=1.6;g.lineCap='butt';
  if(state==='play'&&air&&(turret||flying())&&S.view==='cockpit'){const cx=W/2,cy=H/2,r=Math.min(W,H)*.42;g.strokeStyle='rgba(157,255,208,.55)';for(const k of[1,.55]){g.beginPath();g.arc(cx,cy,r*k,0,7);g.stroke()}
    g.beginPath();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){g.moveTo(cx+dx*30,cy+dy*30);g.lineTo(cx+dx*r*1.08,cy+dy*r*1.08)}for(let i=1;i<5;i++){g.moveTo(cx-6,cy+30+i*r*.13);g.lineTo(cx+6,cy+30+i*r*.13)}g.stroke();
    const gr=g.createRadialGradient(cx,cy,r*1.15,cx,cy,r*1.7);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,8,4,.85)');g.fillStyle=gr;g.fillRect(0,0,W,H);g.strokeStyle=G;
    txt('AZ '+((-aimYaw*180/Math.PI%360+360)%360|0)+'°   EL '+(aimPitch*180/Math.PI|0)+'°',cx,cy+r*.8,12)}
  if(state==='play'&&air){const c=project(P.position.clone().addScaledVector(fwd(P),700));
    if(input.gun||keys.Space){ring(c.x,c.y,7,A)}
    if(hitT>0){g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();for(const a of[-1,1])for(const b of[-1,1]){g.moveTo(c.x+a*6,c.y+b*6);g.lineTo(c.x+a*16,c.y+b*16)}g.stroke();g.lineWidth=1.6}ring(c.x,c.y,15,G);g.fillStyle=G;g.fillRect(c.x-1.5,c.y-1.5,3,3);g.beginPath();for(const[dx,dy]of[[1,0],[-1,0],[0,-1]]){g.moveTo(c.x+dx*15,c.y+dy*15);g.lineTo(c.x+dx*25,c.y+dy*25)}g.stroke()}
  for(const e of enemies){const p=project(e.obj.position),d=e.obj.position.distanceTo(P.position),lk=e===lockTarget,tag=e.name?'\u2068'+e.name+'\u2069 · ':e.type==='bomber'?'قاذفة ':e.type==='sam'?'منصة ':'';
    if(!off(p)){const s=clamp(9000/d,11,34),col=lk&&lockT>=1?R:lk?A:'#ff9a8a';g.strokeStyle=col;
      g.beginPath();for(const sx of[-1,1])for(const sy of[-1,1]){g.moveTo(p.x+sx*s,p.y+sy*s*.45);g.lineTo(p.x+sx*s,p.y+sy*s);g.lineTo(p.x+sx*s*.45,p.y+sy*s)}g.stroke();
      txt(tag+Math.round(d)+' م',p.x,p.y+s+11,11,col);
      if(e.net){g.fillStyle='rgba(0,0,0,.45)';g.fillRect(p.x-s,p.y-s-6,s*2,3);g.fillStyle=e.shield?'#fff':R;g.fillRect(p.x-s,p.y-s-6,s*2*e.h,3)}
      if(e.type!=='fighter'){g.fillStyle=R;g.fillRect(p.x-s,p.y-s-6,s*2*clamp(e.hp/(e.type==='sam'?40:110),0,1),3)}
      if(lk){if(lockT<1)ring(p.x,p.y,s*(2.6-lockT*1.6),A);else{txt('مقفول',p.x,p.y-s-14,13,R);ring(p.x,p.y,s*1.45,R)}}}
    else if(d<4500||e.type!=='fighter')arrow(p,R)}
  for(const al of allies){const p=project(al.obj.position);if(!off(p)){g.strokeStyle='#5ab4ff';ring(p.x,p.y,7,'#5ab4ff');txt(al.name||'دعم',p.x,p.y-15,al.name?12:10,'#8fd0ff');if(al.net){g.fillStyle='#5ab4ff';g.fillRect(p.x-12,p.y+10,24*al.h,3)}}}
  if(rings.length){const p=project(rings[0].position);if(off(p))arrow(p,G);else txt(Math.round(P.position.distanceTo(rings[0].position))+' م',p.x,p.y,13,G)}
  warn=missiles.some(m=>!m.friendly&&!m.vic);
  for(const m of missiles)if(!m.friendly&&!m.vic){const p=project(m.obj.position);if(!p.behind)ring(p.x,p.y,8,R);if(Math.floor(now*6)%2)txt('⚠ صاروخ! أطلق الشعلات',W/2,H*.27,18,R)}
  // score panel
  const M=mission();
  txt('◉ '+(S.admin?'∞':S.tokens),16,22,17,A,'left');txt('+'+earned+'   '+score,16,43,12,'#fff','left');
  const bw=Math.min(150,W*.3),bx=W-16-bw;
  const bar=(y,v,c,l)=>{g.fillStyle='rgba(0,0,0,.45)';g.fillRect(bx,y,bw,6);g.fillStyle=c;g.fillRect(bx,y,bw*v,6);txt(l,bx-8,y+3,11,'#fff','right')};
  const hp=player.hp/maxHp();bar(18,hp,hp<.35?R:G,'HP');if(!turret)bar(32,player.boost,A,'AB');
  txt('◆ '+player.missiles+(player.flareCd>0?'   FLARE …':'   FLARE ✓'),W-16,54,12,'#fff','right');
  const sy=H/2+Math.min(H*.25,140);if(!turret&&S.view!=='cockpit'){txt(Math.round(player.speed*3.6)+' كم/س',W/2-80,sy,13);txt(Math.round(P.position.y)+' م',W/2+80,sy,13)}
  if(turret?.car&&state==='play')txt(Math.round(Math.abs(car.v)*3.6)+' كم/س',W-56,80,15,'#fff');
  if(!turret){const a=Math.atan2(wind.dir.x,-wind.dir.y)-Math.atan2(fwd(P).x,-fwd(P).z),wx=W-28,wy=78;
    g.save();g.translate(wx,wy);g.rotate(a);g.strokeStyle='#cfe8ff';g.beginPath();g.moveTo(0,9);g.lineTo(0,-9);g.moveTo(-5,-3);g.lineTo(0,-9);g.lineTo(5,-3);g.stroke();g.restore();
    txt(Math.round(wind.speed*3.6)+' كم/س ريح',wx-14,wy,11,'#cfe8ff','right');
    if(air&&state==='play'&&!flying()){txt('G '+(player.g||1).toFixed(1)+'   α '+Math.round(player.alpha||0)+'°',W-16,97,12,(player.g||1)>6?A:'#fff','right');if(player.stall)txt('⚠ انهيار رفع! نزّل المقدمة',W/2,H*.33,18,A)}}
  if(convoy&&state==='play'){const L=convoy.cars[VIP].pos,p=project(tv.copy(L).setY(L.y+5)),k=convoyHp(),v=convoy.cars[VIP].hp/CAR_HP[VIP],c=v<.35||k<.4?R:'#5ab4ff';
    if(off(p))arrow(p,'#5ab4ff');else{for(const q of convoy.cars)if(!q.dead&&(q===convoy.cars[VIP]||q.pos.distanceToSquared(P.position)<62500)){const s=project(tv.copy(q.pos).setY(q.pos.y+4.6));if(!off(s)){g.fillStyle=q===convoy.cars[VIP]?A:'#5ab4ff';g.beginPath();g.moveTo(s.x,s.y);g.lineTo(s.x-5,s.y-8);g.lineTo(s.x+5,s.y-8);g.fill()}}txt('VIP',p.x,p.y-16,11,A)}
    const bw2=Math.min(220,W*.4),y=W<600?140:58;g.fillStyle='rgba(0,0,0,.5)';g.fillRect(W/2-bw2/2,y,bw2,7);g.fillStyle=c;g.fillRect(W/2-bw2/2,y,bw2*k,7);g.fillStyle=A;g.fillRect(W/2-bw2/2,y+9,bw2*v,3);
    txt(`الموكب ${Math.round(k*100)}% · ${convoy.cars.filter(q=>!q.dead).length} سيارات`,W/2,y+23,11,'#fff')}
  if(escort&&state==='play'){const p=project(escort.obj.position),d=Math.round(P.position.distanceTo(escort.obj.position)),k=escort.hp/escort.max,c=k<.35?R:'#5ab4ff';
    if(!off(p)){const s=clamp(14000/d,14,40);g.strokeStyle=c;g.strokeRect(p.x-s,p.y-s*.6,s*2,s*1.2);txt('طيارة النقل',p.x,p.y-s*.6-11,11,'#bfe0ff')}else arrow(p,'#5ab4ff');
    const bw2=Math.min(220,W*.4),y=W<600?140:58;g.fillStyle='rgba(0,0,0,.5)';g.fillRect(W/2-bw2/2,y,bw2,7);g.fillStyle=c;g.fillRect(W/2-bw2/2,y,bw2*k,7);
    txt(`النقل ${Math.round(k*100)}% · باقي ${Math.max(0,(escort.obj.position.z-escort.end)/1000).toFixed(1)} كم`,W/2,y+19,11,'#fff')}
  if(!turret&&air&&state==='play'&&player.gearDown){const A=approach(P.position),p=project(V(A.T.x,A.T.y+3,A.T.z));if(off(p))arrow(p,G);else{g.strokeStyle=G;g.beginPath();g.moveTo(p.x,p.y-12);g.lineTo(p.x+9,p.y);g.lineTo(p.x,p.y+12);g.lineTo(p.x-9,p.y);g.closePath();g.stroke()}
    txt((player.auto?'هبوط تلقائي · ':'المدرج ')+Math.round(A.d)+' م · ارتفاعك '+Math.max(0,Math.round(P.position.y-A.T.y-2))+' م',W/2,H*.2,13,player.auto?G:A.d<5200?'#fff':A)}
  // radar
  const rr=40,cx=16+rr,cy=60+rr,h=fwd(P),yaw=Math.atan2(h.x,-h.z);
  g.fillStyle='rgba(0,20,14,.5)';g.beginPath();g.arc(cx,cy,rr,0,7);g.fill();ring(cx,cy,rr,'rgba(157,255,208,.6)');ring(cx,cy,rr/2,'rgba(157,255,208,.25)');
  const blip=(q,c,s)=>{const dx=q.x-P.position.x,dz=q.z-P.position.z,a=Math.atan2(dx,-dz)-yaw,d=Math.min(Math.hypot(dx,dz)/(flying()?1100:5000),1)*(rr-4);g.fillStyle=c;g.fillRect(cx+Math.sin(a)*d-s/2,cy-Math.cos(a)*d-s/2,s,s)};
  for(const al of allies)blip(al.obj.position,'#5ab4ff',4.5);for(const b of map.bases)blip(b,b.id===S.base?'#5ab4ff':'#7a93a8',7);for(const e of enemies)blip(e.obj.position,R,e.type==='fighter'?4.5:7);if(rings.length)blip(rings[0].position,G,6);if(escort)blip(escort.obj.position,'#fff',7);if(convoy)for(const q of convoy.cars)if(!q.dead)blip(q.pos,q===convoy.cars[VIP]?A:'#fff',q===convoy.cars[VIP]?5:2.5);
  g.fillStyle=G;g.beginPath();g.moveTo(cx,cy-6);g.lineTo(cx-4,cy+4);g.lineTo(cx+4,cy+4);g.fill();
  const goal=turret?`${M.name} · الموجة ${Math.max(wave,1)}${M.goal?' من '+M.goal:''}`:online?.sum?`أزرق ${online.sum[0]} : ${online.sum[1]} أحمر · من ${M.goal}`:M.goal?`${M.name} · ${progress} من ${M.goal}`:M.name;txt(goal,W/2,W<600?120:18,13,'#fff');
  if(online)netHUD(txt);
  if(!online&&!turret&&S.mission==='rings')txt(time.toFixed(1)+' ث',W/2,36,13,A);
  if(bannerT>0&&state==='play')txt(banner,W/2,W<600?(convoy?196:188):(escort||convoy?98:S.mission==='rings'?58:44),W<600?14:17,'#fff');
  if(!turret&&!flying()&&mano?.k!=='low'&&air&&state==='play'&&P.position.y<groundAt(P.position.x,P.position.z)+110&&fwd(P).y<.05)txt('ارتفع!',W/2,H*.38,24,R)}

/* ── quality + resize ── */
const QS=[{scale:.65,cloud:.4,steps:26,grass:6500,ssr:0,levels:6,pr:1,msaa:0,shadow:0,trees:.25,hero:110},{scale:1,cloud:.5,steps:48,levels:7,pr:1.6,msaa:4,shadow:2048,grass:22000,ssr:24,trees:.8,hero:230},{scale:1,cloud:.65,steps:72,levels:7,pr:2.2,msaa:4,shadow:4096,grass:52000,ssr:36,trees:1,hero:340}];
let Q=QS[S.q]||QS[1],autoScale=1;
function applyQuality(){Q=QS[S.q];autoScale=1;sun.castShadow=!!Q.shadow;if(Q.shadow&&sun.shadow.mapSize.x!==Q.shadow){sun.shadow.mapSize.set(Q.shadow,Q.shadow);sun.shadow.map?.dispose();sun.shadow.map=null}
  if(sceneRT.samples!==Q.msaa){sceneRT.samples=Q.msaa;sceneRT.dispose()}resetTerrain();resize()}
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2.5);hud.width=W*dpr;hud.height=H*dpr;
  const k=Math.min(devicePixelRatio||1,Q.pr)*Q.scale*autoScale;let w=Math.round(W*k),h=Math.round(H*k);
  const cap=Math.sqrt(Math.min(1,(S.q===2?5e6:2.6e6)/(w*h)));w=Math.max(2,Math.round(w*cap));h=Math.max(2,Math.round(h*cap));
  renderer.setPixelRatio(1);renderer.setSize(w,h,false);
  sceneRT.setSize(w,h);compRT.setSize(w,h);const cw=Math.max(2,Math.round(w*Q.cloud)),ch=Math.max(2,Math.round(h*Q.cloud));cloudRT.setSize(cw,ch);ssrRT.setSize(w>>1||1,h>>1||1);
  bloomA.setSize(w>>2||1,h>>2||1);bloomB.setSize(w>>2||1,h>>2||1);glowRT.forEach((p,i)=>p.forEach(r=>r.setSize(w>>(3+i)||1,h>>(3+i)||1)));rayA.setSize(w>>2||1,h>>2||1);rayB.setSize(w>>2||1,h>>2||1);
  compMat.uniforms.texel.value.set(.6/cw,.6/ch);brightMat.uniforms.texel.value.set(1/w,1/h);pMat.uniforms.res.value.set(w,h);
  cloudMat.uniforms.steps.value=Q.steps;camera.aspect=W/H;camera.fov=W<H?80:64;frameCamera()}
function frameCamera(){if(state==='hangar'){const land=W>H;camera.setViewOffset(W,H,land?Math.min(400,W*.5)/2:0,land?0:H*.27,W,H);camera.fov=land?52:80}else{camera.clearViewOffset();camera.fov=W<H?80:64}camera.updateProjectionMatrix()}
addEventListener('resize',()=>resize());

/* ── frame ── */
const prevVP=new THREE.Matrix4(),prevPos=V(),tmpM=new THREE.Matrix4(),sunP=V();let havePrev=false;
let noDraw=false;const gF=V(),gP={pos:null,gnd:0};
function render(dt){if(noDraw){frameCamera();return}
  const P=player.obj.position,low=P.y-groundAt(P.x,P.z)<160,ext=low?150:35;
  sun.target.position.copy(P);sun.position.copy(P).addScaledVector(sunDir,600);const sc=sun.shadow.camera;if(sc.right!==ext){Object.assign(sc,{left:-ext,right:ext,top:ext,bottom:-ext});sc.updateProjectionMatrix()}
  camera.updateMatrixWorld();
  if(turret){turret.radars.forEach(r=>r.rotation.y+=dt*3.2);turret.spin.forEach(b=>b.rotation.z+=dt*((input.gun||keys.Space)&&state==='play'?38:0))}
  U.invProj.value.copy(camera.projectionMatrixInverse);U.camRot.value.extractRotation(camera.matrixWorld);U.camPos.value.copy(camera.position);
  U.haze.value=map.haze;cloudMat.uniforms.cover.value=map.cover*.62;skyPhoto(map.key);
  waterFx(dt);landFx(dt);
  camera.getWorldDirection(gF);gP.pos=P;gP.gnd=groundAt(camera.position.x,camera.position.z);grass.update(camera.position,gF,gP,map,clip.levels,clip.ready,now,sss,Q.grass);
  sea.position.set(Math.round(camera.position.x/5)*5,0,Math.round(camera.position.z/5)*5);seaU.amp.value=map.city?.42:.45+wind.base/11;seaU.t.value=now;flameMat.uniforms.t.value=now;spin(now);
  cloudMat.uniforms.time.value=now;pMat.uniforms.time.value=now;pMat.uniforms.light.value.copy(sunColor).multiplyScalar(.75).add(ambSky);
  flushParticles();
  sss.sunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);sss.sunC.value.copy(sunColor);
  {const F=FOG[S.map],u=cloudMat.uniforms;u.fogD.value=F[0]*[0,1,2.4][S.fog];u.fogBase.value=F[1];u.fogH.value=F[2];u.fogTint.value.setRGB(...F[3])}
  renderer.setRenderTarget(sceneRT);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);
  U.vp.value.copy(U.camRot.value).invert().premultiply(camera.projectionMatrix);
  {const on=S.refl&&Q.ssr;compMat.uniforms.reflK.value=on?1:0;if(on){const u=ssrMat.uniforms;u.tW.value=sea.material.normalMap;u.tm.value=now;u.steps.value=Q.ssr;pass(ssrMat,ssrRT)}}
  pass(cloudMat,cloudRT);pass(compMat,compRT);renderer.setRenderTarget(compRT);renderer.render(pScene,camera);
  pass(brightMat,bloomA);
  for(let i=1;i<=2;i++){blurMat.uniforms.tColor.value=bloomA.texture;blurMat.uniforms.dir.value.set(i/bloomA.width,0);pass(blurMat,bloomB);
    blurMat.uniforms.tColor.value=bloomB.texture;blurMat.uniforms.dir.value.set(0,i/bloomA.height);pass(blurMat,bloomA)}
  wideBloom();
  const F=finalMat.uniforms,T=timeP;F.glow.value={noon:.1,golden:.22,dusk:.3,blue:.36,night:.42}[tod];
  tmpM.copy(U.camRot.value).invert().premultiply(camera.projectionMatrix);
  if(havePrev){F.prevVP.value.copy(prevVP);F.camDelta.value.copy(camera.position).sub(prevPos)}else{F.prevVP.value.copy(tmpM);F.camDelta.value.set(0,0,0)}
  F.blur.value=state==='play'?clamp(.011/Math.max(dt,.008),0,1)*.75*[0,1,1.9][S.blur]:0;
  F.expo.value=T.exp;F.grade.value.fromArray(T.grade);F.lift.value.fromArray(T.lift);F.sat.value=T.sat;F.hurt.value=hurt*.8;F.time.value=now%10;
  F.boost.value=state==='play'?clamp((player.speed-245)/150,0,1):0;
  sunP.copy(camera.position).addScaledVector(sunDir,1000).project(camera);
  F.sunUv.value.set(sunP.x*.5+.5,sunP.y*.5+.5);F.rays.value=sunP.z<1?clamp(2.1-Math.hypot(sunP.x,sunP.y),0,1)*(map.city?.6:1):0;if(F.rays.value>0)sunShafts(F.sunUv.value);
  night.value={noon:0,golden:.5,dusk:1.1,blue:.95,night:1.25}[tod];
  pass(finalMat,null);
  if(!turret&&!flying()&&S.view==='cockpit'&&(state==='play'||state==='paused'))cockpit();
  prevVP.copy(tmpM);prevPos.copy(camera.position);havePrev=true}
function cockpit(){
  const o=player.obj,q=o.quaternion,f=fwd(o),r=V(1,0,0).applyQuaternion(q),u=V(0,1,0).applyQuaternion(q),yaw=Math.atan2(f.x,-f.z);
  const blips=[];const add=(p,c)=>{const dx=p.x-o.position.x,dz=p.z-o.position.z,a=Math.atan2(dx,-dz)-yaw,d=Math.min(Math.hypot(dx,dz)/4000,1);blips.push([Math.sin(a)*d,-Math.cos(a)*d,c])};
  enemies.forEach(e=>add(e.obj.position,'#ff5a4d'));allies.forEach(a=>add(a.obj.position,'#5ab4ff'));
  renderCockpit({aspect:W/H,quat:q,sunDir,sunColor,expo:timeP.exp,ix:player.roll,iy:player.pitch*(S.invert?1:-1),thrust:input.boost?1:player.phase==='parked'?0:clamp((player.thr??.8)/1.1,0,1),t:now,g:player.g,hdg:Math.atan2(f.x,-f.z),agl:o.position.y-groundAt(o.position.x,o.position.z),bow:!shapeOf(S.plane).D.gold,shake,warn:warn||player.hp<maxHp()*.3,blips,
    roll:Math.atan2(-r.y,u.y),pitch:Math.asin(clamp(f.y,-1,1)),speed:Math.round(player.speed*3.6),alt:Math.round(o.position.y),mis:player.missiles,flare:player.flareCd<=0,hp:player.hp/maxHp(),boost:player.boost})}
const setT=(e,s)=>{const t=tr(s);if(e.textContent!==t)e.textContent=t};
function step(real){const dt=real*timeK;
  if(state!=='paused'){tick(dt);wind.base=WIND[S.map];wind.update(now);update(dt);moveSurfaces(player.obj,player.roll||0,player.pitch||0,player.gearDown?1:0,dt);placeCamera(1-Math.exp(-dt*5.5));if(state!=='paused')cineStep(real);if(state==='hangar'){finalMat.uniforms.dof.value=S.cine&&!turret?.5:0;finalMat.uniforms.focus.value=camera.position.distanceTo(player.obj.position)}sfx.music(scoreLevel(),radioT>0)}
  if(window.__cam){const c=window.__cam;camera.clearViewOffset();camera.position.set(c[0],c[1],c[2]);camera.up.set(0,1,0);camera.lookAt(c[3],c[4],c[5])}
  if(state==='play')chatter(dt);sfx.tick();drawHeli(dt);if(convoy)convoy.f.draw(camera.position,now);updateTerrain(player.obj.position,6,Q);updateTrees(camera.position,Q);if(state!=='paused')updateSand(dt);render(dt);drawHUD();
  if(state==='play'){const air=player.phase==='air'||player.phase==='land';setT($('bBoost'),flying()?'سرعة':air?'حارق':cleared?'إقلاع':asked?'انتظر…':'اطلب الإذن');$('pad').classList.toggle('ground',!air);$('bBoost').hidden=!!turret;thrEl.hidden=!!turret;setT($('bCam'),turret||flying()?(S.view==='cockpit'?'خارجي':'داخلي'):VIEWS[S.view]);$('bMove').hidden=!!turret||flying()||player.phase!=='air';$('bMove').classList.toggle('cd',!!mano||manCd>0);if($('bMove').hidden)$('moves').hidden=true;$('bGear').hidden=!!turret||flying()||!air||!!online;$('bGear').classList.toggle('on',!!player.gearDown)}}
let last=0,acc=0,frames=0,running=true;
function loop(t){if(!running)return;requestAnimationFrame(loop);const raw=(t-last)/1000;last=t;step(clamp(raw,0,.05)||.016);
  if(state==='play'&&raw<.5){acc+=raw;frames++;if(frames>=90){const fps=frames/acc;acc=frames=0;
    if(fps<33&&autoScale>.55){autoScale*=.85;resize()}else if(fps>57&&autoScale<1){autoScale=Math.min(1,autoScale*1.08);resize()}}}}

/* ── menus ── */
let tab=SITE?'net':'mission';
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!==undefined)e.innerHTML=html;return e};
function card(title,sub,on,fn,extra=''){const b=el('button','card',`<b>${title}</b><small>${sub}</small>${extra}`);b.setAttribute('aria-pressed',on);b.onclick=fn;return b}
const statBar=(l,v)=>`<i><span>${l}</span><em style="--v:${Math.round(v*100)}%"></em></i>`;
const shot=(c,img)=>{c.classList.add('photo');c.style.setProperty('--img',`url(./img/${img}.jpg)`)};
/* over the city the golden hour hangs lower and warmer */
function applyTime(){const n=S.time==='auto'?map.time:S.time;setTime(n,map.city&&n==='golden'?{el:11,az:-74,turb:1.25,exp:.98,grade:[1.12,.965,.9],sat:1.14}:null);havePrev=false}
function renderMenu(){
  const box=$('list');box.innerHTML='';$('tokens').textContent=S.admin?'∞':S.tokens;$('admin').setAttribute('aria-pressed',!!S.admin);
  [...$('tabs').children].forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
  const pick=fn=>()=>{fn();save();renderMenu()};
  const ri=myRank(),nx=RANKS[ri+1];$('rank').innerHTML=`<b>${insignia(ri)} ${RANKS[ri][0]}</b><em style="--v:${nx?Math.round((S.xp-RANKS[ri][1])/(nx[1]-RANKS[ri][1])*100):100}%"></em>`;
  const chips=(title,opts,cur,fn)=>{box.append(el('h3','',title));const r=el('div','row');for(const[v,l]of opts){const b=el('button','chip',l);b.setAttribute('aria-pressed',cur===v);b.onclick=pick(()=>fn(v));r.append(b)}box.append(r)};
  if(tab==='mission'){chips('دورك بالمعركة',[['pilot','طيار مقاتل'],['aa','دفاع جوي أرضي']],S.role,v=>{S.role=v;previewAA=null;if(flying()&&S.map!=='city'){S.map='city';setMap('city');applyTime()}makePlayer();havePrev=false});
    if(!flying())chips('طيارات الدعم معك',[[0,'بدون'],[1,'1'],[2,'2'],[3,'3']],S.wing,v=>S.wing=v);box.append(el('h3','','المهمة'));
    for(const[k,m]of Object.entries(aa()?AAMISSIONS:MISSIONS)){const c=card(m.name,m.desc+(m.bonus?` · مكافأة ${m.bonus} ◉`:''),(aa()?S.aaMission:S.mission)===k,pick(()=>{if(aa()){S.aaMission=k;return}const was=flying();S.mission=k;previewHeli=null;if(k==='convoy'&&S.map!=='city'){S.map='city';setMap('city');applyTime()}if(was!==flying()){makePlayer();havePrev=false}}));shot(c,m.img||(k==='waves'?'p_strike':'p_boot'));box.append(c)}}
  if(tab==='rank'){RANKS.forEach(([n,x],i)=>box.append(card(`${insignia(i)}  ${n}`,i<ri?'وصلتها':i===ri?(S.admin?'رتبتك الحالية · طور الأدمن':`رتبتك الحالية · ${S.xp} نقطة خبرة`):`بدك ${x} نقطة خبرة`,i===ri,()=>{})));box.prepend(el('p','help','كل إسقاط 10 خبرة (القاذفة 20)، وكل مهمة ناجحة 60. كل ترقية معها 5 توكن.'))}
  if(tab==='map'){const grid=el('div','grid');for(const[k,m]of Object.entries(MAPS)){const c=card(m.name,m.desc,S.map===k,pick(()=>{if(S.map===k)return;if(flying()&&k!=='city'){S.mission='free';S.map=k;setMap(k);applyTime();makePlayer();return}S.map=k;setMap(k);applyTime();park()}));shot(c,k==='deadsea'?'p_deadsea':k==='snow'?'p_snow':'m_'+k);grid.append(c)}box.append(grid);
    box.append(el('h3','',aa()?'مكان المدفع':'مكان الإقلاع'));for(const b of map.bases)box.append(card(b.name,b.carrier?(aa()?'على ظهر الحاملة':'إقلاع بالمنجنيق من البحر'):'مدرج أرضي وحظائر',base()===b,pick(()=>{S.base=b.id;park();havePrev=false})))}
  if(tab==='plane'&&aa()){box.append(el('h3','','منظومة الدفاع'));
    for(const[k,d]of Object.entries(AA_SYSTEMS)){const owned=hasAA(k);
      box.append(card(d.name,d.desc+' · '+tag(owned,d.price),(previewAA||S.aaSys)===k,pick(()=>{previewAA=k;if(owned){S.aaSys=k;previewAA=null}makePlayer()}),
        `<div class="stats">${statBar('الدرع',d.hp/420)}${statBar('الصواريخ',d.mis/20)}${statBar('المدفع',.0075/d.rate*d.dmg*d.muzzles.length/2+.12)}${statBar('المدى',d.range/7200)}</div>`))}
    if((previewAA||S.aaSys)==='cruiser')chips('لون اللاندكروزر',[['black','أسود'],['white','أبيض']],S.carColor,v=>{S.carColor=v;makePlayer()});
    box.append(el('h3','','طيارة الدعم فوقك'));}
  if(tab==='plane'&&flying()){box.append(el('h3','','الهليكوبترات'));for(const[k,p]of Object.entries(HELIS)){const owned=hasHeli(k);
      box.append(card(p.name,p.role+' · '+tag(owned,p.price),(previewHeli||S.heli)===k,pick(()=>{previewHeli=k;if(owned){S.heli=k;previewHeli=null}makePlayer()}),`<div class="stats">${statBar('السرعة',p.speed/80)}${statBar('التحمّل',p.hp/p.armor/330)}${statBar('المدفع',p.dmg/p.rof*p.muzzles.length/190)}${statBar('الصواريخ',p.mis/16)}</div><div class="perk">${p.perk}</div>`))}}
  if(tab==='plane'&&!flying())for(const[k,p]of Object.entries(PLANES).sort((a,b)=>a[1].price-b[1].price)){const owned=has(k);
    box.append(card(p.name,p.role+' · '+tag(owned,p.price),previewPlane===k,pick(()=>{previewPlane=k;if(owned)S.plane=k;makePlayer(k)}),
      `<div class="stats">${statBar('السرعة',(p.boost-120)/340)}${statBar('التسارع',p.acc/1.4)}${statBar('المناورة',p.turn/1.3)}${statBar('اللفة',p.roll/1.5)}${statBar('التحمّل',p.hp/p.armor/320)}${statBar('التسليح',(p.mis/10+Math.min(1,p.dmg/p.rof/120))/2)}</div><div class="perk">${p.perk} · أقصى ${Math.round(p.boost*3.6)} كم/س</div>`))}
  if(tab==='liv'){const grid=el('div','grid three');for(const[k,l]of Object.entries(LIVERIES)){if(!l.name)continue;const c=document.createElement('canvas');c.width=96;c.height=64;l.flag(c.getContext('2d'),96,64);
      const b=card(l.name,'',S.liv===k,pick(()=>{S.liv=k;makePlayer(previewPlane)}));b.prepend(c);grid.append(b)}box.append(grid)}
  if(tab==='set'){box.append(el('h3','','اللغة · Language · Idioma'));{box.lastChild.dataset.keep='';const r=el('div','row');r.dataset.keep='';for(const[v,l]of Object.entries(LANGS)){const b=el('button','chip',l);b.setAttribute('aria-pressed',S.lang===v);b.onclick=pick(()=>{useLang(v);$('lang').textContent=v.toUpperCase()});r.append(b)}box.append(r)}const row=(title,opts,cur,fn)=>{box.append(el('h3','',title));const r=el('div','row');for(const[v,l]of opts){const b=el('button','chip',l);b.setAttribute('aria-pressed',cur===v);b.onclick=pick(()=>fn(v));r.append(b)}box.append(r)};
    if(SITE)acctPanel(box);
    row('جودة الرسوميات',[[0,'خفيفة'],[1,'عالية'],[2,'ألترا']],S.q,v=>{S.q=v;applyQuality()});
    row('اللقطات السينمائية',[[1,'شغّالة'],[0,'بدون']],S.cine,v=>S.cine=v);row('الموسيقى',[[1,'شغّالة'],[0,'بدون']],S.music,v=>{S.music=v;sfx.musicOn(!!v)});
    row('الانعكاسات',[[1,'شغّالة'],[0,'بدون']],S.refl,v=>S.refl=v);
    row('الضباب الحجمي',[[0,'بدون'],[1,'عادي'],[2,'كثيف']],S.fog,v=>S.fog=v);
    row('ضبابية الحركة',[[0,'بدون'],[1,'عادية'],[2,'قوية']],S.blur,v=>S.blur=v);
    row('وقت اليوم',[['auto','حسب الخريطة'],['noon','نهار'],['golden','غروب'],['dusk','شفق'],['blue','الساعة الزرقا'],['night','ليل']],S.time,v=>{S.time=v;applyTime()});
    row('اتجاه العصا',[[true,'سحب لتحت = ارفع'],[false,'سحب لفوق = ارفع']],S.invert,v=>S.invert=v);
    box.append(el('p','help','الجوال: العصا يسار، والأزرار يمين. الأفضل بالعرض.<br>الكيبورد: الأسهم أو WASD · Space مدفع · E صاروخ · F شعلات · C الكاميرا · 1-8 المناورات · Shift إقلاع وحارق · P إيقاف<br>G العجال · R و Z الثروتل<br>الثروتل: اسحب الذراع لتحدد السرعة، وأعلى منطقة فيه (AB) حارق بيصرف الوقود.<br>للهبوط: اضغط «العجال» وقرّب من مدرج وارفع إيدك عن العصا.<br>حلّق واطي فوق قاعدتك عشان تعبي صواريخ وتصلّح.<br>للسيارات: العصا للسواقة، واسحب عاليمين للتصويب. بالكيبورد: WASD سواقة والأسهم تصويب.'));
    box.append(el('p','help',`أعلى نتيجة: ${S.best}`));box.append(el('p','help','المحركات والسلاح والتنبيهات: تسجيلات من F-16 لمحاكي FlightGear (github.com/NikolaiVChr/f16، رخصة GPL-2.0). أصوات الراديو: أصوات مولّدة بالحاسوب (Supertonic 3). الانفجارات: تسلسلات Unity Labs (CC0). مؤثرات إضافية وصور الأرض والسماء: ملكية عامة CC0 (صور Unsplash القديمة). بيانات المطارات: OurAirports. خامة العشب وأمواج الماء من three.js (MIT).'))}
  if(tab==='net')netMenu(box,chips);
  const go=$('go'),p=PLANES[previewPlane];
  if(tab==='net'){netGo()}
  else if(previewAA&&aa()){const d=AA_SYSTEMS[previewAA];go.textContent=`اشترِ «${d.name}» بـ ${d.price} ◉`;go.disabled=S.tokens<d.price;$('sum').textContent=S.tokens<d.price?`ناقصك ${d.price-S.tokens} توكن`:'معك توكنات كفاية'}
  else if(previewHeli&&flying()){const d=HELIS[previewHeli];go.textContent=`اشترِ «${d.name}» بـ ${d.price} ◉`;go.disabled=S.tokens<d.price;$('sum').textContent=S.tokens<d.price?`ناقصك ${d.price-S.tokens} توكن`:'معك توكنات كفاية'}
  else if(!flying()&&!has(previewPlane)){go.textContent=`اشترِ «${p.name}» بـ ${p.price} ◉`;go.disabled=S.tokens<p.price;$('sum').textContent=S.tokens<p.price?`ناقصك ${p.price-S.tokens} توكن، الصاروخ بيعطيك 1 والمدفع 5`:'معك توكنات كفاية'}
  else{go.textContent='انطلق';go.disabled=false;$('sum').textContent=`${mission().name} · ${aa()?sys().name:craft().name} · ${base().name}`}}
function toHangar(){if(online)netEnd();stopCine(false);timeK=1;radioReset();state='hangar';previewAA=null;previewHeli=null;clearWorld();previewPlane=S.plane;makePlayer();$('over').hidden=true;$('pad').hidden=true;$('hangar').hidden=false;frameCamera();renderMenu();havePrev=false}
function overlay(title,msg,btns,stats=''){backTo=0;clearInput();$('over').style.backgroundImage=`linear-gradient(rgba(5,10,18,.45),rgba(5,10,18,.7)),url(img/r${String(Math.random()*PHOTO_N|0).padStart(3,'0')}.jpg)`;$('radio').hidden=true;$('oStats').innerHTML=stats;$('oTitle').textContent=title;$('oMsg').textContent=msg;const r=$('oBtns');r.innerHTML='';
  for(const[label,fn,main]of btns){const b=el('button',main?'big':'chip',label);b.onclick=()=>{$('over').hidden=true;fn()};r.append(b)}$('over').hidden=false}
function pause(){if(online){netPause();return}if(state!=='play')return;state='paused';sfx.suspend();overlay('إيقاف مؤقت',mission().name,[['كمّل',()=>{sfx.init();state='play'},true],['ابدأ من جديد',()=>{sfx.init();startMission()}],['للحظيرة',()=>{sfx.init();toHangar()}]])}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();sfx.suspend()}});
function start(){sfx.init();if(tab==='net'){netQuick();return}if(previewAA&&aa()){const d=AA_SYSTEMS[previewAA];if(S.tokens>=d.price){S.tokens-=d.price;S.aaOwned.push(previewAA);S.aaSys=previewAA;previewAA=null;save();sfx.beep(1600,.2,.08);makePlayer()}renderMenu();return}if(previewHeli&&flying()){const d=HELIS[previewHeli];if(S.tokens>=d.price){S.tokens-=d.price;S.heliOwned.push(previewHeli);S.heli=previewHeli;previewHeli=null;save();sfx.beep(1600,.2,.08);makePlayer()}renderMenu();return}if(!flying()&&!has(previewPlane)){const p=PLANES[previewPlane];if(S.tokens>=p.price){S.tokens-=p.price;S.owned.push(previewPlane);S.plane=previewPlane;save();sfx.beep(1600,.2,.08)}renderMenu();return}
  clearInput();$('hangar').hidden=true;$('pad').hidden=false;state='play';frameCamera();startMission();$('go').blur();if(cineOK()&&(player.phase==='parked'))intro();else if(cineOK()&&flying())heliIntro()}
sfx.musicOn(!!S.music);useLang(S.lang);$('lang').onclick=()=>{const k=Object.keys(LANGS);useLang(k[(k.indexOf(S.lang)+1)%k.length]);save();renderMenu();flagLang()};const flagLang=()=>$('lang').textContent={ar:'AR',en:'EN',es:'ES'}[S.lang];flagLang();addEventListener('pointerdown',()=>sfx.init(),{once:true});
$('go').onclick=start;
/* admin mode: a code opens every aircraft and defence system for free; leaving it gives back only what was bought */
const codeSum=t=>[...t].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
function setAdmin(on){S.admin=on?1:0;previewAA=null;if(!has(S.plane))S.plane='falcon';if(!hasAA(S.aaSys))S.aaSys='mobile';if(!hasHeli(S.heli))S.heli='apache';previewHeli=null;previewPlane=S.plane;save();makePlayer();havePrev=false;renderMenu()}
$('admin').onclick=()=>{
  if(S.admin){overlay('طور الأدمن شغّال','كل الطيارات والدفاعات ببلاش، وكل الرتب مفتوحة',[['كمّل',()=>{},true],['اطلع من طور الأدمن',()=>setAdmin(false)]]);return}
  const enter=()=>{const v=i.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).trim();if(codeSum(v)===407329244){$('over').hidden=true;sfx.beep(1600,.2,.08);setAdmin(true)}else{i.value='';$('oMsg').textContent='كلمة السر غلط، جرّب كمان مرة';sfx.beep(300,.2,.08);i.focus()}};
  const i=el('input');i.id='code';i.type='password';i.inputMode='numeric';i.maxLength=8;i.autocomplete='off';i.setAttribute('aria-label',tr('كلمة السر'));
  overlay('أدمن','اكتب كلمة السر',[['دخول',()=>{},true],['إلغاء',()=>{}]]);const B=$('oBtns');B.prepend(i);B.children[1].onclick=enter;i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')enter()};i.focus()};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.tab;if(tab!=='plane'&&previewHeli){previewHeli=null;makePlayer()}if(tab!=='plane'&&previewAA){previewAA=null;makePlayer()}if(tab!=='plane'&&previewPlane!==S.plane){previewPlane=S.plane;makePlayer()}renderMenu();$('list').scrollTop=0};

setTimeout(async()=>{
  await Promise.race([loadErosion(S.map),new Promise(r=>setTimeout(r,6000))]);
  cloudMat.uniforms.tNoise.value=noise3D();
  setMap(S.map);makePlayer();applyQuality();applyTime();updateTerrain(player.obj.position,1e9,Q);renderMenu();$('boot').hidden=true;
  window.__game={get online(){return online},net,netJoin,netCreate,netHud:()=>drawHUD(),get convoy(){return convoy},get heli(){return heli},car,aim(y,p){aimYaw=y;aimPitch=p;car.aimT=0},useLang,missing,applyTime,startMove,get man(){return mano},look,clip,grass,get cine(){return cine},get timeK(){return timeK},get mano(){return mano},stopCine,kill,finish,explode,get cleared(){return cleared},setThrottle:v=>setThrottle(v),toggleGear,get escort(){return escort},h:(x,z)=>groundAt(x,z),trees:allTrees,set noDraw(v){noDraw=v},wind,player,sand,get wrecks(){return wrecks},get allies(){return allies},get turret(){return turret},get bullets(){return bullets},toggleView,step,start,startMission,stop(){running=false},input,keys,S,setMap,park,renderMenu,kill,applyTime,makePlayer,toHangar,get s(){return{state,enemies,player,score,missiles,progress,earned,airTime,rings}},tab(t){tab=t;renderMenu()}};
  if(SITE&&acct.fresh&&(APP||isIOS&&standalone()))welcomeApp();
  requestAnimationFrame(t=>{last=t;requestAnimationFrame(loop)});
},80);
