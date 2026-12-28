/* aircraft and missile shapes. Every plane is laid out in real metres from the nose tip (z = 0) and scaled to the game.
   Bodies are cross-sections joined by smooth curves; wings and tails have a true aerofoil section with moving trailing edges. */
import {THREE,clamp} from './core.js';
const lerp=(a,b,t)=>a+(b-a)*t;
/* half thickness of a symmetric aerofoil, u = 0 at the leading edge, 1 at the trailing edge */
const foil=u=>5*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
export const geo=(pos,uv,idx)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g};
/* stations [spanwise, y, zLE, zTE, thickness ratio]; draws the chord from u0 to u1 on the +x side */
export function aero(st,u0=0,u1=1,side=1){
  const K=9,pos=[],uv=[],idx=[],us=[...Array(K)].map((_,k)=>{const q=k/(K-1);return lerp(u0,u1,u0?q:q*q*(1.6-.6*q))}),R=2*K;
  for(const[x,y,a,b,t=.05]of st)for(const s of[1,-1])for(let k=0;k<K;k++){const c=b-a,z=a+c*us[k];pos.push(side*x,y+s*(foil(us[k])*t*c+.004),z);uv.push(side*x/6,z/6)}
  const quad=(a,b,c,d)=>side>0?idx.push(a,b,c,c,b,d):idx.push(a,c,b,c,d,b);
  for(let i=0;i<st.length-1;i++){const p=i*R,q=p+R;
    for(let k=0;k<K-1;k++){quad(p+k,p+k+1,q+k,q+k+1);quad(p+K+k,q+K+k,p+K+k+1,q+K+k+1)}
    // flat closing faces, with their own vertices so the edge stays crisp
    for(const[k,f]of[[0,0],[K-1,1]]){if(k===0&&!u0)continue;const b=pos.length/3;for(const v of[p+k,p+K+k,q+k,q+K+k]){pos.push(pos[v*3],pos[v*3+1],pos[v*3+2]);uv.push(uv[v*2],uv[v*2+1])}f?quad(b,b+1,b+2,b+3):quad(b,b+2,b+1,b+3)}}
  for(const[i,f]of[[0,0],[st.length-1,1]]){const p=i*R,b=pos.length/3;for(let v=0;v<R;v++){const w=p+v;pos.push(pos[w*3],pos[w*3+1],pos[w*3+2]);uv.push(uv[w*2],uv[w*2+1])}
    for(let k=0;k<K-1;k++)f?quad(b+k,b+k+1,b+K+k,b+K+k+1):quad(b+k,b+K+k,b+k+1,b+K+k+1)}
  return geo(pos,uv,idx)}
/* sections [z, half width, height above, depth below, roundness above, roundness below, centre y, centre x], smoothed lengthwise */
export function hull(st,seg=40,sub=4,smooth=true){
  const S=[],D=[0,.02,.02,.02,2.2,2.2,0,0],full=st.map(s=>D.map((d,i)=>s[i]??(i===3?s[2]:d)));
  if(!smooth)S.push(...full);else for(let i=0;i<full.length-1;i++){const a=full[Math.max(i-1,0)],b=full[i],c=full[i+1],d=full[Math.min(i+2,full.length-1)];
    for(let q=0;q<sub;q++){const t=q/sub;S.push(b.map((v,k)=>{if(k===0)return lerp(b[0],c[0],t);
      const h=c[0]-b[0],m0=i?(c[k]-a[k])/(c[0]-a[0]):(c[k]-b[k])/h,m1=i<full.length-2?(d[k]-b[k])/(d[0]-b[0]):(c[k]-b[k])/h,t2=t*t,t3=t2*t;
      const r=(2*t3-3*t2+1)*v+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*c[k]+(t3-t2)*h*m1;return k<6?Math.max(r,k>3?1.2:.004):r}))}}
  if(smooth)S.push(full[full.length-1]);
  const pos=[],uv=[],idx=[],n=seg+1;let per=0;for(const s of full)per=Math.max(per,Math.PI*(s[1]+(s[2]+s[3])/2));const reps=Math.max(1,Math.round(per/6));
  for(const[z,w,ht,hb,pt,pb,y,x]of S)for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2-Math.PI/2,c=Math.cos(a),s=Math.sin(a),e=2/(s>0?pt:pb);
    pos.push(x+Math.sign(c)*Math.abs(c)**e*w,y+Math.sign(s)*Math.abs(s)**e*(s>0?ht:hb),z);uv.push(j/seg*reps,z/6)}
  for(let i=0;i<S.length-1;i++)for(let j=0;j<seg;j++){const a=i*n+j,b=a+n;idx.push(a,a+1,b,b,a+1,b+1)}
  const g=geo(pos,uv,idx),N=g.attributes.normal;for(let i=0;i<S.length;i++){const a=i*n,b=a+seg,v=[0,1,2].map(k=>N.array[a*3+k]+N.array[b*3+k]),l=Math.hypot(...v)||1;for(const w of[a,b])N.setXYZ(w,v[0]/l,v[1]/l,v[2]/l)}
  return g}
/* join geometries into one, with a shade per vertex */
export function merge(list,shade){
  let nv=0,ni=0;for(const g of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),T=new Float32Array(nv*2),C=new Float32Array(nv*3),I=new Uint32Array(ni);let v=0,q=0;
  for(const g of list){const a=g.attributes,n=a.position.count,own=a.color;P.set(a.position.array,v*3);N.set(a.normal.array,v*3);if(a.uv)T.set(a.uv.array,v*2);
    for(let i=0;i<n;i++){const o=(v+i)*3;if(own){C[o]=own.array[i*3];C[o+1]=own.array[i*3+1];C[o+2]=own.array[i*3+2]}else{const k=shade?shade(P[o],P[o+1],P[o+2],N[o+1]):1;C[o]=C[o+1]=C[o+2]=k}}
    if(g.index){for(let i=0;i<g.index.count;i++)I[q++]=g.index.array[i]+v}else for(let i=0;i<n;i++)I[q++]=v+i;v+=n}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(T,2));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setIndex(new THREE.BufferAttribute(I,1));return g}
const paint=(g,r,gr,b)=>{const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([r,gr,b],i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
const cyl=(r0,r1,len,z,seg=14)=>new THREE.CylinderGeometry(r0,r1,len,seg).rotateX(Math.PI/2).translate(0,0,z);

/* ── missiles ── nose at -z, about real size; one coloured mesh each */
const fins=(n,x0,x1,a0,a1,b0,b1,t,turn=0,col=[.5,.52,.54])=>[...Array(n)].map((_,i)=>paint(aero([[x0,0,a0,b0,t],[x1,0,a1,b1,t]]).rotateZ(i*Math.PI*2/n+turn),...col));
const tube=(r,len,nose,col,noseCol)=>{const h=len/2;return[
  paint(hull([[-h,.008,.008],[-h+nose*.2,r*.42,r*.42],[-h+nose*.5,r*.74,r*.74],[-h+nose,r,r]],20,3),...noseCol),
  paint(hull([[-h+nose,r,r],[h-.12,r,r],[h,r*.86,r*.86]],20,1,false),...col),
  paint(cyl(r*.7,r*.45,.14,h-.02),.05,.05,.055),paint(new THREE.CircleGeometry(r*.88,20).translate(0,0,h-.001),.09,.09,.1)]};
const band=(r,z,w,c)=>paint(hull([[z,r*1.012,r*1.012],[z+w,r*1.012,r*1.012]],20,1,false),...c);
const grey=[.4,.42,.44],Q=Math.PI/4;
export const ROUNDS={
  /* infrared dogfight missile: glass seeker, four canards, big tail fins with rollerons */
  heat:()=>merge([...tube(.075,2.95,.26,grey,[.05,.06,.08]),band(.075,-1.05,.05,[.65,.5,.08]),band(.075,-.35,.05,[.35,.18,.07]),band(.075,-1.22,.03,[.2,.2,.21]),...fins(4,.06,.3,-1.1,-.88,-.84,-.84,.05,Q),...fins(4,.06,.34,.78,1.1,1.42,1.42,.045,Q),...[0,1,2,3].map(i=>paint(cyl(.035,.035,.05,1.36,10).translate(.33,0,0).rotateZ(i*Math.PI/2+Q),.3,.3,.32))]),
  /* radar missile: white radome, mid-body wings, square-cut tail fins */
  radar:()=>merge([...tube(.092,3.65,.55,grey,[.86,.86,.83]),band(.092,-1.0,.05,[.65,.5,.08]),band(.092,.55,.05,[.35,.18,.07]),...fins(4,.08,.3,-.12,.26,.4,.4,.05,Q),...fins(4,.08,.33,1.3,1.46,1.7,1.72,.05,Q)]),
  /* ground-attack missile: fat body, long delta wings */
  ground:()=>merge([...tube(.152,2.5,.22,[.36,.38,.3],[.1,.1,.09]),band(.152,-.72,.06,[.65,.5,.08]),...fins(4,.12,.36,-.1,.86,1.0,1.0,.04,Q,[.33,.35,.28]),...fins(4,.12,.36,1.04,1.06,1.22,1.22,.05,Q,[.3,.32,.26])]),
  tank:()=>merge([paint(hull([[-2.6,.01,.01],[-2.2,.16,.16],[-1.5,.3,.3],[-.5,.34,.34],[.8,.34,.34],[1.9,.2,.2],[2.6,.03,.03]],22,3),.5,.52,.55),...fins(2,.12,.5,1.7,2.1,2.4,2.4,.05,0)])};

/* ── planes ── sections as in hull(); wing/tail stations as in aero(); fin stations are [height, zLE, zTE] */
const oval=(x,y,z0,z1,w,h,p=2.6,rear)=>({x,y,z0,z1,w,h,p,rear});
export const SHAPES={
  falcon:{L:15,s:1.18,radome:1.9,gold:true,
    body:[[0,.02,.02],[.25,.12,.12],[.7,.23,.22],[1.5,.36,.34],[2.6,.47,.43],[3.6,.52,.47,.48],[4.8,.56,.5,.5],[6,.66,.62,.48],[7.6,.86,.66,.46,2,2.2],[9.4,.95,.62,.5,1.9,2.2],[11,.86,.58,.54,2,2.1],[12.6,.64,.56,.56],[13.7,.56,.55,.55]],
    canopy:[[3.05,.02,.02,.42],[3.5,.27,.24,.41],[4.2,.41,.52,.4],[4.9,.44,.66,.42],[5.7,.4,.52,.46],[6.5,.24,.2,.56],[6.9,.03,.03,.6]],seat:4.75,bow:[5.75],
    wing:[[.6,0,6.7,11.02,.045],[1.6,0,7.55,11.04,.045],[4.62,0,10.08,11.1,.04]],
    strake:[[.38,.05,4.3,8,.02],[.62,.04,5.1,8,.02],[.92,.02,6.3,8,.02],[1.12,0,7.2,8,.03]],
    shelf:[[.5,-.02,9.4,14,.08],[1.02,-.02,10.6,14.05,.06]],
    tail:[[1.02,-.04,12.3,14.35,.045],[2.85,-.34,13.85,14.72,.035]],
    fins:[{x:0,y:.4,cant:0,st:[[0,10.5,14.1],[.5,11.2,14.15],[2.85,13.25,14.5]],flag:[1.75,13.15]}],spine:[[8.6,.05,.05,.1,2,2,.62],[10,.13,.22,.2,2,2,.6],[11.6,.14,.3,.2,2,2,.6],[13.9,.13,.22,.2,2,2,.62],[14.5,.09,.1,.1,2,2,.62]],
    ventral:[{x:.55,y:-.42,cant:.28,st:[[0,11,12.7],[.62,11.6,12.6]]}],
    inlets:[oval(0,-.92,4.55,9.6,.58,.36,2.4,[.5,.3,-.55])],
    nozzles:[{x:0,y:0,z:13.6,r:.55}],tips:'heat',hang:[[2.6,'radar',9.6],[3.5,'heat',9.9]],belly:['tank',8.4],blades:[[7.6,.66],[9,.62]],pitot:true},
  hawk:{L:14.4,s:1.16,radome:1.5,
    body:[[0,.012,.012],[.6,.1,.1],[1.8,.24,.23],[3.2,.35,.36],[4.4,.4,.42,.46],[5.8,.46,.52,.5],[7.4,.58,.6,.46,2.2,2.6],[9.4,.62,.55,.44,2.2,2.8],[11.4,.66,.44,.42,2.4,2.8],[13.3,.62,.34,.34,3,3]],
    canopy:[[3.5,.02,.02,.32],[3.95,.22,.2,.33],[4.6,.32,.42,.34],[5.2,.33,.5,.38],[5.9,.28,.36,.44],[6.6,.12,.12,.54],[6.9,.02,.02,.56]],seat:5.1,bow:[4.45,5.75],
    wing:[[.45,-.18,7.05,10.35,.045],[1.4,-.18,7.75,10.3,.045],[3.95,-.18,9.25,10.25,.04]],strake:[[.4,-.16,5.3,8,.02],[.62,-.17,6.5,8,.02],[.9,-.18,7.35,8,.03]],
    tail:[[.6,-.2,11.4,13.4,.045],[2.15,-.36,12.75,13.6,.035]],
    fins:[{x:0,y:.38,cant:0,st:[[0,9.4,13.1],[2.5,12.15,13.35]],flag:[1.35,11.95]}],spine:[[6.6,.1,.12,.2,2,2,.5],[9,.2,.16,.2,2,2,.48],[11.5,.18,.16,.2,2,2,.42],[13.4,.08,.08,.08,2,2,.4]],
    inlets:[-1,1].map(q=>oval(q*.62,0,5.75,9.6,.2,.38,2.4,[.16,.26,-.02])),
    nozzles:[-1,1].map(q=>({x:q*.32,y:0,z:13.1,r:.3})),tips:'heat',hang:[[2.3,'heat',8.9]],belly:['tank',8.2],blades:[[8,.62]],pitot:true},
  eagle:{L:15.9,s:1.18,radome:2,
    body:[[0,.02,.02],[.25,.12,.12],[.8,.27,.26],[1.7,.4,.39],[3,.5,.49],[4.2,.54,.52,.48],[5.6,.68,.62,.46,2.2,2.6],[7.6,.94,.66,.5,2.2,3.2],[10,1.02,.6,.52,2.2,3.2],[12.4,.96,.54,.48,2.4,3],[14.4,.82,.42,.42,2.8,2.8]],
    canopy:[[3.2,.02,.02,.42],[3.65,.24,.22,.4],[4.4,.38,.54,.38],[5.1,.4,.62,.42],[5.8,.35,.46,.5],[6.6,.2,.2,.6],[7,.03,.03,.64]],seat:4.95,bow:[4.15,5.75],
    wing:[[.7,-.22,6,13.25,.04],[2.2,-.24,8,13.2,.04],[5.3,-.28,12.05,13.1,.035]],
    canard:[[.5,.12,3.15,4.5,.04],[2,-.06,4.75,5.3,.035]],
    fins:[{x:0,y:.35,cant:0,st:[[0,9.2,14.3],[.7,10.6,14.35],[3,13.2,14.7]],flag:[1.8,13.2]}],spine:[[6.6,.16,.14,.2,2,2,.6],[9,.24,.2,.2,2,2,.58],[12,.2,.22,.2,2,2,.5],[14.6,.1,.12,.1,2,2,.4]],
    inlets:[-1,1].map(q=>oval(q*.44,-.78,4.9,10.5,.42,.36,4,[.4,.2,-.45])),
    nozzles:[-1,1].map(q=>({x:q*.43,y:0,z:14.3,r:.38})),tips:'pod',hang:[[2.3,'radar',10.6],[3.4,'radar',11.2],[4.3,'heat',11.9]],blades:[[8.4,.64]],pitot:false},
  vulture:{L:16.2,s:1.14,radome:0,
    body:[[0,.16,.16,.16],[.12,.36,.36,.36],[.8,.55,.52,.56],[2,.64,.62,.74],[3.6,.68,.68,.8,2.4,2.8],[6,.68,.72,.76,2.4,2.8],[9,.62,.68,.62],[12,.5,.52,.36],[14.4,.36,.36,.2],[16.1,.1,.12,.08]],
    canopy:[[1.95,.02,.02,.5],[2.35,.32,.3,.5],[3,.45,.66,.5],[3.7,.47,.74,.52],[4.4,.42,.55,.58],[5.1,.24,.22,.66],[5.5,.03,.03,.7]],seat:3.6,bow:[2.7,4.45],
    wing:[[.5,-.5,5.75,8.8,.13],[3.1,-.5,5.75,8.8,.13],[8.3,.12,6.5,8.55,.1],[8.75,-.08,6.75,8.45,.09]],
    tail:[[.2,.12,13.95,15.95,.08],[2.85,.12,14.05,15.85,.07]],
    fins:[-1,1].map(q=>({x:q*2.85,y:-.45,cant:0,st:[[0,14,15.7],[.35,13.75,15.9],[2.3,14.35,15.9],[2.55,14.6,15.75]],flag:[1.55,14.95]})),
    pods:[-1,1].map(q=>({x:q*1.42,y:1.12,z0:8.3,z1:11.6,r:.76})),sponsons:[-1,1].map(q=>({x:q*2.62,y:-.72,z0:4.9,z1:8.9,r:.34})),gun:true,
    nozzles:[],hang:[[1.7,'ground',7.2],[3.6,'ground',7.2],[4.4,'ground',7.3],[5.6,'heat',7.3]],blades:[[6.6,.7],[10,.62]],pitot:false},
  storm:{L:19.8,s:1.06,radome:2.3,
    body:[[0,.02,.02],[.3,.14,.12,.11,1.8,1.8],[.9,.29,.24,.22,1.8,1.8],[2,.47,.39,.34,1.8,1.8],[3.6,.62,.54,.42,1.8,1.9],[5.2,.76,.6,.44,1.8,2],[7,1.25,.62,.4,1.6,2.4],[9,1.95,.56,.4,1.5,2.6],[12,2.15,.46,.4,1.5,2.6],[15,1.9,.36,.34,1.6,2.4],[17,.55,.26,.24,1.8,2],[19.4,.2,.1,.1]],
    canopy:[[3.9,.02,.02,.44],[4.4,.28,.24,.44],[5.1,.42,.56,.44],[5.8,.44,.64,.48],[6.6,.38,.46,.54],[7.5,.2,.2,.6],[8,.03,.03,.62]],seat:5.7,bow:[4.9],
    wing:[[1.6,-.02,8.4,16.3,.035],[2.9,-.03,9.9,15.9,.035],[6.95,-.08,14.3,15.7,.03]],strake:[[.62,0,4.8,10,.02],[1.35,0,6.6,10,.02],[2,0,8.2,10,.025],[2.3,-.02,9,10,.03]],
    tail:[[1.95,-.05,15.9,18.7,.035],[4.95,-.08,18.4,19.55,.03]],
    fins:[-1,1].map(q=>({x:q*1.95,y:.12,cant:.44,st:[[0,14.5,17],[2.1,16.3,17.5]],flag:[1.15,16.2]})),
    inlets:[-1,1].map(q=>oval(q*1.38,-.42,7.9,17.6,.52,.44,3.4,[.5,.46,-.12])),
    nozzles:[-1,1].map(q=>({x:q*1.38,y:-.12,z:17.4,r:.5})),blades:[],pitot:true,stealth:true},
  ghost:{L:18.6,s:1.08,radome:2.4,gold:true,
    body:[[0,.03,.02],[.3,.16,.1,.09,1.45,1.5],[.9,.32,.2,.18,1.45,1.5],[1.9,.54,.36,.31,1.45,1.6],[3.4,.74,.52,.42,1.5,1.7],[5,.95,.6,.48,1.5,1.8],[6.6,1.35,.64,.52,1.5,2.4],[8.6,1.8,.62,.55,1.6,3],[11.4,1.95,.52,.54,1.7,3.4],[14,1.75,.42,.46,1.9,3.4],[16.3,1.2,.32,.34,2.6,3.4]],
    canopy:[[3.2,.02,.02,.46],[3.75,.3,.26,.45],[4.6,.46,.56,.44],[5.4,.48,.66,.46],[6.3,.4,.46,.52],[7.2,.2,.18,.6],[7.7,.03,.03,.62]],seat:5.15,bow:[],
    wing:[[1.4,0,7.3,14.75,.04],[2.6,0,8.45,14.4,.04],[6.75,-.1,12.2,13.35,.035]],strake:[[.75,.02,5.2,9,.015],[1.4,.02,6.4,9,.02],[1.75,.02,7.5,9,.025]],
    tail:[[1.55,-.05,14.6,17.1,.035],[2.9,-.05,15.5,18.2,.035],[4.35,-.06,16.6,17.5,.03]],
    fins:[-1,1].map(q=>({x:q*1.6,y:.25,cant:.48,st:[[0,12.1,16.2],[2.75,14.7,16.55]],flag:[1.5,14.9]})),
    inlets:[-1,1].map(q=>oval(q*1.2,-.1,6.1,12,.42,.5,5,[.5,.42,-.08])),
    nozzles:[-1,1].map(q=>({x:q*.6,y:-.02,z:16.1,r:.5,flat:true})),blades:[],pitot:false,stealth:true}};
Object.assign(SHAPES,{
  /* tube with a nose intake and shock cone, thin delta and a separate tail */
  fishbed:{L:14.4,s:1.16,radome:0,cones:[[0,0,-.55,1.1,.27]],
    body:[[0,.4,.4],[.15,.44,.44],[1.4,.53,.55],[3.4,.58,.62],[6.5,.62,.64],[9.5,.63,.63],[12,.57,.57],[13.4,.5,.5]],
    canopy:[[2.75,.02,.02,.5],[3.1,.24,.2,.5],[3.7,.34,.4,.5],[4.3,.35,.46,.52],[4.9,.3,.38,.56],[5.5,.2,.22,.62],[5.9,.05,.05,.66]],seat:4.15,bow:[3.5],
    spine:[[5,.2,.2,.2,2,2,.62],[7,.24,.24,.2,2,2,.62],[10,.2,.2,.2,2,2,.6],[12.6,.1,.1,.1,2,2,.56]],
    wing:[[.5,-.05,5.5,10.3,.045],[1.5,-.06,6.95,10.35,.045],[3.58,-.1,9.95,10.45,.035]],
    tail:[[.45,-.05,11.5,13.2,.045],[1.87,-.1,13.15,13.95,.035]],
    fins:[{x:0,y:.42,cant:0,st:[[0,9.6,13.5],[.4,10.7,13.6],[2.25,12.75,14]],flag:[1.25,12.7]}],ventral:[{x:.12,y:-.5,cant:.1,st:[[0,10,13],[.5,11.3,13]]}],
    inlets:[{x:0,y:0,z0:-.02,z1:3,w:.41,h:.41,p:2,rear:[.5,.52,0]}],nozzles:[{x:0,y:0,z:13.2,r:.42}],hang:[[1.7,'heat',8.6],[2.6,'heat',9.4]],belly:['tank',7.6],blades:[[7.4,.82]],pitot:false},
  /* big delta, no tail, half-cone side intakes */
  mirage:{L:14.4,s:1.2,radome:1.9,cones:[[.6,.02,4.35,5.5,.16],[-.6,.02,4.35,5.5,.16]],
    body:[[0,.02,.02],[.3,.12,.12],[.9,.25,.24],[1.9,.38,.37],[3.1,.48,.46],[4.4,.54,.52],[6,.68,.6,.52],[8,.8,.62,.54,2,2.2],[10.4,.76,.58,.55],[12.6,.62,.57,.57],[13.5,.56,.56,.56]],
    canopy:[[2.8,.02,.02,.4],[3.2,.24,.22,.4],[3.9,.37,.5,.38],[4.6,.39,.58,.42],[5.3,.33,.42,.5],[6.1,.18,.18,.58],[6.5,.03,.03,.62]],seat:4.45,bow:[3.75,5.2],
    spine:[[6,.14,.14,.2,2,2,.6],[8.6,.2,.2,.2,2,2,.6],[11.5,.18,.2,.2,2,2,.58],[13.6,.1,.1,.1,2,2,.56]],
    wing:[[.6,-.32,5.7,13,.04],[1.6,-.33,7.35,13.05,.04],[4.55,-.38,12.2,13,.035]],
    fins:[{x:0,y:.42,cant:0,st:[[0,8.6,13.2],[.8,10.3,13.4],[3.1,13,14.3]],flag:[1.7,12.65]}],
    inlets:[-1,1].map(q=>oval(q*.6,0,4.95,9.6,.24,.42,2.2,[.2,.3,-.02])),nozzles:[{x:0,y:0,z:13.3,r:.5}],hang:[[2,'radar',9.6],[3.2,'heat',11.1]],belly:['tank',8.2],blades:[[7.2,.74]],pitot:true},
  /* long leading-edge extensions, twin fins set well forward */
  hornet:{L:17,s:1.08,radome:2,
    body:[[0,.02,.02],[.3,.13,.13],[1,.3,.29],[2.2,.46,.44],[3.8,.54,.54],[5.4,.56,.58,.52],[7.2,.7,.62,.5,2.2,2.4],[9.4,1,.58,.5,2.2,2.8],[12,1.12,.5,.5,2.3,2.8],[14.4,1,.44,.46,2.4,2.8],[16,.86,.4,.42,2.6,2.8]],
    canopy:[[3.4,.02,.02,.46],[3.85,.26,.24,.46],[4.6,.4,.54,.44],[5.4,.42,.64,.48],[6.1,.36,.48,.54],[6.9,.2,.2,.6],[7.3,.03,.03,.64]],seat:5.15,bow:[4.4],
    spine:[[6.8,.2,.18,.2,2,2,.6],[9,.3,.22,.2,2,2,.56],[12,.28,.22,.2,2,2,.46],[15.4,.12,.12,.1,2,2,.38]],
    strake:[[.45,.16,3.7,9.6,.02],[.8,.14,4.7,9.6,.02],[1.25,.12,6.1,9.6,.02],[1.75,.1,8.2,9.7,.025]],
    wing:[[1,.06,8.4,12.7,.045],[2.2,.04,8.95,12.65,.045],[5.65,-.06,10.7,12.4,.035]],
    tail:[[1,-.12,14.1,16.4,.04],[3.35,-.28,15.95,17.15,.035]],
    fins:[-1,1].map(q=>({x:q*.98,y:.3,cant:.35,st:[[0,11.2,14.4],[2.75,13.5,15.2]],flag:[1.5,13.65]})),
    inlets:[-1,1].map(q=>oval(q*.92,-.28,7.3,12.6,.3,.42,3,[.4,.36,-.1])),nozzles:[-1,1].map(q=>({x:q*.46,y:0,z:15.8,r:.43})),tips:'heat',hang:[[2.6,'radar',10.9],[3.9,'ground',11.2]],belly:['tank',9.6],blades:[[8,.78]],pitot:false},
  /* twin podded engines under a blended body */
  fulcrum:{L:17.3,s:1.1,radome:2,
    body:[[0,.02,.02],[.3,.13,.13],[1,.3,.3],[2.2,.46,.45],[3.8,.56,.56],[5.4,.62,.6,.5],[7,.9,.58,.4,2,2.6],[9,1.5,.5,.32,1.7,3],[12,1.65,.42,.3,1.7,3],[14.4,1.4,.32,.28,1.8,2.6],[16.6,.5,.2,.18]],
    canopy:[[3.3,.02,.02,.46],[3.75,.26,.24,.46],[4.4,.4,.54,.44],[5.1,.42,.62,.48],[5.8,.36,.46,.54],[6.6,.2,.2,.58],[7,.03,.03,.6]],seat:4.95,bow:[4.2],
    spine:[[6.4,.24,.2,.2,2,2,.52],[9,.34,.22,.2,2,2,.44],[12,.28,.2,.2,2,2,.38],[15.6,.12,.1,.1,2,2,.22]],
    strake:[[.55,.12,4.4,9.6,.02],[1,.1,5.9,9.6,.02],[1.5,.08,7.4,9.6,.025]],
    wing:[[1.35,.04,8,12.7,.04],[2.4,.02,9.2,12.6,.04],[5.68,-.14,12.1,13.1,.035]],
    tail:[[1.6,-.1,14,16.5,.04],[3.9,-.18,16.1,17.4,.035]],
    fins:[-1,1].map(q=>({x:q*1.6,y:.18,cant:.1,st:[[0,11.4,15],[.35,12.7,15.1],[2.7,14.5,15.75]],flag:[1.45,14.35]})),
    inlets:[-1,1].map(q=>oval(q*1.12,-.55,6.7,15,.42,.46,4,[.52,.5,-.3])),nozzles:[-1,1].map(q=>({x:q*1.08,y:-.24,z:15.4,r:.5})),hang:[[2.7,'radar',10.6],[3.6,'heat',11.1],[4.4,'heat',11.5]],blades:[[8,.7]],pitot:true},
  /* wide pancake between two box intakes, long tandem canopy, broad swing wing */
  tomcat:{L:19.1,s:1.04,radome:2.4,
    body:[[0,.02,.02],[.35,.15,.15],[1.1,.34,.33],[2.4,.52,.5],[4,.6,.6],[5.8,.62,.62,.54],[7.6,.8,.6,.46,2.4,2.8],[9.6,1.5,.5,.32,2.6,3.6],[12.5,1.7,.42,.3,3,4],[15.5,1.5,.32,.26,3,4],[18.4,.9,.12,.12,3,3]],
    canopy:[[3.3,.02,.02,.5],[3.8,.28,.26,.5],[4.6,.42,.56,.48],[5.6,.44,.64,.5],[6.8,.42,.6,.54],[7.8,.3,.36,.58],[8.7,.05,.05,.6]],seat:5,bow:[4.4,6.2],
    spine:[[8,.24,.16,.2,2,2,.56],[10.5,.28,.18,.2,2,2,.44],[14,.2,.14,.2,2,2,.32],[17.6,.08,.08,.08,2,2,.16]],
    strake:[[1.4,.14,7,12.6,.03],[2.1,.14,8.5,12.8,.035],[2.75,.13,9.9,13,.04]],
    wing:[[1.9,.13,9.7,13.5,.05],[2.8,.12,10.1,13.6,.05],[8.4,.0,12.9,14.5,.04]],
    tail:[[1.95,-.22,15.1,18.2,.04],[4.95,-.34,17.6,18.95,.035]],
    fins:[-1,1].map(q=>({x:q*1.5,y:.28,cant:.09,st:[[0,13.6,17],[2.75,16,17.9]],flag:[1.55,15.9]})),ventral:[{x:1.5,y:-.75,cant:.15,st:[[0,14.4,16.6],[.6,15.1,16.5]]}],
    inlets:[-1,1].map(q=>oval(q*1.52,-.28,6.6,16.6,.42,.6,6,[.55,.55,-.2])),nozzles:[-1,1].map(q=>({x:q*1.4,y:-.2,z:16.9,r:.54})),hang:[[2.4,'radar',11.4],[2.4,'heat',12.6]],belly:['radar',10],blades:[[9,.62]],pitot:false},
  /* big wing, twin upright fins, wedge intakes */
  strike:{L:19.4,s:1.04,radome:2.3,
    body:[[0,.02,.02],[.35,.16,.16],[1.1,.36,.35],[2.4,.55,.52],[4,.64,.62],[5.8,.7,.66,.56],[7.6,1,.62,.52,2.2,3],[10,1.35,.56,.52,2.6,3.6],[13,1.4,.48,.5,2.8,3.6],[15.6,1.3,.42,.46,3,3.4],[17.4,1.15,.38,.42,3,3.2]],
    canopy:[[3.7,.02,.02,.52],[4.2,.28,.26,.52],[5,.44,.6,.5],[5.8,.46,.7,.54],[6.6,.4,.54,.6],[7.6,.24,.24,.64],[8.1,.03,.03,.66]],seat:5.55,bow:[4.7],
    wing:[[1.3,.2,8,14.5,.05],[3.3,.2,9.9,14.55,.045],[6.52,.18,12.95,14.75,.04]],
    tail:[[1.65,-.05,15.3,18.3,.04],[3,-.05,16.2,18.7,.04],[4.3,-.06,17.5,19.3,.035]],
    fins:[-1,1].map(q=>({x:q*1.68,y:.22,cant:0,st:[[0,13.4,17],[3.15,16,17.7]],flag:[1.7,15.9]})),
    inlets:[-1,1].map(q=>oval(q*1.12,-.1,6.1,13,.4,.62,6,[.55,.5,-.05])),nozzles:[-1,1].map(q=>({x:q*.64,y:0,z:17.3,r:.55})),hang:[[2.7,'radar',11.6],[3.2,'heat',11.8],[4.4,'heat',12.6]],belly:['tank',10.6],blades:[[9,.66]],pitot:false},
  /* close-coupled canards, rounded shoulder intakes, delta */
  rafale:{L:15.3,s:1.2,radome:1.9,
    body:[[0,.02,.02],[.25,.13,.12],[.9,.3,.27],[1.9,.45,.41],[3.2,.54,.5],[4.6,.58,.54,.5],[6,.72,.64,.5,2.1,2.4],[8,.96,.64,.52,2.1,2.8],[10.4,.98,.56,.5,2.2,2.8],[12.6,.88,.48,.46,2.4,2.8],[13.9,.76,.42,.42,2.6,2.8]],
    canopy:[[2.9,.02,.02,.42],[3.35,.25,.23,.41],[4.1,.39,.54,.39],[4.8,.41,.62,.43],[5.5,.35,.46,.5],[6.3,.2,.2,.6],[6.7,.03,.03,.64]],seat:4.65,bow:[4],
    spine:[[6.2,.16,.16,.2,2,2,.6],[8.6,.24,.22,.2,2,2,.58],[11.6,.2,.22,.2,2,2,.5],[14.2,.1,.12,.1,2,2,.4]],
    canard:[[.55,.32,4.7,6.7,.04],[2.05,.3,6.6,7.3,.035]],
    wing:[[.7,-.12,6.1,12.7,.04],[2.1,-.14,8.2,12.75,.04],[5.35,-.2,11.95,12.9,.035]],
    fins:[{x:0,y:.36,cant:0,st:[[0,9.2,13.6],[.7,10.7,13.8],[3,13,14.5]],flag:[1.7,13]}],
    inlets:[-1,1].map(q=>oval(q*.62,-.42,5.1,10.5,.32,.36,2.6,[.32,.24,-.3])),nozzles:[-1,1].map(q=>({x:q*.39,y:0,z:13.7,r:.37})),tips:'heat',hang:[[2.3,'radar',10.4],[3.5,'radar',11.1]],belly:['tank',9],blades:[[8.4,.72]],pitot:false},
  /* deep single-engined stealth body, everything carried inside */
  phantom:{L:15.7,s:1.16,radome:2,gold:true,
    body:[[0,.03,.02],[.3,.17,.12,.11,1.5,1.6],[.9,.35,.24,.22,1.5,1.6],[1.9,.56,.42,.38,1.5,1.7],[3.2,.74,.58,.52,1.6,1.9],[4.8,1.02,.68,.62,1.6,2.4],[6.6,1.42,.7,.72,1.7,2.8],[9,1.55,.62,.74,1.8,3],[11.4,1.3,.54,.66,1.9,2.8],[13.2,.86,.52,.58,2,2.2],[14.1,.62,.56,.58]],
    canopy:[[2.7,.02,.02,.46],[3.2,.3,.26,.46],[4,.46,.56,.46],[4.7,.47,.62,.52],[5.4,.38,.44,.6],[6.2,.2,.18,.66],[6.6,.03,.03,.68]],seat:4.45,bow:[3.9],
    wing:[[1.3,.02,6.3,12.3,.04],[2.4,.01,7.45,12.1,.04],[5.35,-.06,10.5,11.75,.035]],strake:[[.75,.08,4,8.6,.02],[1.2,.06,5.2,8.6,.02],[1.5,.04,6.4,8.6,.025]],
    tail:[[1.25,-.02,12.4,14.7,.035],[2.6,-.03,13.5,15.4,.035],[3.45,-.04,14.4,15.3,.03]],
    fins:[-1,1].map(q=>({x:q*1.22,y:.26,cant:.44,st:[[0,10.6,13.7],[2.4,12.7,14.25]],flag:[1.35,12.9]})),
    inlets:[-1,1].map(q=>oval(q*.98,-.06,4.5,10,.32,.5,4,[.4,.44,-.06])),nozzles:[{x:0,y:-.02,z:13.7,r:.62}],blades:[],pitot:false,stealth:true}});
/* stealth jets carry their missiles inside, so only the bay doors show */

const cache=new Map(),HINGE=.78;
export function shapeOf(key){
  let R=cache.get(key);if(R)return R;const D=SHAPES[key],z0=D.L*.53,skin=[],dark=[],cock=[],glass=[],glow=[],arms=[],flames=[];
  const mv=(g,x=0,y=0,z=0)=>g.translate(x,y,z),both=f=>{f(1);f(-1)},half=(st,q,u0=0,u1=1)=>aero(st,u0,u1,q);
  const at=(st,x)=>{let i=0;while(i<st.length-2&&x>st[i+1][0])i++;const a=st[i],b=st[i+1],t=clamp((x-a[0])/(b[0]-a[0]),0,1);return a.map((v,k)=>lerp(v??.05,b[k]??.05,t))};
  skin.push(hull(D.body,48,4));if(D.spine)skin.push(hull(D.spine,20,3));
  const surf=[];
  /* wing: fixed part to the hinge line, then flap and aileron as separate moving pieces */
  const W=D.wing,x0=W[0][0]+.45,x1=W[W.length-1][0],xm=lerp(x0,x1,.5),xe=x1-.25;
  const cut=(a,b)=>{const s=[at(W,a)];for(const w of W)if(w[0]>a+.02&&w[0]<b-.02)s.push(w.map((v,k)=>v??.05));s.push(at(W,b));return s};
  both(q=>{skin.push(half(W,q,0,HINGE+.008),half(cut(W[0][0],x0),q,HINGE),half(cut(xe,x1),q,HINGE));
    for(const[a,b,kind]of[[x0+.02,xm-.02,'flap'],[xm+.02,xe-.02,'ail']]){const p=at(W,a),r=at(W,b),hz=s=>lerp(s[2],s[3],HINGE-.004);
      surf.push({kind,s:q,geo:half(cut(a,b),q,HINGE-.004),pivot:[q*(a+b)/2,(p[1]+r[1])/2,(hz(p)+hz(r))/2],yaw:-q*Math.atan2(hz(r)-hz(p),b-a)})}});
  if(D.strake)both(q=>skin.push(half(D.strake,q)));if(D.shelf)both(q=>skin.push(half(D.shelf,q)));if(D.canard)both(q=>skin.push(half(D.canard,q)));
  if(D.tail)both(q=>{const p=[q*D.tail[0][0],D.tail[0][1],lerp(D.tail[0][2],D.tail[0][3],.62)];surf.push({kind:'tail',s:q,geo:half(D.tail,q),pivot:p,yaw:0})});
  const finDecals=[];
  for(const f of D.fins){const st=f.st.map(([h,a,b])=>[h,0,a,b,.055]),g=()=>aero(st).rotateZ(Math.PI/2);const m=g().rotateZ(-Math.sign(f.x)*f.cant).translate(f.x,f.y,0);skin.push(m);
    const h=f.flag[0],s=at(st,h),mid=lerp(s[2],s[3],.5);finDecals.push({x:f.x,y:f.y,rot:-Math.sign(f.x)*f.cant,h,z:mid,w:Math.min(1.1,(s[3]-s[2])*.55),t:(s[3]-s[2])*.0275+.02})}
  if(D.ventral)both(q=>{for(const f of D.ventral)skin.push(aero(f.st.map(([h,a,b])=>[h,0,a,b,.05])).rotateZ(-Math.PI/2).rotateZ(q*f.cant).translate(q*f.x,f.y,0))});
  /* intakes: thin lip, dark tunnel, compressor face */
  for(const i of D.inlets||[]){const[rw,rh,ry]=i.rear;const n=i.z1-i.z0;skin.push(hull([[i.z0,i.w,i.h,i.h,i.p,i.p,i.y,i.x],[i.z0+.35,i.w*1.05,i.h*1.05,i.h*1.05,i.p,i.p,i.y,i.x],[i.z0+n*.5,lerp(i.w,rw,.35)*1.04,lerp(i.h,rh,.35)*1.04,lerp(i.h,rh,.35)*1.04,i.p,i.p,lerp(i.y,ry,.35),i.x],[i.z1,rw,rh,rh,i.p,i.p,ry,i.x]],32,4));
    dark.push(hull([[i.z0+.005,i.w*.94,i.h*.92,i.h*.92,i.p,i.p,i.y,i.x],[i.z0+1.5,i.w*.7,i.h*.7,i.h*.7,i.p,i.p,i.y,i.x]],32,1,false));
    dark.push(mv(new THREE.CircleGeometry(1,24).scale(i.w*.72,i.h*.72,1).rotateY(Math.PI),i.x,i.y,i.z0+1.49))}
  for(const[x,y,a,b,r]of D.cones||[])dark.push(hull([[a,.01,.01],[lerp(a,b,.45),r*.5,r*.5],[b,r,r],[b+.6,r*.9,r*.9]],20,3).translate(x,y,0));
  /* engines */
  for(const e of D.nozzles){
    if(e.flat){const w=e.r*1.02,h=e.r*.7;for(const s of[1,-1])dark.push(geo([-w,s*h,0,w,s*h,0,-w*.96,s*h*.28,1.75,w*.96,s*h*.28,1.75,-w,s*h*.8,.05,w,s*h*.8,.05,-w*.9,s*h*.2,1.7,w*.9,s*h*.2,1.7],Array(16).fill(0).map((_,i)=>i*.13),[0,2,1,1,2,3,4,5,6,5,7,6,2,6,3,3,6,7]).translate(e.x,e.y,e.z));
      for(const s of[1,-1])dark.push(geo([s*w,h,0,s*w,-h,0,s*w*.96,h*.28,1.75,s*w*.96,-h*.28,1.75],[0,0,1,0,0,1,1,1],[0,2,1,1,2,3]).translate(e.x,e.y,e.z));
      dark.push(mv(new THREE.PlaneGeometry(w*1.9,h*1.5),e.x,e.y,e.z+.25));flames.push([e.x,e.y,e.z+1.55,e.r*1.7,e.r*.6]);continue}
    const r=e.r,n=18,pos=[],uv=[],idx=[],ring=[[0,1.02],[.12,1.05],[.5,1],[1.1,.76],[1.12,.7],[.55,.74],[.1,.8]],seg=n*4;
    ring.forEach(([z,k],i)=>{for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,rid=i>1&&i<5?1-.05*Math.abs(Math.cos(a*n/2))**8:1;pos.push(Math.cos(a)*r*k*rid,Math.sin(a)*r*k*rid,z*r*1.7);uv.push(j/seg*3,z)}});
    for(let i=0;i<ring.length-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,b,a+1,b+1)}
    dark.push(geo(pos,uv,idx).translate(e.x,e.y,e.z),mv(new THREE.CircleGeometry(r*.82,28),e.x,e.y,e.z+.12));
    dark.push(mv(new THREE.TorusGeometry(r*.5,r*.045,6,24),e.x,e.y,e.z+.2),mv(new THREE.TorusGeometry(r*.25,r*.04,6,20),e.x,e.y,e.z+.2));
    skin.push(hull([[e.z-2.2,r*1.05,r*1.05,r*1.05,2.2,2.2,e.y,e.x],[e.z-.6,r*1.12,r*1.12,r*1.12,2,2,e.y,e.x],[e.z+.02,r*1.05,r*1.05,r*1.05,2,2,e.y,e.x]],28,3));flames.push([e.x,e.y,e.z+r*1.75,r*1.55,r*1.55])}
  for(const p of D.pods||[]){const l=p.z1-p.z0;skin.push(hull([[p.z0,p.r*.92,p.r*.92,p.r*.92,2,2,p.y,p.x],[p.z0+.25,p.r*1.04,p.r*1.04,p.r*1.04,2,2,p.y,p.x],[p.z0+l*.45,p.r,p.r,p.r,2,2,p.y,p.x],[p.z1,p.r*.72,p.r*.72,p.r*.72,2,2,p.y+.06,p.x]],36,4));
    dark.push(hull([[p.z0+.01,p.r*.9,p.r*.9],[p.z0+.7,p.r*.8,p.r*.8]],32,1,false).translate(p.x,p.y,0),hull([[p.z0+.25,.02,.02],[p.z0+.5,p.r*.2,p.r*.2],[p.z0+.75,p.r*.26,p.r*.26]],16,2).translate(p.x,p.y,0));
    for(let i=0;i<22;i++)dark.push(new THREE.BoxGeometry(p.r*.6,.012,.13).rotateX(.6).translate(p.r*.5,0,p.z0+.62).rotateZ(i/22*Math.PI*2).translate(p.x,p.y,0));
    dark.push(hull([[p.z1-.1,p.r*.68,p.r*.68],[p.z1+.35,p.r*.56,p.r*.56],[p.z1+.33,p.r*.5,p.r*.5],[p.z1-.1,p.r*.48,p.r*.48]],28,1,false).translate(p.x,p.y+.06,0),hull([[p.z1-.3,p.r*.34,p.r*.34],[p.z1+.7,.03,.03]],18,2).translate(p.x,p.y+.06,0));
    skin.push(aero([[0,0,p.z0+1,p.z1-.5,.12],[1.1,0,p.z0+.9,p.z1-.5,.12]],0,1,Math.sign(p.x)).rotateZ(Math.sign(p.x)*.72).translate(Math.sign(p.x)*.25,.3,0));flames.push([p.x,p.y+.06,p.z1+.3,p.r*.9,p.r*.9])}
  for(const p of D.sponsons||[])skin.push(hull([[p.z0,.03,.03],[p.z0+.5,p.r*.75,p.r*.75],[p.z0+1.4,p.r,p.r],[p.z1-1.2,p.r*.9,p.r*.9],[p.z1,.04,.04]],20,4).translate(p.x,p.y,0));
  if(D.gun)for(let i=0;i<7;i++)dark.push(cyl(.055,.055,.9,-.2,8).translate(Math.cos(i*.8976)*.11,Math.sin(i*.8976)*.11-.12,0));
  /* cockpit under the glass */
  const C=D.canopy,seat=D.seat,cy=C.reduce((a,c)=>Math.abs(c[0]-seat)<Math.abs(a[0]-seat)?c:a);
  glass.push(hull(C.map(([z,w,h,y])=>[z,w,h,.1,2,2,y]),36,4));
  cock.push(paint(hull(C.slice(1,-1).map(([z,w,h,y])=>[z,w*.93,.07,.1,2,2,y]),24,3),.035,.037,.04));
  const Y=cy[3];cock.push(paint(new THREE.BoxGeometry(.4,.72,.12).rotateX(-.3).translate(0,Y+.2,seat+.36),.07,.075,.07),paint(new THREE.BoxGeometry(.26,.2,.14).rotateX(-.3).translate(0,Y+.5,seat+.44),.16,.06,.04),
    paint(new THREE.CapsuleGeometry(.17,.2,4,10).scale(1.15,1,.8).translate(0,Y+.1,seat+.12),.13,.15,.09),paint(new THREE.SphereGeometry(.145,16,12).scale(1,1.05,1.12).translate(0,Y+.42,seat+.05),.72,.72,.68),
    paint(new THREE.SphereGeometry(.125,14,8,0,Math.PI*2,.6,1.2).rotateX(-1.15).translate(0,Y+.42,seat-.03),.02,.02,.03),paint(new THREE.BoxGeometry(.5,.2,.4).translate(0,Y+.1,seat-.95),.05,.05,.055),paint(new THREE.BoxGeometry(.24,.2,.02).rotateX(-.5).translate(0,Y+.3,seat-.92),.1,.16,.12));
  for(const z of D.bow){let i=0;while(i<C.length-2&&z>C[i+1][0])i++;const t=(z-C[i][0])/(C[i+1][0]-C[i][0]),[,w,h,y]=C[i].map((v,k)=>lerp(v,C[i+1][k],t));dark.push(new THREE.TorusGeometry(1,.035,6,28,Math.PI).scale(w*1.015,h*1.02,1).translate(0,y,z))}
  /* aerials, bay doors, probe */
  for(const[z,y]of D.blades)dark.push(aero([[0,0,z,z+.42,.08],[.3,0,z+.18,z+.42,.08]]).rotateZ(Math.PI/2).translate(0,y-.04,0));
  if(D.pitot)dark.push(cyl(.012,.02,1.1,-.45,8));
  /* external stores */
  const by=(x,kind,z)=>{const w=at(W,x),r=kind==='ground'?.2:.14,y=w[1]-.42;both(q=>{arms.push(mv(ROUNDS[kind](),q*x,y,z));dark.push(aero([[0,0,z-.7,z+1,.09],[.3,0,z-.55,z+.95,.09]]).rotateZ(-Math.PI/2).translate(q*x,w[1]-.02,0),mv(new THREE.BoxGeometry(.09,.09,1.7),q*x,y+r*.95,z+.1))})};
  for(const h of D.hang||[])by(...h);
  const tip=W[W.length-1];if(D.tips==='heat')both(q=>{arms.push(mv(ROUNDS.heat(),q*(tip[0]+.14),tip[1],lerp(tip[2],tip[3],.4)));dark.push(mv(new THREE.BoxGeometry(.1,.09,1.9),q*(tip[0]+.03),tip[1],lerp(tip[2],tip[3],.5)))});
  if(D.tips==='pod')both(q=>skin.push(hull([[tip[2]-.7,.02,.02],[tip[2]-.2,.13,.13],[tip[3],.13,.13],[tip[3]+.5,.03,.03]],16,3).translate(q*(tip[0]+.06),tip[1],0)));
  if(D.belly){const y=-(D.inlets.some(i=>!i.x)?1.42:.92);arms.push(mv(ROUNDS[D.belly[0]](),0,y,D.belly[1]));dark.push(mv(new THREE.BoxGeometry(.1,.24,1.8),0,y+.4,D.belly[1]))}
  const s=D.s,fit=g=>g.translate(0,0,-z0).scale(s,s,s);
  R={s,z0,D,skin:fit(merge(skin,(x,y,z,ny)=>(z<D.radome&&Math.abs(x)<.9?.78:1)*(ny<-.35?1.2:1))),dark:fit(merge(dark)),cock:fit(merge(cock)),glass:fit(merge(glass)),arms:arms.length?fit(merge(arms)):null,
    surf:surf.map(q=>{const g=q.geo.translate(-q.pivot[0],-q.pivot[1],-q.pivot[2]).rotateY(-q.yaw).scale(s,s,s);return{kind:q.kind,s:q.s,yaw:q.yaw,geo:merge([g],(x,y,z,ny)=>ny<-.35?1.2:1),pos:[q.pivot[0]*s,q.pivot[1]*s,(q.pivot[2]-z0)*s]}}),
    flames:flames.map(([x,y,z,a,b])=>[x*s,y*s,(z-z0)*s,a*s,b*s]),
    fins:finDecals.map(f=>({...f,x:f.x*s,y:f.y*s,h:f.h*s,z:(f.z-z0)*s,w:f.w*s,t:f.t*s})),tip:[tip[0]*s,tip[1]*s,(tip[2]-z0)*s,(tip[3]-z0)*s],
    wingAt:x=>{const w=at(W,x);return{y:w[1]*s,z:(lerp(w[2],w[3],.42)-z0)*s,c:(w[3]-w[2])*s,t:(w[3]-w[2])*(w[4]??.05)*.5*s}},root:[W[0][0]*s,(W[0][2]-z0)*s,(W[0][3]-z0)*s],seat:(D.seat-z0)*s,seatY:(Y+.42)*s,nose:-z0*s};
  cache.set(key,R);return R}
