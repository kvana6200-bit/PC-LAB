# Menu character assets

The main-menu character is loaded by `src/menu-character.js` from:

- `assets/characters/menu/Menu_Anim.glb`

The loader normalizes the model height, centers it on the menu stage, and looks for an entrance clip (intro/entrance/spawn/appear/enter/walk-in). If it finds one, it plays once and holds the final pose. Otherwise, it uses an available idle/stand clip.

The in-match bot character is a separate asset loaded by `src/main.js`:

- `assets/models/ct_agent_rigged.glb`

The in-match loader looks for animation clips named like idle/stand, walk, and run. The current repository does not contain a separate T-team character asset.
