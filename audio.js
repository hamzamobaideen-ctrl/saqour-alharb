/* sounds: F-16 recordings (FlightGear F-16, GPL-2.0), a few CC0 effects, and radio calls in a synthetic Jordanian Arabic voice */
import {SOUNDS} from './sounds.js';
import {F16} from './f16sounds.js';
import {makeMusic} from './music.js';
export const sfx=(()=>{
  let ac,master,radioBus,buf={},loops={},gunOn=false,gunUntil=0,voice=null,mus=null,musOn=true,queue=[],busy=0;
  const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
  function loop(name,vol=0){const s=ac.createBufferSource(),g=ac.createGain(),d=buf[name].duration;s.buffer=buf[name];s.loop=true;
    // skip the encoder padding so the loop has no gap
    if(d>1){s.loopStart=.05;s.loopEnd=d-.05}else{s.loopStart=.04;s.loopEnd=d-.03}g.gain.value=vol;s.connect(g).connect(master);s.start();return{s,g}}
  function init(){if(ac){ac.resume();return}try{ac=new AudioContext()}catch(e){return}
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=5;comp.connect(ac.destination);
    master=ac.createGain();master.gain.value=.7;master.connect(comp);radioBus=ac.createGain();radioBus.gain.value=1.15;radioBus.connect(comp);
    mus=makeMusic(ac,comp);mus.enable(musOn);
    const all={...SOUNDS,...F16};
    for(const[k,v]of Object.entries(all))ac.decodeAudioData(b64(v)).then(d=>{buf[k]=d;
      if(k==='idle'||k==='mil'||k==='ab'||k==='wind'||k==='vulcan')loops[k]=loop(k)}).catch(()=>{});
    loadVoices()}
  let talk={};function loadVoices(){const T=talk;if(ac)for(const[k,v]of Object.entries(T))ac.decodeAudioData(b64(v.mp3)).then(d=>{if(talk===T)buf['v_'+k]=d}).catch(()=>{})}
  function play(name,vol=1,rate=1,freq=0){if(!ac||!buf[name])return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf[name];s.playbackRate.value=rate;g.gain.value=vol;
    let n=s;if(freq){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;n=s.connect(f)}n.connect(g).connect(master);s.start()}
  const to=(p,v,t=.08)=>p.setTargetAtTime(v,ac.currentTime,t);
  function beep(f,dur,vol=.08){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=vol*.6;o.connect(g).connect(master);o.start();o.stop(ac.currentTime+dur)}
  /* a call, with the callsign (a decoded clip) said just before it */
  function speak(k,cs){const d=buf['v_'+k],L=[];if(!d)return;let t=ac.currentTime+.01;for(const b of[cs,d]){if(!b)continue;const s=ac.createBufferSource();s.buffer=b;s.connect(radioBus);s.start(t);t+=b.duration-.03;L.push(s)}voice={stop(){for(const s of L)try{s.stop()}catch(e){}}}}
  /* callsign clips are decoded once and kept */
  const clips=new Map();function clip(id,mp3){let c=clips.get(id);if(!c&&ac){c={buf:null};clips.set(id,c);ac.decodeAudioData(b64(mp3)).then(d=>c.buf=d).catch(()=>{})}return c?.buf||null}
  /* diesel engine for the drivable cars: two firing-order oscillators through a filter, with a little intake noise */
  let eng=null;function car(rev,load){if(!ac||ac.state!=='running')return;if(!eng){const f=ac.createBiquadFilter(),g=ac.createGain(),o=[[ 'sawtooth',1,.5],['square',.5,.35],['sawtooth',2.02,.14]].map(([t,k,v])=>{const s=ac.createOscillator(),a=ac.createGain();s.type=t;a.gain.value=v;s.connect(a).connect(f);s.start();return{s,k}});f.type='lowpass';f.Q.value=1.2;g.gain.value=0;f.connect(g).connect(master);eng={f,g,o}}
    const hz=30+rev*92;for(const{s,k}of eng.o)to(s.frequency,hz*k*(1+Math.random()*.012),.06);to(eng.f.frequency,220+rev*900+load*500,.08);to(eng.g.gain,rev<0?0:.09+load*.09+rev*.04,.1)}
  /* helicopter: blade slap from pulsed low noise, plus a thin turbine whine */
  let rot=null;function rotor(k){if(!ac||ac.state!=='running')return;if(!rot){const n=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=n.getChannelData(0);let q=0;for(let i=0;i<d.length;i++){q=q*.93+(Math.random()*2-1)*.07;d[i]=q*5}
      const s=ac.createBufferSource(),f=ac.createBiquadFilter(),a=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain(),w=ac.createOscillator(),wg=ac.createGain();s.buffer=n;s.loop=true;f.type='lowpass';f.frequency.value=420;a.gain.value=.35;l.type='sawtooth';l.frequency.value=19;lg.gain.value=-.55;l.connect(lg).connect(a.gain);w.type='triangle';w.frequency.value=1150;wg.gain.value=.018;g.gain.value=0;s.connect(f).connect(a).connect(g);w.connect(wg).connect(g);g.connect(master);s.start();l.start();w.start();rot={g,l,w,f}}
    to(rot.g.gain,k<0?0:.55+k*.25,.2);to(rot.l.frequency,18.5+k*3,.3);to(rot.w.frequency,1120+k*160,.4);to(rot.f.frequency,380+k*260,.2)}
  return{init,beep,car,rotor,voices(v){talk=v;loadVoices()},
    music(level,talking){if(!mus||ac.state!=='running')return;mus.set(level);mus.duck(talking);mus.tick()},musicOn(v){musOn=v;mus&&mus.enable(v)},sting(k){mus&&ac.state==='running'&&mus.sting(k)},
    /* one radio call now; the game keeps the queue and the subtitles */
    speak(k,cs){if(ac){try{voice&&voice.stop()}catch(e){}speak(k,cs)}},clip,
    hush(){try{voice&&voice.stop()}catch(e){}voice=null},
    gun(rate=.07){if(!ac)return;gunUntil=ac.currentTime+Math.max(rate,.06)+.05;const l=loops.vulcan;if(l){l.s.playbackRate.value=rate<.05?.85:rate>.09?.8:1;to(l.g.gain,.85,.008);gunOn=true}},
    /* call every frame: lets the cannon stop */
    tick(){if(gunOn&&ac.currentTime>gunUntil){gunOn=false;to(loops.vulcan.g.gain,0,.02);play('guntail',.45,.8)}},
    /* k: 0.1 idle, about .45 at full dry thrust, 1 in afterburner */
    engine(k,on,speed=0){if(!ac||!loops.idle||!loops.mil||!loops.ab||!loops.wind)return;const boost=k>.9?1:0,m=Math.min(1,Math.max(0,(k-.12)/.35));
      to(loops.idle.g.gain,on?.55*(1-m*.8):0,.2);to(loops.mil.g.gain,on?m*.5+boost*.1:0,.2);to(loops.ab.g.gain,on?boost*.6:0,boost?.08:.35);
      to(loops.idle.s.playbackRate,.85+m*.35,.4);to(loops.mil.s.playbackRate,.8+m*.28,.4);to(loops.wind.g.gain,on?Math.min(.4,speed*speed/200000):0,.2)},
    boom(v){play('blast',Math.min(1,v*1.2),.75+Math.random()*.25,v<.45?900:0);play('boom',v*.5,.8,v<.45?700:0);if(v<.45)play('far',v*1.2)},
    enemyGun:v=>play('single',v,.8+Math.random()*.2,2500),
    missile(){play('aimgo',.8);play('aim',.7,.95+Math.random()*.1)},flare:()=>play('flare',.7),gear(){play('geart',.6);play('gearl',.7)},touch(){play('wheels',.9)},
    rwr:()=>play('rwr',.45),pullup:()=>play('pullup',.8),warn:()=>play('warn',.7),
    quiet(){if(!ac)return;gunOn=false;if(eng)to(eng.g.gain,0,.05);if(rot)to(rot.g.gain,0,.08);for(const l of Object.values(loops))to(l.g.gain,0,.05)},suspend(){ac&&ac.suspend()}}})();
