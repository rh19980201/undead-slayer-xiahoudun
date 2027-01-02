# Third-Party Notices

## KayKit Game Assets (CC0 1.0 Universal)
The rigged 3D character models (`Knight`, `Barbarian`, `Mage`, `Rogue`, `Rogue_Hooded`, `Skeleton_Minion`, `Skeleton_Warrior`, `Skeleton_Rogue`, `Skeleton_Mage`), dungeon architecture props (`floor_tile_large`, `wall`, `wall_arched`, `pillar_decorated`, `torch_lit`, `banner_red`, `banner_blue`, `chest_gold`, `barrel_large`, `floor_tile_big_spikes`), and studio character portraits in `public/assets/` are from the **KayKit** asset packs created by **Kay Lousberg** (`https://www.kaylousberg.com`), dedicated to the public domain under **CC0 1.0 Universal** (`http://creativecommons.org/publicdomain/zero/1.0/`).

- Source repositories:
  - `KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0`
  - `KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0`
  - `KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0`
- Optimization performed: unused animation clips and redundant scale tracks were pruned via `@gltf-transform/core` + `@gltf-transform/functions` (`resample`, `dedup`, `prune`), and portrait PNGs were cropped/resized to WebP for mobile loading performance.

## Three.js (MIT License)
3D WebGL rendering is powered by **Three.js** (`https://threejs.org/`), licensed under the MIT License.
