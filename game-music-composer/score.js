// Solar Relay, an original eight-bar cue. All note lengths and starts are sixteenths.
const score = (() => {
  const bpm=120, steps=128, unit=60/bpm/4, duration=steps*unit;
  const parts=[
    {name:'Lead',color:'#ff572e',program:10,channel:0,events:[]},
    {name:'Chords',color:'#ffd05b',program:4,channel:1,events:[]},
    {name:'Bass',color:'#ff8fbd',program:38,channel:2,events:[]},
    {name:'Drums',color:'#e7e2d4',program:0,channel:9,events:[]},
  ];
  const mixes={cruise:[1,.94,.52,.33],chase:[1,.78,1,1]};
  function add(part,step,note,len,velocity){
    parts[part].events.push({step,note,len,velocity});
  }
  const call=[[0,72,2],[3,77,2],[6,80,3],[10,79,2]];
  const tune=[
    [...call,[12,77,3]],
    [[0,75,2],[2,72,4],[8,68,2],[11,72,2],[14,75,1]],
    [[0,77,3],[4,75,2],[7,72,3],[11,70,1],[12,68,3]],
    [[2,70,2],[5,72,2],[8,75,5],[15,67,1]],
    [...call,[12,84,3]],
    [[0,80,3],[4,77,2],[7,75,2],[10,72,4]],
    [[0,70,3],[4,73,2],[7,77,4],[12,80,2],[14,77,2]],
    [[0,75,3],[4,74,2],[6,72,2],[9,67,2],[12,71,2]]
  ];
  // Fm9, Dbmaj9, Abmaj9, Eb6, Fm9, Dbmaj9, Bbm9, C7sus resolving to C7.
  const harmony=[
    [41,[56,60,63,67]],[37,[53,56,60,63]],
    [44,[55,60,63,70]],[39,[55,58,60,63]],
    [41,[56,60,63,67]],[37,[56,60,63,65]],
    [34,[53,56,60,61]],[36,[53,55,58,60]]
  ];
  harmony.forEach(([root,chord],bar)=>{
    const start=bar*16;
    tune[bar].forEach(([step,pitch,len],i)=>add(0,start+step,pitch,len,[97,83,102,78,88,73][i]));
    const accents=bar%2?[[0,5],[7,3],[12,3]]:[[0,6],[8,5]];
    for(const [step,len] of accents) {
      const tones=bar===7 && step>0?[52,55,58,60]:chord;
      tones.forEach((pitch,i)=>add(1,start+step,pitch,len,(step===0?76:61)-i*3));
    }
    const bass=bar===7?[[0,0,3],[4,7,2],[7,12,2],[10,7,1],[12,0,2],[15,4,1]]:
      [[0,0,3],[3,12,1],[6,7,2],[8,0,3],[11,12,1],[14,bar%2?7:12,2]];
    bass.forEach(([step,offset,len])=>add(2,start+step,root+offset,len,step%8?76:100));
    for(const step of (bar%2?[0,6,8,11]:[0,3,8,10,14])) add(3,start+step,36,1,step%8?79:105);
    for(const step of [4,12]) add(3,start+step,38,1,step===4?86:95);
    for(let step=0;step<16;step+=2) add(3,start+step,step===14 && bar%2?46:42,1,step%4?66:41);
    if(bar===3 || bar===7) for(const step of [13,15]) add(3,start+step,38,1,step===13?44:70);
  });
  for(const p of parts) p.events.sort((a,b)=>a.step-b.step || a.note-b.note);

  // Standard MIDI File, type 1. Mix level is channel volume, independent of velocity.
  function midi(levels) {
    const bytes=s=>Array.from(s,c=>c.charCodeAt(0));
    const uint=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];
    const variable=n=>{
      const out=[n&127];
      while((n>>>=7)>0) out.unshift(128|(n&127));
      return out;
    };
    const pack=(name,events)=>{
      const label=bytes(name);
      const data=[0,255,3,label.length,...label];
      let time=0;
      for(const [at,...event] of events.sort((a,b)=>a[0]-b[0])) {
        data.push(...variable(at-time),...event);
        time=at;
      }
      data.push(...variable(steps*120-time),255,47,0);
      return [...bytes('MTrk'),...uint(data.length),...data];
    };
    const tracks=[pack('Solar Relay',[
      [0,255,81,3,...uint(Math.round(60000000/bpm)).slice(1)],
      [0,255,88,4,4,2,24,8],[0,255,89,2,252,1]
    ])];
    parts.forEach(({name,channel,program,events},index)=>{
      if(!levels[index]) return;
      const seq=[[0,176+channel,7,Math.round(levels[index]*110)]];
      if(channel!==9) seq.push([0,192+channel,program]);
      for(const {step,note,len,velocity} of events) {
        seq.push([step*120,144+channel,note,velocity],[(step+len)*120,128+channel,note,0]);
      }
      tracks.push(pack(name,seq));
    });
    return new Uint8Array([...bytes('MThd'),...uint(6),0,1,0,tracks.length,1,224,...tracks.flat()]);
  }
  return {bpm,steps,unit,duration,parts,mixes,midi};
})();
