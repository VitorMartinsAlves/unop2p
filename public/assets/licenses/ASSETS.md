# Asset credits

The game is original; its card art and environment geometry are authored here. Character models are the licensed Quaternius casual humanoids, not models from the reference game.

| File | Author | Licence | Provenance |
| --- | --- | --- | --- |
| models/characters/casual-man.glb | Quaternius | CC0 1.0 | [Mirror and credits](https://github.com/techdou/lumen-gallery); original [Quaternius modular men pack](https://quaternius.com/packs/ultimatemodularcharacters.html) |
| models/characters/casual-woman.glb | Quaternius | CC0 1.0 | [Mirror and credits](https://github.com/techdou/lumen-gallery); Quaternius casual female model |

CC0 dedication: https://creativecommons.org/publicdomain/zero/1.0/
The GLB files are stored locally and contain rig, materials and source animations. Seated breathing clips, pose/arm inverse kinematics and event-driven card flights are implemented in the project. The original source animations are not used as card-game animations. No external asset API is required at runtime.

Git blob identities: f31ba8b389268d4df6005cc62d4d7011de728bce and 818ea386f265f5e22f87d599e865c586594f5739.

## Furniture and props (CC0 1.0)

All 17 self-contained GLBs are vendored in `models/props/`. The [manifest](../models/props/manifest.json) records exact original source, size, license and SHA-256. The game uses locally cached model instances, not external requests during play.

- Powered by [Poly Haven](https://polyhaven.com/) — chair, crate, round table, stool, potted plant, TV and wine bottles. 1K glTF originals repackaged into standalone GLB by `scripts/vendor-props.py`.
- [Grab3D](https://grab3d.com/) — pool table (light), retro soda cooler, tavern bar counter and dinner plate set (light; only the authored glass is instantiated). CC0 download pages are listed in the manifest.

Special-card sounds are original synthesized one-shots via Web Audio HRTF spatialization. No catalog recordings or music are included.

## Street and exterior

The four detailed cafe, market, corner-store and townhouse buildings and the utility pole and street light are CC0 models from [Grab3D](https://grab3d.com/), with optimized light versions where available. See the existing model manifest for direct provenance and SHA-256.

The asphalt, concrete pavement, terracotta and painted plaster materials are 1K PBR maps from [Poly Haven](https://polyhaven.com/) (CC0). Each material contains albedo, OpenGL normal and roughness maps; see [surface manifest](../textures/street/manifest.json). All are stored locally and no external URL is requested by the game. The street is arranged as an original scene; cables, curb, road markings and localized planar puddle are authored in code.
