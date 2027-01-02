# Third-Party Notices

## KayKit Game Assets (CC0 1.0 Universal)
The rigged 3D character models (`Knight`, `Barbarian`, `Mage`, `Rogue`, `Rogue_Hooded`, `Skeleton_Minion`, `Skeleton_Warrior`, `Skeleton_Rogue`, `Skeleton_Mage`) and dungeon props (`barrel_large`, `chest_gold`, `pillar_decorated`, `torch_lit`, `banner_red`, `banner_blue`) packed inside `public/assets/models.cwp` are from the **KayKit** asset packs created by **Kay Lousberg** (`https://www.kaylousberg.com`), dedicated to the public domain under **CC0 1.0 Universal** (`http://creativecommons.org/publicdomain/zero/1.0/`).

- Source repositories:
  - `KayKit-Game-Assets/KayKit-Character-Pack-Adventurers-1.0`
  - `KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0`
  - `KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0`
- Optimization performed: unused animation clips and redundant scale tracks were pruned via `@gltf-transform/core` + `@gltf-transform/functions` (`resample`, `dedup`, `prune`), then bundled into a single gzip-compressed binary archive (`models.cwp`, 1.93 MB) via `scripts/pack-models.mjs`.

## Three.js (MIT License)
3D WebGL rendering is powered by **Three.js** (`https://threejs.org/`), licensed under the MIT License.

## fflate (MIT License)
In-browser gzip decompression of `models.cwp` is powered by **fflate** (`https://github.com/101arrowz/fflate`), licensed under the MIT License.
