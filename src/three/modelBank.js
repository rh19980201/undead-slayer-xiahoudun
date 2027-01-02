// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Three.js GLB Model Bank & Studio Portrait Snapshotter
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

const MODEL_FILES = [
  // 5 Rigged 3D Heroes (KayKit Adventurers, CC0 1.0)
  "knight",
  "barbarian",
  "mage",
  "rogue",
  "ranger",
  // 4 Rigged 3D Skeletons (KayKit Skeletons, CC0 1.0)
  "skeleton_minion",
  "skeleton_warrior",
  "skeleton_rogue",
  "skeleton_mage",
  // 10 3D Architecture, Trap & Treasure Props (KayKit Dungeon Remastered, CC0 1.0)
  "floor_tile_large",
  "wall",
  "wall_arched",
  "pillar_decorated",
  "torch_lit",
  "banner_red",
  "banner_blue",
  "chest_gold",
  "barrel_large",
  "spikes",
];

function fixMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      m.roughness = Math.min(0.85, Math.max(0.45, m.roughness ?? 0.65));
      m.metalness = Math.min(0.35, m.metalness ?? 0.1);
      m.needsUpdate = true;
    }
  });
}

export class ModelBank {
  constructor() {
    this.loader = new GLTFLoader();
    this.gltfs = new Map();
    this.portraitUrls = new Map();
  }

  async loadAll(onProgress) {
    let done = 0;
    const total = MODEL_FILES.length;
    await Promise.all(
      MODEL_FILES.map(async (key) => {
        const url = `./assets/models/${key}.glb`;
        try {
          const gltf = await this.loader.loadAsync(url);
          fixMaterials(gltf.scene);
          this.gltfs.set(key, gltf);
        } catch (err) {
          console.error(`Failed to load GLB: ${url}`, err);
        } finally {
          done++;
          onProgress?.(done / total, key);
        }
      })
    );
  }

  has(key) {
    return this.gltfs.has(key);
  }

  findClip(clips, nameOrHint) {
    if (!clips || clips.length === 0) return null;
    const target = String(nameOrHint || "").toLowerCase();
    const exact = clips.find((c) => c.name.toLowerCase() === target);
    if (exact) return exact;
    return clips.find((c) => c.name.toLowerCase().includes(target)) ?? clips[0];
  }

  /**
   * Clone a rigged SkinnedMesh character using SkeletonUtils so bones & animations work cleanly.
   */
  cloneRiggedModel(key) {
    const gltf = this.gltfs.get(key);
    if (!gltf) return null;
    const root = SkeletonUtils.clone(gltf.scene);
    // Clone materials per instance only when flashing/tinting is needed via wrapper
    const meshes = [];
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        meshes.push(obj);
      }
    });

    const mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations || [];
    const actions = new Map();
    let current = null;
    let currentName = "";

    const getAction = (clipName) => {
      const clip = this.findClip(clips, clipName);
      if (!clip) return null;
      if (!actions.has(clip.name)) {
        actions.set(clip.name, mixer.clipAction(clip));
      }
      return { action: actions.get(clip.name), name: clip.name };
    };

    const play = (clipName, { loop = true, fade = 0.14, speed = 1, force = false } = {}) => {
      const found = getAction(clipName);
      if (!found) return null;
      const { action, name } = found;
      if (!force && current === action && loop) {
        action.timeScale = speed;
        return action;
      }
      action.reset();
      action.timeScale = speed;
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      action.clampWhenFinished = !loop;
      if (current && current !== action) {
        current.fadeOut(fade);
        action.fadeIn(fade).play();
      } else {
        action.play();
      }
      current = action;
      currentName = name;
      return action;
    };

    // Start in Idle so nobody ever shows a T-pose
    play("Idle", { loop: true, fade: 0 });
    mixer.update(0.01);

    return { root, mixer, clips, meshes, play, get currentAnim() { return currentName; } };
  }

  clonePropModel(key) {
    const gltf = this.gltfs.get(key);
    if (!gltf) return new THREE.Group();
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return root;
  }

  /**
   * Render clean, studio-lit 3D bust portraits directly from the loaded GLB models into Data URLs
   * (guarantees 100% authentic portraits with ZERO promo text or AI artifacts!).
   */
  bakeStudioPortraits(renderer) {
    if (!renderer) return;
    const keys = [
      "knight", "barbarian", "mage", "rogue", "ranger",
      "skeleton_minion", "skeleton_warrior", "skeleton_rogue", "skeleton_mage",
    ];
    const size = 160;
    const prevTarget = renderer.getRenderTarget();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);
    const prevPixelRatio = renderer.getPixelRatio();

    const snapScene = new THREE.Scene();
    snapScene.background = new THREE.Color(0x231b19);
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    cam.position.set(0.55, 1.48, 3.0);
    cam.lookAt(0, 1.15, 0);

    snapScene.add(new THREE.HemisphereLight(0xfde8c4, 0x3a2a24, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff0cf, 2.1);
    keyLight.position.set(2.5, 4, 3);
    snapScene.add(keyLight);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.0);
    rim.position.set(-2.5, 2.5, -2);
    snapScene.add(rim);

    // Subtle stone pedestal ring
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.25, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: 0x3c322c, roughness: 0.78 })
    );
    ring.position.y = -0.08;
    snapScene.add(ring);

    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);

    for (const k of keys) {
      const m = this.cloneRiggedModel(k);
      if (!m) continue;
      m.root.rotation.y = -0.22;
      m.mixer.update(0.25);
      snapScene.add(m.root);
      renderer.render(snapScene, cam);
      try {
        this.portraitUrls.set(k, renderer.domElement.toDataURL("image/png"));
      } catch {
        // Fallback handled gracefully by caller
      }
      snapScene.remove(m.root);
      m.mixer.stopAllAction();
    }

    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    renderer.setRenderTarget(prevTarget);
  }

  getPortraitUrl(key, fallbackUrl = "") {
    return this.portraitUrls.get(key) || fallbackUrl;
  }
}
