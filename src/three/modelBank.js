// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Atomic Single-File 3D Model Archive Loader & Jewel Studio Portrait Baker
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { gunzipSync } from "fflate";
import { HEROES, HERO_MAP } from "../data/heroes.js";

const HERO_KEYS = new Set(HEROES.map((h) => h.id));
const SKELETON_KEYS = ["skeleton_minion", "skeleton_warrior", "skeleton_rogue", "skeleton_mage"];
const SHARED_CLIPS = ["Running_A", "Walking_A", "Death_A"];

const SKELETON_PORTRAIT_BG = {
  skeleton_minion: 0xb91c1c,
  skeleton_warrior: 0x991b1b,
  skeleton_rogue: 0x6d28d9,
  skeleton_mage: 0x1d4ed8,
};

function fixMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      m.roughness = Math.min(0.84, Math.max(0.42, m.roughness ?? 0.6));
      m.metalness = Math.min(0.32, m.metalness ?? 0.08);
      m.needsUpdate = true;
    }
  });
}

function buildFallbackCharacter(key) {
  const isHero = HERO_KEYS.has(key);
  const color = isHero ? (HERO_MAP[key]?.portraitBg ?? 0x3b82f6) : 0xe2e8f0;
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.44, 1.0, 10),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
  );
  body.position.y = 0.62;
  body.castShadow = true;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 10),
    new THREE.MeshStandardMaterial({ color: isHero ? 0xf6c9a5 : 0xf1f5f9, roughness: 0.5 })
  );
  head.position.y = 1.38;
  head.castShadow = true;
  const accent = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.72, 0.14),
    new THREE.MeshStandardMaterial({ color: isHero ? 0xfacc15 : 0xef4444, roughness: 0.4 })
  );
  accent.position.set(0.42, 0.85, 0.25);
  g.add(body, head, accent);
  return {
    root: g,
    mixer: { update() {}, stopAllAction() {} },
    clips: [],
    meshes: [body, head, accent],
    play: () => null,
    get currentAnim() { return "Idle"; },
  };
}

function buildFallbackProp(key) {
  const g = new THREE.Group();
  if (key === "barrel_large") {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 })
    );
    m.position.y = 0.48;
    m.castShadow = true;
    g.add(m);
  } else if (key === "chest_gold") {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.68, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.45 })
    );
    m.position.y = 0.35;
    m.castShadow = true;
    g.add(m);
  } else {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.4, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xc8bfb0, roughness: 0.75 })
    );
    m.position.y = 1.1;
    g.add(m);
  }
  return g;
}

async function fetchPackWithRetry(url, onProgress, maxRetries = 4) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${url}${attempt > 1 ? `?r=${attempt}&t=${Date.now()}` : ""}`, {
        cache: attempt === 1 ? "default" : "reload",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("text/html")) throw new Error("服务器返回了网页而非模型包");

      const total = Number(res.headers.get("content-length")) || 2025000;
      let buf;
      if (res.body && typeof res.body.getReader === "function") {
        const reader = res.body.getReader();
        const parts = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          loaded += value.byteLength;
          onProgress?.(Math.min(1, loaded / total) * 0.62, "正在下载 3D 模型包…");
        }
        buf = new Uint8Array(loaded);
        let pos = 0;
        for (const p of parts) { buf.set(p, pos); pos += p.byteLength; }
      } else {
        buf = new Uint8Array(await res.arrayBuffer());
      }

      if (buf.byteLength < 64 || buf[0] !== 0x1f || buf[1] !== 0x8b) {
        throw new Error("模型包校验失败");
      }
      return buf;
    } catch (err) {
      lastErr = err;
      onProgress?.(0.05, `网络波动，正在第 ${attempt + 1} 次重试…`);
      await new Promise((r) => setTimeout(r, 450 * attempt));
    }
  }
  throw lastErr || new Error("3D 模型包加载失败");
}

function unpackArchive(gzBytes) {
  const raw = gunzipSync(gzBytes);
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const td = new TextDecoder();
  let off = 0;
  const count = dv.getUint32(off, true);
  off += 4;
  const entries = [];
  for (let i = 0; i < count; i++) {
    const nLen = dv.getUint16(off, true);
    off += 2;
    const name = td.decode(raw.subarray(off, off + nLen));
    off += nLen;
    const bLen = dv.getUint32(off, true);
    off += 4;
    const slice = raw.slice(off, off + bLen); // standalone ArrayBuffer for GLTFLoader.parseAsync
    off += bLen;
    entries.push({ name, buffer: slice.buffer });
  }
  return entries;
}

export class ModelBank {
  constructor() {
    this.loader = new GLTFLoader();
    this.gltfs = new Map();
    this.portraitUrls = new Map();
  }

  async loadAll(onProgress) {
    const gz = await fetchPackWithRetry("./assets/models.cwp", onProgress, 4);
    onProgress?.(0.66, "正在解压 15 个 3D 骨骼模型…");
    const entries = unpackArchive(gz);

    let done = 0;
    const total = entries.length;
    for (const { name, buffer } of entries) {
      const gltf = await this.loader.parseAsync(buffer, "");
      fixMaterials(gltf.scene);
      this.gltfs.set(name, gltf);
      done++;
      onProgress?.(0.68 + (done / total) * 0.28, `正在解析 3D 模型 (${done}/${total})`);
    }

    // Inject shared KayKit skeleton clips (Running_A, Walking_A, Death_A — verified 82/82 bone match!) into all 5 heroes
    const donor = this.gltfs.get("skeleton_minion");
    if (donor && donor.animations) {
      const extras = donor.animations.filter((c) => SHARED_CLIPS.includes(c.name));
      for (const hKey of HERO_KEYS) {
        const hGltf = this.gltfs.get(hKey);
        if (!hGltf) continue;
        const existing = new Set(hGltf.animations.map((c) => c.name));
        for (const clip of extras) {
          if (!existing.has(clip.name)) hGltf.animations.push(clip);
        }
      }
    }
    onProgress?.(0.98, "准备就绪！");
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

  cloneRiggedModel(key) {
    const gltf = this.gltfs.get(key);
    if (!gltf) return buildFallbackCharacter(key);

    const root = SkeletonUtils.clone(gltf.scene);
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

    const play = (clipName, { loop = true, fade = 0.12, speed = 1, force = false } = {}) => {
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

    play("Idle", { loop: true, fade: 0 });
    mixer.update(0.01);

    return { root, mixer, clips, meshes, play, get currentAnim() { return currentName; } };
  }

  clonePropModel(key) {
    const gltf = this.gltfs.get(key);
    if (!gltf) return buildFallbackProp(key);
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
   * Renders vibrant jewel-toned studio 3D bust portraits directly from the loaded GLB models.
   */
  bakeStudioPortraits(renderer) {
    if (!renderer) return;
    const keys = [...HERO_KEYS, ...SKELETON_KEYS];
    const size = 160;
    const prevTarget = renderer.getRenderTarget();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);
    const prevPixelRatio = renderer.getPixelRatio();

    const snapScene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    cam.position.set(0.45, 1.55, 3.15);
    cam.lookAt(0, 1.18, 0);

    snapScene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.55));
    const keyLight = new THREE.DirectionalLight(0xfff8e6, 2.2);
    keyLight.position.set(2.5, 4.2, 3.5);
    snapScene.add(keyLight);
    const rim = new THREE.DirectionalLight(0xbae6fd, 1.0);
    rim.position.set(-2.5, 2.5, -2.2);
    snapScene.add(rim);

    // Glossy sunlit circular pedestal
    const ringGeo = new THREE.CylinderGeometry(1.12, 1.28, 0.16, 24);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48, metalness: 0.12 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.08;
    snapScene.add(ring);

    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);

    for (const k of keys) {
      const bgHex = HERO_MAP[k]?.portraitBg ?? SKELETON_PORTRAIT_BG[k] ?? 0x2563eb;
      snapScene.background = new THREE.Color(bgHex);
      const m = this.cloneRiggedModel(k);
      m.root.rotation.y = -0.2;
      m.mixer.update(0.2);
      snapScene.add(m.root);
      renderer.render(snapScene, cam);
      try {
        this.portraitUrls.set(k, renderer.domElement.toDataURL("image/png"));
      } catch {
        // leave empty if canvas tainted
      }
      snapScene.remove(m.root);
      m.mixer.stopAllAction();
    }

    ringGeo.dispose();
    ringMat.dispose();
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    renderer.setRenderTarget(prevTarget);
  }

  getPortraitUrl(key) {
    return this.portraitUrls.get(key) || "";
  }
}
