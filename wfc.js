/* wave function collapse: every city tile starts as "anything", the most certain one is fixed, and its neighbours lose whatever no longer fits.
   Edges are N=1 E=2 S=4 W=8; a road edge must meet a road edge, and building types have their own neighbour rules. */
export const LOTS=['tower','high','mid','low','park','plaza'];
const OK={tower:'tower high mid park plaza',high:'tower high mid park plaza',mid:'tower high mid low park plaza',low:'mid low park',park:'tower high mid low park plaza',plaza:'tower high mid park'};
export const TILES=[...LOTS.map(t=>({type:t,mask:0})),...[5,10].map(m=>({type:'straight',mask:m})),...[3,6,12,9].map(m=>({type:'curve',mask:m})),
  ...[7,14,13,11].map(m=>({type:'tee',mask:m})),{type:'cross',mask:15},...[1,2,4,8].map(m=>({type:'end',mask:m}))];
const NT=TILES.length,ALL=(1<<NT)-1,D=[[0,-1],[1,0],[0,1],[-1,0]];
const fits=(a,b,d)=>{const ra=TILES[a].mask>>d&1,rb=TILES[b].mask>>((d+2)%4)&1;if(ra!==rb)return false;
  return a<6&&b<6?OK[LOTS[a]].split(' ').includes(LOTS[b]):true};
const COMPAT=D.map((_,d)=>TILES.map((_,a)=>{let m=0;for(let b=0;b<NT;b++)if(fits(a,b,d))m|=1<<b;return m}));
const edgeMask=(d,road)=>{let m=0;TILES.forEach((t,i)=>{if((t.mask>>d&1)===road)m|=1<<i});return m};
/* n×n tiles; inside(i,j) says which exist; core(i,j) 0..1 is how central a tile is; avenue(i|j) marks the boulevards laid down first */
export function collapse(n,inside,core,avenue,seed=7){
  let s=seed;const rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const dom=new Int32Array(n*n),W=new Float32Array(n*n*NT),noise=new Float32Array(n*n),eo=new Int32Array(n*n),ec=new Float32Array(n*n),stack=[];
  const has=(i,j)=>i>=0&&j>=0&&i<n&&j<n&&inside(i,j);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(!has(i,j))continue;const c=core(i,j);noise[k]=rnd()*.05;
    const w={tower:c*c*c*9,high:.1+c*4,mid:2.2,low:Math.max(.05,(1-c)*3.4-.6),park:.4,plaza:.05+c*.45,straight:.05,curve:.0022,tee:.0045,cross:.002,end:.0002};
    TILES.forEach((t,a)=>W[k*NT+a]=w[t.type]);
    let m=ALL;for(let d=0;d<4;d++){const x=i+D[d][0],y=j+D[d][1];if(!has(x,y))m&=edgeMask(d,0);else if(d%2?avenue(j):avenue(i))m&=edgeMask(d,1)}
    dom[k]=m;stack.push(k)}
  let bad=0;
  const spread=()=>{while(stack.length){const k=stack.pop(),i=k%n,j=k/n|0;for(let d=0;d<4;d++){const x=i+D[d][0],y=j+D[d][1];if(!has(x,y))continue;
    const q=y*n+x;let m=0,o=dom[k];while(o){const a=31-Math.clz32(o&-o);o&=o-1;m|=COMPAT[d][a]}
    const v=dom[q]&m;if(v!==dom[q]){if(!v){bad++;continue}dom[q]=v;stack.push(q)}}}};
  spread();
  for(;;){let best=-1,be=1e9;for(let k=0;k<n*n;k++){const o=dom[k];if(!o||!(o&o-1))continue;if(eo[k]===o){if(ec[k]<be){be=ec[k];best=k}continue}let sw=0,sl=0,m=o;while(m){const a=31-Math.clz32(m&-m);m&=m-1;const w=W[k*NT+a];if(w>0){sw+=w;sl+=w*Math.log(w)}}const e=Math.log(sw)-sl/sw+noise[k];eo[k]=o;ec[k]=e;if(e<be){be=e;best=k}}
    if(best<0)break;let sw=0,m=dom[best];while(m){const a=31-Math.clz32(m&-m);m&=m-1;sw+=W[best*NT+a]}
    let r=rnd()*sw,pick=-1;m=dom[best];while(m){const a=31-Math.clz32(m&-m);m&=m-1;pick=a;r-=W[best*NT+a];if(r<=0)break}
    dom[best]=1<<pick;stack.push(best);spread()}
  return{bad,tile:(i,j)=>has(i,j)?TILES[31-Math.clz32(dom[j*n+i])]:null}}
