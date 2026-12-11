# FABLE STRIKE 2 — audio inventory

The game loads audio from this folder through `src/audio.js`. Keep filenames exactly as shown.

## Already present in the repository
- `draw_usp.mp3` — USP draw / equip
- `gunshot_ak.mp3` — rifle shot
- `gunshot_usp.mp3` — pistol shot
- `headshot.mp3` — headshot confirmation
- `player_death.mp3` — player death
- `reload_ak.mp3` — rifle reload
- `round_win.mp3` — round win

## Still needed
- `reload_usp.mp3` — USP reload
- `knife_swing.mp3` — knife swing
- `weapon_switch.mp3` — weapon switch (fallback for non-USP weapons)
- `footsteps_concrete.mp3` — concrete footsteps; short seamless loop
- `jump.mp3` — jump
- `player_hit.mp3` — player takes damage
- `round_start.mp3` — round start
- `round_lose.mp3` — round loss
- `menu_click.mp3` — UI button click
- `weapon_buy.mp3` — purchase confirmation
- `menu_music.mp3` — replacement main-menu music (the previous track was removed as requested)

## Notes
- `draw_usp.mp3`, `headshot.mp3`, and `player_death.mp3` are already used by the game even though they are additional to the basic sound list.
- The previous `menu_music.mp3` was removed; the game still expects a replacement with that exact filename when you add your new track.
- Use MP3 files, lowercase English names, and underscores. Use your own audio files or audio that you have permission to use.
