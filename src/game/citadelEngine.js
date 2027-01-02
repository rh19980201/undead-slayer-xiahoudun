// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Core 3D Tactical Merge, Trap & Spell Engine
import * as THREE from "three";
import {
  HERO_CLASSES,
  HERO_CLASS_MAP,
  BRIDGE_TRAPS,
  SPELL_MAP,
  BLESSINGS,
  computeBonds,
} from "../data/roster.js";
import { CHAPTERS, ENEMY_TYPES, CHAPTER_BOSSES, LANES_X, buildChapterWave } from "../data/chapters.js";
import { writeSave } from "../data/progression.js";
import { SoundEngine } from "../audio/sfx.js";
import { CitadelScene, WALL_Z, GATE_HIT_Z, SPAWN_Z, BATTLEMENT_SLOTS, TRAP_ROW_Z, KEG_ROW_Z } from "../three/citadelScene.js";

const SPEEDS = [1, 1.5, 2];

export class CitadelEngine {
  constructor(glCanvas, overlayCanvas, modelBank, save, callbacks = {}) {
    this.glCanvas = glCanvas;
    this.ovCanvas = overlayCanvas;
    this.ovCtx = overlayCanvas.getContext("2d");
    this.bank = modelBank;
    this.save = save;
    this.cb = callbacks;

    this.sfx = new SoundEngine();
    this.sfx.setMuted(save.muted);
    this.scene3d = new CitadelScene(glCanvas, modelBank);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.phase = "lobby"; // "lobby" | "battle" | "ended"
    this.userPaused = false;
    this.modalPause = 0;
    this.rafId = null;
    this.lastNow = 0;
    this.time = 0;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.fps = 60;

    // Lobby orbit drag
    this.orbitDragging = false;
    this.orbitStartX = 0;
    this.orbitStartAngle = 0;

    // Active run state
    this.chapter = CHAPTERS[save.selectedChapter ?? 0] ?? CHAPTERS[0];
    this.endless = false;
    this.slots = [null, null, null, null, null];
    this.enemies = [];
    this.boss = null;
    this.chests = [];
    this.kegs = [];
    this.spikeTraps = [null, null, null]; // 3 bridge lanes
    this.projectiles = [];
    this.enemyBolts = [];
    this.floatTexts = [];
    this.uid = 1;

    // Drag & Spell targeting state
    this.dragHeroSlot = -1;
    this.dragMoved = false;
    this.dragStartPt = { x: 0, y: 0 };
    this.pendingSpell = null;
    this.focusTarget = null;

    // Shared projectile geometries (zero per-frame geometry allocation!)
    this.geos = {
      arrow: new THREE.ConeGeometry(0.11, 0.72, 6),
      fireball: new THREE.SphereGeometry(0.28, 10, 10),
      wave: new THREE.TorusGeometry(0.68, 0.11, 6, 16, Math.PI),
      axe: new THREE.CylinderGeometry(0.32, 0.32, 0.08, 8),
      dagger: new THREE.ConeGeometry(0.09, 0.45, 5),
      bolt: new THREE.SphereGeometry(0.2, 8, 8),
      meteor: new THREE.DodecahedronGeometry(0.62, 0),
    };
    this.geos.arrow.rotateX(Math.PI / 2);
    this.geos.dagger.rotateX(Math.PI / 2);
    this.geos.wave.rotateX(Math.PI / 2);

    this.resetBattleEntities();
    this.bindPointer();
    this.resize();
  }

  get paused() {
    return this.userPaused || this.modalPause > 0;
  }

  get speed() {
    return SPEEDS[this.save.speedIdx ?? 0] ?? 1;
  }

  syncSave(s) {
    this.save = s;
    this.sfx.setMuted(s.muted);
    this.chapter = CHAPTERS[s.selectedChapter ?? 0] ?? CHAPTERS[0];
    this.scene3d.buildEnvironment(this.chapter.id);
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
    const tick = (now) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.fpsFrames++;
      this.fpsTimer += rawDt;
      if (this.fpsTimer >= 0.45) {
        this.fps = Math.min(60, Math.round(this.fpsFrames / this.fpsTimer));
        this.fpsFrames = 0;
        this.fpsTimer = 0;
      }

      this.time += rawDt;
      if (this.phase === "battle" && !this.paused) {
        let rem = rawDt * this.speed;
        while (rem > 0.0001) {
          const step = Math.min(0.033, rem);
          this.updateBattle(step);
          rem -= step;
        }
      }

      this.scene3d.update(rawDt, this.time);
      this.scene3d.render();
      this.drawOverlay();
      if (this.phase === "battle") this.emitHud();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  setSceneMode(mode, focusHeroId = null) {
    this.scene3d.setMode(mode, focusHeroId);
  }

  clearActorGroup() {
    const g = this.scene3d.actorGroup;
    while (g.children.length > 0) g.remove(g.children[0]);
    for (const h of this.slots) h?.model?.mixer?.stopAllAction();
    for (const e of this.enemies) e?.model?.mixer?.stopAllAction();
    this.boss?.model?.mixer?.stopAllAction();
  }

  resetBattleEntities() {
    this.clearActorGroup();
    this.slots = [null, null, null, null, null];
    this.enemies = [];
    this.boss = null;
    this.chests = [];
    this.kegs = [];
    this.spikeTraps = [null, null, null];
    this.projectiles = [];
    this.enemyBolts = [];
    this.floatTexts = [];
    this.focusTarget = null;
    this.dragHeroSlot = -1;
    this.pendingSpell = null;
    this.scene3d.spellRing.visible = false;
    this.scene3d.focusRing.visible = false;

    const cGate = (this.save.citadel?.gate_hp ?? 0) * 20;
    const cSoul = (this.save.citadel?.init_soul ?? 0) * 15;

    this.gateMaxHp = 120 + cGate;
    this.gateHp = this.gateMaxHp;
    this.gateShield = 0;
    this.souls = 85 + cSoul;
    this.mana = 45;
    this.runCrests = 0;
    this.kills = 0;
    this.bossKills = 0;
    this.merges = 0;
    this.aegisBuffLeft = 0;
    this.banner = { text: "", timer: 0 };

    this.bless = {
      dmgMult: 0,
      fireRate: 0,
      crit: 0,
      critDmg: 0,
      extraShotChance: 0,
      chillChance: 0,
      kegMult: (this.save.citadel?.trap_dmg ?? 0) * 0.12,
      kegRadius: 0,
      trapMult: (this.save.citadel?.trap_dmg ?? 0) * 0.12,
      splashMult: 0,
      mageMult: 0,
      soulMult: 0,
      manaRegen: (this.save.citadel?.mana_rate ?? 0) * 0.1,
      bossMult: 0,
      chestMult: 0,
      ignoreArmor: false,
    };
    this.collectedBlessings = [];
    this.bonds = [];
    this.waveNum = 1;
    this.waveRemaining = 0;
    this.wavePlan = null;
    this.waveTimer = 0;
    this.spawnIdx = 0;
    this.chestIdx = 0;
    this.betweenLeft = 0;
  }

  startBattle(chapterId, endless = false) {
    this.sfx.unlock();
    this.chapter = CHAPTERS[chapterId] ?? CHAPTERS[0];
    this.endless = Boolean(endless);
    this.save.selectedChapter = this.chapter.id;
    writeSave(this.save);

    this.scene3d.buildEnvironment(this.chapter.id);
    this.resetBattleEntities();

    // Start with 2 real 3D heroes on the stone battlements!
    this.placeHeroInSlot(1, "knight", 1);
    this.placeHeroInSlot(3, "ranger", 1);
    // Pre-place 1 friendly explosive barrel on center lane so players immediately discover the mechanic!
    this.spawnKegAt(0, KEG_ROW_Z);
    this.refreshBonds();

    this.phase = "battle";
    this.userPaused = false;
    this.modalPause = 0;
    this.scene3d.setMode("battle");
    this.startWave(1);
    this.cb.onToast?.(`${this.chapter.code} ${this.chapter.name}`, this.endless ? "无尽试炼开启" : "拖动同名同星英雄可合体升星！");
  }

  returnToCamp() {
    this.phase = "lobby";
    this.userPaused = false;
    this.modalPause = 0;
    this.pendingSpell = null;
    this.scene3d.setMode("camp");
    this.cb.onReturnCamp?.();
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

  cycleSpeed() {
    this.save.speedIdx = ((this.save.speedIdx ?? 0) + 1) % SPEEDS.length;
    writeSave(this.save);
    this.sfx.play("uiClick");
    this.emitHud(true);
  }

  showBanner(text, dur = 2.5) {
    this.banner = { text, timer: dur };
  }

  // ---------- 3D Hero Placement, Swap & 2-in-1 Star Merging ----------
  placeHeroInSlot(slotIdx, heroId, star = 1) {
    const def = HERO_CLASS_MAP[heroId] ?? HERO_CLASSES[0];
    const model = this.bank.cloneRiggedModel(def.model);
    if (!model) return null;
    const scale = star === 3 ? 1.32 : star === 2 ? 1.16 : 1.0;
    model.root.scale.setScalar(scale);
    model.root.position.set(BATTLEMENT_SLOTS[slotIdx], 1.1, WALL_Z);
    model.root.rotation.y = Math.PI; // Face -Z down bridge toward incoming skeletons!
    model.play("Idle", { loop: true, fade: 0 });
    this.scene3d.actorGroup.add(model.root);

    const obj = {
      uid: this.uid++,
      id: def.id,
      slot: slotIdx,
      star,
      model,
      cd: 0.25 + Math.random() * 0.2,
    };
    this.slots[slotIdx] = obj;
    return obj;
  }

  findMergePair() {
    for (let i = 0; i < 5; i++) {
      const a = this.slots[i];
      if (!a || a.star >= 3) continue;
      for (let j = i + 1; j < 5; j++) {
        const b = this.slots[j];
        if (b && b.id === a.id && b.star === a.star) return [i, j];
      }
    }
    return null;
  }

  mergeSlots(srcIdx, dstIdx) {
    const src = this.slots[srcIdx];
    const dst = this.slots[dstIdx];
    if (!src || !dst || src.id !== dst.id || src.star !== dst.star || dst.star >= 3) return false;
    const newStar = dst.star + 1;
    const id = dst.id;
    this.scene3d.actorGroup.remove(src.model.root);
    this.scene3d.actorGroup.remove(dst.model.root);
    src.model.mixer.stopAllAction();
    dst.model.mixer.stopAllAction();
    this.slots[srcIdx] = null;
    this.slots[dstIdx] = null;

    const champ = this.placeHeroInSlot(dstIdx, id, newStar);
    if (champ) {
      champ.model.play("Cheer", { loop: false, fade: 0.1 });
      this.scene3d.spawnBurst3D(BATTLEMENT_SLOTS[dstIdx], 2.0, WALL_Z, 0xf2c15a, 18);
      this.scene3d.addShake(0.18);
      this.sfx.play("merge");
      this.merges++;
      this.save.stats.merges++;
      const def = HERO_CLASS_MAP[id];
      this.showBanner(`升星成功！${"★".repeat(newStar)} ${def.name}`, 2.4);
      this.spawnFloat(BATTLEMENT_SLOTS[dstIdx], 2.8, WALL_Z, `★${newStar} ${def.name}`, "#ffd25a", 13);
    }
    this.refreshBonds();
    return true;
  }

  quickMerge() {
    const pair = this.findMergePair();
    if (!pair) return false;
    return this.mergeSlots(pair[1], pair[0]);
  }

  swapSlots(a, b) {
    if (a === b) return;
    const ha = this.slots[a];
    const hb = this.slots[b];
    this.slots[a] = hb;
    this.slots[b] = ha;
    if (ha) {
      ha.slot = b;
      ha.model.root.position.set(BATTLEMENT_SLOTS[b], 1.1, WALL_Z);
    }
    if (hb) {
      hb.slot = a;
      hb.model.root.position.set(BATTLEMENT_SLOTS[a], 1.1, WALL_Z);
    }
    this.sfx.play("uiClick");
  }

  summonHero() {
    const cost = 55;
    if (this.souls < cost) {
      this.cb.onToast?.("魂晶不足", "击杀骸骨或炸毁宝箱获取魂晶");
      return false;
    }
    const emptyIdx = this.slots.findIndex((s) => !s);
    if (emptyIdx < 0) {
      // Wall full: check if a merge pair can be created directly?
      const pair = this.findMergePair();
      if (pair) {
        this.quickMerge();
        return true;
      }
      this.cb.onToast?.("城墙已满", "先拖动同名同星英雄合体升星!");
      return false;
    }
    this.souls -= cost;
    // Slight favor toward owned classes so players experience fun 3D merges fast
    const owned = this.slots.filter(Boolean).map((s) => s.id);
    const id = owned.length > 0 && Math.random() < 0.48
      ? owned[Math.floor(Math.random() * owned.length)]
      : HERO_CLASSES[Math.floor(Math.random() * HERO_CLASSES.length)].id;

    const h = this.placeHeroInSlot(emptyIdx, id, 1);
    if (h) {
      h.model.play("Cheer", { loop: false, fade: 0.1 });
      this.scene3d.spawnBurst3D(BATTLEMENT_SLOTS[emptyIdx], 1.6, WALL_Z, 0x38bdf8, 12);
      this.sfx.play("merge");
      this.showBanner(`召唤：${HERO_CLASS_MAP[id].name}`, 2.0);
    }
    this.refreshBonds();
    return true;
  }

  // ---------- Interactive 3D Bridge Traps & Kegs ----------
  deploySpikes() {
    const cost = BRIDGE_TRAPS.spikes.cost;
    if (this.souls < cost) {
      this.cb.onToast?.("魂晶不足", `需要 ${cost} 魂晶布设地刺阵`);
      return false;
    }
    // Fill empty lanes first, then upgrade lowest level trap
    let idx = this.spikeTraps.findIndex((t) => !t);
    if (idx < 0) {
      let minLv = 3;
      this.spikeTraps.forEach((t, i) => {
        if (t && t.lv < minLv) { minLv = t.lv; idx = i; }
      });
    }
    if (idx < 0) {
      this.cb.onToast?.("地刺已满级", "三道石桥均已布设 Lv.3 地刺阵!");
      return false;
    }
    this.souls -= cost;
    if (!this.spikeTraps[idx]) {
      const mesh = this.bank.clonePropModel("spikes");
      mesh.scale.set(0.75, 0.75, 0.75);
      mesh.position.set(LANES_X[idx], 0.02, TRAP_ROW_Z);
      this.scene3d.actorGroup.add(mesh);
      this.spikeTraps[idx] = { lane: idx, lv: 1, cd: 0, mesh };
      this.showBanner("已布设 钢铁地刺阵!", 2.0);
    } else {
      this.spikeTraps[idx].lv++;
      this.spikeTraps[idx].mesh.scale.setScalar(0.75 + this.spikeTraps[idx].lv * 0.06);
      this.showBanner(`地刺阵强化至 Lv.${this.spikeTraps[idx].lv}!`, 2.0);
    }
    this.scene3d.spawnBurst3D(LANES_X[idx], 0.4, TRAP_ROW_Z, 0xc8c8d8, 10);
    this.sfx.play("spikes");
    return true;
  }

  spawnKegAt(x, z) {
    const mesh = this.bank.clonePropModel("barrel_large");
    mesh.scale.set(0.78, 0.78, 0.78);
    mesh.position.set(x, 0.02, z);
    this.scene3d.actorGroup.add(mesh);
    const keg = { uid: this.uid++, x, z, mesh, detonated: false };
    this.kegs.push(keg);
    return keg;
  }

  deployKeg() {
    const cost = BRIDGE_TRAPS.keg.cost;
    if (this.souls < cost) {
      this.cb.onToast?.("魂晶不足", `需要 ${cost} 魂晶投放火药桶`);
      return false;
    }
    if (this.kegs.length >= 4) {
      this.cb.onToast?.("火药桶已满", "先点按石桥上的火药桶引爆!");
      return false;
    }
    this.souls -= cost;
    // Choose busiest lane (or center)
    const laneCounts = [0, 0, 0];
    for (const e of this.enemies) {
      const li = e.x < -1.0 ? 0 : e.x > 1.0 ? 2 : 1;
      laneCounts[li]++;
    }
    let lane = laneCounts.indexOf(Math.max(...laneCounts));
    if (lane < 0) lane = 1;
    const kx = LANES_X[lane] + (Math.random() - 0.5) * 0.5;
    const kz = KEG_ROW_Z + (Math.random() - 0.5) * 1.4;
    this.spawnKegAt(kx, kz);
    this.sfx.play("axe");
    this.showBanner("火药桶就位！点按即刻引爆", 2.0);
    return true;
  }

  detonateKeg(keg) {
    if (!keg || keg.detonated) return;
    keg.detonated = true;
    this.scene3d.actorGroup.remove(keg.mesh);
    this.kegs = this.kegs.filter((k) => k !== keg);

    const dmg = Math.round(BRIDGE_TRAPS.keg.dmgAt(this.waveNum) * (1 + this.bless.kegMult));
    const rad = BRIDGE_TRAPS.keg.blastRadius * (1 + this.bless.kegRadius);
    this.scene3d.spawnBurst3D(keg.x, 0.7, keg.z, 0xf97316, 22);
    this.scene3d.spawnBurst3D(keg.x, 1.0, keg.z, 0xfde047, 12);
    this.scene3d.addShake(0.32);
    this.sfx.play("kegBoom");
    this.spawnFloat(keg.x, 1.8, keg.z, `轰爆! ${dmg}`, "#fb923c", 14);

    const targets = this.boss ? [...this.enemies, this.boss] : this.enemies;
    for (const e of targets) {
      if (e.dead) continue;
      if (Math.hypot(e.x - keg.x, e.z - keg.z) <= rad) {
        this.damageEnemy(e, dmg, true, true);
        if (e.isBoss) {
          e.stun = Math.max(e.stun, 1.8);
          e.telegraph = 0;
        } else {
          e.z = Math.max(SPAWN_Z + 1, e.z - 2.4);
          e.stun = Math.max(e.stun, 0.7);
        }
      }
    }
    // Chain reaction with neighboring kegs!
    for (const other of [...this.kegs]) {
      if (!other.detonated && Math.hypot(other.x - keg.x, other.z - keg.z) <= rad + 0.6) {
        this.detonateKeg(other);
      }
    }
  }

  // ---------- Commander Spells (Tap-to-aim or 2nd-tap auto-cast!) ----------
  selectSpell(spellId) {
    const sp = SPELL_MAP[spellId];
    if (!sp || this.phase !== "battle") return;
    if (this.mana < sp.cost) {
      this.cb.onToast?.("魔力不足", `释放「${sp.name}」需要 ${sp.cost} 魔力`);
      return;
    }
    if (spellId === "aegis") {
      this.castSpell("aegis", 0, 0);
      return;
    }
    if (this.pendingSpell === spellId) {
      // Second tap auto-casts on Boss or frontmost enemy cluster!
      const tx = this.boss ? this.boss.x : (this.enemies[0]?.x ?? 0);
      const tz = this.boss ? this.boss.z : (this.enemies[0]?.z ?? -5.0);
      this.castSpell(spellId, tx, tz);
      return;
    }
    this.pendingSpell = spellId;
    this.scene3d.spellRing.material.color.set(sp.color);
    this.scene3d.spellRing.position.set(0, 0.1, -5.0);
    this.scene3d.spellRing.visible = true;
    this.cb.onToast?.(`瞄准：${sp.name}`, "点按石桥释放，再点一次技能自动施法");
  }

  castSpell(spellId, x, z) {
    const sp = SPELL_MAP[spellId];
    if (!sp || this.mana < sp.cost) return false;
    this.mana -= sp.cost;
    this.pendingSpell = null;
    this.scene3d.spellRing.visible = false;

    const targets = this.boss ? [...this.enemies, this.boss] : this.enemies;
    if (spellId === "aegis") {
      this.healGate(22, 0, 28);
      this.aegisBuffLeft = 5.0;
      this.sfx.play("aegis");
      for (const h of this.slots) {
        if (h) {
          h.model.play("Cheer", { loop: false, fade: 0.1 });
          this.scene3d.spawnBurst3D(BATTLEMENT_SLOTS[h.slot], 1.8, WALL_Z, 0xf2c15a, 8);
        }
      }
      this.showBanner("圣盾战吼！全军攻速 +45%", 2.4);
      return true;
    }

    if (spellId === "meteor") {
      this.sfx.play("meteor");
      this.scene3d.addShake(0.36);
      const baseDmg = (85 + this.waveNum * 22) * (1 + this.bless.dmgMult + this.bless.mageMult);
      for (let i = 0; i < 3; i++) {
        const mx = x + (i - 1) * 1.45;
        const mz = z + (i === 1 ? -0.9 : 0.8);
        this.scene3d.spawnBurst3D(mx, 0.8, mz, 0xf97316, 18);
        this.scene3d.spawnBurst3D(mx, 1.3, mz, 0xfde047, 10);
        for (const e of targets) {
          if (!e.dead && Math.hypot(e.x - mx, e.z - mz) <= sp.radius) {
            e.burn = Math.max(e.burn, 3.2);
            this.damageEnemy(e, Math.round(baseDmg * 0.72), true, true);
          }
        }
      }
      this.showBanner("天降陨炎！", 2.0);
      return true;
    }

    if (spellId === "blizzard") {
      this.sfx.play("blizzard");
      this.scene3d.spawnBurst3D(x, 0.9, z, 0x38bdf8, 22);
      this.scene3d.spawnBurst3D(x, 1.2, z, 0xe0f2fe, 12);
      const dmg = Math.round((42 + this.waveNum * 10) * (1 + this.bless.mageMult));
      for (const e of targets) {
        if (!e.dead && Math.hypot(e.x - x, e.z - z) <= sp.radius) {
          e.chill = Math.max(e.chill, 3.5);
          e.vuln = Math.max(e.vuln, 3.5);
          e.stun = Math.max(e.stun, e.isBoss ? 1.4 : 2.2);
          if (e.isBoss && e.telegraph > 0) {
            e.telegraph = 0;
            this.showBanner("寒霜打断首领蓄力!", 2.2);
          }
          this.damageEnemy(e, dmg, false, true);
        }
      }
      this.showBanner("极寒霜域！", 2.0);
      return true;
    }
    return false;
  }

  // ---------- Bonds & Stats ----------
  refreshBonds() {
    this.bonds = computeBonds(this.slots);
  }

  getBonuses() {
    let dmgMult = 1 + this.bless.dmgMult;
    let fireRate = 1 + this.bless.fireRate;
    let crit = this.bless.crit;
    let critDmg = 1.65 + this.bless.critDmg;
    let gateDr = 0;
    let nearMult = 1;
    let elemMult = 1;
    let bossMult = 1 + this.bless.bossMult;
    let chestMult = 1 + this.bless.chestMult;

    for (const b of this.bonds) {
      if (!b.active) continue;
      if (b.id === "vanguard") { nearMult += 0.32; gateDr += 0.15; }
      if (b.id === "elemental") elemMult += 0.4;
      if (b.id === "shadow") { crit += 0.18; bossMult += 0.3; chestMult += 0.3; }
      if (b.id === "pentagram") fireRate += b.tier >= 2 ? 0.35 : 0.16;
    }
    if (this.aegisBuffLeft > 0) fireRate += 0.45;
    return { dmgMult, fireRate, crit: Math.min(0.95, crit), critDmg, gateDr, nearMult, elemMult, bossMult, chestMult };
  }

  // ---------- Wave Spawning ----------
  startWave(num) {
    this.waveNum = num;
    this.waveTimer = 0;
    this.spawnIdx = 0;
    this.chestIdx = 0;
    this.betweenLeft = 0;
    this.wavePlan = buildChapterWave(this.chapter, num, this.endless);
    this.waveRemaining = this.wavePlan.total;

    if (this.wavePlan.isBossWave) {
      this.spawnBoss(this.wavePlan.bossId, this.wavePlan.bossHpMult);
      this.sfx.play("bossRoar");
      this.showBanner(`第 ${num} 波 · 首领 ${this.boss.name} 降临!`, 3.0);
    } else {
      this.showBanner(`第 ${num} 波`, 2.0);
    }
  }

  spawnEnemy(type, lane, hpMult, zOverride = null) {
    const def = ENEMY_TYPES[type] ?? ENEMY_TYPES.minion;
    const model = this.bank.cloneRiggedModel(def.model);
    if (!model) return null;
    const x = LANES_X[lane ?? 1] + (Math.random() - 0.5) * 0.7;
    const z = zOverride ?? SPAWN_Z;
    model.root.scale.setScalar(def.scale);
    model.root.position.set(x, 0, z);
    model.root.rotation.y = 0; // Face +Z toward Citadel wall
    model.play(def.moveAnim, { loop: true, fade: 0, speed: def.speed / 2.2 });
    this.scene3d.actorGroup.add(model.root);

    const maxHp = Math.round(def.hp * hpMult);
    const e = {
      uid: this.uid++,
      isBoss: false,
      id: def.id,
      name: def.name,
      model,
      moveAnim: def.moveAnim,
      attackAnim: def.attackAnim,
      x, z,
      hp: maxHp,
      maxHp,
      speed: def.speed * (0.93 + Math.random() * 0.14),
      dmg: def.dmg,
      soul: def.soul,
      crest: def.crest,
      armor: def.armor ?? 0,
      ranged: Boolean(def.ranged),
      stopZ: def.stopZ ?? -6.5,
      zigZag: Boolean(def.zigZag),
      phase: Math.random() * 6,
      shootCd: 2.6,
      atkCd: 1.0,
      chill: 0,
      burn: 0,
      vuln: 0,
      stun: 0,
      hitFlash: 0,
      dead: false,
      deathLeft: 0,
    };
    this.enemies.push(e);
    return e;
  }

  spawnBoss(bossId, hpMult = 1) {
    const def = CHAPTER_BOSSES[bossId] ?? CHAPTER_BOSSES.bone_king;
    const model = this.bank.cloneRiggedModel(def.model);
    if (!model) return;
    model.root.scale.setScalar(def.scale);
    model.root.position.set(0, 0, SPAWN_Z + 0.5);
    model.root.rotation.y = 0;
    model.play(def.moveAnim, { loop: true, fade: 0, speed: 0.75 });
    this.scene3d.actorGroup.add(model.root);

    const maxHp = Math.round(def.hp * hpMult);
    this.boss = {
      uid: this.uid++,
      isBoss: true,
      id: def.id,
      name: def.name,
      model,
      moveAnim: def.moveAnim,
      attackAnim: def.attackAnim,
      x: 0, z: SPAWN_Z + 0.5,
      hp: maxHp,
      maxHp,
      speed: def.speed,
      dmg: def.dmg,
      soul: def.soul,
      crest: def.crest,
      armor: def.armor ?? 0,
      summon: def.summon,
      summonCd: 7.5,
      chargeCd: def.chargeCd,
      telegraphTimer: 6.5,
      telegraph: 0,
      atkCd: 1.8,
      chill: 0,
      burn: 0,
      vuln: 0,
      stun: 0,
      dead: false,
      deathLeft: 0,
    };
  }

  spawnChest(lane, hp) {
    const mesh = this.bank.clonePropModel("chest_gold");
    mesh.scale.set(0.92, 0.92, 0.92);
    const x = LANES_X[lane] ?? 0;
    const z = SPAWN_Z + 1.0;
    mesh.position.set(x, 0.02, z);
    this.scene3d.actorGroup.add(mesh);
    this.chests.push({ uid: this.uid++, x, z, hp, maxHp: hp, mesh });
    this.showBanner("黄金宝箱出现！击破获取圣印祝福", 2.6);
  }

  // ---------- Pointer / 3D Raycasting ----------
  updateNdc(clientX, clientY) {
    const r = this.glCanvas.getBoundingClientRect();
    this.ndc.x = ((clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    this.ndc.y = -((clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
  }

  hitPlane(plane) {
    this.raycaster.setFromCamera(this.ndc, this.scene3d.camera);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, out) ? out : null;
  }

  bindPointer() {
    this.glCanvas.addEventListener("pointerdown", (e) => {
      this.sfx.unlock();
      if (this.phase === "lobby") {
        this.orbitDragging = true;
        this.orbitStartX = e.clientX;
        this.orbitStartAngle = this.scene3d.orbitAngle;
        return;
      }
      if (this.phase !== "battle" || this.paused) return;

      this.updateNdc(e.clientX, e.clientY);

      // 1. Spell targeting
      if (this.pendingSpell) {
        const pt = this.hitPlane(this.scene3d.bridgePlane);
        if (pt && pt.z < GATE_HIT_Z + 0.5) {
          this.castSpell(this.pendingSpell, Math.max(-3.6, Math.min(3.6, pt.x)), Math.max(SPAWN_Z, Math.min(GATE_HIT_Z, pt.z)));
        }
        return;
      }

      // 2. Check dragging a 3D Hero on the Battlement Wall
      const wPt = this.hitPlane(this.scene3d.wallPlane);
      if (wPt && Math.abs(wPt.z - WALL_Z) <= 1.25) {
        for (let i = 0; i < 5; i++) {
          if (this.slots[i] && Math.abs(wPt.x - BATTLEMENT_SLOTS[i]) <= 0.72) {
            this.dragHeroSlot = i;
            this.dragMoved = false;
            this.dragStartPt = { x: e.clientX, y: e.clientY };
            this.highlightMergePads(i);
            return;
          }
        }
      }

      // 3. Raycast on the bridge for Keg detonate, Chest focus, or Enemy/Boss focus
      const bPt = this.hitPlane(this.scene3d.bridgePlane);
      if (!bPt) return;

      for (const k of this.kegs) {
        if (!k.detonated && Math.hypot(bPt.x - k.x, bPt.z - k.z) <= 1.25) {
          this.detonateKeg(k);
          return;
        }
      }
      for (const c of this.chests) {
        if (Math.hypot(bPt.x - c.x, bPt.z - c.z) <= 1.35) {
          this.focusTarget = c;
          this.damageChest(c, 12);
          return;
        }
      }
      const list = this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies;
      let pick = null;
      let best = 1.5;
      for (const en of list) {
        if (en.dead) continue;
        const d = Math.hypot(bPt.x - en.x, bPt.z - en.z);
        if (d < best + (en.isBoss ? 0.9 : 0)) { best = d; pick = en; }
      }
      if (pick) {
        this.focusTarget = pick;
        this.sfx.play("uiClick");
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (this.orbitDragging && this.phase === "lobby") {
        const dx = e.clientX - this.orbitStartX;
        this.scene3d.orbitAngle = Math.max(-0.85, Math.min(0.85, this.orbitStartAngle - dx * 0.0055));
        return;
      }
      if (this.dragHeroSlot >= 0) {
        if (Math.hypot(e.clientX - this.dragStartPt.x, e.clientY - this.dragStartPt.y) > 8) this.dragMoved = true;
        this.updateNdc(e.clientX, e.clientY);
        const pt = this.hitPlane(this.scene3d.wallPlane);
        const h = this.slots[this.dragHeroSlot];
        if (pt && h) {
          h.model.root.position.set(Math.max(-4.0, Math.min(4.0, pt.x)), 1.75, Math.max(2.0, Math.min(4.8, pt.z)));
        }
      } else if (this.pendingSpell) {
        this.updateNdc(e.clientX, e.clientY);
        const pt = this.hitPlane(this.scene3d.bridgePlane);
        if (pt) this.scene3d.spellRing.position.set(Math.max(-3.6, Math.min(3.6, pt.x)), 0.1, Math.max(SPAWN_Z, Math.min(GATE_HIT_Z, pt.z)));
      }
    });

    window.addEventListener("pointerup", () => {
      this.orbitDragging = false;
      if (this.dragHeroSlot >= 0) {
        const src = this.dragHeroSlot;
        const h = this.slots[src];
        let dropSlot = src;
        if (h && this.dragMoved) {
          let best = 1.6;
          for (let i = 0; i < 5; i++) {
            const d = Math.abs(h.model.root.position.x - BATTLEMENT_SLOTS[i]);
            if (d < best) { best = d; dropSlot = i; }
          }
        }
        this.dragHeroSlot = -1;
        this.resetPadHighlights();
        if (dropSlot === src) {
          if (h) h.model.root.position.set(BATTLEMENT_SLOTS[src], 1.1, WALL_Z);
        } else if (this.slots[dropSlot] && this.slots[dropSlot].id === h.id && this.slots[dropSlot].star === h.star && h.star < 3) {
          this.mergeSlots(src, dropSlot);
        } else {
          this.swapSlots(src, dropSlot);
        }
      }
    });
  }

  highlightMergePads(srcIdx) {
    const src = this.slots[srcIdx];
    for (let i = 0; i < 5; i++) {
      const mat = this.scene3d.slotPads[i].material;
      const other = this.slots[i];
      if (i !== srcIdx && other && src && other.id === src.id && other.star === src.star && src.star < 3) {
        mat.color.setHex(0xffdf5a);
        mat.opacity = 0.95;
      } else {
        mat.color.setHex(0x60a5fa);
        mat.opacity = 0.6;
      }
    }
  }

  resetPadHighlights() {
    for (const pad of this.scene3d.slotPads) {
      pad.material.color.setHex(0xd4a44d);
      pad.material.opacity = 0.42;
    }
  }

  // ---------- Main Update Loop ----------
  updateBattle(dt) {
    if (this.banner.timer > 0) this.banner.timer = Math.max(0, this.banner.timer - dt);
    if (this.aegisBuffLeft > 0) this.aegisBuffLeft = Math.max(0, this.aegisBuffLeft - dt);

    // Passive mana regen
    this.mana = Math.min(100, this.mana + 5.2 * (1 + this.bless.manaRegen) * dt);

    // Wave spawner
    this.waveTimer += dt;
    if (this.wavePlan) {
      while (this.spawnIdx < this.wavePlan.spawns.length && this.waveTimer >= this.wavePlan.spawns[this.spawnIdx].time) {
        const sp = this.wavePlan.spawns[this.spawnIdx++];
        this.spawnEnemy(sp.type, sp.lane, sp.hpMult);
      }
      while (this.chestIdx < this.wavePlan.chests.length && this.waveTimer >= this.wavePlan.chests[this.chestIdx].time) {
        const ch = this.wavePlan.chests[this.chestIdx++];
        this.spawnChest(ch.lane, ch.hp);
      }
    }

    const bonus = this.getBonuses();

    // Update focus ring
    if (this.focusTarget && !this.focusTarget.dead && this.focusTarget.hp > 0) {
      this.scene3d.focusRing.visible = true;
      this.scene3d.focusRing.position.set(this.focusTarget.x, 0.08, this.focusTarget.z);
    } else {
      this.focusTarget = null;
      this.scene3d.focusRing.visible = false;
    }

    // Update 3D Heroes on battlements
    for (const h of this.slots) {
      if (!h) continue;
      h.model.mixer.update(dt);
      const def = HERO_CLASS_MAP[h.id];
      const rankScale = 1 + ((this.save.heroRanks[h.id] ?? 1) - 1) * 0.14;
      h.cd -= dt * bonus.fireRate;
      if (h.cd <= 0) {
        const target = this.pickHeroTarget();
        if (target) {
          h.cd = def.interval * (h.star === 3 ? 0.8 : h.star === 2 ? 0.9 : 1.0);
          h.model.play(def.attackAnim, { loop: false, fade: 0.08, force: true, speed: 1.5 });
          this.fireHeroProjectile(h, def, target, rankScale, bonus);
        }
      }
    }

    // Update Bridge Spike Traps
    for (const tr of this.spikeTraps) {
      if (!tr) continue;
      tr.cd = Math.max(0, tr.cd - dt);
      if (tr.cd <= 0) {
        const lx = LANES_X[tr.lane];
        const list = this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies;
        const hits = list.filter((e) => !e.dead && Math.abs(e.x - lx) <= 1.4 && Math.abs(e.z - TRAP_ROW_Z) <= 1.45);
        if (hits.length > 0) {
          tr.cd = 1.25;
          this.sfx.play("spikes");
          const dmg = Math.round(BRIDGE_TRAPS.spikes.dmgAt(tr.lv) * (1 + this.bless.trapMult));
          this.scene3d.spawnBurst3D(lx, 0.35, TRAP_ROW_Z, 0xd4d4d8, 6);
          for (const e of hits) {
            e.chill = Math.max(e.chill, 1.8);
            this.damageEnemy(e, dmg, false, true);
          }
        }
      }
    }

    this.updateProjectiles(dt, bonus);
    this.updateChests(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateEnemyBolts(dt);

    // Floating screen-space text update
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.y += 1.6 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }

    // Wave clear check
    const spawnsDone = !this.wavePlan || this.spawnIdx >= this.wavePlan.spawns.length;
    const aliveEnemies = this.enemies.some((e) => !e.dead) || (this.boss && !this.boss.dead);
    if (spawnsDone && !aliveEnemies) {
      if (!this.endless && this.waveNum >= this.chapter.waves) {
        this.finishBattle(true);
        return;
      }
      if (this.betweenLeft <= 0) this.betweenLeft = 1.8;
      else {
        this.betweenLeft -= dt;
        if (this.betweenLeft <= 0) this.startWave(this.waveNum + 1);
      }
    }
  }

  pickHeroTarget() {
    if (this.focusTarget && !this.focusTarget.dead && this.focusTarget.hp > 0) return this.focusTarget;
    if (this.chests.length > 0 && this.chests[0].z > SPAWN_Z + 2) return this.chests[0];
    let best = null;
    let maxZ = -999;
    for (const e of this.enemies) {
      if (!e.dead && e.z > maxZ) { maxZ = e.z; best = e; }
    }
    if (this.boss && !this.boss.dead && (!best || this.boss.z > maxZ - 3.5)) best = this.boss;
    return best;
  }

  fireHeroProjectile(hero, def, target, rankScale, bonus) {
    const starDmg = hero.star === 3 ? 2.4 : hero.star === 2 ? 1.58 : 1.0;
    const isCrit = Math.random() < (def.crit + bonus.crit);
    const dmg = Math.max(1, Math.round(def.dmg * starDmg * rankScale * bonus.dmgMult * (isCrit ? bonus.critDmg : 1)));
    const count = def.id === "ranger" ? hero.star : def.id === "rogue" ? hero.star : def.id === "knight" ? hero.star : 1;
    const total = count + (Math.random() < this.bless.extraShotChance ? 1 : 0);

    if (def.id === "knight") this.sfx.play("sword");
    else if (def.id === "barbarian") this.sfx.play("axe");
    else if (def.id === "mage") this.sfx.play("magic");
    else if (def.id === "rogue") this.sfx.play("dagger");
    else this.sfx.play("bow");

    const startX = BATTLEMENT_SLOTS[hero.slot];
    const startZ = WALL_Z - 0.6;
    const baseDx = target.x - startX;
    const baseDz = target.z - startZ;
    const baseAng = Math.atan2(baseDx, baseDz);

    for (let i = 0; i < total; i++) {
      const spread = total > 1 ? (i - (total - 1) / 2) * 0.14 : 0;
      const ang = baseAng + spread;
      const mesh = new THREE.Mesh(
        this.geos[def.projKind] ?? this.geos.arrow,
        new THREE.MeshBasicMaterial({ color: def.color })
      );
      mesh.position.set(startX, 1.55, startZ);
      mesh.rotation.y = ang;
      this.scene3d.fxGroup.add(mesh);

      this.projectiles.push({
        mesh,
        x: startX,
        y: 1.55,
        z: startZ,
        vx: Math.sin(ang) * def.projSpeed,
        vz: Math.cos(ang) * def.projSpeed,
        dmg: Math.max(1, Math.round(dmg * (total > 1 ? 0.78 : 1))),
        isCrit,
        pierce: (def.pierce ?? 1) + (hero.star >= 3 ? 1 : 0),
        splash: (def.splash ?? 0) * (1 + this.bless.splashMult) + (def.id === "barbarian" && hero.star >= 3 ? 2.4 : 0),
        knockback: def.knockback ?? 0,
        chillSec: def.chillSec ?? 0,
        burnSec: def.id === "mage" && hero.star >= 2 ? 2.6 : 0,
        bossMult: def.bossMult ?? 1,
        ignoreArmor: this.bless.ignoreArmor || (def.id === "knight" && hero.star >= 3),
        spin: def.projKind === "axe",
        hitIds: new Set(),
        life: 1.8,
      });
    }
  }

  updateProjectiles(dt, bonus) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.spin) p.mesh.rotation.y += 14 * dt;

      if (p.life <= 0 || p.z < SPAWN_Z - 1.5 || Math.abs(p.x) > 5.5) {
        this.scene3d.fxGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      let done = false;
      // Hit 3D Treasure Chests
      for (const c of [...this.chests]) {
        if (p.hitIds.has(c.uid)) continue;
        if (Math.hypot(p.x - c.x, p.z - c.z) <= 1.1) {
          p.hitIds.add(c.uid);
          this.damageChest(c, Math.round(p.dmg * bonus.chestMult));
          p.pierce--;
          if (p.pierce <= 0) { done = true; break; }
        }
      }
      if (done) { this.scene3d.fxGroup.remove(p.mesh); this.projectiles.splice(i, 1); continue; }

      // Hit enemies & boss
      const targets = this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies;
      for (const e of targets) {
        if (e.dead || p.hitIds.has(e.uid)) continue;
        if (Math.hypot(p.x - e.x, p.z - e.z) <= (e.isBoss ? 1.55 : 0.92)) {
          p.hitIds.add(e.uid);
          let hitDmg = p.dmg;
          if (e.z >= -2.5) hitDmg = Math.round(hitDmg * bonus.nearMult);
          if (e.chill > 0) hitDmg = Math.round(hitDmg * bonus.elemMult);
          if (e.isBoss) hitDmg = Math.round(hitDmg * bonus.bossMult * (p.bossMult ?? 1));
          if (p.chillSec > 0 || Math.random() < this.bless.chillChance) e.chill = Math.max(e.chill, p.chillSec || 2.0);
          if (p.burnSec > 0) e.burn = Math.max(e.burn, p.burnSec);
          if (p.knockback > 0 && !e.isBoss) e.z = Math.max(SPAWN_Z, e.z - p.knockback);

          this.damageEnemy(e, hitDmg, p.isCrit, p.ignoreArmor);

          if (p.splash > 0) {
            this.scene3d.spawnBurst3D(p.x, 0.7, p.z, 0xf97316, 7);
            for (const o of targets) {
              if (o !== e && !o.dead && Math.hypot(o.x - p.x, o.z - p.z) <= p.splash) {
                this.damageEnemy(o, Math.round(hitDmg * 0.55), false, p.ignoreArmor);
              }
            }
          }
          p.pierce--;
          if (p.pierce <= 0) { done = true; break; }
        }
      }
      if (done) { this.scene3d.fxGroup.remove(p.mesh); this.projectiles.splice(i, 1); }
    }
  }

  damageChest(c, dmg) {
    c.hp -= dmg;
    this.spawnFloat(c.x, 1.4, c.z, `${dmg}`, "#ffd25a", 11);
    this.scene3d.spawnBurst3D(c.x, 0.6, c.z, 0xf2c15a, 4);
    if (c.hp <= 0) {
      this.sfx.play("chestBreak");
      this.scene3d.spawnBurst3D(c.x, 0.8, c.z, 0xffd25a, 16);
      this.scene3d.actorGroup.remove(c.mesh);
      this.chests = this.chests.filter((x) => x !== c);
      if (this.focusTarget === c) this.focusTarget = null;
      this.souls += 35;
      this.openBlessingDraft();
    }
  }

  openBlessingDraft() {
    const pool = [...BLESSINGS].sort(() => Math.random() - 0.5).slice(0, 3);
    this.setModalPause(true);
    this.cb.onBlessing?.(pool, (bId) => {
      const b = BLESSINGS.find((x) => x.id === bId);
      if (b) {
        this.collectedBlessings.push(b);
        b.apply(this.bless, this);
        this.sfx.play("merge");
        this.showBanner(`圣印生效：${b.name}`, 2.4);
      }
      this.setModalPause(false);
    });
  }

  damageEnemy(e, rawDmg, isCrit = false, ignoreArmor = false) {
    if (e.dead) return;
    let m = 1;
    if (!ignoreArmor && e.armor > 0) m *= 1 - e.armor;
    if (e.vuln > 0) m *= 1.35;
    const dmg = Math.max(1, Math.round(rawDmg * m));
    e.hp -= dmg;
    this.spawnFloat(e.x + (Math.random() - 0.5) * 0.6, e.isBoss ? 2.8 : 1.5, e.z, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? "#ffd25a" : "#f8fafc", isCrit ? 13 : 10);

    if (e.hp <= 0) {
      e.dead = true;
      e.deathLeft = 0.85;
      e.model.play("Death_A", { loop: false, fade: 0.08 });
      this.kills++;
      this.souls += Math.round(e.soul * (1 + this.bless.soulMult));
      this.runCrests += e.crest;
      this.mana = Math.min(100, this.mana + (e.isBoss ? 28 : 4.2));
      this.waveRemaining = Math.max(0, this.waveRemaining - 1);
      if (this.focusTarget === e) this.focusTarget = null;
      if (e.isBoss) {
        this.bossKills++;
        this.sfx.play("victory");
        this.scene3d.spawnBurst3D(e.x, 1.5, e.z, 0xf2c15a, 28);
        this.showBanner(`首领 ${e.name} 已陨落!`, 3.0);
      }
    }
  }

  updateChests(dt) {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.z += 1.05 * dt;
      c.mesh.position.set(c.x, 0.02 + Math.abs(Math.sin(this.time * 4 + c.uid)) * 0.14, c.z);
      if (c.z >= GATE_HIT_Z) {
        this.scene3d.actorGroup.remove(c.mesh);
        this.chests.splice(i, 1);
        if (this.focusTarget === c) this.focusTarget = null;
      }
    }
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.model.mixer.update(dt);
      if (e.dead) {
        e.deathLeft -= dt;
        if (e.deathLeft <= 0) {
          this.scene3d.actorGroup.remove(e.model.root);
          e.model.mixer.stopAllAction();
          this.enemies.splice(i, 1);
        }
        continue;
      }
      if (e.chill > 0) e.chill -= dt;
      if (e.vuln > 0) e.vuln -= dt;
      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.burn > 0) {
        e.burn -= dt;
        e.hp -= 12 * dt;
        if (e.hp <= 0) { this.damageEnemy(e, 1, false, true); continue; }
      }

      // Check collision with deployed 3D Powder Kegs!
      for (const k of [...this.kegs]) {
        if (!k.detonated && Math.hypot(e.x - k.x, e.z - k.z) <= 1.05) {
          this.detonateKeg(k);
          break;
        }
      }
      if (e.dead) continue;

      const slow = e.chill > 0 ? 0.56 : 1;
      if (e.ranged && e.z >= e.stopZ) {
        e.shootCd -= dt * slow;
        if (e.shootCd <= 0) {
          e.shootCd = 2.8;
          e.model.play(e.attackAnim, { loop: false, fade: 0.08, force: true });
          const mesh = new THREE.Mesh(this.geos.bolt, new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
          mesh.position.set(e.x, 1.1, e.z);
          this.scene3d.fxGroup.add(mesh);
          this.enemyBolts.push({ mesh, x: e.x, z: e.z, dmg: e.dmg });
        }
        continue;
      }

      if (e.z < GATE_HIT_Z) {
        e.z += e.speed * slow * dt;
        if (e.zigZag) {
          e.phase += dt * 3.8;
          e.x = Math.max(-3.3, Math.min(3.3, e.x + Math.sin(e.phase) * 1.4 * dt));
        }
        e.model.root.position.set(e.x, 0, e.z);
      } else {
        e.atkCd -= dt * slow;
        if (e.atkCd <= 0) {
          e.atkCd = 1.15;
          e.model.play(e.attackAnim, { loop: false, fade: 0.08, force: true });
          this.damageGate(e.dmg);
        }
      }
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    if (!b) return;
    b.model.mixer.update(dt);
    if (b.dead) {
      b.deathLeft -= dt;
      if (b.deathLeft <= 0) {
        this.scene3d.actorGroup.remove(b.model.root);
        b.model.mixer.stopAllAction();
        this.boss = null;
      }
      return;
    }
    if (b.chill > 0) b.chill -= dt;
    if (b.vuln > 0) b.vuln -= dt;
    if (b.stun > 0) { b.stun -= dt; return; }
    if (b.burn > 0) {
      b.burn -= dt;
      b.hp -= 16 * dt;
      if (b.hp <= 0) { this.damageEnemy(b, 1, false, true); return; }
    }

    if (b.z < -3.2) {
      b.z += b.speed * (b.chill > 0 ? 0.65 : 1) * dt;
      b.model.root.position.set(b.x, 0, b.z);
    }

    b.summonCd -= dt;
    if (b.summonCd <= 0 && b.summon) {
      b.summonCd = 9.0;
      this.spawnEnemy(b.summon, 0, this.chapter.hpScale * 1.1, b.z - 1.2);
      this.spawnEnemy(b.summon, 2, this.chapter.hpScale * 1.1, b.z - 1.2);
    }

    if (b.telegraph > 0) {
      b.telegraph -= dt;
      if (b.telegraph <= 0) {
        b.model.play(b.attackAnim, { loop: false, fade: 0.08, force: true });
        this.damageGate(b.dmg);
        this.scene3d.addShake(0.3);
        b.telegraphTimer = b.chargeCd;
      }
    } else {
      b.telegraphTimer -= dt;
      if (b.telegraphTimer <= 0) {
        b.telegraph = 3.2;
        this.showBanner(`首领蓄力！引爆火药桶或释放冰域打断`, 2.6);
      }
    }
  }

  updateEnemyBolts(dt) {
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const s = this.enemyBolts[i];
      s.z += 7.5 * dt;
      s.mesh.position.set(s.x, 1.1, s.z);
      if (s.z >= GATE_HIT_Z) {
        this.damageGate(s.dmg);
        this.scene3d.fxGroup.remove(s.mesh);
        this.enemyBolts.splice(i, 1);
      }
    }
  }

  healGate(hp = 0, maxAdd = 0, shield = 0) {
    if (maxAdd > 0) this.gateMaxHp += maxAdd;
    if (hp > 0) this.gateHp = Math.min(this.gateMaxHp, this.gateHp + hp);
    if (shield > 0) this.gateShield = Math.min(this.gateMaxHp, this.gateShield + shield);
  }

  damageGate(raw) {
    const bonus = this.getBonuses();
    let dmg = Math.max(1, Math.round(raw * (1 - bonus.gateDr)));
    if (this.gateShield > 0) {
      const ab = Math.min(this.gateShield, dmg);
      this.gateShield -= ab;
      dmg -= ab;
    }
    if (dmg > 0) {
      this.gateHp = Math.max(0, this.gateHp - dmg);
      this.sfx.play("gateHit");
      this.scene3d.addShake(0.2);
    }
    if (this.gateHp <= 0) this.finishBattle(false);
  }

  spawnFloat(x, y, z, text, color = "#fff", size = 11) {
    if (this.floatTexts.length >= 36) this.floatTexts.shift();
    this.floatTexts.push({ pos: new THREE.Vector3(x, y, z), text, color, size, life: 0.75, maxLife: 0.75, y });
  }

  // ---------- 2D Projected Screen-Space Overlay ----------
  drawOverlay() {
    const ctx = this.ovCtx;
    ctx.setTransform(this.ovDpr, 0, 0, this.ovDpr, 0, 0);
    ctx.clearRect(0, 0, this.ovW, this.ovH);
    if (this.phase !== "battle") return;

    ctx.textAlign = "center";
    // Hero star badges on the 3D wall
    for (const h of this.slots) {
      if (!h) continue;
      const p = this.scene3d.projectToScreen(new THREE.Vector3(h.model.root.position.x, 3.18, h.model.root.position.z));
      if (!p.visible) continue;
      const stars = "★".repeat(h.star);
      ctx.font = "900 11px sans-serif";
      ctx.fillStyle = "rgba(22,16,14,0.88)";
      ctx.fillRect(p.x - 18, p.y - 10, 36, 14);
      ctx.strokeStyle = "rgba(232,184,82,0.75)";
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - 18, p.y - 10, 36, 14);
      ctx.fillStyle = h.star === 3 ? "#fde047" : h.star === 2 ? "#7dd3fc" : "#f2c15a";
      ctx.fillText(stars, p.x, p.y + 1);
    }

    // Keg prompt labels
    for (const k of this.kegs) {
      if (k.detonated) continue;
      const p = this.scene3d.projectToScreen(new THREE.Vector3(k.x, 1.45, k.z));
      if (!p.visible) continue;
      ctx.fillStyle = "rgba(180,45,20,0.9)";
      ctx.fillRect(p.x - 20, p.y - 9, 40, 13);
      ctx.fillStyle = "#fff7d6";
      ctx.font = "bold 9px sans-serif";
      ctx.fillText("点按引爆", p.x, p.y + 1);
    }

    // Chest HP bars
    for (const c of this.chests) {
      const p = this.scene3d.projectToScreen(new THREE.Vector3(c.x, 1.65, c.z));
      if (!p.visible) continue;
      ctx.fillStyle = "rgba(22,16,12,0.88)";
      ctx.fillRect(p.x - 24, p.y - 10, 48, 12);
      ctx.fillStyle = "#f2c15a";
      ctx.fillRect(p.x - 22, p.y - 8, 44 * Math.max(0, c.hp / c.maxHp), 8);
      ctx.fillStyle = "#140e0b";
      ctx.font = "900 8px sans-serif";
      ctx.fillText("祝福箱", p.x, p.y - 1);
    }

    // Enemy HP bars
    for (const e of this.enemies) {
      if (e.dead || e.hp >= e.maxHp) continue;
      const p = this.scene3d.projectToScreen(new THREE.Vector3(e.x, 2.0, e.z));
      if (!p.visible) continue;
      ctx.fillStyle = "rgba(12,10,12,0.85)";
      ctx.fillRect(p.x - 15, p.y - 3, 30, 5);
      ctx.fillStyle = e.chill > 0 ? "#38bdf8" : "#ea4348";
      ctx.fillRect(p.x - 14, p.y - 2, 28 * Math.max(0, e.hp / e.maxHp), 3);
    }

    // Floating Damage Numbers
    for (const f of this.floatTexts) {
      const p = this.scene3d.projectToScreen(new THREE.Vector3(f.pos.x, f.y, f.pos.z));
      if (!p.visible) continue;
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.font = `900 ${f.size}px sans-serif`;
      ctx.fillStyle = "#120c0a";
      ctx.fillText(f.text, p.x + 1, p.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }

  // ---------- Finish & Settlement ----------
  finishBattle(victory) {
    if (this.phase === "ended") return;
    this.phase = "ended";
    const bonusCrests = victory ? Math.round(this.runCrests * 0.5) + 28 + this.chapter.id * 16 : 8;
    const total = Math.max(10, this.runCrests + bonusCrests);
    this.save.crests += total;
    this.save.totalCrests += total;
    this.save.stats.runs++;
    this.save.stats.kills += this.kills;
    this.save.stats.bossKills += this.bossKills;
    if (victory) {
      this.save.stats.clears++;
      if (!this.endless && this.chapter.id >= this.save.unlockedChapter && this.chapter.id < CHAPTERS.length - 1) {
        this.save.unlockedChapter = this.chapter.id + 1;
      }
      for (const h of this.slots) h?.model?.play("Cheer", { loop: true });
    }
    const rKey = `${this.chapter.id}_${this.endless ? "endless" : "std"}`;
    const prev = this.save.records[rKey] ?? { clears: 0, bestWave: 0, bestKills: 0 };
    this.save.records[rKey] = {
      clears: prev.clears + (victory ? 1 : 0),
      bestWave: Math.max(prev.bestWave, this.waveNum),
      bestKills: Math.max(prev.bestKills, this.kills),
    };
    writeSave(this.save);
    this.sfx.play(victory ? "victory" : "defeat");

    this.cb.onSettle?.({
      victory,
      chapter: this.chapter,
      endless: this.endless,
      wave: this.waveNum,
      kills: this.kills,
      merges: this.merges,
      earnedCrests: total,
    });
  }

  emitHud(force = false) {
    if (!force && this.fpsFrames % 2 !== 0) return;
    this.cb.onHud?.({
      chapter: this.chapter,
      endless: this.endless,
      waveNum: this.waveNum,
      totalWaves: this.endless ? "∞" : this.chapter.waves,
      remaining: Math.max(0, this.waveRemaining),
      gateHp: Math.ceil(this.gateHp),
      gateMaxHp: Math.ceil(this.gateMaxHp),
      gateShield: Math.ceil(this.gateShield),
      souls: Math.floor(this.souls),
      mana: Math.floor(this.mana),
      fps: this.fps,
      speed: this.speed,
      heroCount: this.slots.filter(Boolean).length,
      canMerge: Boolean(this.findMergePair()),
      pendingSpell: this.pendingSpell,
      activeBonds: this.bonds.filter((b) => b.active).length,
      banner: this.banner.timer > 0 ? this.banner.text : "",
      boss: this.boss && !this.boss.dead ? {
        id: this.boss.id,
        name: this.boss.name,
        portrait: this.bank.getPortraitUrl(this.boss.modelKey || CHAPTER_BOSSES[this.boss.id]?.model || "skeleton_warrior"),
        hp: Math.ceil(this.boss.hp),
        maxHp: Math.ceil(this.boss.maxHp),
        telegraph: this.boss.telegraph > 0,
      } : null,
      spikeCount: this.spikeTraps.filter(Boolean).length,
    });
  }
}
