/* A pilot's account without sign-up. The device makes a 16-character code the first time; the server keeps the progress under a hash of it.
   The same code typed on another phone brings the account there. Two devices in use at once are merged: what each earned since its last save is added up. */
const KEY='falcon-acct',ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',LISTS=['owned','aaOwned','heliOwned'],PICKS=['plane','liv','aaSys','heli','carColor','nick'];
export const acct={on:false,code:'',state:'off',since:0,fresh:false};
let cfg=null,S=null,after=()=>{},rev=0,base={tokens:0,xp:0},timer=0,busy=false,dirty=false;
const int=v=>Number.isFinite(v)?Math.max(0,Math.min(1e7,Math.round(v))):0;
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({code:acct.code,rev,base}))}catch(e){}};
const pack=()=>{const d={tokens:int(S.tokens),xp:int(S.xp),best:int(S.best)};for(const k of LISTS)d[k]=[...new Set(S[k])].slice(0,60);for(const k of PICKS)d[k]=String(S[k]??'').slice(0,24);return d};
async function rpc(fn,body,opt){const r=await fetch(`${cfg.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{apikey:cfg.key,'content-type':'application/json'},body:JSON.stringify(body),...opt});if(!r.ok)throw new Error('http '+r.status);return r.json()}
const lists=(d,add)=>{for(const k of LISTS){const v=Array.isArray(d[k])?d[k].filter(x=>typeof x==='string'&&/^[a-z0-9_]{1,24}$/i.test(x)).slice(0,60):[];S[k]=[...new Set([...(add?S[k]:[S[k][0]]),...v])]}};
/* what the server has, plus what was earned here since the two last agreed */
function merge(d,fresh){if(!d||typeof d!=='object')return;if(fresh){S.tokens=int(d.tokens);S.xp=int(d.xp);S.best=int(d.best);lists(d,false);for(const k of PICKS)if(typeof d[k]==='string'&&d[k])S[k]=d[k]}
  else{S.tokens=int(int(d.tokens)+S.tokens-base.tokens);S.xp=int(int(d.xp)+S.xp-base.xp);S.best=Math.max(S.best,int(d.best));lists(d,true)}base={tokens:int(d.tokens),xp:int(d.xp)}}
async function push(opt){if(!acct.on||busy)return;busy=true;clearTimeout(timer);timer=0;dirty=false;
  try{for(let i=0;i<4;i++){const d=pack(),r=await rpc('falcon_save',{p_code:acct.code,p_name:d.nick.slice(0,14),p_data:d,p_rev:rev},opt);if(r?.conflict){merge(r.data);rev=r.rev;after();continue}rev=r.rev;base={tokens:d.tokens,xp:d.xp};break}acct.state='ok';acct.since=Date.now();keep()}
  catch(e){acct.state='wait';dirty=true;timer=setTimeout(push,15000)}busy=false;if(dirty&&!timer)timer=setTimeout(push,2500)}
/* called on every local save */
export const touchAcct=()=>{if(!acct.on)return;dirty=true;if(!timer&&!busy)timer=setTimeout(push,2500)};
export const tidyCode=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/0/g,'O').replace(/1/g,'I').replace(/[IO]/g,c=>c==='O'?'Q':'L');
export const showCode=()=>acct.code.replace(/(.{4})(?=.)/g,'$1-');
export async function openAcct(c,save,fn){cfg=c;S=save;after=fn;let had=false;try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&/^[A-Z2-9]{16}$/.test(o.code)){acct.code=o.code;rev=o.rev|0;base={tokens:int(o.base?.tokens),xp:int(o.base?.xp)};had=true}}catch(e){}
  if(!had)acct.code=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>ABC[b%32]).join('');acct.on=true;acct.fresh=!had;acct.state='wait';keep();
  if(had)try{const r=await rpc('falcon_load',{p_code:acct.code});if(r&&r.rev!==rev){merge(r.data);rev=r.rev;after()}}catch(e){}
  push();globalThis.addEventListener('pagehide',()=>{if(dirty){busy=false;push({keepalive:true})}});globalThis.addEventListener('online',()=>{if(dirty)push()})}
/* bring an account here by its code */
export async function useCode(v){const code=tidyCode(v);if(code.length!==16)return'short';if(code===acct.code)return'same';if(dirty)await push();let r;try{r=await rpc('falcon_load',{p_code:code})}catch(e){return'net'}if(!r)return'none';acct.code=code;rev=r.rev;merge(r.data,true);keep();acct.state='ok';dirty=false;after();return'ok'}
/* remove the account from the server; the caller then clears the device */
export async function dropAcct(){clearTimeout(timer);timer=0;for(let i=0;busy&&i<60;i++)await new Promise(r=>setTimeout(r,100));dirty=false;const was=acct.on;acct.on=false;try{await rpc('falcon_delete',{p_code:acct.code})}catch(e){acct.on=was;return false}try{localStorage.removeItem(KEY)}catch(e){}return true}
