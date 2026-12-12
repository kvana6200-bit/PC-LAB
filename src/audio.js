// Audio manager. Existing MP3 assets are pooled; missing short effects use Web Audio synthesis.
const files = {
  gunshot_ak:'gunshot_ak.mp3', gunshot_usp:'gunshot_usp.mp3',
  gunshot_glock:'gunshot_glock.mp3', gunshot_deagle:'gunshot_deagle.mp3',
  gunshot_ump45:'gunshot_ump45.mp3', gunshot_m4a1s:'gunshot_m4a1s.mp3',
  gunshot_p90:'gunshot_p90.mp3', reload_ak:'reload_ak.mp3',
  reload_glock:'reload_glock.mp3', reload_deagle:'reload_deagle.mp3',
  reload_ump45:'reload_ump45.mp3', reload_m4a1s:'reload_m4a1s.mp3',
  reload_p90:'reload_p90.mp3', draw_usp:'draw_usp.mp3',
  headshot:'headshot.mp3', player_death:'player_death.mp3',
  round_win:'round_win.mp3'
};
const urls = Object.fromEntries(Object.entries(files).map(([name,file]) =>
  [name, new URL('../sounds/' + file, import.meta.url).href]
));
const pools = new Map();
const loops = new Map();
const POOL_SIZE = 3;
let audioContext = null;

function context() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext) audioContext = new Ctx();
  if (audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
  return audioContext;
}
function settings() {
  try {
    return {masterVolume:100,musicVolume:35,effectsVolume:100,
      ...JSON.parse(localStorage.getItem('rebornSettings') || '{}')};
  } catch { return {masterVolume:100,musicVolume:35,effectsVolume:100}; }
}
function volumeFor(name, volume) {
  const p=settings();
  const category=name==='menu_music'?'musicVolume':'effectsVolume';
  return Math.max(0,Math.min(1,volume*(Number(p.masterVolume)/100)*(Number(p[category])/100)));
}
function makeAudio(name) {
  const audio=new Audio(urls[name]);
  audio.preload='auto';
  audio.load();
  return audio;
}
function getAudio(name) {
  let pool=pools.get(name);
  if (!pool) {
    pool=Array.from({length:POOL_SIZE},()=>makeAudio(name));
    pools.set(name,pool);
  }
  return pool.find(a=>a.paused||a.ended) || pool[0];
}

// Short synthetic effects fill gaps where the repository has no matching MP3.
function synth(name, volume) {
  const ctx=context();
  if (!ctx) return;
  const out=ctx.createGain();
  out.gain.value=volume;
  out.connect(ctx.destination);
  const now=ctx.currentTime;
  const tone=(freq,endFreq,duration,type='sine',gain=0.25,delay=0)=>{
    const osc=ctx.createOscillator(), amp=ctx.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,now+delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq),now+delay+duration);
    amp.gain.setValueAtTime(gain,now+delay);
    amp.gain.exponentialRampToValueAtTime(0.001,now+delay+duration);
    osc.connect(amp); amp.connect(out); osc.start(now+delay); osc.stop(now+delay+duration+0.02);
  };
  const noise=(duration,gain=0.18,delay=0)=>{
    const length=Math.max(1,Math.floor(ctx.sampleRate*duration));
    const buffer=ctx.createBuffer(1,length,ctx.sampleRate), data=buffer.getChannelData(0);
    for(let i=0;i<length;i++) data[i]=(Math.random()*2-1)*(1-i/length);
    const src=ctx.createBufferSource(), amp=ctx.createGain();
    src.buffer=buffer; amp.gain.setValueAtTime(gain,now+delay);
    amp.gain.exponentialRampToValueAtTime(0.001,now+delay+duration);
    src.connect(amp); amp.connect(out); src.start(now+delay);
  };
  switch(name) {
    case 'menu_click': tone(720,520,.055,'sine',.16); break;
    case 'weapon_buy': tone(520,880,.12,'triangle',.2); tone(880,1100,.1,'sine',.12,.1); break;
    case 'weapon_switch': tone(420,260,.07,'triangle',.13); break;
    case 'jump': tone(180,520,.18,'sine',.2); break;
    case 'player_hit': tone(210,90,.12,'sawtooth',.16); break;
    case 'knife_swing': noise(.16,.18); tone(600,180,.15,'sine',.1); break;
    case 'round_start': tone(440,660,.16,'sine',.16); tone(660,880,.2,'sine',.16,.16); break;
    case 'round_lose': tone(420,180,.42,'triangle',.2); break;
    case 'footsteps': noise(.09,.16); tone(100,65,.08,'sine',.1); break;
    default: tone(500,300,.08,'sine',.12);
  }
  setTimeout(()=>{try{out.disconnect();}catch{}},700);
}
function startFootsteps(volume) {
  const ctx=context();
  if(!ctx||loops.has('footsteps')) return;
  const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.34),ctx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++) {
    const phase=i/ctx.sampleRate;
    const pulse=Math.pow(Math.max(0,Math.sin(2*Math.PI*2.9*phase)),12);
    data[i]=(Math.random()*2-1)*pulse*.55;
  }
  const src=ctx.createBufferSource(), gain=ctx.createGain();
  src.buffer=buffer; src.loop=true; gain.gain.value=volume;
  src.connect(gain); gain.connect(ctx.destination); src.start();
  loops.set('footsteps',{stop:()=>{try{src.stop();src.disconnect();gain.disconnect();}catch{}}});
}
export function playSound(name, volume=.7) {
  const level=volumeFor(name,volume);
  if(level<=0) return;
  if(urls[name]) {
    const audio=getAudio(name);
    audio.volume=level;
    try{audio.currentTime=0;}catch{}
    audio.play().catch(()=>{});
  } else if(name!=='menu_music') synth(name,level);
}
export function setLoop(name, enabled, volume=.4) {
  const level=volumeFor(name,volume);
  if(name==='footsteps') {
    if(enabled&&level>0) startFootsteps(level);
    else {loops.get(name)?.stop?.();loops.delete(name);}
    return;
  }
  // menu_music requires sounds/menu_music.mp3; do not request a missing file.
  if(name==='menu_music') {
    const current=loops.get(name);
    if(!enabled) {current?.pause();if(current)current.currentTime=0;return;}
    if(!urls.menu_music) return;
    if(!current) {
      const audio=new Audio(new URL('../sounds/menu_music.mp3',import.meta.url).href);
      audio.loop=true;audio.preload='auto';loops.set(name,audio);
    }
    const audio=loops.get(name);audio.volume=level;
    if(audio.paused)audio.play().catch(()=>{});
  }
}
