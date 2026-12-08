# COUNTER STRIKE: REBORN — Deathmatch

Browser-based single-player 3D FPS prototype built with Three.js.

## Run locally
From this folder run `python -m http.server 8000`, then open `http://localhost:8000`.
An internet connection is required for Three.js (loaded from jsDelivr).

## Deathmatch
- 6 bots with simple pursuit and attack behaviour
- 5-minute match; first to 20 eliminations wins
- Player health, deaths and respawn
- Bot respawn, score and match timer
- Rifle, pistol and knife slots
- Reloading, basic recoil, hit detection and cover collision
- Keyboard + mouse controls

## Controls
- WASD: move
- Shift: sprint
- Space: jump
- Mouse: look
- Left mouse: fire / knife attack
- R: reload
- 1 / 2 / 3: rifle / pistol / knife
- Esc: pause

## Notes
This is a playable gameplay prototype, not a finished Counter-Strike clone. It uses procedural low-poly characters and geometry. No multiplayer, external model pack, sound, or skeletal animation is included. Browser runtime testing is still required after deployment.
