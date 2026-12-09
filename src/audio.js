// Central sound manager for CS:GO REBORN.
// Place the matching .ogg files in the repository's /sounds folder.
const sources = {
  gunshot_ak: 'gunshot_ak.ogg',
  gunshot_usp: 'gunshot_usp.ogg',
  reload_ak: 'reload_ak.ogg',
  reload_usp: 'reload_usp.ogg',
  knife_swing: 'knife_swing.ogg',
  weapon_switch: 'weapon_switch.ogg',
  footsteps: 'footsteps_concrete.ogg',
  jump: 'jump.ogg',
  player_hit: 'player_hit.ogg',
  round_start: 'round_start.ogg',
  round_win: 'round_win.ogg',
  round_lose: 'round_lose.ogg',
  menu_click: 'menu_click.ogg',
  weapon_buy: 'weapon_buy.ogg'
};

const urls = Object.fromEntries(
  Object.entries(sources).map(([name, file]) => [name, new URL('../sounds/' + file, import.meta.url).href])
);
const loops = new Map();

export function playSound(name, volume = 0.7) {
  const url = urls[name];
  if (!url) return;
  const audio = new Audio(url);
  audio.volume = Math.max(0, Math.min(1, volume));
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
  audio.volume = Math.max(0, Math.min(1, volume));
  if (enabled && audio.paused) audio.play().catch(() => {});
  if (!enabled && !audio.paused) {
    audio.pause();
    audio.currentTime = 0;
  }
}
