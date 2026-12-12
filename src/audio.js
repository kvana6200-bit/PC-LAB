// Central sound manager for CS:GO REBORN.
// Place the matching .mp3 files in the repository's /sounds folder.
const sources = {
  menu_music: 'menu_music.mp3',
  gunshot_ak: 'gunshot_ak.mp3',
  gunshot_usp: 'gunshot_usp.mp3',
  gunshot_glock: 'gunshot_glock.mp3',
  gunshot_deagle: 'gunshot_deagle.mp3',
  gunshot_ump45: 'gunshot_ump45.mp3',
  gunshot_m4a1s: 'gunshot_m4a1s.mp3',
  gunshot_p90: 'gunshot_p90.mp3',
  reload_ak: 'reload_ak.mp3',
  reload_glock: 'reload_glock.mp3',
  reload_deagle: 'reload_deagle.mp3',
  reload_ump45: 'reload_ump45.mp3',
  reload_m4a1s: 'reload_m4a1s.mp3',
  reload_p90: 'reload_p90.mp3',
  knife_swing: 'knife_swing.mp3',
  weapon_switch: 'weapon_switch.mp3',
  draw_usp: 'draw_usp.mp3',
  footsteps: 'footsteps_concrete.mp3',
  jump: 'jump.mp3',
  player_hit: 'player_hit.mp3',
  round_start: 'round_start.mp3',
  round_win: 'round_win.mp3',
  round_lose: 'round_lose.mp3',
  menu_click: 'menu_click.mp3',
  weapon_buy: 'weapon_buy.mp3',
  headshot: 'headshot.mp3',
  player_death: 'player_death.mp3'
};

const urls = Object.fromEntries(
  Object.entries(sources).map(([name, file]) => [name, new URL('../sounds/' + file, import.meta.url).href])
);
const loops = new Map();
const audioCache = new Map();
const audioPools = new Map();
const POOL_SIZE = 4;
const prioritySounds = [
  'gunshot_ak','gunshot_usp','gunshot_glock','gunshot_deagle',
  'gunshot_m4a1s','gunshot_ump45','gunshot_p90',
  'reload_ak','reload_glock','reload_deagle','reload_m4a1s',
  'reload_ump45','reload_p90','weapon_switch','menu_click',
  'footsteps','jump','player_hit'
];

function createAudio(name, preload='auto') {
  const audio = new Audio(urls[name]);
  audio.preload = preload;
  audio.load();
  return audio;
}

// Warm up frequently used effects as soon as this module is imported.
// Browsers still enforce their normal autoplay policy; this only fetches audio.
for (const name of prioritySounds) {
  if (!urls[name]) continue;
  const audio = createAudio(name, 'auto');
  audioCache.set(name, audio);
  audioPools.set(name, [audio, ...Array.from({length:POOL_SIZE-1},()=>createAudio(name,'auto'))]);
}

function getEffect(name) {
  let pool = audioPools.get(name);
  if (!pool) {
    pool = [createAudio(name, 'auto'), ...Array.from({length:POOL_SIZE-1},()=>createAudio(name,'auto'))];
    audioPools.set(name,pool);
  }
  return pool.find(audio => audio.paused || audio.ended) || pool[0].cloneNode();
}

function readAudioSettings(){try{return {...{masterVolume:100,musicVolume:35,effectsVolume:100},...JSON.parse(localStorage.getItem('rebornSettings')||'{}')}}catch{return {masterVolume:100,musicVolume:35,effectsVolume:100}}}
export function playSound(name, volume = 0.7) {
  const url = urls[name];
  if (!url) return;
  const audio = getEffect(name);
  const prefs=readAudioSettings();
  audio.volume = Math.max(0, Math.min(1, volume * (prefs.masterVolume/100) * (prefs.effectsVolume/100)));
  try { audio.currentTime = 0; } catch {}
  audio.play().catch(() => {});
}

export function setLoop(name, enabled, volume = 0.4) {
  const url = urls[name];
  if (!url) return;
  let audio = loops.get(name);
  if (!audio) {
    audio = createAudio(name, 'auto');
    audio.loop = true;
    loops.set(name, audio);
  }
  const prefs=readAudioSettings();
  const category=name==='menu_music'?'musicVolume':'effectsVolume';
  audio.volume = Math.max(0, Math.min(1, volume * (prefs.masterVolume/100) * (prefs[category]/100)));
  if (enabled && audio.paused) audio.play().catch(() => {});
  if (!enabled && !audio.paused) {
    audio.pause();
    audio.currentTime = 0;
  }
}
