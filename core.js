import * as THREE from 'three';
export {THREE};
export const $=id=>document.getElementById(id);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

export let renderer;
try{ renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:false,powerPreference:'high-performance'}); if(!renderer.capabilities.isWebGL2) throw 0; }
catch(e){ $('msg').textContent='جهازك أو متصفحك ما بيدعم WebGL2، جرّب متصفح أحدث.'; throw e; }
renderer.autoClear=false;
export const scene=new THREE.Scene();
export const camera=new THREE.PerspectiveCamera(68,1,2,60000);

/* ───────────── noise ───────────── */
export function hash2(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
export function vnoise(x,y,p=0){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const w=(a,b)=>p?hash2(((a%p)+p)%p,((b%p)+p)%p):hash2(a,b);
  return lerp(lerp(w(xi,yi),w(xi+1,yi),u),lerp(w(xi,yi+1),w(xi+1,yi+1),u),v)}
export function fbm(x,y,o,p=0){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vnoise(x*f,y*f,p*f);f*=2;a*=.5}return s/(1-a*2)}

/* ───────────── procedural PBR textures ───────────── */
export function canvasTex(n,data,srgb){const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').putImageData(new ImageData(data,n,n),0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
export function makePBR(n,fn,strength){
  const H=new Float32Array(n*n),A=new Uint8ClampedArray(n*n*4),R=new Uint8ClampedArray(n*n*4),N=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,o=fn(x/n,y/n,x,y);H[i]=o.h;
    A.set([o.c[0],o.c[1],o.c[2],255],i*4);R.set([0,o.r*255,o.m*255,255],i*4)}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const g=(a,b)=>H[((b+n)%n)*n+((a+n)%n)];
    const dx=(g(x+1,y)-g(x-1,y))*strength,dy=(g(x,y+1)-g(x,y-1))*strength,l=Math.hypot(dx,dy,1);
    N.set([(-dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(1/l*.5+.5)*255,255],(y*n+x)*4)}
  return{map:canvasTex(n,A,true),normal:canvasTex(n,N),orm:canvasTex(n,R)}
}
export const metalDark=makePBR(256,(u,v)=>{const s=fbm(u*48,v*3,3,48);const rib=Math.abs(Math.sin(u*Math.PI*36));return{c:[55+s*50,50+s*42,48+s*40],h:rib*.8+s,r:.3+s*.3,m:.95}},2);
export const rock=makePBR(512,(u,v)=>{const a=fbm(u*6,v*6,6,6),r=1-Math.abs(fbm(u*10,v*10,5,10)*2-1),g=fbm(u*64,v*64,2,64);
  const k=130+a*120+r*r*30+g*50-50;return{c:[k,k*.98,k*.95],h:a*9+r*r*4+g*1.5,r:.92,m:0}},1.1);
export const water=makePBR(256,(u,v)=>{const a=fbm(u*8,v*8,5,8),b=1-Math.abs(fbm(u*16+a*2,v*16,3,16)*2-1);return{c:[255,255,255],h:a*7+b*2.2,r:.1,m:0}},1.3);

export function std(tex,extra={}){return new THREE.MeshStandardMaterial(Object.assign({map:tex.map,normalMap:tex.normal,roughnessMap:tex.orm,metalnessMap:tex.orm,roughness:1,metalness:1},extra))}

