(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const {parts,mixes,steps,duration,unit}=score;
  const enabled=parts.map(()=>true), tau=2*Math.PI;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let scene='cruise', muted=false;
  const levels=()=>mixes[scene].map((gain,i)=>enabled[i]?gain:0);
  // Both notations read the same event list as the player and MIDI writer.
  function radial(r,at) {
    const a=at*tau/steps;
    return (r*Math.sin(a)).toFixed(2)+' '+(-r*Math.cos(a)).toFixed(2);
  }
  const ticks=$('#ticks');
  for(let i=0;i<steps;i++) {
    const r=i%16===0?291:i%4===0?286:283;
    const stroke=i%16===0?'#e7e2d4':'#766c66';
    ticks.insertAdjacentHTML('beforeend','<path d="M'+radial(280,i)+'L'+radial(r,i)+'" stroke="'+stroke+'"/>');
    if(i%16===0) {
      const [x,y]=radial(303,i).split(' ');
      ticks.insertAdjacentHTML('beforeend','<text x="'+x+'" y="'+y+'" fill="#bdbab7" font-size="12" font-family="monospace" text-anchor="middle" dy=".35em">0'+(i/16+1)+'</text>');
    }
  }
  const rings=[], strips=[];
  parts.forEach(({name,color,events},i)=>{
    const inner=233-i*39, pitches=events.map(e=>e.note);
    const min=Math.min(...pitches), span=Math.max(...pitches)-min;
    let lines='',rects='';
    for(const {step,note,len,velocity} of events) {
      const pitch=(note-min)/span;
      rects+='<rect x="'+(step*10+.5)+'" y="'+(41-36*pitch)+'" width="'+(len*10-1.5)+'" height="5" rx="1.4" opacity="'+(.6+velocity/270)+'"/>';
      // Each spoke is a fraction of a written note. Height follows pitch and attack.
      for(let n=0;n<len*4;n++) {
        const at=step+n/4;
        const length=6+pitch*14+(velocity/8)*Math.exp(-n/5);
        lines+='M'+radial(inner,at)+'L'+radial(inner+length,at);
      }
    }
    let grooves='';
    for(let j=0;j<9;j++) grooves+='<circle r="'+(inner+j*4)+'" fill="none" stroke="#35312f" stroke-width=".65"/>';
    $('#rings').insertAdjacentHTML('beforeend','<g>'+grooves+'<circle r="'+inner+'" stroke="'+color+'" fill="none" opacity=".45"/><path stroke="'+color+'" stroke-width="'+(2.25-i*.32)+'" d="'+lines+'"/></g>');
    rings.push($('#rings').lastElementChild);
    const button=document.createElement('button');
    button.className='part';
    button.style.setProperty('--tone',color);
    button.innerHTML='<span>'+name+'</span><svg aria-hidden="true" class="notes" viewBox="0 0 1280 51" preserveAspectRatio="none" fill="currentColor">'+rects+'</svg>';
    button.onclick=()=>{enabled[i]=!enabled[i];mix()};
    $('#parts').append(button);
    strips.push(button);
  });
  // Synthesize one loop per part on first play. Release tails wrap onto beat one.
  function instrument(ctx,index) {
    const rate=32000, samples=rate*duration;
    const buf=ctx.createBuffer(1,samples,rate), out=buf.getChannelData(0);
    let random=2077;
    const noise=()=>{
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      return random/2147483648-1;
    };
    for(const {step,note,len,velocity} of parts[index].events) {
      const frequency=440*2**((note-69)/12);
      const start=step*unit*rate;
      const gate=len*unit, release=[.28,.42,.06,.14][index];
      const total=index===3 ? (note===46 ? .21 : note===42 ? .065 : .26) : gate+release;
      const strength=velocity/110;
      let last=0;
      for(let k=0;k<total*rate;k++) {
        const t=k/rate, phase=frequency*t*tau;
        const env=Math.min(1,t/(index===1 ? .028 : .006))*Math.min(1,(total-t)/release);
        let v;
        if(index===0) {
          const bell=Math.sin(phase+.43*Math.sin(phase*2)*Math.exp(-15*t));
          v=.155*env*(bell+.18*Math.sin(phase*.5))*(.45+.55*Math.exp(-5*t));
        } else if(index===1) {
          const tine=Math.sin(phase)+.34*Math.sin(phase*1.003)+.09*Math.sin(phase*3)*Math.exp(-6*t);
          v=.048*env*tine*Math.exp(-1.6*t);
        } else if(index===2) {
          v=.196*env*(Math.sin(phase)+.36*Math.sin(phase*2)+.18*Math.sin(phase*3)*Math.exp(-15*t))*Math.exp(-1.9*t);
        } else if(note===36) {
          v=.4*Math.sin(tau*(48*t+2.6*(1-Math.exp(-48*t))))*Math.exp(-19*t);
        } else {
          const white=noise(), high=white-last;
          last=white;
          v=note===38
            ? .133*(white+.7*Math.sin(tau*194*t))*Math.exp(-17*t)
            : .056*high*Math.exp(-(note===46?24:75)*t);
        }
        out[(start+k)%samples]+=v*strength;
      }
    }
    if(index===0) {
      const dry=out.slice(), tap=unit*3*rate;
      for(let n=0;n<samples;n++) {
        out[(n+tap)%samples]+=.24*dry[n];
        out[(n+tap*2)%samples]+=.09*dry[n];
      }
    }
    return buf;
  }
  let ctx,master,buffers,gains,voices=[],origin=0,position=0,playing=false,busy=false,raf;
  function mix() {
    const current=levels();
    for(const b of document.querySelectorAll('[data-mix]')) b.setAttribute('aria-pressed',b.dataset.mix===scene);
    current.forEach((level,i)=>{
      if(gains) gains[i].gain.setTargetAtTime(level,ctx.currentTime,.065);
      const strength=level ? .55+.45*level : .12;
      rings[i].style.opacity=strength;
      strips[i].setAttribute('aria-pressed',enabled[i]);
      strips[i].querySelector('.notes').style.opacity=strength;
    });
    const count=enabled.filter(Boolean).length;
    $('#midi').disabled=!count;
    $('#mix-note').textContent=count===4?
      (scene==='chase'?'Chase puts the drums and bass up front. The lead stays in place.':'Cruise keeps the bass low and the drums in the distance.'):
      count?scene[0].toUpperCase()+scene.slice(1)+' · Active parts · '+parts.filter((_,i)=>enabled[i]).map(p=>p.name).join(', ')+'.':
      'All parts are off. Turn on a part to hear it or export MIDI.';
  }
  for(const b of document.querySelectorAll('[data-mix]')) b.onclick=()=>{
    scene=b.dataset.mix;mix();
  };
  function initialize() {
    ctx=new AudioContext();
    master=ctx.createGain();
    master.gain.value=muted?0:.78;
    master.connect(ctx.destination);
    gains=levels().map(n=>{
      const gain=ctx.createGain();
      gain.gain.value=n;gain.connect(master);
      return gain;
    });
  }
  function start() {
    const at=ctx.currentTime+.02;
    origin=at-position;
    voices=buffers.map((buffer,i)=>{
      const source=ctx.createBufferSource(), fader=ctx.createGain();
      source.buffer=buffer;
      source.loop=true;
      source.connect(fader);fader.connect(gains[i]);
      fader.gain.setValueAtTime(0,at);
      fader.gain.linearRampToValueAtTime(1,at+.009);
      source.start(at,position);
      source.onended=()=>{source.disconnect();fader.disconnect()};
      return {source,fader};
    });
    playing=true;
    playbackUI();
  }
  function stop() {
    const now=ctx.currentTime;
    for(const {source,fader} of voices) {
      fader.gain.cancelScheduledValues(now);
      fader.gain.setTargetAtTime(0,now,.004);
      source.stop(now+.025);
    }
    voices=[];
    playing=false;
    cancelAnimationFrame(raf);
  }
  function elapsed() {
    return Math.max(0,ctx.currentTime-origin)%duration;
  }
  const scrub=$('#scrub'), play=$('#play'), hand=$('#hand');
  function draw(sec) {
    const fraction=sec/duration;
    const stamp='0:'+String(Math.floor(sec)).padStart(2,'0');
    $('#clock').textContent=stamp+' / 0:16';
    scrub.value=sec;
    scrub.setAttribute('aria-valuetext',stamp+' of 0:16');
    scrub.style.setProperty('--pos',100*fraction+'%');
    if(!reduced.matches) {
      hand.setAttribute('transform','rotate('+fraction*360+')');
      $('#parts').style.setProperty('--fraction',fraction);
    }
  }
  function animate() {
    draw(elapsed());
    raf=requestAnimationFrame(animate);
  }
  function playbackUI() {
    play.setAttribute('aria-label',playing?'Pause Solar Relay':'Play Solar Relay');
    play.querySelector('path').setAttribute('d',playing?'M9 6H17V34H9ZM23 6H31V34H23Z':'M10 5L35 20L10 35Z');
    if(playing) animate(); else draw(position);
  }
  function pause() {
    position=elapsed();
    stop();playbackUI();
  }
  play.onclick=async()=>{
    if(busy) return;
    if(playing) {pause();return}
    busy=true;
    $('#audio-error').textContent='';
    try {
      if(!ctx) initialize();
      await ctx.resume();
      if(!buffers) buffers=parts.map((_,i)=>instrument(ctx,i));
      start();
    } catch {
      $('#audio-error').textContent='Playback needs Web Audio. You can still download the score as MIDI.';
    } finally {busy=false}
  };
  window.addEventListener('pagehide',()=>{if(playing) pause()});
  scrub.oninput=()=>{
    position=Number(scrub.value);
    if(playing) {stop();start()}
    else draw(position);
  };
  $('#volume').onclick=()=>{
    muted=!muted;
    if(master) master.gain.setTargetAtTime(muted?0:.78,ctx.currentTime,.012);
    const label=muted?'Unmute audio':'Mute audio';
    $('#volume').setAttribute('aria-label',label);$('#volume').title=label;
    $('#waves').setAttribute('d',muted?'M17 9L24 17M17 17L24 9':'M17 8q5 5 0 10M20 5q8 8 0 16');
  };
  $('#midi').onclick=()=>{
    const url=URL.createObjectURL(new Blob([score.midi(levels())],{type:'audio/midi'}));
    const link=document.createElement('a');
    link.href=url;link.download='solar-relay-'+scene+'.mid';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('#copy').onclick=async()=>{
    const words=$('#words');
    try {
      await navigator.clipboard.writeText(words.textContent);
      $('#copy').firstChild.data='Copied ';
    } catch {
      const range=document.createRange();range.selectNodeContents(words);
      getSelection().removeAllRanges();getSelection().addRange(range);
      $('#copy').firstChild.data='Text selected ';
    }
    setTimeout(()=>$('#copy').firstChild.data='Copy brief ',2200);
  };
  mix();draw(0);
})();
