/* Playing together. The page's `room` channel reaches everyone who has the game open right now: every pilot keeps one
   small object up to date in it (which match he is in, place, heading, damage dealt), and a match is simply everybody who names the same match.
   (Named rooms would keep the matches apart on the wire, but not every account may open them.) Nothing is stored.
   Whatever arrives was written by somebody else's page, so every field is checked before use. */
export const MODES={
  ffa:{name:'قتال حر',desc:'كل واحد ضد الكل، أول واحد يوصل 10 إسقاطات بيفوز',goal:10,img:'p_ace'},
  team:{name:'فريقين',desc:'أزرق ضد أحمر، أول فريق يوصل 20 إسقاط بيفوز',goal:20,img:'p_intercept'},
  coop:{name:'مع بعض',desc:'انتو سوا ضد طيارات الكمبيوتر، أسقطوا 20 مع بعض',goal:20,img:'p_escort'}};
/* state: load (asking) · wait (connecting) · on · none (this view cannot connect) */
export const net={state:'load',api:null,room:null,info:null};
/* set by the page on the game's own web address: where its server is. Inside Claude it is absent */
export const SITE=globalThis.FALCON_SITE||null;
export const num=(v,lo=-1e6,hi=1e6,d=0)=>typeof v==='number'&&v>=lo&&v<=hi?v:d;
export const cleanName=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g,'').trim().slice(0,14):'';
export async function connect(cb){
  let r=null;
  if(SITE)r=(await import('./rt.js')).openRt(SITE);
  else{for(let i=0;i<20&&!globalThis.claude?.use;i++)await new Promise(r=>setTimeout(r,250));
    try{r=await globalThis.claude?.use('room')}catch(e){}}
  if(!r){net.state='none';cb();return}
  net.api=r;net.state='wait';const dead=()=>{net.state='none';cb();if(net.room)lost()};
  r.onConnection(c=>{net.state=c?'on':'wait';cb()},dead);r.onPeers(()=>cb(),dead);cb()}
const okId=v=>typeof v==='string'&&/^[a-z0-9]{4,8}$/.test(v);
/* the open rooms, read off everyone's lobby entry */
export function rooms(maps){const L=new Map();if(!net.api)return[];
  for(const p of net.api.peers()){const g=p.presence?.g;if(p.sameTab||p.kind!=='viewer'||!g||!okId(g.id)||!MODES[g.mode]||!maps[g.map])continue;
    const r=L.get(g.id);if(r)r.n++;else L.set(g.id,{id:g.id,mode:g.mode,map:g.map,n:1,who:cleanName(g.who)})}
  return[...L.values()].sort((a,b)=>b.n-a.n)}
export const online=()=>net.api?net.api.peers().filter(p=>p.kind==='viewer').length:0;
export const newId=()=>Array.from({length:5},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.random()*31|0]).join('');
let lost=()=>{};
export async function enter(info,onLost){if(net.state!=='on')throw{code:'upstream_error'};lost=onLost;await net.api.presence({g:info});net.info=info;
  const api=net.api,used=new Set();
  net.room={peers:()=>api.peers().filter(p=>p.sameTab||p.presence?.g?.id===info.id),presence:d=>{for(const k in d)used.add(k);return api.presence(d)},used};return net.room}
export function leave(){const r=net.room;net.room=net.info=null;const d={g:null};if(r)for(const k of r.used)d[k]=null;net.api?.presence(d).catch(()=>{})}
/* a match to drop straight into: the busiest one that still has room */
export const quick=maps=>rooms(maps).filter(r=>r.n<8)[0]||null;
export const inviteLink=()=>location.origin+location.pathname+(net.info?`#r=${net.info.id}.${net.info.mode}.${net.info.map}`:'');
export function readInvite(maps){const m=/^#r=([a-z0-9]{4,8})\.([a-z]+)\.([a-z]+)$/.exec(location.hash);if(location.hash)history.replaceState(null,'',location.pathname+location.search);return m&&MODES[m[2]]&&Object.hasOwn(maps,m[3])?{id:m[1],mode:m[2],map:m[3]}:null}
