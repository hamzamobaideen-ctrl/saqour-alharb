/* original adaptive score, played live by synthesised strings, brass and war drums. Eight bars in D minor; level 0..3 decides which parts play. */
const BPM=104,S16=60/BPM/4,hz=m=>440*2**((m-69)/12);
/* per bar: bass note, chord, and the horn line as [16th, midi, length in 16ths] */
const BARS=[[38,[62,65,69],[[0,62,6],[6,65,2],[8,69,8]]],[34,[62,65,70],[[0,70,6],[6,69,2],[8,65,8]]],[41,[60,65,69],[[0,69,6],[6,72,2],[8,72,8]]],[36,[60,64,67],[[0,67,10],[10,65,2],[12,64,4]]],
  [38,[62,65,69],[[0,74,8],[8,72,4],[12,69,4]]],[34,[62,65,70],[[0,70,8],[8,74,8]]],[31,[62,67,70],[[0,70,6],[6,69,2],[8,67,8]]],[33,[61,64,69],[[0,69,8],[8,73,8]]]];
const OST=[0,1,2,1,0,1,2,1,0,2,1,2,0,2,1,2];
export function makeMusic(ac,dest){
  const out=ac.createGain(),dry=ac.createGain(),wet=ac.createGain(),rev=ac.createConvolver();out.gain.value=.5;out.connect(dest);
  const n=ac.sampleRate*2.6|0,ir=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3.2}
  rev.buffer=ir;wet.gain.value=.38;dry.connect(out);dry.connect(rev);rev.connect(wet).connect(out);
  const noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);{const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  /* a bowed or blown note: detuned saws through a filter that opens with the attack */
  function note(t,m,len,vol,{cut=1200,att=.03,rel=.12,type='sawtooth',spread=7,peak=1}={}){const g=ac.createGain(),f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=.6;
    f.frequency.setValueAtTime(cut*.45,t);f.frequency.linearRampToValueAtTime(cut*peak,t+att*1.6);f.frequency.setTargetAtTime(cut*.6,t+att*2,.25);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.setValueAtTime(vol,Math.max(t+att,t+len-rel*.3));g.gain.linearRampToValueAtTime(0,t+len+rel);
    for(const d of spread?[-spread,spread]:[0]){const o=ac.createOscillator();o.type=type;o.frequency.value=hz(m);o.detune.value=d;o.connect(f);o.start(t);o.stop(t+len+rel+.02)}f.connect(g).connect(dry)}
  function drum(t,vol,f0=88,dec=.42){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f0*1.9,t);o.frequency.exponentialRampToValueAtTime(f0*.55,t+.12);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dec);o.connect(g).connect(dry);o.start(t);o.stop(t+dec+.02);hit(t,vol*.35,1500,.05)}
  function hit(t,vol,cut,dec,type='lowpass'){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type=type;f.frequency.value=cut;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dec);s.connect(f).connect(g).connect(dry);s.start(t,Math.random()*.4);s.stop(t+dec+.02)}
  /* write one 16th note of the score */
  function step(i,t,level){const bar=BARS[(i>>4)%8],s=i%16,[bass,ch,horn]=bar;
    if(s===0){for(const m of ch)note(t,m-12,S16*15.5,level?.026:.04,{cut:level?700:900,att:.5,rel:.7});note(t,bass,S16*15.5,.09,{cut:260,att:.25,rel:.5,spread:4})}
    if(level===0){if(s===0||s===8)note(t,ch[(i>>3)%3]+12,S16*7,.022,{cut:1600,att:.35,rel:.8,type:'triangle'});return}
    if(level>=1&&s%2===0)note(t,bass+(s%8===6?12:0),S16*1.3,.075,{cut:520,att:.01,rel:.05});
    if(level===1){if(s===0)drum(t,.4,70,.6);if(s===10)drum(t,.2,82)}
    if(level>=2){note(t,ch[OST[s]]+(s%8<4?0:12)-12,S16*.75,s%4===0?.06:.04,{cut:2000,att:.008,rel:.04});
      if(s===0||s===6||s===10)drum(t,s===0?.62:.44,s===10?92:76,.5);if(s%4===2)hit(t,.035,5200,.05,'highpass');if((i>>4)%4===3&&s>=12)drum(t,.3+.08*(s-12),96,.25)}
    if(level>=3||(level===2&&(i>>4)%8>=4))for(const[p,m,l]of horn)if(p===s){note(t,m-12,S16*l*.92,.06,{cut:1500,att:.06,rel:.2,peak:1.5});note(t,m,S16*l*.92,.032,{cut:2300,att:.06,rel:.2,peak:1.4})}
    if(level>=3&&s===0&&(i>>4)%2===0)hit(t,.09,3500,1.5,'highpass')}
  const sting={kill(t){for(const m of[38,50,57,62,65])note(t,m,.5,.06,{cut:1900,att:.012,rel:.9,peak:1.8});drum(t,.75,64,1);hit(t,.12,3000,1.3,'highpass')},
    win(t){[[0,[50,57,62,66],.5],[.5,[53,60,65,69],.45],[1,[50,57,62,66,74],2.6]].forEach(([d,c,l])=>{for(const m of c)note(t+d,m,l,.06,{cut:2100,att:.03,rel:.8,peak:1.5});drum(t+d,.7,70,.9)});hit(t+1,.12,3000,2,'highpass')},
    lose(t){for(const m of[38,45,50,53])note(t,m,2.2,.06,{cut:700,att:.2,rel:1.4});drum(t,.6,55,1.4)},
    rise(t){for(const[i,m]of[50,57,62,65,69].entries())note(t+i*.12,m,1.8-i*.12,.045,{cut:1500,att:.25,rel:.9,peak:1.6});hit(t,.05,2500,1.8,'highpass')}};
  let i=0,next=0,on=true,level=0;
  return{step,sting:k=>on&&sting[k](ac.currentTime+.02),S16,out,
    set(l){if(l>level&&l>=2)i=Math.ceil(i/16)*16;level=l},enable(v){on=v},duck(v){out.gain.setTargetAtTime(on?(v?.2:.5):0,ac.currentTime,.15)},
    tick(){const now=ac.currentTime;if(next<now-.2)next=now+.05;while(next<now+.22){if(on)step(i,next,level);i++;next+=S16}}}}
