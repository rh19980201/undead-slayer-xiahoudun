// 《铁壁防线 / IRON BULWARK》V5.0 — 60 FPS Portrait Wall-Defense Shooter Roguelite Engine
import {
  SOLDIER_MAP,
  HEROES,
  HERO_MAP,
  TURRETS,
  getTurretUpgradeCost,
  computeActiveSynergies,
  SHOP_ITEM_MAP,
  findCraftRecipe,
  RELICS,
} from "../data/units.js";
import { SECTORS, ENEMIES, BOSSES, buildWavePlan } from "../data/sectors.js";
import { computeMetaBonuses, writeSave } from "../data/memory.js";
import { SoundEngine } from "../audio/sfx.js";
import { getSprite, getGlowSprite, preloadAllSprites } from "../render/unitSprites.js";
import { ArenaRenderer, ARENA_W, ARENA_H, NEAR_WALL_Y, WALL_Y, ROAD_TOP_Y, getRoadBoundsAtY } from "../render/arena.js";
import { FxManager } from "../vfx/fxManager.js";

const SPEED_LEVELS = [0.75, 1, 1.5, 2];
const MAX_PARTICLES = 110;
const MAX_FLOAT_TEXTS = 48;

export class BattleEngine {
  constructor(canvas, lobbyCanvas, save, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.lobbyCanvas = lobbyCanvas;
    this.save = save;
    this.cb = callbacks;

    this.sfx = new SoundEngine();
    this.sfx.setMuted(save.muted);
    this.arena = new ArenaRenderer();
    this.fx = new FxManager(ARENA_W, ARENA_H, 0.5);
    this.fx.maxActive = 8;
    preloadAllSprites();

    this.phase = "lobby"; // "lobby" | "battle" | "ended"
    this.userPaused = false;
    this.modalPauseCount = 0;
    this.tutorialPause = false;
    this.rafId = null;
    this.lastTime = 0;
    this.lobbyTime = 0;

    // FPS tracking
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.fps = 60;

    // Active run state
    this.sector = SECTORS[save.selectedSector ?? 0] ?? SECTORS[0];
    this.isEndless = save.mode === "siege";
    this.resetRunState();
    this.bindPointer();
    this.resize();
  }

  get paused() {
    return this.userPaused || this.modalPauseCount > 0 || this.tutorialPause;
  }

  get speed() {
    return SPEED_LEVELS[this.save.speedIdx ?? 1] ?? 1;
  }

  syncSave(newSave) {
    this.save = newSave;
    this.sfx.setMuted(newSave.muted);
    this.sector = SECTORS[newSave.selectedSector ?? 0] ?? SECTORS[0];
    this.isEndless = newSave.mode === "siege";
  }

  resize() {
    const shell = this.canvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.canvas.width = Math.round(ARENA_W * dpr);
    this.canvas.height = Math.round(ARENA_H * dpr);
    this.dpr = dpr;

    if (this.lobbyCanvas && shell) {
      const rw = Math.max(320, shell.clientWidth || ARENA_W);
      const rh = Math.max(480, shell.clientHeight || 720);
      this.lobbyCanvas.width = Math.round(rw * Math.min(dpr, 1.25));
      this.lobbyCanvas.height = Math.round(rh * Math.min(dpr, 1.25));
    }
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.fpsFrames++;
      this.fpsTimer += rawDt;
      if (this.fpsTimer >= 0.45) {
        this.fps = Math.min(60, Math.round(this.fpsFrames / this.fpsTimer));
        this.fpsFrames = 0;
        this.fpsTimer = 0;
      }

      if (this.phase === "lobby") {
        this.lobbyTime += rawDt;
        this.arena.drawLobbyScene(this.lobbyCanvas, this.lobbyTime, this.save.selectedSector ?? 0);
      } else if (this.phase === "battle") {
        if (!this.paused) {
          let remaining = rawDt * this.speed;
          while (remaining > 0.0001) {
            const step = Math.min(0.033, remaining);
            this.update(step);
            remaining -= step;
          }
        }
        this.render(this.paused ? 0 : rawDt);
        this.emitHud();
      } else if (this.phase === "ended") {
        this.render(0);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resetRunState() {
    const meta = computeMetaBonuses(this.save);
    this.meta = meta;
    this.time = 0;
    this.wallMaxHp = 100 + meta.wallHp;
    this.wallHp = this.wallMaxHp;
    this.wallShield = meta.wallShield;
    this.cores = 45 + meta.startCores;
    this.runMemory = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.cratesBroken = 0;
    this.bossKills = 0;
    this.pendingRelics = 0;
    this.heroChoicesOpen = false;

    this.shockCharge = Math.min(100, meta.shockInit);
    this.shockwave = null;
    this.overdriveLeft = 0;
    this.markAllLeft = 0;
    this.shake = 0;
    this.hitFlashWall = 0;
    this.banner = { text: "", timer: 0 };

    // Squad & Heroes
    this.squadCap = 4 + meta.extraCap;
    this.soldiers = [
      this.createSoldier("militia", 1),
      this.createSoldier("militia", 1),
      this.createSoldier("rifle", 1),
    ];
    this.heroes = [];
    this.layoutDefenders();

    // Turrets (Arc starts Lv.1, Frost locked at Lv.0)
    this.turrets = {
      arc: { id: "arc", lv: 1, cd: 0.4, recoil: 0, dmgDealt: 0 },
      frost: { id: "frost", lv: 0, cd: 0.6, recoil: 0, dmgDealt: 0 },
    };

    // Equipped shop items (up to 4) & collected relics
    this.items = [];
    this.relics = [];
    this.relicBuff = {
      dmgMult: 0,
      fireRate: 0,
      crit: 0,
      critDmg: 0,
      ignoreArmor: false,
      splashChance: 0,
      shockCharge: 0,
      shockDmg: 0,
      shockKb: 0,
      shockHeal: 0,
      shockRefund: 0,
      chillChance: 0,
      crateMult: 0,
      coreMult: 0,
      turretMult: 0,
      bossMult: 0,
      focusBonus: 0,
      nonFocusPenalty: 0,
    };

    this.synergies = computeActiveSynergies(this.soldiers, this.heroes);

    // Entities & VFX pools
    this.enemies = [];
    this.boss = null;
    this.crates = [];
    this.projectiles = [];
    this.enemyShots = [];
    this.beams = []; // lightning/laser visual arcs
    this.rings = []; // expanding frost/blast rings
    this.particles = [];
    this.floatTexts = [];
    this.uid = 1;

    // DPS ledger
    this.damageBySource = {};
    this.recentDmg = []; // [{t, v}] for 3-second rolling DPS
    this.peakDps = 0;

    // Aiming state
    this.pointerDown = false;
    this.focusTarget = null;
    this.manualAim = null;
    this.reticlePulse = 0;

    // Wave controller
    this.waveNum = 1;
    this.waveRemaining = 0;
    this.waveTimer = 0;
    this.wavePlan = null;
    this.spawnIdx = 0;
    this.crateIdx = 0;
    this.betweenWaveLeft = 0;

    this.fx.clearActive();
  }

  createSoldier(id, lv = 1) {
    const def = SOLDIER_MAP[id] ?? SOLDIER_MAP.militia;
    return {
      uid: this.uid++,
      id: def.id,
      lv,
      cd: 0.15 + Math.random() * 0.25,
      repairCd: def.repairEvery ?? 0,
      x: ARENA_W / 2,
      y: 556,
      recoil: 0,
      dmgDealt: 0,
    };
  }

  layoutDefenders() {
    const n = this.soldiers.length;
    const minX = 74;
    const maxX = ARENA_W - 74;
    const span = Math.max(0, maxX - minX);
    const cols = Math.min(n, 7);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const inRow = row === Math.floor((n - 1) / cols) ? n - row * cols : cols;
      const t = inRow === 1 ? 0.5 : col / (inRow - 1);
      this.soldiers[i].x = minX + t * span;
      this.soldiers[i].y = row === 0 ? 542 : 582;
    }
    if (this.heroes[0]) {
      this.heroes[0].x = 34;
      this.heroes[0].y = 584;
    }
    if (this.heroes[1]) {
      this.heroes[1].x = ARENA_W - 34;
      this.heroes[1].y = 584;
    }
  }

  startRun(sectorId, mode = "standard") {
    this.sfx.unlock();
    this.sector = SECTORS[sectorId] ?? SECTORS[0];
    this.isEndless = mode === "siege";
    this.save.selectedSector = this.sector.id;
    this.save.mode = mode;
    writeSave(this.save);

    this.phase = "battle";
    this.userPaused = false;
    this.modalPauseCount = 0;
    this.tutorialPause = false;
    this.resetRunState();
    this.startWave(1);
    this.cb.onToast?.(`第 ${this.sector.code} 战区`, `${this.sector.name} · ${this.isEndless ? "围城无尽" : "标准坚守"}`);
  }

  returnToLobby() {
    this.phase = "lobby";
    this.userPaused = false;
    this.modalPauseCount = 0;
    this.tutorialPause = false;
    this.fx.clearActive();
    this.cb.onReturnLobby?.();
  }

  setModalPause(open) {
    if (open) this.modalPauseCount++;
    else this.modalPauseCount = Math.max(0, this.modalPauseCount - 1);
  }

  togglePause() {
    if (this.phase !== "battle") return;
    this.userPaused = !this.userPaused;
    this.sfx.play("uiClick");
    this.cb.onPauseChange?.(this.userPaused);
  }

  dismissTutorial() {
    this.tutorialPause = false;
    this.save.tutorialDone = true;
    writeSave(this.save);
    this.cb.onTutorial?.(null);
  }

  cycleSpeed() {
    this.save.speedIdx = ((this.save.speedIdx ?? 1) + 1) % SPEED_LEVELS.length;
    writeSave(this.save);
    this.sfx.play("uiClick");
    this.emitHud(true);
  }

  toggleAutoAim() {
    this.save.autoAim = !this.save.autoAim;
    writeSave(this.save);
    this.sfx.play("uiClick");
    this.emitHud(true);
  }

  toggleAutoShock() {
    this.save.autoShock = !this.save.autoShock;
    writeSave(this.save);
    this.sfx.play("uiClick");
    this.emitHud(true);
  }

  showBanner(text, dur = 2.6) {
    this.banner = { text, timer: dur };
  }

  // ---------- Aggregated Combat Stats ----------
  getComputedStats() {
    let dmgMult = 1 + this.meta.dmgMult + this.relicBuff.dmgMult;
    let fireRate = 1 + this.meta.fireRate + this.relicBuff.fireRate;
    let crit = 0.05 + this.relicBuff.crit;
    let critDmg = 1.65 + this.relicBuff.critDmg;
    let chillBonus = this.meta.cryoSlowBonus;
    let chainChance = 0;
    let coreMult = 1 + this.meta.coreMult + this.relicBuff.coreMult;
    let bossMult = 1 + this.meta.bossMult + this.relicBuff.bossMult;
    let crateMult = 1 + this.meta.crateMult + this.relicBuff.crateMult;
    let wallRegen = this.meta.waveRepair;
    let waveShield = 0;
    let wallDr = 0;

    for (const it of this.items) {
      const s = it.stats || {};
      if (s.dmgMult) dmgMult += s.dmgMult;
      if (s.fireRate) fireRate += s.fireRate;
      if (s.crit) crit += s.crit;
      if (s.critDmg) critDmg += s.critDmg;
      if (s.chillBonus) chillBonus += s.chillBonus;
      if (s.chainChance) chainChance = Math.min(0.85, chainChance + s.chainChance);
      if (s.coreBonus) coreMult += s.coreBonus;
      if (s.bossMult) bossMult += s.bossMult;
      if (s.wallRegen) wallRegen += s.wallRegen;
      if (s.shieldGain) waveShield += s.shieldGain;
    }

    const sb = this.meta.synBoost;
    let nearWallMult = 1;
    let superconduct = false;
    let blastScale = 1;
    let burnBonus = 0;

    for (const syn of this.synergies) {
      if (!syn.active) continue;
      if (syn.id === "assault") fireRate += (syn.tier >= 2 ? 0.35 : 0.15) * sb;
      if (syn.id === "heavy") nearWallMult += (syn.tier >= 2 ? 0.65 : 0.3) * sb;
      if (syn.id === "superconduct") superconduct = true;
      if (syn.id === "scorched") {
        blastScale += (syn.tier >= 2 ? 0.48 : 0.28) * sb;
        burnBonus += syn.tier >= 2 ? 6 : 3;
      }
      if (syn.id === "precision") {
        crit += (syn.tier >= 2 ? 0.28 : 0.16) * sb;
        bossMult += 0.3 * sb;
        crateMult += 0.25 * sb;
      }
      if (syn.id === "bulwark") {
        waveShield += Math.round(20 * sb);
        wallDr = Math.min(0.45, 0.2 * sb);
      }
    }

    if (this.overdriveLeft > 0) fireRate += 0.55;

    return {
      dmgMult,
      fireRate,
      crit: Math.min(0.95, crit),
      critDmg,
      chillBonus,
      chainChance,
      coreMult,
      bossMult,
      crateMult,
      wallRegen,
      waveShield,
      wallDr,
      nearWallMult,
      superconduct,
      blastScale,
      burnBonus,
    };
  }

  refreshSynergies() {
    this.synergies = computeActiveSynergies(this.soldiers, this.heroes);
  }

  // ---------- Pointer / Aiming ----------
  toArenaCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H;
    return { x: Math.max(8, Math.min(ARENA_W - 8, x)), y: Math.max(20, Math.min(WALL_Y - 4, y)) };
  }

  pickTargetAt(x, y, tapStrike = false) {
    // 1. Check active Boss Weakpoint first (rewarding manual click-to-interrupt!)
    if (this.boss && this.boss.hp > 0 && this.boss.telegraph > 0) {
      const wpX = this.boss.x;
      const wpY = this.boss.y + 4;
      if (Math.hypot(x - wpX, y - wpY) <= 44) {
        this.focusTarget = this.boss;
        this.manualAim = { x: wpX, y: wpY };
        this.reticlePulse = 1;
        if (tapStrike) {
          const strike = Math.round((16 + this.waveNum * 4) * (1 + this.meta.bossMult));
          this.damageEnemy(this.boss, strike, true, "weakpoint", "指挥点射");
          this.boss.poise -= strike;
          this.sfx.play("weakpointHit");
          if (this.boss.poise <= 0) this.interruptBoss();
        }
        return;
      }
    }

    // 2. Check Supply Crates within 40px
    let best = null;
    let bestDist = 42;
    for (const c of this.crates) {
      if (c.hp <= 0) continue;
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best) {
      this.focusTarget = best;
      this.manualAim = { x: best.x, y: best.y };
      this.reticlePulse = 1;
      if (tapStrike) {
        this.sfx.play("crateHit");
        // Small tactile tap assist on crate
        this.damageCrate(best, 2 + Math.floor(this.waveNum * 0.5), "指挥集火");
      }
      return;
    }

    // 3. Check Enemies & Boss within 38px
    best = null;
    bestDist = 38;
    const candidates = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
    for (const e of candidates) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(x - e.x, y - e.y);
      if (d < bestDist + (e.radius ?? 14) * 0.4) {
        bestDist = d;
        best = e;
      }
    }
    if (best) {
      this.focusTarget = best;
      this.manualAim = { x: best.x, y: best.y };
      this.reticlePulse = 1;
    } else {
      this.focusTarget = null;
      this.manualAim = { x, y };
      this.reticlePulse = 0.65;
    }
  }

  bindPointer() {
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.phase !== "battle" || this.paused) return;
      this.sfx.unlock();
      this.pointerDown = true;
      const pt = this.toArenaCoords(e.clientX, e.clientY);
      this.pickTargetAt(pt.x, pt.y, true);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.pointerDown || this.phase !== "battle" || this.paused) return;
      const pt = this.toArenaCoords(e.clientX, e.clientY);
      this.pickTargetAt(pt.x, pt.y, false);
    });
    const up = () => { this.pointerDown = false; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  // ---------- Wave Spawning ----------
  startWave(num) {
    this.waveNum = num;
    this.waveTimer = 0;
    this.spawnIdx = 0;
    this.crateIdx = 0;
    this.betweenWaveLeft = 0;
    this.wavePlan = buildWavePlan(this.sector, num, this.isEndless);
    this.waveRemaining = this.wavePlan.totalCount;

    const st = this.getComputedStats();
    if (num > 1 && st.wallRegen > 0) this.healWall(st.wallRegen, 0, 0);
    if (st.waveShield > 0) this.wallShield = Math.min(this.wallMaxHp * 0.6, Math.max(this.wallShield, st.waveShield));

    if (this.wavePlan.isBossWave) {
      this.spawnBoss(this.wavePlan.bossId, this.wavePlan.bossHpMult);
      this.showBanner(`第 ${num} 波 · 首领来袭!`, 3.2);
    } else if (this.wavePlan.isRush) {
      this.showBanner(`第 ${num} 波 · 狂奔尸潮!`, 2.8);
    } else {
      this.showBanner(`第 ${num} 波`, 2.1);
    }
  }

  spawnEnemy(type, hpMult, xOverride = null, yOverride = null) {
    const def = ENEMIES[type] ?? ENEMIES.shambler;
    const rb = getRoadBoundsAtY(ROAD_TOP_Y + 8);
    const x = xOverride ?? (rb.left + 22 + Math.random() * Math.max(20, rb.width - 44));
    const y = yOverride ?? (ROAD_TOP_Y + 6 + Math.random() * 14);
    const maxHp = Math.round(def.hp * hpMult);
    this.enemies.push({
      uid: this.uid++,
      kind: "enemy",
      id: def.id,
      name: def.name,
      hp: maxHp,
      maxHp,
      speed: def.speed * (0.94 + Math.random() * 0.12),
      dmg: def.dmg,
      core: def.core,
      mem: def.mem,
      radius: def.radius,
      armor: def.armor ?? 0,
      ranged: Boolean(def.ranged),
      stopY: def.stopY ?? 0,
      shootCd: def.shootCd ?? 2.6,
      zigZag: Boolean(def.zigZag),
      explodeWall: Boolean(def.explodeWall),
      elite: Boolean(def.elite),
      x,
      y,
      baseX: x,
      phase: Math.random() * Math.PI * 2,
      flash: 0,
      chill: 0,
      chillSlow: 0,
      burn: 0,
      burnDps: 0,
      stun: 0,
      mark: 0,
      kb: 0,
      attackCd: 0.7,
    });
  }

  spawnBoss(bossId, hpMult = 1) {
    const def = BOSSES[bossId] ?? BOSSES.saw_miner;
    const maxHp = Math.round(def.hp * hpMult);
    this.boss = {
      uid: this.uid++,
      kind: "boss",
      id: def.id,
      name: def.name,
      tag: def.tag,
      hp: maxHp,
      maxHp,
      speed: def.speed,
      dmg: def.dmg,
      core: def.core,
      mem: def.mem,
      radius: def.radius,
      armor: def.armor ?? 0,
      weakpointCd: def.weakpointCd,
      chargeDur: def.chargeDur,
      weakpointHp: Math.round(def.weakpointHp * hpMult),
      telegraphText: def.telegraphText,
      summonType: def.summonType ?? null,
      summonCd: 7.5,
      x: ARENA_W / 2,
      y: ROAD_TOP_Y + 26,
      flash: 0,
      chill: 0,
      chillSlow: 0,
      burn: 0,
      burnDps: 0,
      stun: 0,
      mark: 0,
      telegraph: 0,
      telegraphTimer: 5.5,
      poise: 0,
      maxPoise: Math.round(def.weakpointHp * hpMult),
      vuln: 0,
      enraged: false,
      attackCd: 1.5,
    };
  }

  spawnCrate(spec) {
    const x = Math.max(76, Math.min(ARENA_W - 76, spec.x));
    const def = spec.kind === "recruit" ? SOLDIER_MAP[spec.soldierId] : null;
    this.crates.push({
      uid: this.uid++,
      kind: "crate",
      crateType: spec.kind, // "recruit" | "hero" | "relic"
      soldierId: spec.soldierId ?? null,
      label: spec.kind === "hero" ? "★ 英雄箱" : spec.kind === "relic" ? "空投遗物" : `入队 ${def?.name ?? "援军"}`,
      hp: spec.hp,
      maxHp: spec.hp,
      x,
      y: ROAD_TOP_Y + 12,
      speed: spec.kind === "hero" ? 21 : spec.kind === "relic" ? 25 : 23,
      radius: 26,
      flash: 0,
      tutorial: Boolean(spec.tutorial),
      tutShown: false,
    });
  }

  // ---------- Main Update Loop ----------
  update(dt) {
    this.time += dt;
    this.waveTimer += dt;
    if (this.banner.timer > 0) this.banner.timer = Math.max(0, this.banner.timer - dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.hitFlashWall > 0) this.hitFlashWall = Math.max(0, this.hitFlashWall - dt * 3.5);
    if (this.overdriveLeft > 0) this.overdriveLeft = Math.max(0, this.overdriveLeft - dt);
    if (this.markAllLeft > 0) this.markAllLeft = Math.max(0, this.markAllLeft - dt);
    if (this.reticlePulse > 0) this.reticlePulse = Math.max(0, this.reticlePulse - dt * 2.2);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Spawn scheduled enemies & crates
    if (this.wavePlan) {
      while (this.spawnIdx < this.wavePlan.spawns.length && this.waveTimer >= this.wavePlan.spawns[this.spawnIdx].time) {
        const sp = this.wavePlan.spawns[this.spawnIdx++];
        this.spawnEnemy(sp.type, sp.hpMult);
      }
      while (this.crateIdx < this.wavePlan.crates.length && this.waveTimer >= this.wavePlan.crates[this.crateIdx].time) {
        const cs = this.wavePlan.crates[this.crateIdx++];
        this.spawnCrate(cs);
      }
    }

    // Passive Shockwave charge
    const chargeMult = 1 + this.meta.shockRate + this.relicBuff.shockCharge;
    this.shockCharge = Math.min(100, this.shockCharge + 2.6 * chargeMult * dt);
    if (this.save.autoShock && this.shockCharge >= 100 && (this.enemies.length > 0 || this.boss)) {
      this.triggerShockwave();
    }

    const st = this.getComputedStats();

    // Update Crates (and Wave 1 tutorial check)
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 6);
      c.y += c.speed * dt;
      if (c.tutorial && !c.tutShown && !this.save.tutorialDone && c.y >= 175) {
        c.tutShown = true;
        this.tutorialPause = true;
        this.cb.onTutorial?.({
          crateX: c.x,
          crateY: c.y,
          title: "集火补给箱",
          text: "点按发光的补给箱集中火力击破，即可招募援军；也可在左下角开启自动瞄准省心战斗。",
        });
      }
      if (c.y >= WALL_Y - 22) {
        this.crates.splice(i, 1);
        if (this.focusTarget === c) this.focusTarget = null;
      }
    }

    // Clear stale focus target
    if (this.focusTarget && (this.focusTarget.hp <= 0 || (!this.enemies.includes(this.focusTarget) && !this.crates.includes(this.focusTarget) && this.focusTarget !== this.boss))) {
      this.focusTarget = null;
    }

    this.updateDefenders(dt, st);
    this.updateTurrets(dt, st);
    this.updateProjectiles(dt, st);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateEnemyShots(dt);
    this.updateShockwave(dt, st);
    this.updateFx(dt);

    // Prune rolling 3s DPS window
    while (this.recentDmg.length > 0 && this.time - this.recentDmg[0].t > 3.0) {
      this.recentDmg.shift();
    }
    const curDps = this.getRollingDps();
    if (curDps > this.peakDps) this.peakDps = curDps;

    // Check Wave Clear
    const spawnsDone = !this.wavePlan || this.spawnIdx >= this.wavePlan.spawns.length;
    const allDead = this.enemies.length === 0 && !this.boss;
    if (spawnsDone && allDead) {
      if (!this.isEndless && this.waveNum >= this.sector.waves) {
        this.finishRun(true);
        return;
      }
      if (this.betweenWaveLeft <= 0) {
        this.betweenWaveLeft = 2.0;
        if (this.pendingRelics > 0) {
          this.openRelicModal();
        }
      } else {
        this.betweenWaveLeft -= dt;
        if (this.betweenWaveLeft <= 0) {
          this.startWave(this.waveNum + 1);
        }
      }
    }
  }

  getRollingDps() {
    let sum = 0;
    for (let i = 0; i < this.recentDmg.length; i++) sum += this.recentDmg[i].v;
    const windowSec = Math.min(3.0, Math.max(1.0, this.time));
    return Math.round(sum / windowSec);
  }

  chooseUnitTarget() {
    if (this.focusTarget && this.focusTarget.hp > 0) {
      return { target: this.focusTarget, manual: true };
    }
    if (this.manualAim && !this.save.autoAim) {
      // Find nearest entity to manual reticle, else fall back to closest to wall
      let near = null;
      let nd = 75;
      const list = this.boss && this.boss.hp > 0 ? [...this.crates, ...this.enemies, this.boss] : [...this.crates, ...this.enemies];
      for (const e of list) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - this.manualAim.x, e.y - this.manualAim.y);
        if (d < nd) { nd = d; near = e; }
      }
      if (near) return { target: near, manual: true };
    }
    // Auto target priority: low-HP recruit/hero crate > closest enemy to wall > boss
    if (this.crates.length > 0 && this.save.autoAim) {
      const heroCrate = this.crates.find((c) => c.crateType === "hero" && c.y > 110);
      if (heroCrate) return { target: heroCrate, manual: false };
      const nearCrate = this.crates.find((c) => c.y > 130 && c.y < 395);
      if (nearCrate) return { target: nearCrate, manual: false };
    }
    let threat = null;
    let maxY = -1;
    for (const e of this.enemies) {
      if (e.hp > 0 && e.y > maxY) {
        maxY = e.y;
        threat = e;
      }
    }
    if (this.boss && this.boss.hp > 0 && (!threat || this.boss.telegraph > 0 || this.boss.y > maxY - 40)) {
      threat = this.boss;
    }
    return { target: threat, manual: false };
  }

  updateDefenders(dt, st) {
    const pick = this.chooseUnitTarget();
    const target = pick.target;
    const modeRate = pick.manual ? 1.0 : this.save.autoAim ? 0.7 : 0.8;

    // Soldiers
    for (const s of this.soldiers) {
      const def = SOLDIER_MAP[s.id];
      if (!def) continue;
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 6);
      if (def.repairEvery) {
        s.repairCd -= dt;
        if (s.repairCd <= 0) {
          s.repairCd = def.repairEvery;
          this.healWall(def.repairHp + this.meta.repairBonus, 0, def.repairShield);
          this.spawnFloat(s.x, s.y - 22, `+${def.repairHp + this.meta.repairBonus}城防`, "#6ee7b7", 11);
        }
      }
      s.cd -= dt * st.fireRate * modeRate;
      if (s.cd <= 0 && target) {
        s.cd = def.interval * (0.94 + Math.random() * 0.12);
        s.recoil = 1;
        this.fireUnit(s, def, target, st, pick.manual, false);
      }
    }

    // Commander Heroes
    for (const h of this.heroes) {
      const def = HERO_MAP[h.id];
      if (!def) continue;
      if (h.recoil > 0) h.recoil = Math.max(0, h.recoil - dt * 6);
      if (h.skillCd > 0) h.skillCd = Math.max(0, h.skillCd - dt);
      h.cd -= dt * st.fireRate * modeRate;
      if (h.cd <= 0 && target) {
        h.cd = def.interval;
        h.recoil = 1;
        this.fireUnit(h, def, target, st, pick.manual, true);
      }
    }
  }

  fireUnit(unit, def, target, st, isManual, isHero) {
    const classDmg = isHero ? this.meta.heroDmg : (this.meta.classDmg[def.id] ?? 0);
    const classCrit = isHero ? 0.05 : (this.meta.classCrit[def.id] ?? 0);
    const lvScale = 1 + (unit.lv - 1) * 0.25;
    let baseDmg = def.dmg * lvScale * (st.dmgMult + classDmg);
    if (isManual && this.relicBuff.focusBonus > 0) baseDmg *= 1 + this.relicBuff.focusBonus;
    if (!isManual && this.relicBuff.nonFocusPenalty > 0) baseDmg *= Math.max(0.5, 1 - this.relicBuff.nonFocusPenalty);

    const critRate = Math.min(0.95, def.crit + st.crit + classCrit + (isManual ? 0.1 : 0));
    const isCrit = Math.random() < critRate;
    const dmg = Math.max(1, Math.round(baseDmg * (isCrit ? st.critDmg : 1)));
    const sourceKey = isHero ? `hero_${def.id}` : `sol_${def.id}`;
    const sourceName = isHero ? def.name : `${def.name}`;

    // Instant chain lightning weapons (Tesla / Leisun)
    if (def.chainCount) {
      this.sfx.play("tesla");
      this.fireChainLightning(unit.x, unit.y - 16, target, dmg, isCrit, def.chainCount, def.chainRange ?? 110, def.color ?? "#36e2c4", st, sourceKey, sourceName, def.armorShred);
      return;
    }

    const dx = target.x - unit.x;
    const dy = target.y - (unit.y - 16);
    const ang = Math.atan2(dy, dx);

    if (def.pellets) {
      this.sfx.play("shotgun");
      const n = def.pellets;
      const spread = 0.42;
      for (let i = 0; i < n; i++) {
        const a = ang + ((i / (n - 1)) - 0.5) * spread;
        this.projectiles.push({
          x: unit.x,
          y: unit.y - 16,
          vx: Math.cos(a) * (def.bulletSpeed ?? 520),
          vy: Math.sin(a) * (def.bulletSpeed ?? 520),
          dmg: Math.max(1, Math.round(dmg * 0.65)),
          isCrit,
          color: def.color,
          kind: def.projectile,
          knockback: (def.knockback ?? 0) * (1 + this.meta.shotgunKb),
          pierce: 1,
          splash: 0,
          sourceKey,
          sourceName,
          def,
          hitIds: new Set(),
        });
      }
      return;
    }

    const burst = def.burst ?? 1;
    if (def.id === "sniper") this.sfx.play("sniper");
    else if (def.id === "cryo" || def.id === "lingdu") this.sfx.play("cryo");
    else if (def.id === "mortar" || def.id === "chihu") this.sfx.play("mortar");
    else this.sfx.play("rifle");

    for (let b = 0; b < burst; b++) {
      const a = ang + (burst > 1 ? (b - (burst - 1) / 2) * 0.06 : 0);
      const speed = def.bulletSpeed ?? 600;
      const offset = b * 8;
      this.projectiles.push({
        x: unit.x + Math.cos(a) * offset,
        y: unit.y - 16 + Math.sin(a) * offset,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg: burst > 1 ? Math.max(1, Math.round(dmg * 0.72)) : dmg,
        isCrit,
        color: def.color ?? "#ffd25a",
        kind: def.projectile ?? "tracer",
        pierce: def.pierce ?? 1,
        splash: (def.splash ?? 0) * st.blastScale,
        knockback: def.knockback ?? 0,
        chillSec: def.chillSec ?? 0,
        chillSlow: Math.min(0.68, (def.chillSlow ?? 0) + st.chillBonus),
        burnSec: def.burnSec ?? 0,
        burnDps: (def.burnDps ?? 0) + st.burnBonus,
        bossMult: def.bossMult ?? 1,
        crateMult: def.crateMult ?? 1,
        armorShred: Boolean(def.armorShred),
        sourceKey,
        sourceName,
        def,
        hitIds: new Set(),
      });
    }
  }

  fireChainLightning(sx, sy, first, dmg, isCrit, count, range, color, st, sourceKey, sourceName, shred) {
    const visited = new Set();
    let curX = sx;
    let curY = sy;
    let cur = first;
    for (let step = 0; step < count && cur; step++) {
      visited.add(cur.uid);
      this.beams.push({ x1: curX, y1: curY, x2: cur.x, y2: cur.y, color, life: 0.14 });
      if (cur.kind === "crate") {
        this.damageCrate(cur, Math.round(dmg * st.crateMult), sourceName, sourceKey);
      } else {
        let hitDmg = dmg;
        if (st.superconduct && cur.chill > 0) {
          hitDmg = Math.round(hitDmg * 1.55);
          this.spawnBurst(cur.x, cur.y, "#5cd8ff", 5);
        }
        this.damageEnemy(cur, hitDmg, isCrit, sourceKey, sourceName, shred);
      }
      curX = cur.x;
      curY = cur.y;

      // Pick next closest unvisited enemy/boss
      let next = null;
      let nd = range;
      const pool = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
      for (const e of pool) {
        if (e.hp <= 0 || visited.has(e.uid)) continue;
        const d = Math.hypot(e.x - curX, e.y - curY);
        if (d < nd) { nd = d; next = e; }
      }
      cur = next;
    }
  }

  updateTurrets(dt, st) {
    const mult = (1 + this.meta.turretMult + this.relicBuff.turretMult);
    // Left Arc Turret
    const arc = this.turrets.arc;
    if (arc.lv > 0) {
      if (arc.recoil > 0) arc.recoil = Math.max(0, arc.recoil - dt * 5);
      arc.cd -= dt * mult;
      if (arc.cd <= 0 && (this.enemies.length > 0 || this.boss)) {
        const ts = TURRETS.arc.statsAt(arc.lv);
        arc.cd = ts.interval;
        arc.recoil = 1;
        const pool = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
        let first = null;
        let maxY = -1;
        for (const e of pool) {
          if (e.hp > 0 && WALL_Y - e.y <= ts.range && e.y > maxY) {
            maxY = e.y;
            first = e;
          }
        }
        if (first) {
          this.sfx.play("tesla");
          const dmg = Math.round(ts.dmg * mult * (arc.lv >= 6 ? 1.4 : 1));
          this.fireChainLightning(34, WALL_Y - 12, first, dmg, false, ts.targets, 110, "#36e2c4", st, "turret_arc", "电弧塔", true);
          if (ts.slowSec > 0 && first.kind !== "crate") first.chill = Math.max(first.chill, ts.slowSec);
        }
      }
    }

    // Right Frost Ring Turret
    const fr = this.turrets.frost;
    if (fr.lv > 0) {
      if (fr.recoil > 0) fr.recoil = Math.max(0, fr.recoil - dt * 5);
      fr.cd -= dt * mult;
      if (fr.cd <= 0) {
        const ts = TURRETS.frost.statsAt(fr.lv);
        const pool = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
        const hits = pool.filter((e) => e.hp > 0 && WALL_Y - e.y <= ts.range).sort((a, b) => b.y - a.y).slice(0, ts.targets);
        if (hits.length > 0) {
          fr.cd = ts.interval;
          fr.recoil = 1;
          this.sfx.play("cryo");
          this.rings.push({ x: ARENA_W - 34, y: WALL_Y - 8, r: 10, maxR: ts.range * 0.72, color: "#5cd8ff", life: 0.42, maxLife: 0.42 });
          this.fx.spawn("ice/frost-nova", { x: ARENA_W - 34, y: WALL_Y - 24, maxLife: 0.55 });
          for (const e of hits) {
            e.chill = Math.max(e.chill, ts.slowSec);
            e.chillSlow = Math.max(e.chillSlow ?? 0, 0.45);
            if (e.mark < 1) e.mark = Math.max(e.mark, 0.8);
            this.damageEnemy(e, Math.round(ts.dmg * mult), false, "turret_frost", "霜环塔", true);
          }
        }
      }
    }
  }

  updateProjectiles(dt, st) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -16 || p.x > ARENA_W + 16 || p.y < 0 || p.y > ARENA_H) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let dead = false;
      // Hit crates first
      for (const c of this.crates) {
        if (c.hp <= 0 || p.hitIds.has(c.uid)) continue;
        if (Math.hypot(p.x - c.x, p.y - c.y) <= c.radius + 5) {
          p.hitIds.add(c.uid);
          const dmg = Math.round(p.dmg * st.crateMult * (p.crateMult ?? 1));
          this.damageCrate(c, dmg, p.sourceName, p.sourceKey);
          this.spawnBurst(p.x, p.y, "#ffd25a", 3);
          p.pierce--;
          if (p.pierce <= 0) { dead = true; break; }
        }
      }
      if (dead) { this.projectiles.splice(i, 1); continue; }

      // Hit enemies & boss
      const targets = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
      for (const e of targets) {
        if (e.hp <= 0 || p.hitIds.has(e.uid)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + 6) {
          p.hitIds.add(e.uid);
          let hitDmg = p.dmg;
          if (e.y >= NEAR_WALL_Y) hitDmg = Math.round(hitDmg * st.nearWallMult);
          if (e.kind === "boss") hitDmg = Math.round(hitDmg * st.bossMult * (p.bossMult ?? 1));
          if (p.chillSec > 0 || (st.chillBonus > 0 && Math.random() < 0.25) || Math.random() < this.relicBuff.chillChance) {
            e.chill = Math.max(e.chill, p.chillSec || 2.0);
            e.chillSlow = Math.max(e.chillSlow ?? 0, p.chillSlow || 0.25);
          }
          if (p.burnSec > 0) {
            e.burn = Math.max(e.burn, p.burnSec);
            e.burnDps = Math.max(e.burnDps ?? 0, p.burnDps || 5);
          }
          if (p.knockback > 0 && e.kind !== "boss") e.y = Math.max(ROAD_TOP_Y + 10, e.y - p.knockback);

          this.damageEnemy(e, hitDmg, p.isCrit, p.sourceKey, p.sourceName, p.armorShred || this.relicBuff.ignoreArmor);

          // Splash / HE relic explosion
          const doSplash = p.splash > 0 || Math.random() < this.relicBuff.splashChance;
          if (doSplash) {
            const rad = p.splash > 0 ? p.splash : 42;
            this.rings.push({ x: p.x, y: p.y, r: 8, maxR: rad, color: p.kind === "cryo" ? "#5cd8ff" : "#ff8c42", life: 0.25, maxLife: 0.25 });
            if (p.splash >= 50) this.fx.spawn("explosions/small-explosion", { x: p.x, y: p.y, maxLife: 0.45 });
            for (const other of targets) {
              if (other === e || other.hp <= 0) continue;
              if (Math.hypot(other.x - p.x, other.y - p.y) <= rad) {
                this.damageEnemy(other, Math.round(hitDmg * 0.58), false, p.sourceKey, p.sourceName, p.armorShred);
              }
            }
          }

          // Shop pulse_core chain lightning proc
          if (st.chainChance > 0 && Math.random() < st.chainChance) {
            this.fireChainLightning(p.x, p.y, e, Math.round(hitDmg * 0.55), false, 2, 95, "#36e2c4", st, p.sourceKey, p.sourceName, true);
          }

          p.pierce--;
          if (p.pierce <= 0) { dead = true; break; }
        }
      }
      if (dead) this.projectiles.splice(i, 1);
    }
  }

  recordDamage(sourceKey, sourceName, amount) {
    if (!this.damageBySource[sourceKey]) {
      this.damageBySource[sourceKey] = { key: sourceKey, name: sourceName, total: 0 };
    }
    this.damageBySource[sourceKey].total += amount;
    this.recentDmg.push({ t: this.time, v: amount });
  }

  damageCrate(crate, rawDmg, sourceName, sourceKey = "sol_militia") {
    if (crate.hp <= 0) return;
    const dmg = Math.max(1, rawDmg);
    crate.hp -= dmg;
    crate.flash = 1;
    this.recordDamage(sourceKey, sourceName, dmg);
    this.spawnFloat(crate.x + (Math.random() - 0.5) * 18, crate.y - 16, `${dmg}`, "#ffd25a", 10);
    if (crate.hp <= 0) {
      this.onCrateBroken(crate);
    }
  }

  onCrateBroken(crate) {
    this.cratesBroken++;
    this.save.stats.cratesBroken++;
    this.sfx.play("crateBreak");
    this.spawnBurst(crate.x, crate.y, crate.crateType === "hero" ? "#ffd25a" : "#36e2c4", 16);
    this.fx.spawn(crate.crateType === "hero" ? "holy/heal-aoe" : "pickups/collect-burst", { x: crate.x, y: crate.y, maxLife: 0.6 });
    const idx = this.crates.indexOf(crate);
    if (idx >= 0) this.crates.splice(idx, 1);
    if (this.focusTarget === crate) this.focusTarget = null;

    if (crate.tutorial && !this.save.tutorialDone) {
      this.save.tutorialDone = true;
      writeSave(this.save);
      this.cb.onTutorial?.(null);
    }

    if (crate.crateType === "recruit") {
      this.recruitSoldier(crate.soldierId || "rifle");
    } else if (crate.crateType === "hero") {
      if (this.heroes.length < 2) {
        this.openHeroChoiceModal();
      } else {
        // Already have 2 heroes: grant massive upgrade + cores!
        for (const h of this.heroes) h.lv++;
        this.cores += 140;
        this.showBanner("双雄晋升 +1Lv · 晶核+140!", 2.8);
      }
    } else if (crate.crateType === "relic") {
      this.pendingRelics++;
      this.cores += 45;
      this.showBanner("空投遗物就绪！点击「遗物可选」领取", 3.0);
    }
  }

  recruitSoldier(id) {
    const def = SOLDIER_MAP[id] ?? SOLDIER_MAP.rifle;
    this.sfx.play("recruit");
    if (this.soldiers.length < this.squadCap) {
      this.soldiers.push(this.createSoldier(id, 1));
      this.layoutDefenders();
      this.refreshSynergies();
      this.showBanner(`${def.name} · 入队 +1`, 2.4);
    } else {
      // Promote existing soldier of same class, or lowest level soldier
      const target = this.soldiers.find((s) => s.id === id) ?? [...this.soldiers].sort((a, b) => a.lv - b.lv)[0];
      target.lv++;
      this.showBanner(`${def.name} 晋升至 Lv.${target.lv}!`, 2.4);
    }
  }

  damageEnemy(e, rawDmg, isCrit, sourceKey, sourceName, ignoreArmor = false) {
    if (e.hp <= 0) return;
    let mult = 1;
    if (!ignoreArmor && e.armor > 0) mult *= 1 - e.armor;
    if (e.mark > 0 || this.markAllLeft > 0) mult *= 1.35;
    if (e.vuln > 0) mult *= 1.45;
    const dmg = Math.max(1, Math.round(rawDmg * mult));
    e.hp -= dmg;
    e.flash = 1;
    this.recordDamage(sourceKey, sourceName, dmg);

    if (e.kind === "boss" && e.telegraph > 0) {
      e.poise -= dmg;
      if (e.poise <= 0) this.interruptBoss();
    }

    this.spawnFloat(e.x + (Math.random() - 0.5) * 14, e.y - e.radius, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? "#ffd25a" : "#f1f5f9", isCrit ? 13 : 10);

    if (e.hp <= 0) {
      if (e.kind === "boss") this.onBossKilled(e);
      else this.onEnemyKilled(e);
    }
  }

  onEnemyKilled(e) {
    this.kills++;
    this.combo++;
    this.comboTimer = 2.6;
    const st = this.getComputedStats();
    const coreGain = Math.round(e.core * st.coreMult);
    this.cores += coreGain;
    this.runMemory += e.mem * this.meta.memMult;
    this.shockCharge = Math.min(100, this.shockCharge + 2.2 * (1 + this.meta.shockRate + this.relicBuff.shockCharge));
    this.spawnBurst(e.x, e.y, e.chill > 0 ? "#5cd8ff" : "#f0b63a", e.elite ? 14 : 6);
    if (e.elite) this.fx.spawn("explosions/small-explosion", { x: e.x, y: e.y, maxLife: 0.45 });

    const idx = this.enemies.indexOf(e);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this.waveRemaining = Math.max(0, this.waveRemaining - 1);
  }

  onBossKilled(b) {
    this.kills++;
    this.bossKills++;
    this.combo += 5;
    this.comboTimer = 3.2;
    const st = this.getComputedStats();
    this.cores += Math.round(b.core * st.coreMult);
    this.runMemory += b.mem * this.meta.memMult;
    this.shockCharge = Math.min(100, this.shockCharge + 25);
    this.shake = 12;
    this.fx.spawn("explosions/big-explosion", { x: b.x, y: b.y, maxLife: 0.85 });
    this.sfx.play("bossInterrupt");
    this.boss = null;
    this.waveRemaining = Math.max(0, this.waveRemaining - 1);
    this.showBanner(`首领 ${b.name} 已被歼灭!`, 3.0);
  }

  interruptBoss() {
    if (!this.boss) return;
    this.boss.telegraph = 0;
    this.boss.stun = 2.6;
    this.boss.vuln = 4.0;
    this.boss.telegraphTimer = this.boss.weakpointCd;
    this.cores += 30;
    this.shake = 9;
    this.sfx.play("bossInterrupt");
    this.fx.spawn("explosions/plasma-explosion", { x: this.boss.x, y: this.boss.y, maxLife: 0.65 });
    this.showBanner("破绽打断！首领眩晕易伤 · +30晶核", 2.6);
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 7);
      if (e.chill > 0) {
        e.chill -= dt;
        if (e.chill <= 0) e.chillSlow = 0;
      }
      if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.burn > 0) {
        e.burn -= dt;
        const bd = e.burnDps * dt;
        e.hp -= bd;
        if (e.hp <= 0) { this.onEnemyKilled(e); continue; }
      }

      const slowFactor = e.chill > 0 ? 1 - Math.min(0.68, e.chillSlow || 0.35) : 1;
      if (e.ranged && e.y >= e.stopY) {
        e.shootCd -= dt * slowFactor;
        if (e.shootCd <= 0) {
          e.shootCd = 2.7;
          this.enemyShots.push({ x: e.x, y: e.y + 8, vy: 155, dmg: e.dmg, color: "#a3e635" });
        }
        continue;
      }

      if (e.y < WALL_Y - e.radius - 4) {
        e.y += e.speed * slowFactor * dt;
        const rb = getRoadBoundsAtY(e.y);
        if (e.zigZag) {
          e.phase += dt * 4.2;
          e.x = Math.max(rb.left + e.radius, Math.min(rb.right - e.radius, e.x + Math.sin(e.phase) * 34 * dt));
        } else {
          e.x = Math.max(rb.left + e.radius, Math.min(rb.right - e.radius, e.x));
        }
      } else {
        if (e.explodeWall) {
          this.damageWall(e.dmg);
          this.fx.spawn("explosions/small-explosion", { x: e.x, y: WALL_Y - 12, maxLife: 0.45 });
          this.enemies.splice(i, 1);
          this.waveRemaining = Math.max(0, this.waveRemaining - 1);
        } else {
          e.attackCd -= dt * slowFactor;
          if (e.attackCd <= 0) {
            e.attackCd = 1.1;
            this.damageWall(e.dmg);
          }
        }
      }
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    if (!b || b.hp <= 0) return;
    if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 6);
    if (b.chill > 0) b.chill = Math.max(0, b.chill - dt);
    if (b.vuln > 0) b.vuln = Math.max(0, b.vuln - dt);
    if (b.stun > 0) { b.stun -= dt; return; }
    if (b.burn > 0) {
      b.burn -= dt;
      b.hp -= b.burnDps * dt;
      if (b.hp <= 0) { this.onBossKilled(b); return; }
    }

    if (!b.enraged && b.hp <= b.maxHp * 0.45) {
      b.enraged = true;
      b.speed *= 1.32;
      this.showBanner(`首领 ${b.name} 进入狂暴!`, 2.6);
    }

    const slow = b.chill > 0 ? 0.72 : 1;
    if (b.y < 290) {
      b.y += b.speed * slow * dt;
    }

    // Periodic minions for later bosses
    if (b.summonType) {
      b.summonCd -= dt;
      if (b.summonCd <= 0) {
        b.summonCd = 9.0;
        for (let k = -1; k <= 1; k += 2) {
          this.spawnEnemy(b.summonType, this.sector.hpScale * 1.1, b.x + k * 46, b.y + 18);
        }
      }
    }

    // Telegraph Weakpoint Charge
    if (b.telegraph > 0) {
      b.telegraph -= dt;
      if (b.telegraph <= 0) {
        this.damageWall(b.dmg);
        this.shake = 10;
        this.fx.spawn("explosions/big-explosion", { x: b.x, y: WALL_Y - 12, maxLife: 0.65 });
        b.telegraphTimer = b.weakpointCd;
      }
    } else {
      b.telegraphTimer -= dt;
      if (b.telegraphTimer <= 0) {
        b.telegraph = b.chargeDur;
        b.poise = b.maxPoise;
        this.showBanner(b.telegraphText, 2.8);
      }
    }
  }

  updateEnemyShots(dt) {
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      s.y += s.vy * dt;
      if (s.y >= WALL_Y - 4) {
        this.damageWall(s.dmg);
        this.spawnBurst(s.x, WALL_Y - 6, s.color, 5);
        this.enemyShots.splice(i, 1);
      }
    }
  }

  damageWall(rawDmg) {
    const st = this.getComputedStats();
    let dmg = Math.max(1, Math.round(rawDmg * (1 - st.wallDr)));
    if (this.wallShield > 0) {
      const absorbed = Math.min(this.wallShield, dmg);
      this.wallShield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      this.wallHp = Math.max(0, this.wallHp - dmg);
      this.hitFlashWall = 1;
      this.shake = Math.max(this.shake, 5);
      this.sfx.play("wallHit");
    }
    this.shockCharge = Math.min(100, this.shockCharge + 5);
    if (this.wallHp <= 0) {
      this.finishRun(false);
    }
  }

  healWall(hpGain = 0, maxHpGain = 0, shieldGain = 0) {
    if (maxHpGain > 0) this.wallMaxHp += maxHpGain;
    if (hpGain > 0) this.wallHp = Math.min(this.wallMaxHp, this.wallHp + hpGain);
    if (shieldGain > 0) this.wallShield = Math.min(this.wallMaxHp * 0.75, this.wallShield + shieldGain);
  }

  // ---------- Active Skills & Shockwave ----------
  triggerShockwave() {
    if (this.phase !== "battle" || this.shockCharge < 100 || this.shockwave) return false;
    this.shockCharge = Math.round(this.relicBuff.shockRefund * 100);
    this.shockwave = { y: WALL_Y, speed: 680, hitIds: new Set() };
    this.shake = 8;
    this.sfx.play("shockwave");
    if (this.relicBuff.shockHeal > 0) this.healWall(this.relicBuff.shockHeal, 0, 0);
    this.fx.spawn("lightning/thunderclap", { x: ARENA_W / 2, y: WALL_Y - 40, maxLife: 0.5 });
    return true;
  }

  updateShockwave(dt, st) {
    if (!this.shockwave) return;
    this.shockwave.y -= this.shockwave.speed * dt;
    const baseDmg = (22 + this.waveNum * 8 + this.turrets.arc.lv * 6) * st.dmgMult * (1 + this.relicBuff.shockDmg);
    const kb = 115 * (1 + this.relicBuff.shockKb);

    const targets = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;
    for (const e of targets) {
      if (e.hp <= 0 || this.shockwave.hitIds.has(e.uid)) continue;
      if (Math.abs(e.y - this.shockwave.y) < 32) {
        this.shockwave.hitIds.add(e.uid);
        if (e.kind === "boss") {
          this.damageEnemy(e, Math.round(baseDmg * 2.8), true, "shockwave", "震荡波", true);
          if (e.telegraph > 0) this.interruptBoss();
          e.y = Math.max(ROAD_TOP_Y + 24, e.y - 26);
        } else {
          const mult = e.y >= NEAR_WALL_Y ? 1.5 : 1;
          this.damageEnemy(e, Math.round(baseDmg * mult), true, "shockwave", "震荡波", true);
          e.y = Math.max(ROAD_TOP_Y + 12, e.y - kb);
          e.stun = Math.max(e.stun, 0.45);
        }
      }
    }
    if (this.shockwave.y < ROAD_TOP_Y - 20) this.shockwave = null;
  }

  castHeroSkill(slotIdx) {
    const h = this.heroes[slotIdx];
    if (!h || h.skillCd > 0 || this.phase !== "battle") return false;
    const def = HERO_MAP[h.id];
    const cdr = Math.min(0.45, this.meta.heroCdr);
    h.skillCd = def.skillCd * (1 - cdr);
    const st = this.getComputedStats();
    const power = (1 + this.meta.heroDmg) * st.dmgMult;

    this.showBanner(`${def.name} · ${def.skillName}!`, 2.2);
    this.shake = 6;
    const pool = this.boss && this.boss.hp > 0 ? [...this.enemies, this.boss] : this.enemies;

    if (def.id === "baiya") {
      this.markAllLeft = 5.0;
      this.sfx.play("sniper");
      for (const e of pool) e.mark = Math.max(e.mark, 5.0);
    } else if (def.id === "tiezhen") {
      this.healWall(0, 0, 24);
      this.sfx.play("shockwave");
      this.rings.push({ x: ARENA_W / 2, y: WALL_Y - 12, r: 20, maxR: 230, color: "#6ee7b7", life: 0.45, maxLife: 0.45 });
      for (const e of pool) {
        if (e.y >= NEAR_WALL_Y - 60 && e.kind !== "boss") e.y = Math.max(ROAD_TOP_Y + 18, e.y - 120);
        this.damageEnemy(e, Math.round(28 * power), false, `hero_${def.id}`, def.name, true);
      }
    } else if (def.id === "lingdu") {
      this.sfx.play("cryo");
      this.fx.spawn("ice/frost-nova", { x: ARENA_W / 2, y: 290, maxLife: 0.7 });
      for (const e of pool) {
        e.chill = Math.max(e.chill, 3.2);
        e.stun = Math.max(e.stun, e.kind === "boss" ? 1.0 : 2.6);
        this.damageEnemy(e, Math.round(40 * power), true, `hero_${def.id}`, def.name, true);
      }
    } else if (def.id === "chihu") {
      this.sfx.play("mortar");
      for (let i = 0; i < 7; i++) {
        const bx = 76 + (i % 4) * 76 + (Math.random() - 0.5) * 28;
        const by = 180 + Math.floor(i / 4) * 145 + (Math.random() - 0.5) * 40;
        this.rings.push({ x: bx, y: by, r: 8, maxR: 72, color: "#ea4348", life: 0.35, maxLife: 0.35 });
        this.fx.spawn("explosions/small-explosion", { x: bx, y: by, maxLife: 0.5 });
        for (const e of pool) {
          if (Math.hypot(e.x - bx, e.y - by) <= 78) {
            e.burn = Math.max(e.burn, 3.2);
            e.burnDps = Math.max(e.burnDps ?? 0, 10);
            this.damageEnemy(e, Math.round(52 * power), true, `hero_${def.id}`, def.name, false);
          }
        }
      }
    } else if (def.id === "leisun") {
      this.sfx.play("tesla");
      const sorted = [...pool].sort((a, b) => b.hp - a.hp).slice(0, 5);
      for (const e of sorted) {
        this.beams.push({ x1: e.x, y1: 40, x2: e.x, y2: e.y, color: "#36e2c4", life: 0.28 });
        this.fx.spawn("lightning/lightning-strike", { x: e.x, y: e.y, maxLife: 0.5 });
        this.damageEnemy(e, Math.round(78 * power), true, `hero_${def.id}`, def.name, true);
      }
    } else if (def.id === "chiyi") {
      this.overdriveLeft = 5.0;
      this.healWall(14, 0, 8);
      this.sfx.play("recruit");
      this.fx.spawn("holy/heal-aoe", { x: ARENA_W / 2, y: WALL_Y - 10, maxLife: 0.6 });
    }
    return true;
  }

  // ---------- Shop / Turrets / Formation Actions ----------
  getItemPrice(item) {
    return Math.round(item.cost * Math.max(0.7, 1 - this.meta.shopDiscount));
  }

  buyShopItem(itemId) {
    const item = SHOP_ITEM_MAP[itemId];
    if (!item) return { ok: false, msg: "商品不存在" };
    const price = this.getItemPrice(item);
    if (this.cores < price) return { ok: false, msg: "晶核不足" };

    // Auto-craft check when buying a base item
    const craft = findCraftRecipe(this.items.map((it) => it.id), itemId);
    if (!craft && this.items.length >= 4) {
      return { ok: false, msg: "物品栏已满 (4/4)，可先出售旧装备" };
    }
    this.cores -= price;
    this.sfx.play("buy");

    if (craft) {
      const ci = this.items.findIndex((it) => it.id === craft.consume);
      if (ci >= 0) this.items.splice(ci, 1);
      this.items.push(craft.result);
      this.showBanner(`装备合成：${craft.result.name}!`, 2.6);
      return { ok: true, msg: `自动合成 ${craft.result.name}` };
    }
    this.items.push(item);
    return { ok: true, msg: `已购入 ${item.name}` };
  }

  sellShopItem(slotIdx) {
    const it = this.items[slotIdx];
    if (!it) return false;
    this.items.splice(slotIdx, 1);
    this.cores += Math.round(it.cost * 0.7);
    this.sfx.play("uiClick");
    return true;
  }

  buyQuickSupply(kind) {
    if (kind === "repair") {
      if (this.cores < 55) return false;
      this.cores -= 55;
      this.healWall(32, 0, 0);
      this.sfx.play("buy");
      return true;
    }
    if (kind === "shield") {
      if (this.cores < 60) return false;
      this.cores -= 60;
      this.healWall(0, 0, 26);
      this.sfx.play("buy");
      return true;
    }
    if (kind === "train") {
      const cost = 95;
      if (this.cores < cost) return false;
      this.cores -= cost;
      for (const s of this.soldiers) s.lv++;
      this.sfx.play("recruit");
      this.showBanner("全军战术训练 +1 Lv!", 2.2);
      return true;
    }
    return false;
  }

  upgradeTurret(id) {
    const t = this.turrets[id];
    const def = TURRETS[id];
    if (!t || !def || t.lv >= def.maxLv) return false;
    const cost = getTurretUpgradeCost(id, t.lv);
    if (this.cores < cost) return false;
    this.cores -= cost;
    t.lv++;
    this.sfx.play("buy");
    this.showBanner(`${def.name} 升至 Lv.${t.lv}!`, 2.2);
    return true;
  }

  expandSquad(delta = 1, addRifle = false) {
    this.squadCap = Math.min(12, this.squadCap + delta);
    if (addRifle && this.soldiers.length < this.squadCap) {
      this.soldiers.push(this.createSoldier("rifle", 1));
      this.layoutDefenders();
      this.refreshSynergies();
    }
  }

  buySquadSlot() {
    const cost = 110 + Math.max(0, this.squadCap - 4) * 55;
    if (this.squadCap >= 12 || this.cores < cost) return false;
    this.cores -= cost;
    this.expandSquad(1, true);
    this.sfx.play("recruit");
    return true;
  }

  upgradeSoldier(uid) {
    const s = this.soldiers.find((x) => x.uid === uid);
    if (!s) return false;
    const cost = 55 + s.lv * 35;
    if (this.cores < cost) return false;
    this.cores -= cost;
    s.lv++;
    this.sfx.play("buy");
    return true;
  }

  // ---------- Hero / Relic 3-Choice Modals ----------
  openHeroChoiceModal() {
    const owned = new Set(this.heroes.map((h) => h.id));
    const pool = HEROES.filter((h) => !owned.has(h.id));
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    if (shuffled.length === 0) return;
    this.heroChoicesOpen = true;
    this.setModalPause(true);
    this.cb.onHeroChoice?.(shuffled, (heroId) => {
      this.heroChoicesOpen = false;
      this.setModalPause(false);
      this.recruitHero(heroId);
    });
  }

  recruitHero(heroId) {
    const def = HERO_MAP[heroId];
    if (!def || this.heroes.length >= 2) return;
    this.heroes.push({
      uid: this.uid++,
      id: def.id,
      lv: 1,
      cd: 0.25,
      skillCd: 0,
      x: 34,
      y: 568,
      recoil: 0,
    });
    this.layoutDefenders();
    this.refreshSynergies();
    this.sfx.play("recruit");
    this.showBanner(`英雄入队：${def.name} · ${def.title}!`, 2.6);
  }

  openRelicModal() {
    if (this.pendingRelics <= 0) return;
    const pool = [...RELICS].sort(() => Math.random() - 0.5).slice(0, 3);
    this.setModalPause(true);
    this.cb.onRelicChoice?.(pool, (relicId) => {
      this.pendingRelics = Math.max(0, this.pendingRelics - 1);
      const r = RELICS.find((x) => x.id === relicId);
      if (r) {
        this.relics.push(r);
        r.apply(this.relicBuff, this);
        this.sfx.play("recruit");
        this.showBanner(`获得遗物：${r.name}`, 2.4);
      }
      this.setModalPause(false);
    });
  }

  // ---------- Particles & Floating Text ----------
  spawnBurst(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = 45 + Math.random() * 115;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.22 + Math.random() * 0.22, maxLife: 0.44,
        s: 2 + Math.random() * 2.5, color,
      });
    }
  }

  spawnFloat(x, y, text, color = "#fff", size = 11) {
    if (this.floatTexts.length >= MAX_FLOAT_TEXTS) this.floatTexts.shift();
    this.floatTexts.push({ x, y, text, color, size, life: 0.55, maxLife: 0.55 });
  }

  updateFx(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - r.life / r.maxLife;
      r.r = r.maxR * p;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.y -= 32 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }
    this.fx.update(dt, 0, 0);
  }

  // ---------- Finish & Save Settlement ----------
  finishRun(victory) {
    if (this.phase === "ended") return;
    this.phase = "ended";
    const earned = Math.max(8, Math.round(this.runMemory * 1.2 + (victory ? 36 + this.sector.id * 16 : 6)));
    this.save.memory += earned;
    this.save.totalMemoryEarned += earned;
    this.save.stats.runs++;
    this.save.stats.kills += this.kills;
    this.save.stats.bossKills += this.bossKills;
    if (this.peakDps > this.save.stats.bestDps) this.save.stats.bestDps = this.peakDps;
    if (victory) {
      this.save.stats.clears++;
      if (!this.isEndless && this.sector.id >= this.save.unlockedSector && this.sector.id < SECTORS.length - 1) {
        this.save.unlockedSector = this.sector.id + 1;
      }
    }

    const rKey = `${this.sector.id}_${this.isEndless ? "siege" : "standard"}`;
    const prev = this.save.records[rKey] ?? { runs: 0, clears: 0, bestWave: 0, bestKills: 0 };
    this.save.records[rKey] = {
      runs: prev.runs + 1,
      clears: prev.clears + (victory ? 1 : 0),
      bestWave: Math.max(prev.bestWave, this.waveNum),
      bestKills: Math.max(prev.bestKills, this.kills),
    };
    writeSave(this.save);
    this.sfx.play(victory ? "victory" : "defeat");

    const top = Object.values(this.damageBySource).sort((a, b) => b.total - a.total)[0];
    this.cb.onSettle?.({
      victory,
      sector: this.sector,
      isEndless: this.isEndless,
      wave: this.waveNum,
      kills: this.kills,
      cores: this.cores,
      cratesBroken: this.cratesBroken,
      peakDps: this.peakDps,
      earnedMemory: earned,
      mvpName: top?.name ?? "民兵",
      mvpDmg: Math.round(top?.total ?? 0),
    });
  }

  // ---------- Rendering (60 FPS GPU-friendly, zero ctx.filter) ----------
  render(dt) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // 1. Pre-baked Arena + weather
    this.arena.drawArena(ctx, this.sector.id, this.time, dt, this.wallHp / Math.max(1, this.wallMaxHp));

    // PixelFX back layer
    this.fx.renderLayers(0, 0);
    this.fx.compositeBack(ctx, 0.78);

    // 2. Wall Turret Pads
    this.drawTurret(ctx, this.turrets.arc, 34, WALL_Y - 12);
    this.drawTurret(ctx, this.turrets.frost, ARENA_W - 34, WALL_Y - 12);

    // 3. Expanding rings
    for (const r of this.rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 4. Supply Crates
    for (const c of this.crates) this.drawCrate(ctx, c);

    // 5. Enemies (sorted by y for depth)
    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);
    for (const e of sorted) this.drawEnemy(ctx, e);

    // 6. Boss & Weakpoint Telegraph
    if (this.boss && this.boss.hp > 0) this.drawBoss(ctx, this.boss);

    // 7. Sightlines & Aim Reticle
    this.drawSightlines(ctx);

    // 8. Shockwave Arc
    if (this.shockwave) {
      const sy = this.shockwave.y;
      ctx.save();
      ctx.strokeStyle = "#36e2c4";
      ctx.lineWidth = 9;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(22, sy + 18);
      ctx.quadraticCurveTo(ARENA_W / 2, sy - 24, ARENA_W - 22, sy + 18);
      ctx.stroke();
      ctx.strokeStyle = "#fff6c2";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // 9. Projectiles & Lightning Beams
    for (const b of this.beams) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = Math.min(1, b.life * 6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      const mx = (b.x1 + b.x2) / 2 + (Math.random() - 0.5) * 18;
      const my = (b.y1 + b.y2) / 2 + (Math.random() - 0.5) * 10;
      ctx.lineTo(mx, my);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      if (p.kind === "rail" || p.kind === "cryo_lance") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-11, -2.5, 22, 5);
        ctx.fillStyle = "#fff";
        ctx.fillRect(-8, -1, 16, 2);
        ctx.restore();
      } else if (p.kind === "mortar" || p.kind === "missile") {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff7d6";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-5, -1.8, 10, 3.6);
        ctx.restore();
      }
    }
    for (const s of this.enemyShots) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Defenders (Soldiers & Heroes standing behind bastion wall)
    for (const s of this.soldiers) this.drawDefender(ctx, s, false);
    for (const h of this.heroes) this.drawDefender(ctx, h, true);

    // 11. PixelFX front layer & GPU Particles
    this.fx.compositeFront(ctx, 0.92);
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    // 12. Wall Damage Flash
    if (this.hitFlashWall > 0) {
      ctx.fillStyle = `rgba(234,67,72,${(this.hitFlashWall * 0.25).toFixed(2)})`;
      ctx.fillRect(0, WALL_Y - 12, ARENA_W, 44);
    }

    // 13. Floating Damage Numbers (fast shadow fillText, zero strokeText)
    ctx.textAlign = "center";
    for (const f of this.floatTexts) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = `900 ${f.size}px sans-serif`;
      ctx.fillStyle = "#080f18";
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

    ctx.restore();
  }

  drawTurret(ctx, t, x, y) {
    if (t.lv <= 0) {
      ctx.strokeStyle = "rgba(92,216,255,0.45)";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y + 6, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(186,230,253,0.6)";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("待建", x, y + 9);
      ctx.textAlign = "left";
      return;
    }
    const spr = getSprite(`turret_${t.id}`);
    const glow = getGlowSprite(t.id === "arc" ? "cyan" : "violet");
    if (glow && this.shockCharge >= 95) {
      ctx.globalAlpha = 0.55 + Math.sin(this.time * 8) * 0.25;
      ctx.drawImage(glow, x - 30, y - 24, 60, 60);
      ctx.globalAlpha = 1;
    }
    if (spr.normal) {
      ctx.drawImage(spr.normal, x - 22, y - 22 + t.recoil * 3, 44, 44);
    }
    ctx.fillStyle = "#ffd25a";
    ctx.font = "bold 8px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Lv.${t.lv}`, x, y + 25);
    ctx.textAlign = "left";
  }

  drawDefender(ctx, unit, isHero) {
    const spr = getSprite(`${isHero ? "hero" : "soldier"}_${unit.id}`);
    const sz = isHero ? 48 : 42;
    const bounce = Math.sin(this.time * 5 + unit.uid) * 1.2 + unit.recoil * 4;
    if (isHero) {
      const g = getGlowSprite("amber");
      if (g) {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(g, unit.x - 28, unit.y - 24, 56, 56);
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(unit.x, unit.y + 15, sz * 0.34, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (spr.normal) {
      ctx.drawImage(spr.normal, unit.x - sz / 2, unit.y - sz / 2 + bounce, sz, sz);
    }
    // Level pill
    if (unit.lv > 1 || isHero) {
      ctx.fillStyle = isHero ? "rgba(240,182,58,0.92)" : "rgba(15,28,42,0.88)";
      ctx.fillRect(unit.x - 13, unit.y + 13, 26, 10);
      ctx.fillStyle = isHero ? "#08121b" : "#36e2c4";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isHero ? `★Lv${unit.lv}` : `Lv${unit.lv}`, unit.x, unit.y + 21);
      ctx.textAlign = "left";
    }
  }

  drawCrate(ctx, c) {
    const spr = getSprite(`crate_${c.crateType}`);
    const col = c.crateType === "hero" ? "#ffd25a" : c.crateType === "relic" ? "#36e2c4" : "#94a3b8";
    // Pulsing highlight ring on tutorial or hero crates
    if (c.tutorial || c.crateType === "hero" || this.focusTarget === c) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.65 + Math.sin(this.time * 8) * 0.3;
      ctx.beginPath();
      ctx.roundRect(c.x - 28, c.y - 28, 56, 56, 10);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const img = c.flash > 0.2 ? spr.flash : spr.normal;
    if (img) ctx.drawImage(img, c.x - 26, c.y - 26, 52, 52);

    // Tag pill above crate
    ctx.fillStyle = c.crateType === "hero" ? "#f0b63a" : c.crateType === "relic" ? "#0d3a46" : "#12382c";
    ctx.fillRect(c.x - 32, c.y - 42, 64, 14);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.strokeRect(c.x - 32, c.y - 42, 64, 14);
    ctx.fillStyle = c.crateType === "hero" ? "#09121b" : "#ecfdf5";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(c.label, c.x, c.y - 32);

    // HP readout bar inside bottom of crate
    ctx.fillStyle = "rgba(8,14,22,0.9)";
    ctx.fillRect(c.x - 20, c.y + 13, 40, 12);
    ctx.fillStyle = "#fff8e8";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText(`${Math.max(0, Math.ceil(c.hp))}`, c.x, c.y + 23);
    ctx.textAlign = "left";
  }

  drawEnemy(ctx, e) {
    const spr = getSprite(`enemy_${e.id}`);
    const sz = e.elite ? 52 : e.id === "siegeram" ? 46 : e.id === "riot" || e.id === "bomber" || e.id === "armored" ? 40 : 34;
    const wobble = Math.sin(this.time * 7 + e.uid) * 1.5;

    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + sz * 0.34, sz * 0.32, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = e.flash > 0.15 ? spr.flash : e.chill > 0 ? spr.chill : e.burn > 0 ? spr.burn : spr.normal;
    if (img) ctx.drawImage(img, e.x - sz / 2, e.y - sz / 2 + wobble, sz, sz);

    if (e.hp < e.maxHp) {
      const bw = Math.max(22, sz * 0.72);
      ctx.fillStyle = "#09121b";
      ctx.fillRect(e.x - bw / 2, e.y - sz / 2 - 5, bw, 4);
      ctx.fillStyle = e.mark > 0 || this.markAllLeft > 0 ? "#ffd25a" : "#ea4348";
      ctx.fillRect(e.x - bw / 2, e.y - sz / 2 - 5, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  drawBoss(ctx, b) {
    const spr = getSprite(`boss_${b.id}`);
    const sz = 78;
    const g = getGlowSprite(b.telegraph > 0 ? "crimson" : b.enraged ? "amber" : "violet");
    if (g) {
      ctx.globalAlpha = b.telegraph > 0 ? 0.55 + Math.sin(this.time * 12) * 0.2 : 0.32;
      ctx.drawImage(g, b.x - 54, b.y - 54, 108, 108);
      ctx.globalAlpha = 1;
    }

    const img = b.flash > 0.15 ? spr.flash : b.chill > 0 ? spr.chill : b.burn > 0 ? spr.burn : spr.normal;
    if (img) ctx.drawImage(img, b.x - sz / 2, b.y - sz / 2, sz, sz);

    // Pulsing weakpoint target ring during Telegraph Charge!
    if (b.telegraph > 0) {
      const r = 34 + Math.sin(this.time * 14) * 5;
      ctx.strokeStyle = "#ea4348";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y + 4, r, 0, Math.PI * 2);
      ctx.stroke();

      const pPct = Math.max(0, b.poise / Math.max(1, b.maxPoise));
      ctx.fillStyle = "rgba(9,18,27,0.9)";
      ctx.fillRect(b.x - 32, b.y - 48, 64, 14);
      ctx.fillStyle = "#ea4348";
      ctx.fillRect(b.x - 30, b.y - 46, 60 * pPct, 5);
      ctx.fillStyle = "#ffd25a";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("破绽! 点按打断", b.x, b.y - 52);
      ctx.textAlign = "left";
    } else if (b.stun > 0) {
      ctx.fillStyle = "#36e2c4";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("已打断 · 易伤", b.x, b.y - 46);
      ctx.textAlign = "left";
    }
  }

  drawSightlines(ctx) {
    const pick = this.chooseUnitTarget();
    const target = pick.target;
    if (!target) return;

    // Subtle crisp yellow tracer guide lines from front-row defenders to active target
    ctx.save();
    ctx.strokeStyle = pick.manual ? "rgba(255,210,90,0.28)" : "rgba(54,226,196,0.16)";
    ctx.lineWidth = 1;
    const drawN = Math.min(4, this.soldiers.length);
    for (let i = 0; i < drawN; i++) {
      const s = this.soldiers[i];
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 16);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
    }

    // Reticle ring on active focus target
    const rx = target.x;
    const ry = target.y;
    const rr = 16 + this.reticlePulse * 8;
    ctx.strokeStyle = pick.manual ? "#ffd25a" : "#36e2c4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- HUD Diff Payload ----------
  emitHud(force = false) {
    if (!force && this.fpsFrames % 2 !== 0) return;
    this.cb.onHud?.({
      sector: this.sector,
      isEndless: this.isEndless,
      waveNum: this.waveNum,
      totalWaves: this.isEndless ? "∞" : this.sector.waves,
      waveRemaining: Math.max(0, this.waveRemaining),
      wallHp: Math.ceil(this.wallHp),
      wallMaxHp: Math.ceil(this.wallMaxHp),
      wallShield: Math.ceil(this.wallShield),
      cores: Math.floor(this.cores),
      runMemory: Math.floor(this.runMemory),
      kills: this.kills,
      combo: this.combo,
      dps: this.getRollingDps(),
      shockCharge: Math.floor(this.shockCharge),
      pendingRelics: this.pendingRelics,
      squadCount: this.soldiers.length,
      squadCap: this.squadCap,
      heroCount: this.heroes.length,
      heroes: this.heroes.map((h) => ({ id: h.id, name: HERO_MAP[h.id]?.name, lv: h.lv, skillCd: h.skillCd, skillName: HERO_MAP[h.id]?.skillName })),
      activeSynCount: this.synergies.filter((s) => s.active).length,
      autoAim: Boolean(this.save.autoAim),
      autoShock: Boolean(this.save.autoShock),
      speed: this.speed,
      fps: this.fps,
      banner: this.banner.timer > 0 ? this.banner.text : "",
      boss: this.boss ? {
        id: this.boss.id,
        name: this.boss.name,
        hp: Math.ceil(this.boss.hp),
        maxHp: Math.ceil(this.boss.maxHp),
        enraged: this.boss.enraged,
        telegraph: this.boss.telegraph > 0,
        telegraphText: this.boss.telegraphText,
      } : null,
      canAffordShop: this.cores >= 60,
    });
  }
}
