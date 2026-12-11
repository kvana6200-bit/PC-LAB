# Menu character assets

This folder is reserved for the FABLE STRIKE 2 main-menu character and its entrance animation assets.

The current menu character continues to load from `assets/models/ct_agent_rigged.glb`. Its embedded animation clips are inspected for a clip named like `intro`, `entrance`, `spawn`, `appear`, `enter`, or `walk_in`. If one exists, it plays exactly once and holds its final pose. Otherwise, the existing idle/stand clip is used.

Place future menu-character GLB assets here only when the corresponding loader path is updated. Keep the model rig and animation bone names compatible with the current character skeleton.
