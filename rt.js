/* The same little interface as the page's `room` channel (peers, presence, onPeers, onConnection), carried by Supabase Realtime
   broadcast instead, for the copy of the game that lives on its own web address, where nobody signs in to anything.
   One public lobby channel says who is in which match; each match has a channel of its own for the fast updates.
   The free plan carries about 100 messages a second in all, and a message to n pilots counts n times, so the pace drops as a match fills up. */
const LOBBY='realtime:lobby',ID=/^[a-z0-9]{8,24}$/,okRoom=v=>typeof v==='string'&&/^[a-z0-9]{4,8}$/.test(v);
export function openRt(cfg){
  const peer=Array.from(crypto.getRandomValues(new Uint8Array(14)),b=>'abcdefghjkmnpqrstuvwxyz23456789'[b%31]).join('');
  let me={peer,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:{},updatedAt:Date.now()},ws=null,up=false,ref=0,tries=0,match='',snap=null,told=false,last=0,timer=0,closed=false,sent=0;
  const lobby=new Map(),mates=new Map(),peersFns=new Set(),connFns=new Set(),joined=new Set(),now=()=>Date.now();
  const other=(id,presence)=>Object.freeze({peer:id,by:null,isMe:false,sameTab:false,kind:'viewer',guest:false,presence,updatedAt:now()});
  const touch=()=>{snap=null;if(!told){told=true;setTimeout(()=>{told=false;const c={peers:api.peers(),joined:[],left:[],updated:[]};for(const f of peersFns)f(c)},16)}};
  const setUp=v=>{if(v===up)return;up=v;for(const f of connFns)f(v)};
  const raw=(topic,event,payload,extra)=>{if(ws?.readyState===1)ws.send(JSON.stringify({topic,event,payload,ref:String(++ref),...extra}))};
  const join=t=>raw(t,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false}},{join_ref:t});
  const cast=(t,event,payload)=>{if(joined.has(t)){sent++;raw(t,'broadcast',{type:'broadcast',event,payload},{join_ref:t})}};
  const hello=q=>cast(LOBBY,'h',{i:peer,g:me.presence.g||null,...(q?{q:1}:{})});
  const topic=()=>match?'realtime:m-'+match:'';
  /* how often a pilot may report, by how many are in the match */
  const pace=()=>{const n=mates.size+1;return n<2?1:Math.min(7,Math.max(1.7,60/(n*n)))};
  const flush=()=>{clearTimeout(timer);timer=0;if(!match)return;last=now();cast(topic(),'s',{i:peer,s:me.presence})};
  const news=(a,b)=>a.s!==b.s||a.z!==b.z||a.F!==b.F||a.d?.[0]!==b.d?.[0]||a.r!==b.r||(a.M?.length||0)<(b.M?.length||0);
  function open(){clearTimeout(open.t);if(closed)return;joined.clear();let s;try{s=new WebSocket(cfg.url.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(cfg.key)+'&vsn=1.0.0')}catch(e){return again()}ws=s;
    s.onopen=()=>{join(LOBBY);if(match)join(topic())};
    s.onclose=()=>{if(ws!==s)return;ws=null;joined.clear();setUp(false);again()};
    s.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}
      if(m.event==='phx_reply'&&m.payload?.status==='ok'&&m.topic!=='phoenix'&&!joined.has(m.topic)){joined.add(m.topic);if(m.topic===LOBBY){tries=0;setUp(true);hello(1)}else if(m.topic===topic())flush()}
      else if(m.topic!=='phoenix'&&(m.event==='phx_error'||m.event==='phx_close'||m.event==='phx_reply'&&m.payload?.status==='error')){joined.delete(m.topic);if(m.topic===LOBBY||m.topic===topic())setTimeout(()=>{if(ws===s&&!joined.has(m.topic))join(m.topic)},3000+Math.random()*2000);if(m.topic===LOBBY)setUp(false)}
      else if(m.event==='broadcast')hear(m.topic,m.payload)}}
  const again=()=>{clearTimeout(open.t);open.t=setTimeout(open,[600,1500,3000,6000,10000][Math.min(tries++,4)])};
  function hear(t,m){const p=m?.payload,i=p?.i;if(typeof i!=='string'||!ID.test(i)||i===peer)return;
    if(t===LOBBY){if(m.event==='b'){lobby.delete(i);mates.delete(i);touch();return}if(m.event!=='h'||lobby.size>250&&!lobby.has(i))return;
      const g=p.g&&okRoom(p.g.id)?{id:p.g.id,mode:p.g.mode,map:p.g.map,who:p.g.who}:null,o=lobby.get(i);if(!o||JSON.stringify(o.p.presence.g||null)!==JSON.stringify(g)){lobby.set(i,{t:now(),p:other(i,g?{g}:{})});touch()}else o.t=now();
      if(p.q)setTimeout(()=>hello(),60+Math.random()*400)}
    else if(t===topic()){if(m.event==='b'){mates.delete(i);touch();return}if(m.event!=='s'||!p.s||typeof p.s!=='object'||mates.size>11&&!mates.has(i))return;const first=!mates.has(i);mates.set(i,{t:now(),p:other(i,{...p.s,g:{id:match}})});touch();if(first)setTimeout(flush,30+Math.random()*120)}}
  let beat=now(),said=0;
  const tick=setInterval(()=>{const t=now();let ch=false;for(const[k,v]of lobby)if(t-v.t>14000){lobby.delete(k);ch=true}for(const[k,v]of mates)if(t-v.t>7000){mates.delete(k);ch=true}if(ch)touch();
    if(match&&t-last>2000)flush();if(up&&t-said>5000){said=t;hello()}if(ws?.readyState===1&&t-beat>20000){beat=t;raw('phoenix','heartbeat',{})}},1000);
  const bye=()=>{if(match)cast(topic(),'b',{i:peer});cast(LOBBY,'b',{i:peer})};
  const D=globalThis.document;globalThis.addEventListener?.('pagehide',bye);D?.addEventListener('visibilitychange',()=>{if(!D.hidden){if(!ws||ws.readyState>1){tries=0;open()}else hello(1)}});
  const api={peers:()=>snap||(snap=Object.freeze([me,...[...mates.values()].map(v=>v.p),...[...lobby].filter(([k])=>!mates.has(k)).map(([,v])=>v.p)])),
    async presence(patch){const was=me.presence,n={...was};for(const k in patch)if(patch[k]===null)delete n[k];else n[k]=patch[k];me={...me,presence:n,updatedAt:now()};snap=null;
      if('g'in patch){const id=n.g?.id||'';if(id!==match){if(match){cast(topic(),'b',{i:peer});raw(topic(),'phx_leave',{},{join_ref:topic()});joined.delete(topic())}mates.clear();match=id;if(match)join(topic())}hello();touch();return}
      if(!match)return;const hurry=news(was,n),wait=Math.max(0,last+(hurry?75:1000/pace())-now());if(!wait)flush();else if(!timer||hurry){clearTimeout(timer);timer=setTimeout(flush,wait)}},
    onPeers(f){peersFns.add(f);touch();return()=>peersFns.delete(f)},onConnection(f){connFns.add(f);setTimeout(()=>f(up),0);return()=>connFns.delete(f)},connected:()=>up,
    get stats(){return{sent,pace:pace(),mates:mates.size}},close(){closed=true;bye();clearInterval(tick);ws?.close()}};
  open();return api}
