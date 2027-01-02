// 《英灵突围 3D / HERO RUSH 3D》V7.0 — One-Thumb 3D Action-Party Roguelite Engine
import * as THREE from "three";
import { HEROES, HERO_MAP } from "../data/heroes.js";
import { SKILL_MAP, buildUpgradeChoices } from "../data/skills.js";
import { STAGES, ARENA_RADIUS, STAGE_BOSS_TIME, ENEMIES, BOSSES } from "../data/stages.js";
import { writeSave } from "../data/progression.js";
import { SoundEngine } from "../audio/sfx.js";
import { ArenaScene } from "../three/arenaScene.js";

const PLAY_RADIUS = ARENA_RADIUS - 1.3;

export class RushEngine {
  constructor(glCanvas, ovCanvas, modelBank, save, callbacks = {}) {
    this.glCanvas = glCanvas;
    this.ovCanvas = ovCanvas;
    this.ovCtx = ovCanvas.getContext("2d");
    this.bank = modelBank;
    this.save = save;
    this.cb = callbacks;

    this.sfx = new SoundEngine();
    this.sfx.setMuted(save.muted);
    this.scene3d = new ArenaScene(glCanvas, modelBank);

    this.phase = "home"; // "home" | "battle" | "ended"
    this.userPaused = false;
    this.modalPause = 0;
    this.rafId = null;
    this.lastNow = 0;
    this.time = 0;
    this.hudTick = 0;

    // Input state (floating joystick + keyboard + home orbit drag)
    this.joyActive = false;
    this.joyPtrId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyKnob = { x: 0, y: 0 };
    this.joyVec = { x: 0, y: 0 };
    this.hasMovedOnce = false;
    this.keys = new Set();
    this.orbitDragging = false;
    this.orbitStartX = 0;
    this.orbitStartAng = 0;

    // Shared projectile & pickup geometries (zero per-frame geometry alloc!)
    this.geos = {
      arrow: new THREE.ConeGeometry(0.13, 0.85, 6),
      dagger: new THREE.ConeGeometry(0.11, 0.56, 5),
      wave: new THREE.TorusGeometry(0.86, 0.14, 6, 16, Math.PI),
      axe: new THREE.CylinderGeometry(0.42, 0.42, 0.11, 8),
      fireball: new THREE.SphereGeometry(0.32, 10, 10),
      meteor: new THREE.DodecahedronGeometry(0.75, 0),
      bolt: new THREE.SphereGeometry(0.24, 8, 8),
      gem: new THREE.OctahedronGeometry(0.24, 0),
      coin: new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10),
      orb: new THREE.SphereGeometry(0.28, 10, 10),
    };
    // Orient local +Z forward so mesh.rotation.y = Math.atan2(dx, dz) aims tips cleanly at targets!
    this.geos.arrow.rotateX(Math.PI / 2);
    this.geos.dagger.rotateX(Math.PI / 2);
    this.geos.wave.rotateX(Math.PI / 2);
    this.geos.coin.rotateX(Math.PI / 2);

    this.stage = STAGES[save.selectedStage ?? 0] ?? STAGES[0];
    this.endless = false;
    this.uid = 1;
    this.resetRunState();
    this.bindInputs();
    this.resize();
  }

  get paused() {
    return this.userPaused || this.modalPause > 0;
  }

  syncSave(next) {
    this.save = next;
    this.sfx.setMuted(next.muted);
    this.stage = STAGES[next.selectedStage ?? 0] ?? STAGES[0];
    this.scene3d.buildStage(this.stage.id);
    this.scene3d.setHomeHero(next.selectedHero || "knight");
  }

  setHomeHero(heroId) {
    this.scene3d.setHomeHero(heroId);
  }

  setHomeStage(stageId) {
    this.stage = STAGES[stageId] ?? STAGES[0];
    this.scene3d.buildStage(this.stage.id);
  }

  resize() {
    this.scene3d.resize();
    const p = this.ovCanvas.parentElement;
    if (!p) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(320, p.clientWidth || 390);
    const h = Math.max(480, p.clientHeight || 844);
    this.ovCanvas.width = Math.round(w * dpr);
    this.ovCanvas.height = Math.round(h * dpr);
    this.ovW = w;
    this.ovH = h;
    this.ovDpr = dpr;
  }

  start() {
    if (this.rafId !== null) return;
    this.lastNow = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.time += dt;
      this.tick(dt);
      this.scene3d.render();
      this.drawOverlay();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  resetRunState() {
    // Clear scene actor & fx groups
    const ag = this.scene3d.actorGroup;
    while (ag.children.length > 0) ag.remove(ag.children[0]);
    const fg = this.scene3d.fxGroup;
    while (fg.children.length > 0) fg.remove(fg.children[0]);
    this.scene3d.particles = [];
    this.scene3d.rings = [];
    this.scene3d.bolts = [];

    this.player = null;
    this.companions = []; // { id, star, model, x, z, atkCd, angleIdx }
    this.companionStars = {};
    this.skillLevels = {};
    this.skillTimers = { sky_bolt: 1.6, meteor_rain: 2.2, frost_nova: 2.8, arrow_fan: 1.4, holy_aegis: 3.0 };
    this.orbitAxes = [];
    this.aegisOrbs = [];
    this.activeWhirlwind = 0;

    this.enemies = [];
    this.boss = null;
    this.bossTelegraph = null; // { x, z, r, t, maxT, dmg, meshOuter, meshFill }
    this.projectiles = [];
    this.enemyBolts = [];
    this.gems = [];
    this.barrels = [];
    this.chests = [];
    this.meteors = [];
    this.floatTexts = [];

    this.elapsed = 0;
    this.bossSpawned = false;
    this.nextEndlessBossAt = 90;
    this.spawnTimer = 0.6;
    this.barrelTimer = 10;
    this.chestTimer = 26;
    this.kills = 0;
    this.goldEarned = 0;
    this.level = 1;
    this.exp = 0;
    this.expNext = 34; // Fast first level-up (~3 kills -> instant dopamine!)
    this.dashCd = 0;
    this.dashLeft = 0;
    this.dashDir = { x: 0, z: -1 };
    this.ultCharge = 38; // Start partially charged so player experiences Ult quickly
    this.hitInvuln = 0;
    this.shield = 0;
    this.pendingChoices = 0;
  }

  getBonuses() {
    const t = this.save.talents || {};
    return {
      atkMult: 1 + (t.atk ?? 0) * 0.08,
      hpAdd: (t.hp ?? 0) * 18,
      spdMult: 1 + (t.spd ?? 0) * 0.04,
      critAdd: (t.crit ?? 0) * 0.025,
      magnetR: 3.6 * (1 + (t.magnet ?? 0) * 0.18),
      allyMult: 1 + (t.ally ?? 0) * 0.12,
    };
  }

  startBattle(stageId, endless = false) {
    this.sfx.unlock();
    this.stage = STAGES[stageId] ?? STAGES[0];
    this.endless = Boolean(endless);
    this.save.selectedStage = this.stage.id;
    writeSave(this.save);

    this.scene3d.buildStage(this.stage.id);
    this.resetRunState();

    const heroId = this.save.unlockedHeroes.includes(this.save.selectedHero) ? this.save.selectedHero : "knight";
    const def = HERO_MAP[heroId] ?? HEROES[0];
    const hLv = this.save.heroLevels[heroId] ?? 1;
    const rankScale = 1 + (hLv - 1) * 0.12;
    const b = this.getBonuses();

    const model = this.bank.cloneRiggedModel(def.model);
    model.root.scale.setScalar(1.06);
    const sh = this.scene3d.createShadowDisc(0.76);
    model.root.add(sh);
    model.play("Idle", { loop: true, fade: 0 });
    this.scene3d.actorGroup.add(model.root);

    const maxHp = Math.round(def.hp * rankScale + b.hpAdd);
    this.player = {
      id: def.id,
      def,
      model,
      rankScale,
      x: 0,
      z: 2.0,
      hp: maxHp,
      maxHp,
      facing: Math.PI, // face -Z up-screen into incoming enemies
      atkCd: 0.25,
      atkAnimT: 0,
      moving: false,
      hitFlash: 0,
    };

    // Update subtle attack range ring
    this.scene3d.rangeRing.scale.setScalar(def.range);
    this.scene3d.rangeRing.position.set(this.player.x, 0.04, this.player.z);
    this.scene3d.focusPos.set(this.player.x, 0, this.player.z);

    // IMMEDIATE visible action: 8 skeletons in an arc around the hero + 2 explosive barrels!
    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI + (i / 7) * Math.PI * 1.1 - 0.05;
      const dist = 7.6 + (i % 2) * 2.2;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist;
      this.spawnEnemy(i === 3 ? "warrior" : "minion", sx, sz, this.stage.hpScale * 0.85);
    }
    this.spawnBarrel(-4.6, -2.5);
    this.spawnBarrel(4.8, -1.8);

    this.phase = "battle";
    this.userPaused = false;
    this.modalPause = 0;
    this.hasMovedOnce = false;
    this.joyActive = false;
    this.joyVec = { x: 0, y: 0 };
    this.scene3d.setMode("battle");
    this.emitHud(true);
  }

  returnHome() {
    this.phase = "home";
    this.userPaused = false;
    this.modalPause = 0;
    this.joyActive = false;
    this.joyVec = { x: 0, y: 0 };
    this.scene3d.setHomeHero(this.save.selectedHero || "knight");
    this.scene3d.setMode("home");
    this.cb.onReturnHome?.();
  }

  setModalPause(open) {
    if (open) this.modalPause++;
    else this.modalPause = Math.max(0, this.modalPause - 1);
  }

  togglePause() {
    if (this.phase !== "battle") return;
    this.userPaused = !this.userPaused;
    this.sfx.play("uiClick");
    this.cb.onPauseChange?.(this.userPaused);
  }

  // ---------- Controls ----------
  bindInputs() {
    this.glCanvas.addEventListener("pointerdown", (e) => {
      this.sfx.unlock();
      if (this.phase === "home") {
        this.orbitDragging = true;
        this.orbitStartX = e.clientX;
        this.orbitStartAng = this.scene3d.orbitAngle;
        return;
      }
      if (this.phase !== "battle" || this.paused) return;
      if (this.joyPtrId !== null) return;
      const r = this.glCanvas.getBoundingClientRect();
      this.joyPtrId = e.pointerId;
      this.joyActive = true;
      this.joyOrigin = { x: e.clientX - r.left, y: e.clientY - r.top };
      this.joyKnob = { x: this.joyOrigin.x, y: this.joyOrigin.y };
      this.joyVec = { x: 0, y: 0 };
    });

    window.addEventListener("pointermove", (e) => {
      if (this.orbitDragging && this.phase === "home") {
        const dx = e.clientX - this.orbitStartX;
        this.scene3d.orbitAngle = this.orbitStartAng - dx * 0.008;
        return;
      }
      if (!this.joyActive || e.pointerId !== this.joyPtrId) return;
      const r = this.glCanvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const dx = px - this.joyOrigin.x;
      const dy = py - this.joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      const maxR = 52;
      if (dist < 6) {
        this.joyVec = { x: 0, y: 0 };
        this.joyKnob = { x: this.joyOrigin.x, y: this.joyOrigin.y };
      } else {
        const clamped = Math.min(maxR, dist);
        this.joyVec = { x: dx / dist, y: dy / dist };
        this.joyKnob = { x: this.joyOrigin.x + (dx / dist) * clamped, y: this.joyOrigin.y + (dy / dist) * clamped };
        if (!this.hasMovedOnce) {
          this.hasMovedOnce = true;
          this.cb.onFirstMove?.();
        }
      }
    });

    const endPtr = (e) => {
      this.orbitDragging = false;
      if (e.pointerId === this.joyPtrId) {
        this.joyActive = false;
        this.joyPtrId = null;
        this.joyVec = { x: 0, y: 0 };
      }
    };
    window.addEventListener("pointerup", endPtr);
    window.addEventListener("pointercancel", endPtr);

    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (this.phase !== "battle") return;
      if (e.code === "Space") { e.preventDefault(); this.triggerDash(); }
      else if (e.code === "KeyE" || e.code === "KeyQ") this.triggerUltimate();
      else if (e.code === "Escape" || e.code === "KeyP") this.togglePause();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
  }

  getMoveInput() {
    let mx = this.joyVec.x;
    let mz = this.joyVec.y;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) mz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) mz += 1;
    const mag = Math.hypot(mx, mz);
    if (mag > 0.05) {
      if (!this.hasMovedOnce) { this.hasMovedOnce = true; this.cb.onFirstMove?.(); }
      return { x: mx / Math.max(1, mag), z: mz / Math.max(1, mag) };
    }
    return { x: 0, z: 0 };
  }

  // ---------- Active Buttons (Only 2!) ----------
  triggerDash() {
    if (this.phase !== "battle" || this.paused || this.dashCd > 0 || !this.player) return;
    const inp = this.getMoveInput();
    if (Math.hypot(inp.x, inp.z) > 0.1) this.dashDir = { x: inp.x, z: inp.z };
    else this.dashDir = { x: Math.sin(this.player.facing), z: Math.cos(this.player.facing) };
    this.dashLeft = 0.26;
    this.dashCd = 3.2;
    this.hitInvuln = Math.max(this.hitInvuln, 0.34);
    this.sfx.play("dash");
    this.scene3d.spawnBurst3D(this.player.x, 0.9, this.player.z, 0x38bdf8, 12);
    this.scene3d.spawnRing3D(this.player.x, this.player.z, 1.8, 0x38bdf8, 0.28);
  }

  triggerUltimate() {
    if (this.phase !== "battle" || this.paused || this.ultCharge < 100 || !this.player) return;
    this.ultCharge = 0;
    this.hitInvuln = Math.max(this.hitInvuln, 0.9);
    this.sfx.play("ult");
    this.scene3d.addShake(0.32);

    const p = this.player;
    const b = this.getBonuses();
    const baseDmg = p.def.dmg * p.rankScale * b.atkMult;
    p.model.play("Cheer", { loop: false, fade: 0.08, force: true });
    p.atkAnimT = 0.55;

    if (p.id === "knight") {
      this.scene3d.spawnRing3D(p.x, p.z, 7.6, 0xfde047, 0.5);
      this.scene3d.spawnBurst3D(p.x, 1.1, p.z, 0xfde047, 26);
      this.healPlayer(Math.round(p.maxHp * 0.25));
      this.shield = Math.min(p.maxHp, this.shield + Math.round(p.maxHp * 0.35));
      this.damageRadius(p.x, p.z, 7.8, Math.round(baseDmg * 4.8), { knockback: 4.5, color: "#fde047" });
    } else if (p.id === "barbarian") {
      this.activeWhirlwind = 3.2;
      this.scene3d.spawnRing3D(p.x, p.z, 5.2, 0xf97316, 0.45);
      this.scene3d.spawnBurst3D(p.x, 1.0, p.z, 0xfb923c, 22);
    } else if (p.id === "mage") {
      for (let i = 0; i < 6; i++) {
        const target = this.enemies[i % Math.max(1, this.enemies.length)];
        const tx = target ? target.x + (Math.random() - 0.5) * 2.5 : p.x + Math.cos(i * 1.05) * 5;
        const tz = target ? target.z + (Math.random() - 0.5) * 2.5 : p.z + Math.sin(i * 1.05) * 5;
        this.spawnMeteor(tx, tz, Math.round(baseDmg * 4.4), 3.6, i * 0.14);
      }
    } else if (p.id === "rogue") {
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        this.spawnHeroProj(p.x, p.z, ang, "dagger", 25, Math.round(baseDmg * 2.8), { pierce: 3, isCrit: true, color: 0x34d399 });
      }
      this.scene3d.spawnRing3D(p.x, p.z, 4.5, 0x34d399, 0.35);
    } else {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        this.spawnHeroProj(p.x, p.z, ang, "arrow", 24, Math.round(baseDmg * 3.1), { pierce: 4, chillSec: 3.5, isCrit: true, color: 0x38bdf8 });
      }
      this.scene3d.spawnRing3D(p.x, p.z, 7.2, 0x38bdf8, 0.48);
    }
    this.emitHud(true);
  }

  // ---------- Spawning ----------
  spawnEnemy(type, x, z, hpMult) {
    const def = ENEMIES[type] ?? ENEMIES.minion;
    const model = this.bank.cloneRiggedModel(def.model);
    model.root.scale.setScalar(def.scale);
    model.root.position.set(x, 0, z);
    model.root.add(this.scene3d.createShadowDisc(0.68 * def.scale));
    model.play(def.moveAnim, { loop: true, fade: 0, speed: Math.max(0.8, def.speed / 2.6) });
    this.scene3d.actorGroup.add(model.root);

    const maxHp = Math.round(def.hp * hpMult);
    const e = {
      uid: this.uid++,
      isBoss: false,
      def,
      model,
      x, z,
      hp: maxHp,
      maxHp,
      speed: def.speed * (0.94 + Math.random() * 0.14),
      dmg: def.dmg,
      exp: def.exp,
      gold: def.gold,
      atkCd: 0.9,
      shootCd: 2.2,
      chill: 0,
      burn: 0,
      dead: false,
      deathLeft: 0,
    };
    this.enemies.push(e);
    return e;
  }

  spawnBoss() {
    if (this.boss && !this.boss.dead) return;
    const def = BOSSES[this.stage.boss] ?? BOSSES.bone_king;
    const model = this.bank.cloneRiggedModel(def.model);
    model.root.scale.setScalar(def.scale);
    const ang = Math.atan2(this.player.z, this.player.x) + Math.PI;
    const bx = Math.cos(ang) * 11.5;
    const bz = Math.sin(ang) * 11.5;
    model.root.position.set(bx, 0, bz);
    model.root.add(this.scene3d.createShadowDisc(1.4));
    model.play(def.moveAnim, { loop: true, fade: 0, speed: 0.8 });
    this.scene3d.actorGroup.add(model.root);

    const endlessScale = this.endless ? Math.pow(1.45, Math.floor(this.elapsed / 90) - 1) : 1;
    const maxHp = Math.round(def.hp * endlessScale);
    this.boss = {
      uid: this.uid++,
      isBoss: true,
      def,
      model,
      x: bx, z: bz,
      hp: maxHp,
      maxHp,
      speed: def.speed,
      dmg: def.dmg,
      chargeTimer: 3.4,
      atkCd: 1.4,
      chill: 0,
      burn: 0,
      dead: false,
      deathLeft: 0,
    };
    this.bossSpawned = true;
    this.sfx.play("bossRoar");
    this.scene3d.spawnRing3D(bx, bz, 6.2, 0xef4444, 0.6);
    this.scene3d.addShake(0.32);
    this.cb.onBanner?.(`首领降临 · ${def.name}！`);
  }

  spawnBarrel(x, z) {
    const mesh = this.bank.clonePropModel("barrel_large");
    mesh.scale.setScalar(0.84);
    mesh.position.set(x, 0.02, z);
    mesh.add(this.scene3d.createShadowDisc(0.68));
    // Subtle crimson danger ring around barrel so players recognize "shoot/blast me!"
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.08, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    mesh.add(ring);
    this.scene3d.actorGroup.add(mesh);
    this.barrels.push({ uid: this.uid++, x, z, hp: 22, fuse: 0, ring, mesh, dead: false });
  }

  spawnChest() {
    const ang = Math.random() * Math.PI * 2;
    const dist = 6.5 + Math.random() * 5.0;
    const x = Math.max(-11, Math.min(11, Math.cos(ang) * dist));
    const z = Math.max(-11, Math.min(11, Math.sin(ang) * dist));
    const mesh = this.bank.clonePropModel("chest_gold");
    mesh.scale.setScalar(0.95);
    mesh.position.set(x, 0.02, z);
    mesh.add(this.scene3d.createShadowDisc(0.8));
    // Vertical golden beacon beam so players instantly spot chests!
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.55, 10, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 5.0;
    mesh.add(beam);
    this.scene3d.actorGroup.add(mesh);
    this.chests.push({ uid: this.uid++, x, z, hp: 50, maxHp: 50, mesh, dead: false });
    this.cb.onBanner?.("黄金宝箱出现！击破赢取祝福");
  }

  // ---------- Companions & Skills ----------
  addCompanion(heroId) {
    const existing = this.companions.find((c) => c.id === heroId);
    if (existing) {
      existing.star = Math.min(3, existing.star + 1);
      this.companionStars[heroId] = existing.star;
      existing.model.root.scale.setScalar(0.94 + existing.star * 0.08);
      existing.model.play("Cheer", { loop: false, fade: 0.1, force: true });
      this.scene3d.spawnRing3D(existing.x, existing.z, 2.5, 0xfacc15, 0.4);
      this.scene3d.spawnBurst3D(existing.x, 1.2, existing.z, 0xfacc15, 16);
      this.spawnFloat(existing.x, 2.3, existing.z, `★${existing.star} ${HERO_MAP[heroId].name}`, "#fde047", 14);
      return;
    }
    const def = HERO_MAP[heroId];
    if (!def) return;
    const model = this.bank.cloneRiggedModel(def.model);
    const idx = this.companions.length;
    const ang = idx * 1.57;
    const cx = this.player.x + Math.cos(ang) * 2.1;
    const cz = this.player.z + Math.sin(ang) * 2.1;
    model.root.scale.setScalar(1.0);
    model.root.position.set(cx, 0, cz);
    model.root.add(this.scene3d.createShadowDisc(0.68));
    model.play("Cheer", { loop: false, fade: 0.08 });
    this.scene3d.actorGroup.add(model.root);
    this.companions.push({ id: heroId, def, star: 1, model, x: cx, z: cz, atkCd: 0.4, animT: 0.5, moving: false });
    this.companionStars[heroId] = 1;
    this.scene3d.spawnRing3D(cx, cz, 2.6, 0x22c55e, 0.42);
    this.scene3d.spawnBurst3D(cx, 1.2, cz, 0x4ade80, 14);
    this.emitHud(true);
  }

  upgradeSkill(skillId) {
    const lv = Math.min(5, (this.skillLevels[skillId] ?? 0) + 1);
    this.skillLevels[skillId] = lv;
    if (skillId === "orbit_axes") {
      const targetCount = lv >= 5 ? 5 : lv >= 4 ? 4 : lv >= 2 ? 3 : 2;
      while (this.orbitAxes.length < targetCount) {
        const mesh = new THREE.Mesh(
          this.geos.axe,
          new THREE.MeshBasicMaterial({ color: 0xfacc15 })
        );
        mesh.scale.setScalar(lv >= 5 ? 1.35 : 1.05);
        this.scene3d.fxGroup.add(mesh);
        this.orbitAxes.push({ mesh, hitCd: new Map() });
      }
    } else if (skillId === "holy_aegis") {
      const targetCount = lv >= 5 ? 4 : lv >= 4 ? 3 : lv >= 2 ? 2 : 1;
      while (this.aegisOrbs.length < targetCount) {
        const mesh = new THREE.Mesh(
          this.geos.orb,
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        this.scene3d.fxGroup.add(mesh);
        this.aegisOrbs.push({ mesh, hitCd: new Map() });
      }
      this.healPlayer(Math.round(this.player.maxHp * 0.16));
    }
    this.scene3d.spawnRing3D(this.player.x, this.player.z, 2.8, 0x38bdf8, 0.38);
  }

  openUpgradeModal() {
    this.sfx.play("levelUp");
    const choices = buildUpgradeChoices(this.player.id, this.companionStars, this.skillLevels, this.level);
    this.setModalPause(true);
    this.cb.onLevelUp?.(this.level, choices, (picked) => {
      this.setModalPause(false);
      if (picked.kind === "companion") this.addCompanion(picked.id);
      else if (picked.kind === "skill") this.upgradeSkill(picked.id);
      else {
        this.healPlayer(Math.round(this.player.maxHp * 0.45));
        this.goldEarned += 60;
      }
      this.emitHud(true);
      if (this.pendingChoices > 0) {
        this.pendingChoices--;
        setTimeout(() => { if (this.phase === "battle") this.openUpgradeModal(); }, 180);
      }
    });
  }

  // ---------- Main Simulation Tick ----------
  tick(dt) {
    this.scene3d.update(dt, this.time);
    if (this.phase !== "battle" || this.paused || !this.player) return;

    this.elapsed += dt;
    this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);

    const b = this.getBonuses();
    this.updatePlayer(dt, b);
    this.updateCompanions(dt, b);
    this.updateSkills(dt, b);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateEnemyBolts(dt);
    this.updateBarrels(dt);
    this.updateChests();
    this.updateGems(dt, b);
    this.updateMeteors(dt);
    this.updateFloatTexts(dt);

    // Follow player smoothly
    this.scene3d.focusPos.set(this.player.x, 0, this.player.z);
    this.scene3d.rangeRing.position.set(this.player.x, 0.04, this.player.z);

    this.hudTick += dt;
    if (this.hudTick >= 0.1) {
      this.hudTick = 0;
      this.emitHud(false);
    }
  }

  updatePlayer(dt, b) {
    const p = this.player;
    const inp = this.getMoveInput();
    const moving = this.dashLeft > 0 || Math.hypot(inp.x, inp.z) > 0.05;
    const spdBonus = (this.skillLevels.holy_aegis ?? 0) >= 4 ? 1.08 : 1.0;

    if (this.dashLeft > 0) {
      this.dashLeft -= dt;
      const ds = 18.5;
      p.x += this.dashDir.x * ds * dt;
      p.z += this.dashDir.z * ds * dt;
      if (Math.random() < 0.6) this.scene3d.spawnBurst3D(p.x, 0.6, p.z, 0x38bdf8, 1);
    } else if (moving) {
      const sp = p.def.speed * b.spdMult * spdBonus;
      p.x += inp.x * sp * dt;
      p.z += inp.z * sp * dt;
      p.facing = Math.atan2(inp.x, inp.z);
    }

    // Clamp inside octagonal arena radius
    const dist = Math.hypot(p.x, p.z);
    if (dist > PLAY_RADIUS) {
      p.x = (p.x / dist) * PLAY_RADIUS;
      p.z = (p.z / dist) * PLAY_RADIUS;
    }

    // Auto-attack nearest target (enemy, boss, barrel near enemies, or chest)
    p.atkCd -= dt;
    if (p.atkCd <= 0) {
      const target = this.pickTarget(p.x, p.z, p.def.range);
      if (target) {
        p.atkCd = p.def.atkCd;
        const dx = target.x - p.x;
        const dz = target.z - p.z;
        const ang = Math.atan2(dx, dz);
        p.facing = ang;
        this.fireUnitAttack(p.def, p.x, p.z, ang, p.rankScale * b.atkMult, b.critAdd, 1);
        const atkClip = p.id === "mage" ? "Spellcast" : p.id === "ranger" ? "Shoot" : p.id === "barbarian" ? "Spin" : p.id === "rogue" ? "Throw" : "Slice";
        p.model.play(atkClip, { loop: false, fade: 0.06, speed: 1.5, force: true });
        p.atkAnimT = 0.28;
      }
    }

    // Animation state machine (run while moving, attack overlay brief, idle when still!)
    if (p.atkAnimT > 0) p.atkAnimT -= dt;
    else if (moving && !p.moving) p.model.play("Running_A", { loop: true, fade: 0.1, speed: 1.25 });
    else if (!moving && p.moving) p.model.play("Idle", { loop: true, fade: 0.12 });
    p.moving = moving;

    p.model.root.position.set(p.x, 0, p.z);
    p.model.root.rotation.y = p.facing;
    p.model.mixer.update(dt);

    // Barbarian whirlwind ult
    if (this.activeWhirlwind > 0) {
      this.activeWhirlwind -= dt;
      if (Math.random() < 0.35) this.scene3d.spawnRing3D(p.x, p.z, 4.4, 0xfb923c, 0.22);
      this.damageRadius(p.x, p.z, 4.5, Math.round(p.def.dmg * p.rankScale * b.atkMult * 0.9 * dt * 8), { knockback: 0.8, silent: true });
    }
  }

  updateCompanions(dt, b) {
    const p = this.player;
    const count = this.companions.length;
    for (let i = 0; i < count; i++) {
      const c = this.companions[i];
      const angSlot = this.time * 0.55 + (i / Math.max(1, count)) * Math.PI * 2;
      const gx = p.x + Math.cos(angSlot) * 2.25;
      const gz = p.z + Math.sin(angSlot) * 2.25;
      const dx = gx - c.x;
      const dz = gz - c.z;
      const d = Math.hypot(dx, dz);
      const moving = d > 0.3;
      if (moving) {
        const sp = Math.min(8.5, 4.2 + d * 1.4);
        c.x += (dx / d) * sp * dt;
        c.z += (dz / d) * sp * dt;
        c.model.root.rotation.y = Math.atan2(dx, dz);
      }

      c.atkCd -= dt;
      if (c.atkCd <= 0) {
        const target = this.pickTarget(c.x, c.z, c.def.range * 1.05);
        if (target) {
          c.atkCd = c.def.atkCd * (c.star === 3 ? 0.82 : 1.0);
          const ang = Math.atan2(target.x - c.x, target.z - c.z);
          c.model.root.rotation.y = ang;
          const mult = (0.72 + (c.star - 1) * 0.42) * b.atkMult * b.allyMult;
          this.fireUnitAttack(c.def, c.x, c.z, ang, mult, b.critAdd, c.star);
          const clip = c.id === "mage" ? "Spellcast" : c.id === "ranger" ? "Shoot" : c.id === "barbarian" ? "Spin" : c.id === "rogue" ? "Throw" : "Slice";
          c.model.play(clip, { loop: false, fade: 0.06, speed: 1.4, force: true });
          c.animT = 0.25;
        }
      }

      if (c.animT > 0) c.animT -= dt;
      else if (moving && !c.moving) c.model.play("Running_A", { loop: true, fade: 0.1, speed: 1.2 });
      else if (!moving && c.moving) c.model.play("Idle", { loop: true, fade: 0.12 });
      c.moving = moving;

      c.model.root.position.set(c.x, 0, c.z);
      c.model.mixer.update(dt);
    }
  }

  fireUnitAttack(def, x, z, baseAng, dmgMult, critAdd, star = 1) {
    if (def.id === "knight") this.sfx.play("sword");
    else if (def.id === "barbarian") this.sfx.play("axe");
    else if (def.id === "mage") this.sfx.play("magic");
    else if (def.id === "rogue") this.sfx.play("dagger");
    else this.sfx.play("bow");

    const shots = (def.shots ?? 1) + (star >= 3 ? 1 : 0);
    for (let i = 0; i < shots; i++) {
      const spread = shots > 1 ? (i - (shots - 1) / 2) * 0.16 : 0;
      const isCrit = Math.random() < (def.crit + critAdd);
      const dmg = Math.max(1, Math.round(def.dmg * dmgMult * (isCrit ? 1.8 : 1)));
      this.spawnHeroProj(x, z, baseAng + spread, def.projKind, def.projSpeed, dmg, {
        isCrit,
        pierce: def.pierce ?? 1,
        splash: def.splash ?? 0,
        knockback: def.knockback ?? 0,
        chillSec: def.chillSec ?? 0,
        burnSec: def.burnSec ?? 0,
        color: def.color,
        spin: def.projKind === "axe",
      });
    }
  }

  spawnHeroProj(x, z, ang, kind, speed, dmg, opts = {}) {
    const mesh = new THREE.Mesh(
      this.geos[kind] ?? this.geos.arrow,
      new THREE.MeshBasicMaterial({ color: opts.color ?? 0xfde047 })
    );
    mesh.position.set(x, 1.05, z);
    mesh.rotation.y = ang;
    this.scene3d.fxGroup.add(mesh);
    this.projectiles.push({
      mesh,
      x, z,
      vx: Math.sin(ang) * speed,
      vz: Math.cos(ang) * speed,
      dmg,
      isCrit: Boolean(opts.isCrit),
      pierce: opts.pierce ?? 1,
      splash: opts.splash ?? 0,
      knockback: opts.knockback ?? 0,
      chillSec: opts.chillSec ?? 0,
      burnSec: opts.burnSec ?? 0,
      spin: Boolean(opts.spin),
      hitIds: new Set(),
      life: 1.0,
    });
  }

  updateSkills(dt, b) {
    const p = this.player;
    const base = p.def.dmg * p.rankScale * b.atkMult;

    // 1. Orbiting Axes
    const axLv = this.skillLevels.orbit_axes ?? 0;
    if (axLv > 0) {
      const r = axLv >= 3 ? 3.2 : 2.55;
      const spd = axLv >= 3 ? 4.4 : 3.2;
      const dmg = Math.round(base * (0.95 + axLv * 0.25));
      for (let i = 0; i < this.orbitAxes.length; i++) {
        const a = this.orbitAxes[i];
        const ang = this.time * spd + (i / this.orbitAxes.length) * Math.PI * 2;
        const x = p.x + Math.cos(ang) * r;
        const z = p.z + Math.sin(ang) * r;
        a.mesh.position.set(x, 1.1, z);
        a.mesh.rotation.y += dt * 12;
        for (const e of this.enemies) {
          if (e.dead || Math.hypot(e.x - x, e.z - z) > 1.15) continue;
          const prev = a.hitCd.get(e.uid) ?? 0;
          if (this.time - prev > 0.45) {
            a.hitCd.set(e.uid, this.time);
            this.damageEnemy(e, dmg, false, axLv >= 5 ? 1.5 : 0.7);
          }
        }
        if (this.boss && !this.boss.dead && Math.hypot(this.boss.x - x, this.boss.z - z) < 1.9) {
          const prev = a.hitCd.get(this.boss.uid) ?? 0;
          if (this.time - prev > 0.45) { a.hitCd.set(this.boss.uid, this.time); this.damageBoss(dmg, false); }
        }
      }
    }

    // 2. Sky Bolt Lightning
    const boltLv = this.skillLevels.sky_bolt ?? 0;
    if (boltLv > 0) {
      this.skillTimers.sky_bolt -= dt;
      if (this.skillTimers.sky_bolt <= 0) {
        this.skillTimers.sky_bolt = boltLv >= 3 ? 2.15 : 2.8;
        const count = boltLv >= 5 ? 4 : boltLv >= 4 ? 3 : boltLv >= 2 ? 2 : 1;
        const rad = boltLv >= 4 ? 2.4 : 1.75;
        const dmg = Math.round(base * (1.85 + boltLv * 0.45));
        for (let i = 0; i < count; i++) {
          const pool = this.enemies.filter((e) => !e.dead);
          const t = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : this.boss;
          if (t) {
            this.scene3d.spawnBolt3D(t.x, t.z, 0x7dd3fc);
            this.damageRadius(t.x, t.z, rad, dmg, { chillSec: boltLv >= 3 ? 1.2 : 0, color: "#7dd3fc" });
            this.sfx.play("magic");
          }
        }
      }
    }

    // 3. Meteor Rain
    const metLv = this.skillLevels.meteor_rain ?? 0;
    if (metLv > 0) {
      this.skillTimers.meteor_rain -= dt;
      if (this.skillTimers.meteor_rain <= 0) {
        this.skillTimers.meteor_rain = metLv >= 4 ? 2.9 : 3.6;
        const count = metLv >= 5 ? 3 : metLv >= 3 ? 2 : 1;
        const rad = metLv >= 2 ? 3.5 : 2.7;
        const dmg = Math.round(base * (2.2 + metLv * 0.55));
        for (let i = 0; i < count; i++) {
          const pool = this.enemies.filter((e) => !e.dead);
          const t = pool[Math.floor(Math.random() * pool.length)];
          const tx = t ? t.x : p.x + (Math.random() - 0.5) * 6;
          const tz = t ? t.z : p.z + (Math.random() - 0.5) * 6;
          this.spawnMeteor(tx, tz, dmg, rad, i * 0.16);
        }
      }
    }

    // 4. Frost Nova
    const frostLv = this.skillLevels.frost_nova ?? 0;
    if (frostLv > 0) {
      this.skillTimers.frost_nova -= dt;
      if (this.skillTimers.frost_nova <= 0) {
        this.skillTimers.frost_nova = frostLv >= 3 ? 3.25 : 4.2;
        const rad = frostLv >= 5 ? 7.2 : frostLv >= 2 ? 5.6 : 4.5;
        const dmg = Math.round(base * (1.2 + frostLv * 0.45));
        this.scene3d.spawnRing3D(p.x, p.z, rad, 0x22d3ee, 0.45);
        this.damageRadius(p.x, p.z, rad, dmg, { chillSec: frostLv >= 3 ? 3.8 : 2.4, knockback: frostLv >= 4 ? 2.5 : 0.8, color: "#67e8f9" });
        this.sfx.play("magic");
      }
    }

    // 5. Arrow Fan Volley
    const fanLv = this.skillLevels.arrow_fan ?? 0;
    if (fanLv > 0) {
      this.skillTimers.arrow_fan -= dt;
      if (this.skillTimers.arrow_fan <= 0) {
        this.skillTimers.arrow_fan = fanLv >= 3 ? 1.8 : 2.2;
        const count = [0, 3, 5, 5, 7, 9][fanLv] ?? 3;
        const t = this.pickTarget(p.x, p.z, 12.5);
        const centerAng = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.facing;
        const dmg = Math.round(base * (0.9 + fanLv * 0.18));
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 0.2;
          this.spawnHeroProj(p.x, p.z, centerAng + spread, "arrow", 22, dmg, {
            pierce: 2, chillSec: fanLv >= 4 ? 2.0 : 0, isCrit: fanLv >= 5 && i % 2 === 0, color: 0x4ade80,
          });
        }
        this.sfx.play("bow");
      }
    }

    // 6. Holy Aegis Healing & Orbs
    const aeLv = this.skillLevels.holy_aegis ?? 0;
    if (aeLv > 0) {
      this.skillTimers.holy_aegis -= dt;
      if (this.skillTimers.holy_aegis <= 0) {
        this.skillTimers.holy_aegis = 5.0;
        this.healPlayer(Math.round(p.maxHp * (0.06 + aeLv * 0.025)));
        if (aeLv >= 3) this.shield = Math.min(p.maxHp, this.shield + Math.round(p.maxHp * 0.14));
      }
      const dmg = Math.round(base * (0.75 + aeLv * 0.25));
      for (let i = 0; i < this.aegisOrbs.length; i++) {
        const o = this.aegisOrbs[i];
        const ang = -this.time * 2.8 + (i / this.aegisOrbs.length) * Math.PI * 2;
        const x = p.x + Math.cos(ang) * 1.9;
        const z = p.z + Math.sin(ang) * 1.9;
        o.mesh.position.set(x, 1.05, z);
        for (const e of this.enemies) {
          if (e.dead || Math.hypot(e.x - x, e.z - z) > 1.05) continue;
          const prev = o.hitCd.get(e.uid) ?? 0;
          if (this.time - prev > 0.5) { o.hitCd.set(e.uid, this.time); this.damageEnemy(e, dmg, false, 1.1); }
        }
      }
    }
  }

  spawnMeteor(x, z, dmg, rad, delay = 0) {
    const mesh = new THREE.Mesh(this.geos.meteor, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    mesh.position.set(x + 2, 13, z - 2);
    mesh.visible = delay <= 0;
    this.scene3d.fxGroup.add(mesh);
    this.meteors.push({ x, z, dmg, rad, delay, t: 0, dur: 0.48, mesh });
  }

  updateMeteors(dt) {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.delay > 0) { m.delay -= dt; if (m.delay <= 0) m.mesh.visible = true; continue; }
      m.t += dt;
      const p = Math.min(1, m.t / m.dur);
      m.mesh.position.set(m.x + (1 - p) * 2.5, (1 - p) * 13 + 0.4, m.z - (1 - p) * 2.5);
      m.mesh.rotation.x += dt * 7;
      m.mesh.rotation.y += dt * 5;
      if (p >= 1) {
        this.scene3d.fxGroup.remove(m.mesh);
        this.scene3d.spawnRing3D(m.x, m.z, m.rad, 0xf97316, 0.42);
        this.scene3d.spawnBurst3D(m.x, 0.6, m.z, 0xfde047, 16);
        this.scene3d.addShake(0.18);
        this.sfx.play("kegBoom");
        this.damageRadius(m.x, m.z, m.rad, m.dmg, { knockback: 1.4, burnSec: 2.0, color: "#fb923c" });
        this.meteors.splice(i, 1);
      }
    }
  }

  updateSpawning(dt) {
    if (!this.endless && this.elapsed >= STAGE_BOSS_TIME && !this.bossSpawned) {
      this.spawnBoss();
    } else if (this.endless && this.elapsed >= this.nextEndlessBossAt) {
      this.nextEndlessBossAt += 90;
      this.spawnBoss();
    }

    this.barrelTimer -= dt;
    if (this.barrelTimer <= 0 && this.barrels.length < 3) {
      this.barrelTimer = 11.5;
      const a = Math.random() * Math.PI * 2;
      const r = 4.5 + Math.random() * 8.5;
      this.spawnBarrel(Math.cos(a) * r, Math.sin(a) * r);
    }

    this.chestTimer -= dt;
    if (this.chestTimer <= 0 && this.chests.length < 1) {
      this.chestTimer = 36;
      this.spawnChest();
    }

    this.spawnTimer -= dt;
    const cap = this.boss && !this.boss.dead ? 16 : 36;
    if (this.spawnTimer <= 0 && this.enemies.length < cap) {
      const ramp = 1 + this.elapsed / 95;
      this.spawnTimer = Math.max(0.75, 2.0 - this.elapsed * 0.008);
      const count = Math.min(5, 2 + Math.floor(this.elapsed / 42));
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 11.5 + Math.random() * 3.8;
        const ex = Math.max(-PLAY_RADIUS + 0.5, Math.min(PLAY_RADIUS - 0.5, this.player.x + Math.cos(ang) * r));
        const ez = Math.max(-PLAY_RADIUS + 0.5, Math.min(PLAY_RADIUS - 0.5, this.player.z + Math.sin(ang) * r));
        const type = this.stage.pool[Math.floor(Math.random() * this.stage.pool.length)];
        this.spawnEnemy(type, ex, ez, this.stage.hpScale * ramp);
      }
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        e.deathLeft -= dt;
        e.model.mixer.update(dt);
        if (e.deathLeft <= 0) {
          this.scene3d.actorGroup.remove(e.model.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.chill > 0) e.chill -= dt;
      if (e.burn > 0) {
        e.burn -= dt;
        if (Math.random() < dt * 2.5) this.damageEnemy(e, 7, false, 0, true);
      }
      if (e.dead) continue;

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const slow = e.chill > 0 ? 0.52 : 1.0;

      if (!e.def.ranged || dist > (e.def.stopDist ?? 8.5)) {
        const step = e.speed * slow * dt;
        e.x += (dx / dist) * step;
        e.z += (dz / dist) * step;
      } else {
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = 2.8;
          e.model.play(e.def.atkAnim, { loop: false, fade: 0.08, force: true });
          this.spawnEnemyBolt(e.x, e.z, Math.atan2(dx, dz), e.dmg, 0xc084fc);
        }
      }

      // Soft separation
      const eR = Math.hypot(e.x, e.z);
      if (eR > PLAY_RADIUS) { e.x = (e.x / eR) * PLAY_RADIUS; e.z = (e.z / eR) * PLAY_RADIUS; }

      if (dist < 1.15) {
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          e.atkCd = 1.0;
          this.damagePlayer(e.dmg);
          e.model.play(e.def.atkAnim, { loop: false, fade: 0.06, force: true });
        }
      }

      e.model.root.position.set(e.x, 0, e.z);
      e.model.root.rotation.y = Math.atan2(dx, dz);
      e.model.mixer.update(dt);
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    if (!b) return;
    if (b.dead) {
      b.deathLeft -= dt;
      b.model.mixer.update(dt);
      if (b.deathLeft <= 0) {
        this.scene3d.actorGroup.remove(b.model.root);
        this.boss = null;
        if (!this.endless) this.finishRun(true);
      }
      return;
    }

    const p = this.player;
    const dx = p.x - b.x;
    const dz = p.z - b.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    if (b.chill > 0) b.chill -= dt;
    if (b.burn > 0) { b.burn -= dt; if (Math.random() < dt * 2.5) this.damageBoss(10, false); }
    if (b.dead) return;

    // Red-ring ground slam telegraph (dodgeable!)
    if (this.bossTelegraph) {
      const tg = this.bossTelegraph;
      tg.t += dt;
      const frac = Math.min(1, tg.t / tg.maxT);
      tg.meshFill.scale.setScalar(Math.max(0.05, frac));
      if (frac >= 1) {
        this.scene3d.fxGroup.remove(tg.meshOuter);
        this.scene3d.fxGroup.remove(tg.meshFill);
        this.scene3d.spawnRing3D(tg.x, tg.z, tg.r * 1.15, 0xef4444, 0.42);
        this.scene3d.spawnBurst3D(tg.x, 0.5, tg.z, 0xf97316, 20);
        this.scene3d.addShake(0.32);
        this.sfx.play("kegBoom");
        if (Math.hypot(p.x - tg.x, p.z - tg.z) <= tg.r) this.damagePlayer(tg.dmg);
        // Radial bone bolts
        for (let i = 0; i < 6; i++) {
          this.spawnEnemyBolt(tg.x, tg.z, (i / 6) * Math.PI * 2, Math.round(b.dmg * 0.65), 0xf87171);
        }
        this.bossTelegraph = null;
        b.chargeTimer = b.def.chargeCd;
      }
      b.model.mixer.update(dt);
      return;
    }

    const slow = b.chill > 0 ? 0.65 : 1.0;
    if (dist > 2.2) {
      b.x += (dx / dist) * b.speed * slow * dt;
      b.z += (dz / dist) * b.speed * slow * dt;
    } else {
      b.atkCd -= dt;
      if (b.atkCd <= 0) {
        b.atkCd = 1.25;
        this.damagePlayer(b.dmg);
        b.model.play(b.def.atkAnim, { loop: false, fade: 0.08, force: true });
      }
    }

    b.chargeTimer -= dt;
    if (b.chargeTimer <= 0) {
      // Spawn unmistakable RED telegraph slam ring!
      const r = b.def.slamRadius;
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.22, r, 36),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
      );
      outer.rotation.x = -Math.PI / 2;
      outer.position.set(p.x, 0.07, p.z);
      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(r, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(p.x, 0.06, p.z);
      fill.scale.setScalar(0.05);
      this.scene3d.fxGroup.add(outer, fill);
      this.bossTelegraph = { x: p.x, z: p.z, r, t: 0, maxT: 1.45, dmg: b.dmg, meshOuter: outer, meshFill: fill };
      b.model.play(b.def.atkAnim, { loop: false, fade: 0.1, force: true });
    }

    b.model.root.position.set(b.x, 0, b.z);
    b.model.root.rotation.y = Math.atan2(dx, dz);
    b.model.mixer.update(dt);
  }

  spawnEnemyBolt(x, z, ang, dmg, color) {
    const mesh = new THREE.Mesh(this.geos.bolt, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, 1.0, z);
    this.scene3d.fxGroup.add(mesh);
    this.enemyBolts.push({ x, z, vx: Math.sin(ang) * 7.5, vz: Math.cos(ang) * 7.5, dmg, life: 2.8, mesh });
  }

  updateEnemyBolts(dt) {
    const p = this.player;
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const s = this.enemyBolts[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, 1.0, s.z);
      if (Math.hypot(s.x - p.x, s.z - p.z) < 0.85) {
        this.damagePlayer(s.dmg);
        this.scene3d.fxGroup.remove(s.mesh);
        this.enemyBolts.splice(i, 1);
      } else if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_RADIUS + 2) {
        this.scene3d.fxGroup.remove(s.mesh);
        this.enemyBolts.splice(i, 1);
      }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, 1.05, pr.z);
      if (pr.spin) pr.mesh.rotation.y += dt * 14;

      let remove = pr.life <= 0 || Math.hypot(pr.x, pr.z) > ARENA_RADIUS + 1.5;

      // Hit explosive barrels
      if (!remove) {
        for (const br of this.barrels) {
          if (br.dead || pr.hitIds.has(br.uid)) continue;
          if (Math.hypot(pr.x - br.x, pr.z - br.z) < 0.95) {
            pr.hitIds.add(br.uid);
            br.hp -= pr.dmg;
            if (br.hp <= 0 && br.fuse <= 0) br.fuse = 0.28;
            this.scene3d.spawnBurst3D(br.x, 0.9, br.z, 0xf97316, 4);
            if (--pr.pierce <= 0) remove = true;
            break;
          }
        }
      }

      // Hit golden chests
      if (!remove) {
        for (const ch of this.chests) {
          if (ch.dead || pr.hitIds.has(ch.uid)) continue;
          if (Math.hypot(pr.x - ch.x, pr.z - ch.z) < 1.1) {
            pr.hitIds.add(ch.uid);
            ch.hp -= pr.dmg;
            this.spawnFloat(ch.x, 1.5, ch.z, `${pr.dmg}`, "#fde047", 11);
            if (ch.hp <= 0) this.breakChest(ch);
            if (--pr.pierce <= 0) remove = true;
            break;
          }
        }
      }

      // Hit boss
      if (!remove && this.boss && !this.boss.dead && !pr.hitIds.has(this.boss.uid)) {
        if (Math.hypot(pr.x - this.boss.x, pr.z - this.boss.z) < 1.55) {
          pr.hitIds.add(this.boss.uid);
          if (pr.splash > 0) this.damageRadius(pr.x, pr.z, pr.splash, pr.dmg, { chillSec: pr.chillSec, burnSec: pr.burnSec });
          else this.damageBoss(pr.dmg, pr.isCrit);
          if (--pr.pierce <= 0) remove = true;
        }
      }

      // Hit enemies
      if (!remove) {
        for (const e of this.enemies) {
          if (e.dead || pr.hitIds.has(e.uid)) continue;
          if (Math.hypot(pr.x - e.x, pr.z - e.z) < 0.92) {
            pr.hitIds.add(e.uid);
            if (pr.splash > 0) {
              this.scene3d.spawnRing3D(pr.x, pr.z, pr.splash * 0.85, 0xf97316, 0.25);
              this.damageRadius(pr.x, pr.z, pr.splash, pr.dmg, { chillSec: pr.chillSec, burnSec: pr.burnSec, knockback: pr.knockback });
            } else {
              this.damageEnemy(e, pr.dmg, pr.isCrit, pr.knockback);
              if (pr.chillSec > 0) e.chill = Math.max(e.chill, pr.chillSec);
              if (pr.burnSec > 0) e.burn = Math.max(e.burn, pr.burnSec);
            }
            if (--pr.pierce <= 0) { remove = true; break; }
          }
        }
      }

      if (remove) {
        this.scene3d.fxGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateBarrels(dt) {
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const br = this.barrels[i];
      if (br.dead) { this.barrels.splice(i, 1); continue; }
      if (br.fuse <= 0 && Math.hypot(this.player.x - br.x, this.player.z - br.z) < 1.35) {
        br.fuse = 0.42;
      }
      if (br.fuse > 0) {
        br.fuse -= dt;
        const pulse = 1 + Math.sin(this.time * 40) * 0.14;
        br.mesh.scale.setScalar(0.84 * pulse);
        if (br.fuse <= 0) {
          br.dead = true;
          this.scene3d.actorGroup.remove(br.mesh);
          this.scene3d.spawnRing3D(br.x, br.z, 4.6, 0xf97316, 0.44);
          this.scene3d.spawnBurst3D(br.x, 0.8, br.z, 0xfde047, 20);
          this.scene3d.addShake(0.26);
          this.sfx.play("kegBoom");
          this.damageRadius(br.x, br.z, 4.6, 125, { knockback: 3.4, color: "#fb923c" });
          this.barrels.splice(i, 1);
        }
      }
    }
  }

  updateChests() {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const ch = this.chests[i];
      if (ch.dead) { this.chests.splice(i, 1); continue; }
      ch.mesh.rotation.y += 0.015;
      if (Math.hypot(this.player.x - ch.x, this.player.z - ch.z) < 1.45) {
        ch.hp -= 100;
        if (ch.hp <= 0) this.breakChest(ch);
      }
    }
  }

  breakChest(ch) {
    if (ch.dead) return;
    ch.dead = true;
    this.scene3d.actorGroup.remove(ch.mesh);
    this.sfx.play("chestBreak");
    this.scene3d.spawnBurst3D(ch.x, 0.9, ch.z, 0xfde047, 22);
    this.scene3d.spawnRing3D(ch.x, ch.z, 3.0, 0xfde047, 0.42);
    this.healPlayer(Math.round(this.player.maxHp * 0.35));
    this.goldEarned += 45;
    this.openUpgradeModal();
  }

  updateGems(dt, b) {
    const p = this.player;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.mesh.rotation.y += dt * 3.5;
      const dx = p.x - g.x;
      const dz = p.z - g.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < b.magnetR) g.magnet = true;
      if (g.magnet) {
        const sp = 14.0;
        g.x += (dx / d) * sp * dt;
        g.z += (dz / d) * sp * dt;
      }
      g.mesh.position.set(g.x, 0.4 + Math.sin(this.time * 5 + i) * 0.1, g.z);
      if (d < 0.95) {
        this.scene3d.fxGroup.remove(g.mesh);
        if (g.isCoin) {
          this.goldEarned += g.val;
        } else {
          this.exp += g.val;
          if (this.exp >= this.expNext) {
            this.exp -= this.expNext;
            this.level++;
            this.expNext = Math.round(34 + this.level * 22);
            if (this.modalPause > 0) this.pendingChoices++;
            else this.openUpgradeModal();
          }
        }
        this.sfx.play("gem");
        this.gems.splice(i, 1);
      }
    }
  }

  // ---------- Damage & Helpers ----------
  pickTarget(x, z, maxRange) {
    let best = null;
    let bestD = maxRange;
    if (this.boss && !this.boss.dead) {
      const d = Math.hypot(this.boss.x - x, this.boss.z - z);
      if (d < bestD) { best = this.boss; bestD = d; }
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) { best = e; bestD = d; }
    }
    if (!best) {
      for (const ch of this.chests) {
        if (ch.dead) continue;
        const d = Math.hypot(ch.x - x, ch.z - z);
        if (d < bestD) { best = ch; bestD = d; }
      }
    }
    return best;
  }

  damageRadius(cx, cz, rad, dmg, opts = {}) {
    for (const e of this.enemies) {
      if (e.dead || Math.hypot(e.x - cx, e.z - cz) > rad) continue;
      if (opts.chillSec > 0) e.chill = Math.max(e.chill, opts.chillSec);
      if (opts.burnSec > 0) e.burn = Math.max(e.burn, opts.burnSec);
      this.damageEnemy(e, dmg, false, opts.knockback ?? 0, Boolean(opts.silent));
    }
    if (this.boss && !this.boss.dead && Math.hypot(this.boss.x - cx, this.boss.z - cz) <= rad + 1.0) {
      if (opts.chillSec > 0) this.boss.chill = Math.max(this.boss.chill, opts.chillSec * 0.6);
      if (opts.burnSec > 0) this.boss.burn = Math.max(this.boss.burn, opts.burnSec);
      this.damageBoss(dmg, false);
    }
  }

  damageEnemy(e, dmg, isCrit, knockback = 0, silent = false) {
    if (e.dead) return;
    e.hp -= dmg;
    if (knockback > 0) {
      const dx = e.x - this.player.x;
      const dz = e.z - this.player.z;
      const d = Math.hypot(dx, dz) || 1;
      e.x += (dx / d) * knockback * 0.35;
      e.z += (dz / d) * knockback * 0.35;
    }
    if (!silent) {
      this.spawnFloat(e.x, 1.85, e.z, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? "#fde047" : "#ffffff", isCrit ? 15 : 11);
    }
    if (e.hp <= 0) {
      e.dead = true;
      e.deathLeft = 0.72;
      e.model.play("Death_A", { loop: false, fade: 0.08, force: true });
      this.kills++;
      this.ultCharge = Math.min(100, this.ultCharge + 6.5);
      this.spawnGem(e.x, e.z, e.exp, false);
      if (Math.random() < 0.45) this.spawnGem(e.x + 0.35, e.z - 0.25, e.gold, true);
      this.scene3d.spawnBurst3D(e.x, 0.8, e.z, 0xf1f5f9, 5);
    }
  }

  damageBoss(dmg, isCrit) {
    const b = this.boss;
    if (!b || b.dead) return;
    b.hp -= dmg;
    this.spawnFloat(b.x, 3.2, b.z, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? "#fde047" : "#fca5a5", isCrit ? 16 : 12);
    if (b.hp <= 0) {
      b.dead = true;
      b.deathLeft = 1.6;
      b.model.play("Death_A", { loop: false, fade: 0.1, force: true });
      this.goldEarned += b.def.gold;
      this.kills++;
      this.scene3d.spawnBurst3D(b.x, 1.8, b.z, 0xfde047, 30);
      this.scene3d.spawnRing3D(b.x, b.z, 7.5, 0xfde047, 0.7);
      this.scene3d.addShake(0.4);
      this.sfx.play("victory");
      if (this.bossTelegraph) {
        this.scene3d.fxGroup.remove(this.bossTelegraph.meshOuter);
        this.scene3d.fxGroup.remove(this.bossTelegraph.meshFill);
        this.bossTelegraph = null;
      }
      this.player.model.play("Cheer", { loop: true, fade: 0.12 });
      for (const c of this.companions) c.model.play("Cheer", { loop: true, fade: 0.12 });
      this.scene3d.setMode("victory");
    }
  }

  spawnGem(x, z, val, isCoin) {
    if (this.gems.length >= 48) {
      if (isCoin) this.goldEarned += val;
      else this.exp += val;
      return;
    }
    const mesh = new THREE.Mesh(
      isCoin ? this.geos.coin : this.geos.gem,
      new THREE.MeshBasicMaterial({ color: isCoin ? 0xfacc15 : 0x22d3ee })
    );
    mesh.position.set(x, 0.42, z);
    this.scene3d.fxGroup.add(mesh);
    this.gems.push({ x, z, val, isCoin, magnet: false, mesh });
  }

  healPlayer(amt) {
    if (!this.player || amt <= 0) return;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amt);
    this.spawnFloat(this.player.x, 2.3, this.player.z, `+${amt}`, "#4ade80", 13);
  }

  damagePlayer(raw) {
    if (!this.player || this.hitInvuln > 0 || this.phase !== "battle") return;
    this.hitInvuln = 0.55;
    let dmg = Math.max(1, Math.round(raw));
    if (this.shield > 0) {
      const ab = Math.min(this.shield, dmg);
      this.shield -= ab;
      dmg -= ab;
    }
    if (dmg > 0) {
      this.player.hp = Math.max(0, this.player.hp - dmg);
      this.sfx.play("hurt");
      this.scene3d.addShake(0.2);
      this.spawnFloat(this.player.x, 2.2, this.player.z, `-${dmg}`, "#fb7185", 13);
    }
    if (this.player.hp <= 0) this.finishRun(false);
  }

  spawnFloat(x, y, z, text, color = "#fff", size = 12) {
    if (this.floatTexts.length >= 30) this.floatTexts.shift();
    this.floatTexts.push({ pos: new THREE.Vector3(x, y, z), text, color, size, life: 0.72, maxLife: 0.72 });
  }

  updateFloatTexts(dt) {
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.pos.y += 1.65 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  finishRun(victory) {
    if (this.phase === "ended") return;
    this.phase = "ended";
    const goldGain = Math.round(this.goldEarned + this.kills * 2 + (victory ? 110 : 0));
    const crestGain = Math.round((victory ? 30 + this.stage.id * 12 : Math.floor(this.elapsed / 12)));
    this.save.gold += goldGain;
    this.save.crests += crestGain;
    if (victory && this.stage.id >= (this.save.unlockedStage ?? 0)) {
      this.save.unlockedStage = Math.min(STAGES.length - 1, this.stage.id + 1);
    }
    const rKey = `${this.stage.id}_${this.endless ? "e" : "s"}`;
    const prev = this.save.records[rKey] ?? { clears: 0, bestKills: 0, bestTime: 0 };
    this.save.records[rKey] = {
      clears: prev.clears + (victory ? 1 : 0),
      bestKills: Math.max(prev.bestKills, this.kills),
      bestTime: Math.max(prev.bestTime, Math.floor(this.elapsed)),
    };
    writeSave(this.save);
    this.sfx.play(victory ? "victory" : "defeat");

    this.cb.onSettle?.({
      victory,
      stage: this.stage,
      endless: this.endless,
      timeSec: Math.floor(this.elapsed),
      kills: this.kills,
      level: this.level,
      goldGain,
      crestGain,
      squadSize: 1 + this.companions.length,
    });
  }

  emitHud() {
    if (!this.player) return;
    const remSec = this.endless ? Math.floor(this.elapsed) : Math.max(0, Math.ceil(STAGE_BOSS_TIME - this.elapsed));
    this.cb.onHud?.({
      hp: Math.ceil(this.player.hp),
      maxHp: Math.ceil(this.player.maxHp),
      shield: Math.ceil(this.shield),
      level: this.level,
      expPct: Math.min(100, Math.round((this.exp / Math.max(1, this.expNext)) * 100)),
      kills: this.kills,
      timeSec: remSec,
      endless: this.endless,
      dashCd: this.dashCd,
      dashMax: 3.2,
      ultCharge: Math.floor(this.ultCharge),
      ultName: this.player.def.ultName,
      companions: this.companions.map((c) => ({ id: c.id, star: c.star, portrait: this.bank.getPortraitUrl(c.id), accent: c.def.accent })),
      boss: this.boss && !this.boss.dead ? {
        name: this.boss.def.name,
        hp: Math.ceil(this.boss.hp),
        maxHp: Math.ceil(this.boss.maxHp),
        portrait: this.bank.getPortraitUrl(this.boss.def.model),
      } : null,
    });
  }

  // ---------- 2D Projected Screen Overlay (Clean, Minimal!) ----------
  drawOverlay() {
    const ctx = this.ovCtx;
    ctx.setTransform(this.ovDpr, 0, 0, this.ovDpr, 0, 0);
    ctx.clearRect(0, 0, this.ovW, this.ovH);
    if (this.phase !== "battle" || !this.player) return;

    // 1. Player compact green HP bar directly beneath feet
    const pp = this.scene3d.projectToScreen(new THREE.Vector3(this.player.x, 0.1, this.player.z + 0.95));
    if (pp.visible) {
      const w = 44;
      const pct = Math.max(0, this.player.hp / this.player.maxHp);
      ctx.fillStyle = "rgba(15,23,42,0.86)";
      ctx.beginPath(); ctx.roundRect(pp.x - w / 2 - 2, pp.y - 2, w + 4, 9, 4); ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath(); ctx.roundRect(pp.x - w / 2, pp.y, w * pct, 5, 3); ctx.fill();
      if (this.shield > 0) {
        const sp = Math.min(1, this.shield / this.player.maxHp);
        ctx.fillStyle = "#fde047";
        ctx.fillRect(pp.x - w / 2, pp.y, w * sp, 2.5);
      }
    }

    // 2. Damaged enemies tiny red HP bars
    for (const e of this.enemies) {
      if (e.dead || e.hp >= e.maxHp) continue;
      const ep = this.scene3d.projectToScreen(new THREE.Vector3(e.x, 1.9, e.z));
      if (!ep.visible) continue;
      const w = 28;
      ctx.fillStyle = "rgba(15,23,42,0.8)";
      ctx.fillRect(ep.x - w / 2, ep.y, w, 4);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(ep.x - w / 2, ep.y, w * Math.max(0, e.hp / e.maxHp), 4);
    }

    // 3. Chests tag + off-screen directional pointer
    for (const ch of this.chests) {
      const cp = this.scene3d.projectToScreen(new THREE.Vector3(ch.x, 1.45, ch.z));
      if (cp.visible && cp.x > 24 && cp.x < this.ovW - 24 && cp.y > 70 && cp.y < this.ovH - 120) {
        ctx.fillStyle = "rgba(19,32,59,0.88)";
        ctx.beginPath(); ctx.roundRect(cp.x - 22, cp.y - 12, 44, 15, 7); ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.font = "900 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("宝箱", cp.x, cp.y - 1);
      } else {
        this.drawEdgePointer(ctx, ch.x - this.player.x, ch.z - this.player.z, "#fde047");
      }
    }

    // 4. Off-screen Boss pointer
    if (this.boss && !this.boss.dead) {
      const bp = this.scene3d.projectToScreen(new THREE.Vector3(this.boss.x, 1.8, this.boss.z));
      if (!bp.visible || bp.x < 16 || bp.x > this.ovW - 16 || bp.y < 60 || bp.y > this.ovH - 100) {
        this.drawEdgePointer(ctx, this.boss.x - this.player.x, this.boss.z - this.player.z, "#ef4444");
      }
    }

    // 5. Bold outlined floating damage numbers
    ctx.textAlign = "center";
    for (const f of this.floatTexts) {
      const fp = this.scene3d.projectToScreen(f.pos);
      if (!fp.visible) continue;
      ctx.globalAlpha = Math.min(1, f.life / 0.25);
      ctx.font = `900 ${f.size}px sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(f.text, fp.x, fp.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fp.x, fp.y);
    }
    ctx.globalAlpha = 1;

    // 6. Floating translucent one-thumb joystick (visible ONLY while pressing/dragging!)
    if (this.joyActive) {
      ctx.strokeStyle = "rgba(255,255,255,0.68)";
      ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(19,32,59,0.28)";
      ctx.beginPath();
      ctx.arc(this.joyOrigin.x, this.joyOrigin.y, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(250,204,21,0.92)";
      ctx.strokeStyle = "#13203b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.joyKnob.x, this.joyKnob.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  drawEdgePointer(ctx, dx, dz, color) {
    const ang = Math.atan2(dz, dx);
    const r = Math.min(this.ovW, this.ovH) * 0.36;
    const cx = this.ovW * 0.5 + Math.cos(ang) * r;
    const cy = this.ovH * 0.48 + Math.sin(ang) * r;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
