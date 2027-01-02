// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Bright Sunlit Octagonal Stone Courtyard & Pooled 3D VFX
import * as THREE from "three";
import { STAGES, ARENA_RADIUS } from "../data/stages.js";

function createStoneTexture(baseHex, altHex, groutHex) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 4;
  const cols = 4;
  const cw = 512 / cols;
  const ch = 512 / rows;
  const gap = 8;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let x = -1; x <= cols; x++) {
      const px = x * cw + offset + gap * 0.5;
      const py = r * ch + gap * 0.5;
      const pw = cw - gap;
      const ph = ch - gap;
      const hash = Math.abs(Math.sin(r * 17.3 + x * 9.7)) * 1000;
      const isAlt = Math.floor(hash) % 3 === 0;
      ctx.fillStyle = isAlt ? altHex : baseHex;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 10);
      ctx.fill();

      // Sunlit top bevel highlight
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(px + 6, py + 4, pw - 12, 6);
      // Warm bottom edge shadow
      ctx.fillStyle = "rgba(40,28,16,0.12)";
      ctx.fillRect(px + 6, py + ph - 10, pw - 12, 6);
      // Subtle stone speckles
      ctx.fillStyle = "rgba(90,72,50,0.08)";
      ctx.beginPath();
      ctx.arc(px + pw * ((hash % 60) / 100 + 0.2), py + ph * (((hash * 1.7) % 60) / 100 + 0.2), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = 4;
  return tex;
}

export class ArenaScene {
  constructor(canvas, modelBank) {
    this.canvas = canvas;
    this.bank = modelBank;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 9 / 16, 0.2, 120);

    // Bright Daylight 3-Point Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x877254, 1.38);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 2.05);
    this.sunLight.position.set(14, 24, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.045;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    this.rimLight.position.set(-14, 12, -16);
    this.scene.add(this.rimLight);

    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    this.actorGroup = new THREE.Group();
    this.scene.add(this.actorGroup);

    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    this.homeGroup = new THREE.Group();
    this.scene.add(this.homeGroup);
    this.homeHeroModel = null;
    this.homeHeroId = "";

    // Reusable shadow disc geometry & material
    this.shadowGeo = new THREE.CircleGeometry(0.68, 16);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.28, depthWrite: false });

    // Subtle ground attack range ring around hero during battle
    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.04;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);

    // Pooled VFX
    this.burstGeo = new THREE.DodecahedronGeometry(0.18, 0);
    this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.boltGeo = new THREE.CylinderGeometry(0.12, 0.34, 13, 6);
    this.particles = [];
    this.rings = [];
    this.bolts = [];

    // Camera state
    this.mode = "home"; // "home" | "battle" | "victory"
    this.orbitAngle = 0;
    this.shakeAmt = 0;
    this.focusPos = new THREE.Vector3(0, 0, 0);
    this.curCamPos = new THREE.Vector3(0, 3.0, 7.6);
    this.curCamLook = new THREE.Vector3(0, 0.8, 0);
    this.camera.position.copy(this.curCamPos);
    this.camera.lookAt(this.curCamLook);

    this.floorTex = null;
    this.currentStageId = -1;
    this.buildStage(0);
    this.setHomeHero("knight");
  }

  createShadowDisc(radius = 0.72) {
    const m = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    m.scale.setScalar(radius / 0.68);
    m.position.y = 0.03;
    return m;
  }

  buildStage(stageId) {
    if (this.currentStageId === stageId) return;
    this.currentStageId = stageId;
    const st = STAGES[stageId] ?? STAGES[0];
    const th = st.theme;

    this.scene.background = new THREE.Color(th.sky);
    this.scene.fog = new THREE.FogExp2(th.fog, th.fogDensity);
    this.sunLight.color.setHex(th.sun);
    this.hemiLight.color.setHex(th.hemiSky);
    this.hemiLight.groundColor.setHex(th.hemiGround);

    while (this.envGroup.children.length > 0) this.envGroup.remove(this.envGroup.children[0]);
    if (this.floorTex) { this.floorTex.dispose(); this.floorTex = null; }

    // 1. Bright Sunlit Outer Landscape Grass/Meadow/Snow Skirt
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 26, ARENA_RADIUS + 34, 4, 24),
      new THREE.MeshStandardMaterial({ color: th.grass, roughness: 0.92 })
    );
    outer.position.y = -2.25;
    outer.receiveShadow = true;
    this.envGroup.add(outer);

    // 2. Main Circular-Octagonal Stone Courtyard Floor (Procedural PBR flagstone texture)
    this.floorTex = createStoneTexture(th.floorBase, th.floorAlt, th.grout);
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.6, ARENA_RADIUS + 1.2, 0.5, 32),
      new THREE.MeshStandardMaterial({ map: this.floorTex, roughness: 0.85, metalness: 0.04 })
    );
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    this.envGroup.add(floor);

    // Center royal mosaic ring medallion (clean visual landmark!)
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.25, 32),
      new THREE.MeshBasicMaterial({ color: th.trim, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.025;
    this.envGroup.add(centerRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(9.6, 9.95, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.02;
    this.envGroup.add(innerRing);

    // 3. Elevated Stone Parapet Rim + Gold Trim + KayKit Pillars, Banners & Torches
    const wallMat = new THREE.MeshStandardMaterial({ color: th.wall, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: th.trim, roughness: 0.35, metalness: 0.45 });
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const nx = Math.cos(ang);
      const nz = Math.sin(ang);
      const r = ARENA_RADIUS + 0.65;

      // Low parapet curb block
      const curb = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.95, 1.15), wallMat);
      curb.position.set(nx * r, 0.42, nz * r);
      curb.rotation.y = -ang + Math.PI / 2;
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.envGroup.add(curb);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 1.3), trimMat);
      cap.position.set(nx * r, 0.94, nz * r);
      cap.rotation.y = -ang + Math.PI / 2;
      this.envGroup.add(cap);

      // Decorated KayKit pillar at every joint
      const pil = this.bank.clonePropModel("pillar_decorated");
      pil.scale.setScalar(0.95);
      pil.position.set(Math.cos(ang + Math.PI / segs) * (ARENA_RADIUS + 0.7), 0, Math.sin(ang + Math.PI / segs) * (ARENA_RADIUS + 0.7));
      this.envGroup.add(pil);

      // Alternating red/blue banners & glowing torches on every other pillar
      if (i % 2 === 0) {
        const bAng = ang + Math.PI / segs;
        const bx = Math.cos(bAng) * (ARENA_RADIUS + 0.25);
        const bz = Math.sin(bAng) * (ARENA_RADIUS + 0.25);
        const banner = this.bank.clonePropModel(th.banner);
        banner.scale.setScalar(0.9);
        banner.position.set(bx, 1.65, bz);
        banner.rotation.y = -bAng - Math.PI / 2;
        this.envGroup.add(banner);

        const torch = this.bank.clonePropModel("torch_lit");
        torch.scale.setScalar(1.0);
        torch.position.set(Math.cos(bAng) * (ARENA_RADIUS - 0.15), 1.3, Math.sin(bAng) * (ARENA_RADIUS - 0.15));
        this.envGroup.add(torch);

        const flame = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ color: th.torch })
        );
        flame.position.set(Math.cos(bAng) * (ARENA_RADIUS - 0.15), 2.1, Math.sin(bAng) * (ARENA_RADIUS - 0.15));
        this.envGroup.add(flame);
      }
    }

    // 4. Home Hero Showcase Pedestal (visible only in "home" mode)
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.36, 28),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.1 })
    );
    ped.position.y = 0.18;
    ped.receiveShadow = true;
    const pedTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.08, 8, 32),
      new THREE.MeshStandardMaterial({ color: th.trim, roughness: 0.3, metalness: 0.65 })
    );
    pedTrim.rotation.x = Math.PI / 2;
    pedTrim.position.y = 0.36;
    while (this.homeGroup.children.length > 0) this.homeGroup.remove(this.homeGroup.children[0]);
    this.homePedestal = ped;
    this.homeGroup.add(ped, pedTrim);
    if (this.homeHeroModel) this.homeGroup.add(this.homeHeroModel.root);
  }

  setHomeHero(heroId) {
    if (this.homeHeroId === heroId && this.homeHeroModel) return;
    this.homeHeroId = heroId;
    if (this.homeHeroModel) {
      this.homeGroup.remove(this.homeHeroModel.root);
      this.homeHeroModel.mixer.stopAllAction();
    }
    const m = this.bank.cloneRiggedModel(heroId);
    m.root.position.set(0, 0.36, 0);
    m.root.scale.setScalar(1.22);
    m.play("Cheer", { loop: false, fade: 0.08 });
    this.homeGroup.add(m.root);
    this.homeHeroModel = m;
    this.homeCheerTimer = 2.6;
  }

  setMode(mode) {
    this.mode = mode;
    const inHome = mode === "home";
    this.homeGroup.visible = inHome;
    this.actorGroup.visible = !inHome;
    this.fxGroup.visible = !inHome;
    this.rangeRing.visible = mode === "battle";
  }

  addShake(amt) {
    this.shakeAmt = Math.min(0.42, Math.max(this.shakeAmt, amt));
  }

  spawnBurst3D(x, y, z, color = 0xfacc15, count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 90) {
        const old = this.particles.shift();
        this.fxGroup.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.65 + Math.random() * 0.9);
      const ang = Math.random() * Math.PI * 2;
      const sp = 2.2 + Math.random() * 4.8;
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * sp,
        vy: 2.8 + Math.random() * 4.2,
        vz: Math.sin(ang) * sp,
        life: 0.42 + Math.random() * 0.25,
      });
    }
  }

  spawnRing3D(x, z, maxR, color = 0xf97316, dur = 0.42) {
    if (this.rings.length >= 16) {
      const old = this.rings.shift();
      this.fxGroup.remove(old.mesh);
    }
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, 0.08, z);
    mesh.scale.setScalar(0.2);
    this.fxGroup.add(mesh);
    this.rings.push({ mesh, maxR, life: dur, maxLife: dur });
  }

  spawnBolt3D(x, z, color = 0x7dd3fc) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(this.boltGeo, mat);
    mesh.position.set(x, 6.5, z);
    this.fxGroup.add(mesh);
    this.bolts.push({ mesh, life: 0.22, maxLife: 0.22 });
    this.spawnRing3D(x, z, 2.2, color, 0.3);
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
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 12.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.multiplyScalar(0.94);
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
    // Update shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.mesh.scale.setScalar(0.2 + t * r.maxR);
      r.mesh.material.opacity = (1 - t) * 0.9;
      if (r.life <= 0) {
        this.fxGroup.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      }
    }
    // Update sky bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.mesh.material.opacity = Math.max(0, b.life / b.maxLife);
      const s = 0.6 + (b.life / b.maxLife) * 0.8;
      b.mesh.scale.set(s, 1, s);
      if (b.life <= 0) {
        this.fxGroup.remove(b.mesh);
        b.mesh.material.dispose();
        this.bolts.splice(i, 1);
      }
    }

    // Animate Home Hero
    if (this.mode === "home" && this.homeHeroModel) {
      this.homeHeroModel.mixer.update(dt);
      this.homeCheerTimer -= dt;
      if (this.homeCheerTimer <= 0) {
        this.homeCheerTimer = 4.2 + Math.random() * 2.5;
        if (Math.random() < 0.45) this.homeHeroModel.play("Cheer", { loop: false, fade: 0.14 });
        else this.homeHeroModel.play("Idle", { loop: true, fade: 0.2 });
      }
    }

    // Smooth camera framing per mode
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (this.mode === "home") {
      const a = this.orbitAngle + Math.sin(time * 0.35) * 0.1;
      targetPos.set(Math.sin(a) * 6.8, 2.85, Math.cos(a) * 6.8);
      targetLook.set(0, 1.05, 0);
    } else if (this.mode === "victory") {
      const a = time * 0.55;
      targetPos.set(this.focusPos.x + Math.sin(a) * 8.5, 5.2, this.focusPos.z + Math.cos(a) * 8.5);
      targetLook.set(this.focusPos.x, 1.0, this.focusPos.z);
    } else {
      const cx = Math.max(-7.5, Math.min(7.5, this.focusPos.x));
      const cz = Math.max(-7.5, Math.min(7.5, this.focusPos.z));
      targetPos.set(cx, 16.5, cz + 12.2);
      targetLook.set(cx, 0.2, cz - 0.6);
    }

    const k = Math.min(1, dt * 7.0);
    this.curCamPos.lerp(targetPos, k);
    this.curCamLook.lerp(targetLook, k);
    this.camera.position.copy(this.curCamPos);

    if (this.shakeAmt > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= 0.84;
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
