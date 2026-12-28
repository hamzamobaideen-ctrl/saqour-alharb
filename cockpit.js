/* first-person cockpit after the F-16 front office: head-up display on the coaming, up-front keypad, two bezelled displays,
   round dials on the centre pedestal, ejection handle, side consoles, throttle and side stick. Drawn over the world with its own camera. */
import {THREE,V,renderer,scene} from './core.js';
import {merge} from './models.js';
const cam=new THREE.PerspectiveCamera(64,1,.05,10),room=new THREE.Scene();
const key=new THREE.DirectionalLight(0xffffff,2.2),fill=new THREE.HemisphereLight(0xbfd4ff,0x4a5058,2.1);room.add(key,fill);
const m=(c,r=.6,mt=.2,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:mt,...o});
let sd=9;const rr=()=>(sd=(sd*16807)%2147483647)/2147483647;
/* crackle paint and worn edges for the metalwork */
const grit=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),d=g.createImageData(256,256);for(let i=0;i<65536;i++){const v=214+rr()*41;d.data.set([v,v,v,255],i*4)}g.putImageData(d,0,0);
  for(let i=0;i<60;i++){g.strokeStyle=`rgba(255,255,255,${.1+rr()*.25})`;g.lineWidth=.6;g.beginPath();const x=rr()*256,y=rr()*256;g.moveTo(x,y);g.lineTo(x+rr()*30-15,y+rr()*30-15);g.stroke()}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);return t})();
const M={panel:m(0x3b4046,.72,.25,{map:grit}),coam:m(0x1f2226,.95,0,{map:grit}),box:m(0x474c52,.6,.35,{map:grit}),dark:m(0x141619,.85,.1),key:m(0xc9cbc4,.6,.05),grey:m(0x6d7276,.45,.5),yellow:m(0xe0b512,.45,.05),stripe:m(0x15140f,.5,.05),
  seat:m(0x3d4a38,.95,0,{map:grit}),strap:m(0x59606a,.9,0),red:m(0xc02a1c,.5,.1),orange:m(0xd8571c,.5,.1),rubber:m(0x26282b,.8,.05),skin:m(0x3a4230,.9,0,{map:grit})};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return{c,g:c.getContext('2d'),t,w,h}};
const live=(w,h,o={})=>{const s=canvas(w,h);s.m=new THREE.MeshBasicMaterial({map:s.t,toneMapped:false,...o});return s};
const mfdL=live(256,256),mfdR=live(256,256),dials=live(512,512),low=live(192,192),eng=live(128,512),hud=live(384,384,{transparent:true,depthWrite:false});
/* printed panels: switches, legends, screws */
function printed(w,h,draw){const s=canvas(w,h),g=s.g;g.fillStyle='#26292d';g.fillRect(0,0,w,h);for(let i=0;i<w*h/90;i++){g.fillStyle=`rgba(${rr()<.5?'255,255,255':'0,0,0'},${rr()*.06})`;g.fillRect(rr()*w,rr()*h,2,2)}draw(g,w,h);return m(0xffffff,.7,.15,{map:s.t})}
const screw=(g,x,y,r=3)=>{g.fillStyle='#5b6064';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#17191b';g.lineWidth=1.4;g.beginPath();g.moveTo(x-r,y-r*.4);g.lineTo(x+r,y+r*.4);g.stroke()};
const WORDS=['FUEL','ENG','ELEC','ECM','AVTR','TRIM','OXY','CNI','UHF','IFF','TACAN','ILS','JET','EPU','MAIN','NORM','OFF','ON','AUX','TEST','LIGHT','AIR','MASTER','PWR'];
const consoleTex=()=>printed(512,1024,(g,w,h)=>{let y=10;while(y<h-60){const ph=90+rr()*130,cols=rr()<.45?2:1;for(let c=0;c<cols;c++){const x=10+c*(w-10)/cols,pw=(w-10)/cols-10,H=Math.min(ph,h-y-10);g.fillStyle=`rgb(${30+rr()*14|0},${32+rr()*14|0},${35+rr()*14|0})`;g.fillRect(x,y,pw,H);g.strokeStyle='#08090a';g.lineWidth=3;g.strokeRect(x,y,pw,H);g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=1;g.strokeRect(x+3,y+3,pw-6,H-6);
      for(const[a,b]of[[9,9],[pw-9,9],[9,H-9],[pw-9,H-9]])screw(g,x+a,y+b);g.fillStyle='#d6d8d2';g.font='700 13px system-ui';g.textAlign='center';g.fillText(WORDS[rr()*WORDS.length|0],x+pw/2,y+18);
      for(let yy=y+40;yy<y+H-22;yy+=42)for(let xx=x+34;xx<x+pw-20;xx+=48){const k=rr();if(k<.3){g.fillStyle='#0b0c0d';g.beginPath();g.arc(xx,yy,13,0,7);g.fill();g.strokeStyle='#8d9294';g.lineWidth=2;g.stroke();g.strokeStyle='#eee';g.beginPath();g.moveTo(xx,yy);const a=rr()*6.3;g.lineTo(xx+Math.cos(a)*12,yy+Math.sin(a)*12);g.stroke()}
        else if(k<.72){g.fillStyle='#111';g.beginPath();g.arc(xx,yy,7,0,7);g.fill();g.fillStyle='#b9bdbd';g.fillRect(xx-2.5,yy-(rr()<.5?13:0),5,13)}else if(k<.86){g.fillStyle=['#7a1a12','#173f24','#5a4508'][rr()*3|0];g.fillRect(xx-13,yy-8,26,16);g.strokeStyle='#000';g.strokeRect(xx-13,yy-8,26,16)}
        g.fillStyle='rgba(220,222,214,.75)';g.font='600 8px system-ui';g.fillText(WORDS[rr()*WORDS.length|0],xx,yy+24)}}y+=ph+8}});
const wing=side=>printed(256,512,(g,w,h)=>{for(const[x,y]of[[12,12],[w-12,12],[12,h-12],[w-12,h-12]])screw(g,x,y,5);g.textAlign='center';g.font='700 13px system-ui';
  const ys=side<0?[60,130,200,280,350,430]:[54];for(const y of ys)for(const x of side<0?[70,128,186]:[60,128,196]){if(rr()<.6){g.fillStyle='#090a0b';g.beginPath();g.arc(x,y,16,0,7);g.fill();g.strokeStyle='#9a9f9f';g.lineWidth=2.4;g.stroke();g.fillStyle='#ccd0ce';g.fillRect(x-3,y-17,6,18)}else{g.fillStyle='#3a1410';g.fillRect(x-20,y-11,40,22);g.strokeStyle='#070707';g.strokeRect(x-20,y-11,40,22)}g.fillStyle='#d5d7d0';g.fillText(WORDS[rr()*WORDS.length|0],x,y+34)}});
let mats=null,root=null,panel=null,stick=null,throttle=null,lamps=[],hudPx=900,hudOff=0,sig='',frameN=0;
function build(aspect,bow){
  mats||={conL:consoleTex(),conR:consoleTex(),wl:wing(-1),wr:wing(1)};
  if(root){room.remove(root);root.traverse(o=>o.geometry?.dispose())}root=new THREE.Group();room.add(root);lamps=[];
  const h=Math.tan(cam.fov*Math.PI/360),w=h*aspect,k=Math.min(h*1.42,w*1.78),by=new Map();
  // parts are collected per material and joined, so the whole room is a couple of dozen draw calls
  const P=new THREE.Group();P.position.set(0,-h*(aspect<1?.3:.225),-1);P.scale.setScalar(k);root.add(P);panel=P;
  const put=(g,mat)=>{(by.get(mat)||by.set(mat,[]).get(mat)).push(g)};
  const box=(mat,x,y,z,a,b,c,rx=0,ry=0,rz=0)=>put(new THREE.BoxGeometry(a,b,c).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),mat);
  const cyl=(mat,x,y,z,r0,r1,l,rx=Math.PI/2,rz=0,seg=18)=>put(new THREE.CylinderGeometry(r0,r1,l,seg).rotateX(rx).rotateZ(rz).translate(x,y,z),mat);
  const slab=(mat,pts,z,d,bev=.006)=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));put(new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:2}).translate(0,0,z),mat)};
  const face=(mat,x,y,z,a,b,rx=0,ry=0)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(a,b).rotateX(rx).rotateY(ry),mat);o.position.set(x,y,z);P.add(o);return o};
  /* main panel silhouette: raised centre, shoulders stepping down, straight sides */
  const L=[[-.18,.035],[-.37,.02],[-.565,-.15],[-.575,-.43],[-.4,-.44],[-.4,-1.1],[.4,-1.1],[.4,-.44],[.575,-.43],[.565,-.15],[.37,.02],[.18,.035]];
  slab(M.panel,L.slice().reverse(),-.05,.04);
  // glare shield: a padded lip that follows the top edge and leans toward the pilot
  for(const s of[-1,1])for(const[a,b]of[[[.0,.052],[.19,.052]],[[.19,.05],[.375,.036]],[[.375,.036],[.585,-.15]],[[.585,-.15],[.595,-.3]]]){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);box(M.coam,s*(a[0]+b[0])/2,(a[1]+b[1])/2,.03,l+.02,.03,.15,0,0,s*Math.atan2(dy,dx))}
  /* head-up display: base box, posts, rounded glass frame, folded dust cover on top */
  box(M.box,0,.075,-.06,.3,.06,.2);box(M.dark,0,.106,-.04,.22,.006,.14);for(const s of[-1,1]){box(M.box,s*.165,.115,-.03,.022,.14,.05);cyl(M.dark,s*.21,.085,-.02,.016,.018,.09,0);cyl(M.grey,s*.21,.133,-.02,.011,.011,.012,0)}
  const GW=.2,GH=.155,GY=.238;{const fr=new THREE.Shape(),hole=new THREE.Path(),rnd=(p,a,b,r)=>{p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b)};
    rnd(fr,GW+.012,GH+.012,.075);rnd(hole,GW,GH,.066);fr.holes.push(hole);put(new THREE.ExtrudeGeometry(fr,{depth:.02,bevelEnabled:false,curveSegments:14}).translate(0,GY,-.04),M.dark);
    const gl=new THREE.Shape();rnd(gl,GW,GH,.066);const o=new THREE.Mesh(new THREE.ShapeGeometry(gl,14),new THREE.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.05,depthWrite:false}));o.position.set(0,GY,-.032);P.add(o)}
  {const sz=GH*2.05*k;hudPx=384/sz;hudOff=(P.position.y+GY*k)*hudPx}const H=face(hud.m,0,GY,-.03,GH*2.05,GH*2.05);H.renderOrder=3;
  box(M.box,0,GY+GH+.022,-.05,.25,.014,.05);
  /* up-front control: keypad with real keys */
  box(M.box,0,-.085,.0,.27,.17,.05);const kx=[-.075,-.025,.025,.075],ky=[-.035,-.075,-.115,-.15];
  for(const y of ky)for(const x of kx)box(M.key,x,y,.03,.036,.028,.016);for(const s of[-1,1])for(const y of[-.03,-.07,-.11,-.15]){box(M.grey,s*.118,y,.03,.018,.022,.02)}
  for(let i=0;i<5;i++)cyl(M.grey,-.1+i*.05,-.007,.03,.01,.012,.03);box(M.dark,0,-.19,.0,.11,.022,.04);
  /* multifunction displays */
  for(const s of[-1,1]){const x=s*.268,y=-.135,S=.2;box(M.box,x,y,-.004,S+.055,S+.055,.03);box(M.dark,x,y,.004,S+.006,S+.006,.026);face(s<0?mfdL.m:mfdR.m,x,y,.0185,S-.012,S-.012);
    for(let i=0;i<5;i++){const q=(i-2)*.036;for(const e of[-1,1]){box(M.grey,x+q,y+e*(S/2+.014),.014,.02,.013,.014);box(M.grey,x+e*(S/2+.014),y+q,.014,.013,.02,.014)}}for(const a of[-1,1])for(const b of[-1,1])box(M.dark,x+a*(S/2+.012),y+b*(S/2+.012),.014,.016,.016,.02)}
  /* pedestal with the dials */
  slab(M.box,[[-.155,-1.1],[.155,-1.1],[.155,-.215],[-.155,-.215]],-.006,.03);
  face(dials.m,0,-.375,.0315,.29,.29);
  for(const[x,y,r]of[[-.0725,-.3025,.063],[.0725,-.3025,.063],[0,-.447,.068]]){put(new THREE.TorusGeometry(r,.0065,8,30).translate(x,y,.034),M.dark);put(new THREE.CircleGeometry(r,30).translate(x,y,.0335),'glass')}
  for(const s of[-1,1]){box(M.orange,s*.115,-.43,.036,.028,.016,.012);cyl(M.grey,s*.118,-.485,.038,.013,.015,.022)}
  box(M.dark,0,-.61,.03,.17,.17,.02);face(low.m,0,-.61,.0415,.15,.15);for(const s of[-1,1])for(let i=0;i<4;i++)box(M.grey,s*.118,-.55-i*.04,.036,.022,.018,.014);
  /* engine dials down the right wing panel, switches on the left */
  face(mats.wl,-.488,-.27,.0,.14,.3);face(mats.wr,.488,-.27,.0,.14,.3);const E=face(eng.m,.488,-.262,.004,.068,.272);for(let i=0;i<4;i++)put(new THREE.TorusGeometry(.031,.004,6,24).translate(.488,-.16-i*.068,.007),M.dark);
  for(let i=0;i<4;i++){cyl(M.grey,-.515+(i%2)*.05,-.16-i*.06,.012,.006,.004,.03,1.2);}
  /* foot wells, legs and seat, ejection handle */
  for(const s of[-1,1]){box(M.dark,s*.275,-.62,-.02,.235,.36,.02);put(new THREE.CapsuleGeometry(.1,.5,6,16).rotateX(1.25).rotateY(s*.2).translate(s*.31,-.98,.32),M.skin);box(M.strap,s*.36,-.86,.24,.03,.02,.2,1.25)}
  slab(M.seat,[[-.27,-1.4],[.27,-1.4],[.2,-.93],[-.2,-.93]],.12,.06,.02);
  {const c=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;c.push(V(Math.cos(a)*.083,Math.sin(a)*.045+(Math.sin(a)<0?-Math.abs(Math.cos(a))*0:0),0))}const crv=new THREE.CatmullRomCurve3(c.slice(0,-1),true);put(new THREE.TubeGeometry(crv,48,.0125,8,true).rotateX(-.35).translate(0,-.79,.13),M.yellow);
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;put(new THREE.TorusGeometry(.0132,.0035,6,10).rotateY(Math.PI/2).rotateZ(a+Math.PI/2).translate(Math.cos(a)*.083,Math.sin(a)*.045,0).rotateX(-.35).translate(0,-.79,.13),M.stripe)}box(M.yellow,0,-.84,.12,.05,.05,.02);box(M.grey,0,-.87,.1,.2,.02,.05)}
  slab(M.dark,[[-3,-2],[3,-2],[3,-.46],[-3,-.46]],-.1,.01,0);
  /* side consoles: they run back past the pilot, top faces printed with switch panels */
  const X=Math.max(.8,Math.min(w/k*.98,1.25));
  for(const s of[-1,1]){const cx=s*(.6+X)/2,cw=X-.6+.24;box(M.panel,cx,-.62,.24,cw,.2,.85,.32);const o=face(s<0?mats.conL:mats.conR,cx,-.515,.24,cw-.02,.8,-Math.PI/2+.32);o.position.y+=.012;
    // canopy rail
    box(M.coam,s*(X+.02),-.3,.2,.09,.06,1,.3);for(let i=0;i<7;i++)cyl(i%3?M.grey:M.red,cx+(rr()-.5)*cw*.7,-.44-(i*.09-.3)*.33*-1-.0,-.02+i*.09,.007,.005,.045,.32);
    for(let i=0;i<4;i++){const q=new THREE.Mesh(new THREE.BoxGeometry(.045,.018,.012),(i%2?M.orange:M.red).clone());q.position.set(s*(.215+i*.048),.012-i*.0025,.05);P.add(q);lamps.push(q.material)}}
  /* side stick on the right console, throttle on the left */
  stick=new THREE.Group();stick.position.set(.72,-.47,.12);P.add(stick);const G=[],R=[],B=[];
  G.push(new THREE.CylinderGeometry(.03,.045,.05,16));G.push(new THREE.CapsuleGeometry(.034,.12,6,14).scale(1,1,1.15).rotateX(-.12).translate(0,.1,0),new THREE.BoxGeometry(.085,.045,.07).rotateX(-.3).translate(0,.185,-.005));R.push(new THREE.CylinderGeometry(.011,.011,.016,10).rotateX(1.2).translate(-.022,.206,.02));B.push(new THREE.CylinderGeometry(.013,.01,.02,10).rotateX(1.2).translate(.018,.21,.018),new THREE.BoxGeometry(.018,.035,.02).translate(0,.15,-.045));
  stick.add(new THREE.Mesh(merge(G.map(g=>g)),M.rubber),new THREE.Mesh(merge(R),M.red),new THREE.Mesh(merge(B),M.grey));
  throttle=new THREE.Group();throttle.position.set(-.72,-.47,.1);P.add(throttle);throttle.add(new THREE.Mesh(merge([new THREE.CylinderGeometry(.014,.018,.12,10),new THREE.CapsuleGeometry(.036,.075,6,14).rotateZ(Math.PI/2).translate(.01,.08,0),new THREE.BoxGeometry(.05,.05,.06).translate(.05,.09,-.012)]),M.rubber),new THREE.Mesh(merge([new THREE.CylinderGeometry(.009,.009,.014,10).rotateX(1.3).translate(.05,.115,.012),new THREE.BoxGeometry(.014,.03,.014).translate(-.02,.1,.036)]),M.grey));
  // yellow canopy handle on the left sill, as in the photo
  put(new THREE.TorusGeometry(.045,.012,8,20,4.2).rotateX(-1).rotateZ(.8).translate(-.86,-.4,.16),M.yellow);
  if(bow){const T=(pts,r)=>root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(p[0]*w,p[1]*h,p[2]))),32,r,10),M.box));const th=Math.min(w,h);for(const s of[-1,1])T([[s*1.06,-.7,-1],[s*.98,.1,-1.02],[s*.8,.8,-1.04],[s*.45,1.2,-1.06]],th*.04)}
  const glassM=new THREE.MeshStandardMaterial({color:0xffffff,metalness:.2,roughness:.05,transparent:true,opacity:.09,depthWrite:false});
  for(const[mat,list]of by){for(const g of list)if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const o=new THREE.Mesh(merge(list),mat==='glass'?glassM:mat);if(mat==='glass')o.renderOrder=2;P.add(o)}}
const G='#5dffa8',HUDC='#25f07c';
function mfdFrame(g,labels){g.fillStyle='#03100a';g.fillRect(0,0,256,256);g.strokeStyle=g.fillStyle=G;g.lineWidth=2;g.font='700 17px monospace';g.textBaseline='middle';g.textAlign='center';labels.forEach((l,i)=>g.fillText(l,32+i*48,13))}
const paints=[
  d=>{const g=mfdL.g;mfdFrame(g,['CRM','RWS','NRM','TGT','40']);g.globalAlpha=.45;g.beginPath();for(const r of[70,140,200]){g.moveTo(128+Math.cos(-.5)*r,240+Math.sin(-.5)*r);g.arc(128,240,r,-.5,Math.PI+.5,true)}for(const a of[-.55,0,.55]){g.moveTo(128,240);g.lineTo(128+Math.sin(a)*205,240-Math.cos(a)*205)}g.stroke();g.globalAlpha=1;
    const sw=Math.sin(d.t*2.4)*.55;g.strokeStyle='rgba(93,255,168,.8)';g.beginPath();g.moveTo(128,240);g.lineTo(128+Math.sin(sw)*205,240-Math.cos(sw)*205);g.stroke();g.strokeStyle=G;
    for(const[x,y,col]of d.blips){const px=128+x*118,py=y<=0?240+y*205:240+y*14;g.fillStyle=col;g.fillRect(px-6,py-6,12,12);g.fillStyle=col;g.fillRect(px-1,py-14,2,8)}g.fillStyle=G;g.beginPath();g.moveTo(128,232);g.lineTo(121,248);g.lineTo(135,248);g.fill();mfdL.t.needsUpdate=true},
  d=>{const g=mfdR.g;mfdFrame(g,['SMS','A-A','INV','S/J','GUN']);g.beginPath();g.moveTo(128,50);g.lineTo(138,110);g.lineTo(210,160);g.lineTo(210,172);g.lineTo(140,160);g.lineTo(138,200);g.lineTo(160,218);g.lineTo(96,218);g.lineTo(118,200);g.lineTo(116,160);g.lineTo(46,172);g.lineTo(46,160);g.lineTo(118,110);g.closePath();g.globalAlpha=.5;g.stroke();g.globalAlpha=1;
    const n=d.mis,pos=[[46,150],[210,150],[70,142],[186,142],[92,132],[164,132],[106,122],[150,122],[118,186],[138,186]];pos.forEach(([x,y],i)=>{g.beginPath();g.rect(x-4,y-16,8,30);i<n?g.fill():g.stroke()});
    g.textAlign='left';g.fillText('MSL '+d.mis,10,46);g.fillText(d.flare?'FLR RDY':'FLR ---',10,66);g.textAlign='right';g.fillText('G '+(d.g||1).toFixed(1),246,46);g.fillText('M '+(d.speed/1225).toFixed(2),246,66);
    g.textAlign='left';g.fillText('HP',10,238);g.strokeRect(40,230,86,15);g.fillStyle=d.hp<.35?'#ff5a4d':G;g.fillRect(42,232,82*d.hp,11);g.fillStyle=G;g.fillText('AB',136,238);g.strokeRect(164,230,82,15);g.fillStyle='#ffc45e';g.fillRect(166,232,78*d.boost,11);mfdR.t.needsUpdate=true},
  d=>{const g=dials.g;g.fillStyle='#1d2023';g.fillRect(0,0,512,512);const face=(x,y,r,n,lab,val,max,lbl)=>{g.fillStyle='#070808';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle=g.fillStyle='#e9ebe4';g.textAlign='center';g.textBaseline='middle';g.font=`700 ${r*.2|0}px system-ui`;
      for(let i=0;i<n*5;i++){const a=i/(n*5)*Math.PI*2-Math.PI/2,b=i%5===0;g.lineWidth=b?4:2;g.beginPath();g.moveTo(x+Math.cos(a)*r*.93,y+Math.sin(a)*r*.93);g.lineTo(x+Math.cos(a)*r*(b?.78:.85),y+Math.sin(a)*r*(b?.78:.85));g.stroke();if(b)g.fillText(lab(i/5),x+Math.cos(a)*r*.62,y+Math.sin(a)*r*.62)}
      g.font=`700 ${r*.15|0}px system-ui`;g.fillText(lbl,x,y-r*.28);const a=val/max*Math.PI*2-Math.PI/2;g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(x-Math.cos(a)*r*.18,y-Math.sin(a)*r*.18);g.lineTo(x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.8);g.stroke();g.lineCap='butt';g.beginPath();g.arc(x,y,9,0,7);g.fill()};
    face(128,128,110,10,i=>i*2,d.speed%2000,2000,'km/h');face(384,128,110,10,i=>i,d.alt%1000,1000,'ALT');g.fillStyle='#000';g.fillRect(346,150,76,26);g.strokeStyle='#777';g.lineWidth=2;g.strokeRect(346,150,76,26);g.fillStyle='#fff';g.font='700 21px monospace';g.fillText(String(d.alt).padStart(5,'0'),384,164);
    // attitude ball
    const x=256,y=383,r=119;g.save();g.beginPath();g.arc(x,y,r,0,7);g.clip();g.translate(x,y);g.rotate(-d.roll);const o=d.pitch*170;g.fillStyle='#8fa9b8';g.fillRect(-300,-600+o,600,600);g.fillStyle='#24211f';g.fillRect(-300,o,600,600);g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.moveTo(-200,o);g.lineTo(200,o);for(let p=-4;p<=4;p++)if(p){const q=o-p*44;g.moveTo(-(p%2?18:34),q);g.lineTo(p%2?18:34,q)}g.stroke();g.restore();
    g.strokeStyle='#ffb02e';g.lineWidth=7;g.beginPath();g.moveTo(x-74,y);g.lineTo(x-28,y);g.lineTo(x-14,y+16);g.moveTo(x+74,y);g.lineTo(x+28,y);g.lineTo(x+14,y+16);g.stroke();g.fillStyle='#ffb02e';g.fillRect(x-4,y-4,8,8);dials.t.needsUpdate=true},
  d=>{const g=low.g,h=d.hdg;g.fillStyle='#04070a';g.fillRect(0,0,192,192);g.save();g.translate(96,100);g.rotate(-h);g.strokeStyle=g.fillStyle='#bfe8ff';g.font='700 18px system-ui';g.textAlign='center';g.textBaseline='middle';for(let i=0;i<36;i++){const a=i*Math.PI/18;g.lineWidth=i%3?1.5:3;g.beginPath();g.moveTo(Math.sin(a)*78,-Math.cos(a)*78);g.lineTo(Math.sin(a)*(i%3?71:66),-Math.cos(a)*(i%3?71:66));g.stroke();if(i%9===0){g.save();g.rotate(a);g.fillText('NESW'[i/9],0,-52);g.restore()}}g.restore();
    g.fillStyle='#ffc45e';g.beginPath();g.moveTo(96,12);g.lineTo(89,2);g.lineTo(103,2);g.fill();g.strokeStyle='#7dffb0';g.lineWidth=3;g.beginPath();g.moveTo(96,82);g.lineTo(96,120);g.moveTo(80,100);g.lineTo(112,100);g.stroke();low.t.needsUpdate=true;
    const e=eng.g;e.fillStyle='#1d2023';e.fillRect(0,0,128,512);[['RPM',d.thrust*.9+.1],['TEMP',d.thrust*.75+.15],['FUEL',d.boost],['OIL',.45+d.thrust*.2]].forEach(([l,v],i)=>{const x=64,y=64+i*128,r=56;e.fillStyle='#070808';e.beginPath();e.arc(x,y,r,0,7);e.fill();e.strokeStyle=e.fillStyle='#e9ebe4';for(let q=0;q<=10;q++){const a=2.4+q/10*4.6;e.lineWidth=3;e.beginPath();e.moveTo(x+Math.cos(a)*52,y+Math.sin(a)*52);e.lineTo(x+Math.cos(a)*43,y+Math.sin(a)*43);e.stroke()}e.font='700 17px system-ui';e.textAlign='center';e.fillText(l,x,y+34);const a=2.4+Math.min(1,v)*4.6;e.lineWidth=5;e.beginPath();e.moveTo(x,y);e.lineTo(x+Math.cos(a)*42,y+Math.sin(a)*42);e.stroke()});eng.t.needsUpdate=true}];
function paintHud(d){const g=hud.g;g.clearRect(0,0,384,384);g.shadowColor='rgba(0,40,18,.9)';g.shadowBlur=3;g.strokeStyle=g.fillStyle=HUDC;g.lineWidth=3;g.font='700 22px monospace';g.textBaseline='middle';
  g.save();g.beginPath();g.rect(70,40,244,290);g.clip();g.translate(192,192+d.hudY);g.rotate(-d.roll);const px=hudPx;for(let p=-60;p<=60;p+=10){const y=d.pitch*px-p*Math.PI/180*px;if(Math.abs(y)>230)continue;g.beginPath();if(p===0){g.moveTo(-150,y);g.lineTo(-30,y);g.moveTo(30,y);g.lineTo(150,y)}else{g.setLineDash(p<0?[9,6]:[]);g.moveTo(-76,y);g.lineTo(-30,y);g.moveTo(30,y);g.lineTo(76,y)}g.stroke();g.setLineDash([]);if(p){g.textAlign='right';g.font='700 15px monospace';g.fillText(Math.abs(p),-82,y)}}g.restore();
  g.font='700 21px monospace';g.textAlign='left';g.strokeRect(6,180,66,28);g.fillText(String(d.speed).padStart(4),10,195);g.textAlign='right';g.strokeRect(312,180,68,28);g.fillText(d.alt,376,195);
  g.textAlign='center';g.fillText(String(Math.round((d.hdg*180/Math.PI+360)%360)).padStart(3,'0'),192,24);g.strokeRect(166,10,52,27);g.textAlign='left';g.fillText((d.g||1).toFixed(1),8,72);g.fillText('M'+(d.speed/1225).toFixed(2),8,322);g.textAlign='right';g.fillText('R'+Math.max(0,d.agl|0),376,322);hud.t.needsUpdate=true}
const sl=V(),q=new THREE.Quaternion();
export function renderCockpit(d){
  const s=(Math.round(d.aspect*50)/50)+(d.bow?'b':'');if(s!==sig){sig=s;cam.aspect=d.aspect;cam.fov=d.aspect<1?80:64;cam.updateProjectionMatrix();build(d.aspect,d.bow);d.first=true}
  room.environment=scene.environment;
  sl.copy(d.sunDir).applyQuaternion(q.copy(d.quat).invert());key.position.copy(sl);key.color.copy(d.sunColor);
  stick.rotation.set(d.iy*.14,0,-d.ix*.16);throttle.position.z=.1-d.thrust*.13;
  root.position.set(-d.ix*.008,d.iy*.008+(Math.random()-.5)*d.shake*.02,0);
  lamps.forEach((l,i)=>l.emissive.copy(l.color).multiplyScalar(d.warn&&(frameN>>3)%2?3:.06));
  d.hudY=hudOff;if(d.first)paints.forEach(f=>f(d));else paints[frameN%4](d);if(d.first||frameN%2)paintHud(d);frameN++;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=d.expo;renderer.setRenderTarget(null);renderer.clearDepth();renderer.render(room,cam);renderer.toneMapping=THREE.NoToneMapping}
