// Procedural, illustrative machine sounds. No recordings or network resources.
// The context is created only by the operator's sound button.
export function createMissionSound(){
  let ctx,graph,enabled=false,sleep,revision=0;
  // Animation frames may stop completely when the tab is hidden.
  globalThis.document?.addEventListener('visibilitychange',()=>{
    if(document.hidden&&enabled)graph.mute();
  });
  async function toggle(){
    const token=++revision;
    clearTimeout(sleep);
    if(enabled){
      enabled=false;
      graph.mute();
      sleep=setTimeout(()=>{
        if(token===revision&&ctx?.state==='running')ctx.suspend().catch(()=>{});
      },160);
      return false;
    }
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return false;
    try{
      if(!ctx||ctx.state==='closed'){
        ctx=new Audio({latencyHint:'interactive'});
        graph=machine(ctx);
      }
      await ctx.resume();
      if(token===revision)enabled=ctx.state==='running';
    }catch{
      enabled=false;
      ctx?.close().catch(()=>{});
      ctx=graph=null;
    }
    return enabled;
  }
  function update(input){
    if(enabled)graph.update(input);
  }
  return {toggle,update,get enabled(){return enabled}};
}

function machine(ctx){
  const output=ctx.createGain();
  output.gain.value=0;
  output.connect(ctx.destination);
  const sr=ctx.sampleRate;
  let seed=1987;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const unit=x=>Math.min(1,Math.max(0,Number(x)||0));
  const white=ctx.createBuffer(1,Math.floor(sr*2.7),sr);
  const wave=white.getChannelData(0);
  for(let i=0;i<wave.length;i++)wave[i]=2*random()-1;
  const targets=new Map();
  function aim(param,value,tau=.048){
    if(targets.get(param)===value)return;
    targets.set(param,value);
    param.setTargetAtTime(value,ctx.currentTime,tau);
  }
  function channel(source){
    const bus=ctx.createGain();
    bus.gain.value=0;
    source.connect(bus).connect(output);
    return bus.gain;
  }
  // Motor vibration, gear mesh and a separate, lighter actuator. Their
  // frequencies slew with shaft speed and fall slightly under load.
  function rotor(type){
    const source=ctx.createOscillator();
    source.type=type;
    const gain=channel(source);
    source.start();
    return (hz,level)=>{
      if(level&&!targets.get(gain)){
        source.frequency.cancelScheduledValues(ctx.currentTime);
        source.frequency.setValueAtTime(hz,ctx.currentTime);
        targets.set(source.frequency,hz);
      }else if(level)aim(source.frequency,hz,.068);
      aim(gain,level,level ? .034 : .055);
    };
  }
  function friction(q){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    source.buffer=white;source.loop=true;
    filter.type='bandpass';filter.Q.value=q;
    source.connect(filter);
    const gain=channel(filter);
    source.start(0,random()*2);
    return (hz,level)=>{
      aim(filter.frequency,hz,.072);
      aim(gain,level,level ? .026 : .038);
    };
  }
  const motor=rotor('triangle'),mesh=rotor('sine'),actuator=rotor('triangle');
  const tracks=friction(.72),gears=friction(1.7),grit=friction(.8),scrape=friction(2.6);
  // A short, damped modal response for each shoe/link, loose chip and load.
  // Cache the envelopes and vary the playback rate slightly at each contact.
  function knock(length,modes,decay){
    const buffer=ctx.createBuffer(1,Math.ceil(sr*length),sr);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      const t=i/sr;
      let v=(random()-.5)*Math.exp(-t*decay*5);
      for(const [hz,gain,damp] of modes)
        v+=gain*Math.sin(2*Math.PI*hz*t)*Math.exp(-t*decay*damp);
      data[i]=v*Math.min(1,t*1200,(length-t)*170);
    }
    return buffer;
  }
  const link=knock(.145,[[164,.42,1.4],[438,.26,1],[917,.18,1.8],[2030,.12,2.1]],34);
  const chip=knock(.115,[[340,.34,1],[1337,.14,1.35],[1961,.11,1.4]],50);
  const blow=knock(.39,[[76,.49,1],[138,.34,1.08],[364,.21,1.5],[1123,.13,2.7]],15);
  const playing=new Set();
  function fire(buffer,level,delay=0){
    const source=ctx.createBufferSource(),bus=ctx.createGain();
    source.buffer=buffer;source.playbackRate.value=.88+.22*random();
    bus.gain.value=level;
    source.connect(bus).connect(output);
    playing.add(source);
    source.onended=()=>{playing.delete(source);source.disconnect();bus.disconnect()};
    source.start(ctx.currentTime+delay);
  }
  let last=0,shoe=0,gravel=0,hit=false,muted=true;
  function mute(){
    if(muted)return;
    aim(output.gain,0,.009);
    for(const node of playing)node.stop(ctx.currentTime+.05);
    for(const fn of [motor,mesh,actuator,tracks,gears,grit,scrape])fn(100,0);
    hit=false;last=shoe=gravel=0;muted=true;
  }
  function update({speed,load,tool,rock,impact,paused}={}){
    if(paused||globalThis.document?.hidden){mute();return}
    const s=unit(speed),l=unit(load),a=unit(tool),r=unit(rock),i=unit(impact);
    const now=ctx.currentTime,dt=last?Math.min(.2,Math.max(0,now-last)):0;
    last=now;
    if(muted&&!s&&!a&&!r&&!i)return;
    if(muted){aim(output.gain,.54,.009);muted=false}
    const run=Math.sqrt(s),arm=Math.sqrt(a),drag=Math.sqrt(r);
    motor(57+58*s-7*l,run*(.05+.025*l));
    mesh(146+244*s-19*l,run*(.012+.006*l));
    tracks(205+170*s,run*(.16+.08*l));
    actuator(154+142*a-18*l,arm*(.029+.009*l));
    gears(520+410*a,arm*.103);
    grit(305+175*r,drag*.21);
    scrape(976+415*r,drag*(.038+.026*l));
    // Integrate speed rather than counting screen frames. A stationary
    // chassis under load cannot keep rattling the tracks.
    shoe+=s*dt*5.4;
    if(shoe>=1){
      shoe%=1;
      fire(link,run*(.105+.064*l));
      fire(link,run*.055,.022+.019*random());
    }
    gravel+=r*dt*12;
    if(gravel>=1){
      gravel%=1;
      fire(chip,drag*(.085+.08*random()));
    }
    if(i&&!hit){
      fire(blow,.43*i);
      fire(chip,.23*i,.035);
      fire(chip,.13*i,.081);
    }
    hit=!!i;
  }
  return {mute,update};
}
