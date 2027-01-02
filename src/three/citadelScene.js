// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Real 3D Stone Fortress Bridge, Torchlight Camp & VFX Scene
import * as THREE from "three";
import { CHAPTERS, LANES_X } from "../data/chapters.js";

export const WALL_Z = 3.6;
export const GATE_HIT_Z = 2.15;
export const SPAWN_Z = -16.5;
export const BATTLEMENT_SLOTS = [-2.9, -1.45, 0, 1.45, 2.9]; // 5 elevated slots on the 3D Citadel wall
export const TRAP_ROW_Z = -2.2;
export const KEG_ROW_Z = -5.8;

export class CitadelScene {
  constructor(canvas, modelBank) {
    this.canvas = canvas;
    this.bank = modelBank;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true, // needed for portrait snapshots & clean headless screenshots
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 9 / 16, 0.2, 80);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0x9fb8e0, 0x452c1e, 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffdca8, 2.0);
    this.dirLight.position.set(8, 16, 10);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 42;
    this.dirLight.shadow.camera.left = -10;
    this.dirLight.shadow.camera.right = 10;
    this.dirLight.shadow.camera.top = 12;
    this.dirLight.shadow.camera.bottom = -18;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.045;
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.72);
    this.rimLight.position.set(-7, 8, -14);
    this.scene.add(this.rimLight);

    this.torchLights = [];
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    this.actorGroup = new THREE.Group();
    this.scene.add(this.actorGroup);

    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    // Interactive slot pad meshes (5 on battlement wall)
    this.slotPads = [];
    this.buildSlotPads();

    // Target ring & drag highlight
    this.focusRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.9, 28),
      new THREE.MeshBasicMaterial({ color: 0xf2c15a, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.focusRing.rotation.x = -Math.PI / 2;
    this.focusRing.position.y = 0.08;
    this.focusRing.visible = false;
    this.scene.add(this.focusRing);

    this.spellRing = new THREE.Mesh(
      new THREE.RingGeometry(3.7, 4.1, 40),
      new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    this.spellRing.rotation.x = -Math.PI / 2;
    this.spellRing.position.y = 0.1;
    this.spellRing.visible = false;
    this.scene.add(this.spellRing);

    // Reusable 3D particle burst pool
    this.burstGeo = new THREE.DodecahedronGeometry(0.16, 0);
    this.particles = [];

    // Ground raycast plane
    this.bridgePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.wallPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);

    // Showcase models for Camp & Hero Hall mode
    this.campGroup = new THREE.Group();
    this.scene.add(this.campGroup);
    this.campHeroes = [];
    this.hallHeroId = null;

    // Camera state
    this.mode = "camp"; // "camp" | "hall" | "battle"
    this.orbitAngle = 0;
    this.shakeAmt = 0;
    this.curCamPos = new THREE.Vector3(0, 4.4, 16.1);
    this.curCamLook = new THREE.Vector3(0, 1.85, 3.4);
    this.camera.position.copy(this.curCamPos);
    this.camera.lookAt(this.curCamLook);

    this.currentChapterId = -1;
    this.buildEnvironment(0);
    this.buildCampShowcase();
  }

  buildSlotPads() {
    const padGeo = new THREE.RingGeometry(0.55, 0.74, 24);
    for (let i = 0; i < BATTLEMENT_SLOTS.length; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd4a44d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      });
      const pad = new THREE.Mesh(padGeo, mat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(BATTLEMENT_SLOTS[i], 1.13, WALL_Z);
      this.scene.add(pad);
      this.slotPads.push(pad);
    }
  }

  buildEnvironment(chapterId) {
    if (this.currentChapterId === chapterId) return;
    this.currentChapterId = chapterId;
    const ch = CHAPTERS[chapterId] ?? CHAPTERS[0];
    const th = ch.theme;

    this.scene.background = new THREE.Color(th.sky);
    this.scene.fog = new THREE.FogExp2(th.fog, 0.025);
    this.dirLight.color.setHex(th.dirColor);
    this.hemiLight.color.setHex(th.hemiSky);
    this.hemiLight.groundColor.setHex(th.hemiGround);

    // Clear previous environment
    while (this.envGroup.children.length > 0) this.envGroup.remove(this.envGroup.children[0]);
    this.torchLights = [];

    // 1. Stone Bridge Causeway built from KayKit floor_tile_large GLBs (each tile ~4x4m)
    const bridgeTint = new THREE.Color(th.bridgeTint);
    for (let z = -16; z <= 4; z += 4) {
      for (const x of [-2, 2]) {
        const tile = this.bank.clonePropModel("floor_tile_large");
        tile.position.set(x, 0, z);
        tile.traverse((o) => {
          if (o.isMesh && o.material) {
            o.material = o.material.clone();
            o.material.color.multiply(bridgeTint);
          }
        });
        this.envGroup.add(tile);
      }
    }

    // Subtle dark abyss floor below bridge edges
    const chasm = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshBasicMaterial({ color: th.sky })
    );
    chasm.rotation.x = -Math.PI / 2;
    chasm.position.y = -3.8;
    this.envGroup.add(chasm);

    // 2. Side Stone Parapet Walls
    for (let z = -15; z <= 3; z += 4) {
      for (const side of [-1, 1]) {
        const w = this.bank.clonePropModel("wall");
        w.scale.set(0.95, 0.65, 0.95);
        w.rotation.y = Math.PI / 2;
        w.position.set(side * 4.55, 0, z);
        this.envGroup.add(w);
      }
    }

    // 3. Spawn Archway & Distant Portal at z = -17.5
    const arch = this.bank.clonePropModel("wall_arched");
    arch.scale.set(1.65, 1.55, 1.3);
    arch.position.set(0, 0, -17.5);
    this.envGroup.add(arch);

    const portalGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.4),
      new THREE.MeshBasicMaterial({ color: th.torch, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    portalGlow.position.set(0, 2.2, -17.7);
    this.envGroup.add(portalGlow);

    // 4. Flanking Pillars, Banners & Lit Torches
    for (const z of [-12.5, -5.5, 1.5]) {
      for (const side of [-1, 1]) {
        const pil = this.bank.clonePropModel("pillar_decorated");
        pil.scale.set(0.85, 0.85, 0.85);
        pil.position.set(side * 4.5, 0, z);
        this.envGroup.add(pil);

        const torch = this.bank.clonePropModel("torch_lit");
        torch.scale.set(1.0, 1.0, 1.0);
        torch.position.set(side * 3.9, 1.65, z + 0.1);
        this.envGroup.add(torch);

        // Glowing flame sprite on torch tip
        const flame = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshBasicMaterial({ color: th.torch })
        );
        flame.position.set(side * 3.9, 2.42, z + 0.1);
        this.envGroup.add(flame);

        if (z !== -5.5) {
          const light = new THREE.PointLight(th.torch, 4.5, 11, 1.5);
          light.position.set(side * 3.6, 2.8, z);
          this.envGroup.add(light);
          this.torchLights.push({ light, base: 4.5, phase: z + side });
        }

        const banner = this.bank.clonePropModel(th.banner);
        banner.scale.set(0.85, 0.85, 0.85);
        banner.rotation.y = side * -Math.PI / 2;
        banner.position.set(side * 4.15, 2.1, z - 0.5);
        this.envGroup.add(banner);
      }
    }

    // 5. Foreground Elevated Citadel Battlement Wall (where our 5 real 3D Heroes stand!)
    const battlement = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 1.1, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x564c45, roughness: 0.82, metalness: 0.08 })
    );
    battlement.position.set(0, 0.55, WALL_Z + 0.35);
    battlement.receiveShadow = true;
    battlement.castShadow = true;
    this.envGroup.add(battlement);

    // Golden-iron trim rail along the battlement lip
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xc89a45, roughness: 0.42, metalness: 0.55 })
    );
    trim.position.set(0, 1.14, WALL_Z - 0.95);
    this.envGroup.add(trim);

    // 3 Subtle Lane Marker Stripes along the stone bridge
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xe6bf68, transparent: true, opacity: 0.14 });
    for (const lx of LANES_X) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 15), laneMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(lx, 0.03, -6.2);
      this.envGroup.add(strip);
    }
  }

  buildCampShowcase() {
    while (this.campGroup.children.length > 0) this.campGroup.remove(this.campGroup.children[0]);
    this.campHeroes = [];
    const showcase = [
      { id: "barbarian", x: -2.1, z: 3.25, rot: 0.25 },
      { id: "mage", x: -1.05, z: 3.55, rot: 0.12 },
      { id: "knight", x: 0, z: 3.9, rot: 0 },
      { id: "rogue", x: 1.05, z: 3.55, rot: -0.12 },
      { id: "ranger", x: 2.1, z: 3.25, rot: -0.25 },
    ];
    for (const s of showcase) {
      const m = this.bank.cloneRiggedModel(s.id);
      if (!m) continue;
      m.root.position.set(s.x, 1.1, s.z);
      m.root.rotation.y = s.rot;
      m.root.scale.setScalar(s.id === "knight" ? 1.14 : 1.04);
      m.play("Idle", { loop: true, fade: 0 });
      this.campGroup.add(m.root);
      this.campHeroes.push({ id: s.id, model: m, baseX: s.x, baseZ: s.z, baseRot: s.rot, cheerT: 2 + Math.random() * 4 });
    }
  }

  setMode(mode, focusHeroId = null) {
    this.mode = mode;
    this.hallHeroId = focusHeroId;
    const isBattle = mode === "battle";
    this.campGroup.visible = !isBattle;
    this.actorGroup.visible = isBattle;
    this.fxGroup.visible = isBattle;
    for (const pad of this.slotPads) pad.visible = isBattle;
    for (const ch of this.campHeroes) {
      ch.model.root.visible = mode === "hall" ? ch.id === focusHeroId : true;
    }
    if (!isBattle) {
      this.focusRing.visible = false;
      this.spellRing.visible = false;
    }
    if (mode === "hall" && focusHeroId) {
      const found = this.campHeroes.find((h) => h.id === focusHeroId);
      if (found) found.model.play("Cheer", { loop: false, fade: 0.12 });
    }
  }

  addShake(amt) {
    this.shakeAmt = Math.min(0.45, Math.max(this.shakeAmt, amt));
  }

  spawnBurst3D(x, y, z, color = 0xf2c15a, count = 10) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 90) {
        const old = this.particles.shift();
        this.fxGroup.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.set(x, y, z);
      const scale = 0.65 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      const ang = Math.random() * Math.PI * 2;
      const sp = 2.0 + Math.random() * 4.5;
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * sp,
        vy: 2.5 + Math.random() * 4.0,
        vz: Math.sin(ang) * sp,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(320, parent.clientWidth || 390);
    const h = Math.max(480, parent.clientHeight || 844);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  update(dt, time) {
    // Flicker torchlight point lights
    for (const tl of this.torchLights) {
      tl.light.intensity = tl.base + Math.sin(time * 9.5 + tl.phase) * 0.75 + Math.cos(time * 15 + tl.phase) * 0.35;
    }

    // Update 3D particle bursts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 11.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.multiplyScalar(0.95);
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Animate camp heroes when on Title Screen or Hero Hall
    if (this.mode !== "battle") {
      for (const ch of this.campHeroes) {
        ch.model.mixer.update(dt);
        if (this.mode === "camp") {
          ch.cheerT -= dt;
          if (ch.cheerT <= 0) {
            ch.cheerT = 4.5 + Math.random() * 4.5;
            if (Math.random() < 0.45) ch.model.play("Cheer", { loop: false, fade: 0.14 });
            else ch.model.play("Idle", { loop: true, fade: 0.18 });
          }
        }
      }
    }

    // Smooth camera framing per mode
    let targetPos = new THREE.Vector3(0, 14.2, 14.6);
    let targetLook = new THREE.Vector3(0, 0.4, -2.0);
    if (this.mode === "camp") {
      const ang = this.orbitAngle;
      targetPos.set(Math.sin(ang) * 13.0, 4.4, 3.5 + Math.cos(ang) * 12.6);
      targetLook.set(0, 1.85, 3.4);
    } else if (this.mode === "hall") {
      const h = this.campHeroes.find((x) => x.id === this.hallHeroId) ?? this.campHeroes[2];
      const hx = h ? h.baseX : 0;
      const hz = h ? h.baseZ : 3.6;
      targetPos.set(hx + 0.65, 2.7, hz + 6.4);
      targetLook.set(hx, 1.35, hz);
    }

    const lerpK = Math.min(1, dt * 6.5);
    this.curCamPos.lerp(targetPos, lerpK);
    this.curCamLook.lerp(targetLook, lerpK);
    this.camera.position.copy(this.curCamPos);

    if (this.shakeAmt > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= 0.85;
    }
    this.camera.lookAt(this.curCamLook);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone().project(this.camera);
    const w = this.canvas.clientWidth || 390;
    const h = this.canvas.clientHeight || 844;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }
}
