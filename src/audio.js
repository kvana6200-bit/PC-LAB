// Central sound manager for CS:GO REBORN.
// Place the matching .mp3 files in the repository's /sounds folder.
const sources = {
  gunshot_ak: 'gunshot_ak.mp3',
  gunshot_usp: 'gunshot_usp.mp3',
  reload_ak: 'reload_ak.mp3',
  reload_usp: 'reload_usp.mp3',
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
  menu_music: 'menu_music.mp3',
  player_death: 'player_death.mp3'
};

const urls = Object.fromEntries(
  Object.entries(sources).map(([name, file]) => [name, new URL('../sounds/' + file, import.meta.url).href])
);
const loops = new Map();

function readAudioSettings(){try{return {...{masterVolume:100,musicVolume:35,effectsVolume:100},...JSON.parse(localStorage.getItem('rebornSettings')||'{}')}}catch{return {masterVolume:100,musicVolume:35,effectsVolume:100}}}
export function playSound(name, volume = 0.7) {
  const url = urls[name];
  if (!url) return;
  const audio = new Audio(url);
  const prefs=readAudioSettings();
  audio.volume = Math.max(0, Math.min(1, volume * (prefs.masterVolume/100) * (prefs.effectsVolume/100)));
  audio.play().catch(() => {});
}

export function setLoop(name, enabled, volume = 0.4) {
  const url = urls[name];
  if (!url) return;
  let audio = loops.get(name);
  if (!audio) {
    audio = new Audio(url);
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
