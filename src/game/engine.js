// 《幽冥三国》V4.2 — Authentic《亡灵杀手：夏侯惇》Single-Finger Gesture Action Engine
// Tap-to-move/target, Hold-lead, Double-Tap Dash, Fast-Swipe EX Wave, Long-Press Charge Cleave,
// 4-hit auto-combo, 0ms dodge cancel, Perfect Dodge bullet-time, 8s 无双觉醒 Super Mode.
// 60 FPS mobile GPU-optimized: zero ctx.filter, zero per-frame gradients, downscaled smart-skip FxManager.

import { ArenaRenderer, ARENA_W, ARENA_H, ARENA_WALL } from "../render/arena.js";
import { getChibiSprite, preloadChibiSprites, getGlowSprite } from "../render/sprites.js";
import { FxManager } from "../vfx/fxManager.js";
import { PALETTES } from "../vfx/catalog.js";
import { SoundEngine } from "../audio/sfx.js";
import { HERO_MAP } from "../data/heroes.js";
import { MAPS, CHALLENGE_MODES, MODE_MAP, ENEMY_DEFS, RANDOM_EVENTS } from "../data/maps.js";
import { ACTIVE_MAP, PASSIVE_MAP, EVO_MAP, rollLevelUpChoices, getActiveCombos } from "../data/skillsV4.js";
import { rollEquipmentDrop } from "../data/equipment.js";
import { getHeroFinalStats, writeSave, ACHIEVEMENTS } from "../data/save.js";

const VIEW_H = 270;
const WALL_PAD = ARENA_WALL + 14;
const MAX_DT = 0.05;

class SpatialHash {
  constructor(cell = 48) {
    this.cell = cell;
    this.buckets = new Map();
  }
  clear() {
    this.buckets.clear();
  }
  _key(cx, cy) {
    return (cx + 1000) * 4096 + (cy + 1000);
  }
  insert(e) {
    const cx = Math.floor(e.x / this.cell);
    const cy = Math.floor(e.y / this.cell);
    const k = this._key(cx, cy);
    let b = this.buckets.get(k);
    if (!b) {
      b = [];
      this.buckets.set(k, b);
    }
    b.push(e);
  }
  query(x, y, r, out = []) {
    out.length = 0;
    const minX = Math.floor((x - r) / this.cell);
    const maxX = Math.floor((x + r) / this.cell);
    const minY = Math.floor((y - r) / this.cell);
    const maxY = Math.floor((y + r) / this.cell);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const b = this.buckets.get(this._key(cx, cy));
        if (!b) continue;
        for (let i = 0; i < b.length; i++) out.push(b[i]);
      }
    }
    return out;
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export class GameEngine {
  constructor(canvas, save, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true });
    this.save = save;
    this.cb = callbacks;

    this.arenaW = ARENA_W;
    this.arenaH = ARENA_H;
    this.arena = new ArenaRenderer();
    preloadChibiSprites();
    this.sfx = new SoundEngine();
    this.sfx.muted = Boolean(save.muted);

    this.viewW = 480;
    this.viewH = VIEW_H;
    this.fx = new FxManager(this.viewW, this.viewH, 0.6);
    this.grid = new SpatialHash(48);
    this._queryBuf = [];
    this._drawList = [];
    this.fps = 60;

    this.state = "city"; // city | playing | paused | levelup | settled
    this.previewHeroId = save.selectedHero || "xiahoudun";
    this.heroDef = HERO_MAP[this.previewHeroId] ?? HERO_MAP.xiahoudun;
    this.map = MAPS[save.selectedMap ?? 0] ?? MAPS[0];
    this.mode = MODE_MAP[save.selectedMode ?? "normal"] ?? CHALLENGE_MODES[0];

    this.rafId = null;
    this.lastTs = 0;
    this.elapsed = 0;
    this.cityTime = 0;
    this.hudTick = 0;

    // Camera juice
    this.camX = ARENA_W / 2;
    this.camY = ARENA_H / 2;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.zoomTimer = 0;
    this.shakeAmp = 0;
    this.shakeTimer = 0;
    this.hitStopTimer = 0;
    this.slowMoTimer = 0;

    // Input
    this.keys = new Set();
    this.joyX = 0;
    this.joyY = 0;
    this.holdKeyF = { down: false, held: 0 };

    // City embers
    this.embers = Array.from({ length: 30 }, () => this._makeEmber(true));

    // Combat state
    this.resetCombatState();
    this.bindEvents();
    this.resize();
  }

  _makeEmber(randomY = false) {
    return {
      x: Math.random() * this.viewW,
      y: randomY ? Math.random() * this.viewH : this.viewH + 10,
      vx: -8 + Math.random() * 18,
      vy: -14 - Math.random() * 28,
      r: 0.9 + Math.random() * 1.9,
      alpha: 0.25 + Math.random() * 0.65,
      gold: Math.random() < 0.72,
      phase: Math.random() * Math.PI * 2,
    };
  }

  resetCombatState() {
    this.time = 0;
    this.kills = 0;
    this.eliteKills = 0;
    this.bossKills = 0;
    this.runGold = 0;
    this.runSoul = 0;
    this.runIron = 0;
    this.runHeroSoul = 0;
    this.runJade = 0;
    this.droppedGear = [];
    this.skillDmgLog = {};

    this.level = 1;
    this.xp = 0;
    this.xpNext = 42;
    this.pendingLevels = 0;
    this.rage = 25; // Start partially charged so player sees glowing progress
    this.combo = 0;
    this.comboTimer = 0;
    this.superTimer = 0;
    this.perfectCritTimer = 0;
    this.killHealCounter = 0;
    this.baguaBuffTimer = 0;
    this.trialTimer = 0;
    this.critFxCd = 0;

    // Undead Slayer single-finger gesture state
    this.moveTarget = null;
    this.groundMarkers = [];
    this.swipeTrails = [];
    this.exCharges = 3;
    this.exMax = 3;
    this.exRegenTimer = 0;
    this.charge = { active: false, pct: 0, maxTime: 0.65, angle: 0, fullChimed: false };
    this.activeGesture = null;
    this.lastTap = { time: 0, x: 0, y: 0 };
    this.holdKeyF = { down: false, held: 0 };

    this.enemies = [];
    this.enemyProjs = [];
    this.playerProjs = [];
    this.hazards = [];
    this.telegraphs = [];
    this.pickups = [];
    this.allies = [];
    this.texts = [];
    this.particles = [];
    this.slashArcs = [];
    this.dashGhosts = [];
    this.ghostTick = 0;
    this.delayedTasks = [];
    this.baguaShrines = [];
    this.rifts = [];
    this.orbitAngle = 0;
    this.orbitHitMap = new Map();

    this.ownedActive = {};
    this.ownedPassive = {};
    this.activeCooldowns = {};
    this.evolvedSet = new Set();
    this.activeCombos = [];
    this.levelChoices = [];

    this.heroCd = [0, 0, 0];
    this.dodgeCd = 0;
    this.swapCd = 0;
    this.exHold = { down: false, held: 0 };
    this.attackTimer = 0;
    this.attackStep = 0;
    this.spawnTimer = 0.25;
    this.eliteTimer = 28;
    this.eventTimer = 34;
    this.terrainTimer = 4.5;
    this.barrelTimer = 8;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.activeBoss = null;

    // Dual-General Tag Team (Cha_Control.ChangeCharacter + g_hp inspiration)
    const mainDef = HERO_MAP[this.save.selectedHero] ?? HERO_MAP.xiahoudun;
    const unlockedIds = Object.keys(HERO_MAP).filter((id) => this.save.unlockAllHeroes || this.save.heroes[id]?.unlocked);
    let subId = this.save.subHero;
    if (!subId || subId === mainDef.id || !HERO_MAP[subId] || !unlockedIds.includes(subId)) {
      subId = unlockedIds.find((id) => id !== mainDef.id) ?? (mainDef.id === "xiahoudun" ? "zhaoyun" : "xiahoudun");
    }
    const subDef = HERO_MAP[subId] ?? HERO_MAP.zhaoyun;

    const makeSlot = (def) => {
      const baseStats = getHeroFinalStats(this.save, def.id);
      const stats = this.computeBattleStats(baseStats);
      return {
        heroDef: def,
        baseStats,
        stats,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        shield: 0,
        cds: [0, 0, 0],
      };
    };

    this.party = [makeSlot(mainDef), makeSlot(subDef)];
    this.activeSlot = 0;
    this.heroDef = mainDef;
    const lead = this.party[0];

    this.player = {
      x: ARENA_W / 2,
      y: ARENA_H / 2,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      radius: 11,
      hp: lead.hp,
      maxHp: lead.maxHp,
      shield: 0,
      invulnTimer: 0,
      hitFlash: 0,
      animTime: 0,
      pose: "idle",
      poseTimer: 0,
      dashVx: 0,
      dashVy: 0,
      dashTimer: 0,
      baseStats: lead.baseStats,
      stats: lead.stats,
    };
  }

  computeBattleStats(baseStats = this.player?.baseStats) {
    const b = baseStats ?? getHeroFinalStats(this.save, this.heroDef.id);
    const s = {
      atk: b.atk,
      atkMult: 1.0,
      maxHp: b.maxHp,
      hpPct: 0,
      def: b.def,
      crit: b.crit,
      critDmg: b.critDmg,
      moveSpeed: b.moveSpeed,
      moveSpeedMult: 1.0,
      atkRate: b.atkRate,
      cdr: b.cdr,
      skillDmg: b.skillDmg,
      skillDmgMult: b.skillDmg,
      lifesteal: b.lifesteal,
      thorns: b.thorns,
      goldMult: b.goldMult,
      xpMult: b.xpMult,
      fireDragonProc: b.fireDragonProc,
      burnDps: 0,
      poisonDps: 0,
      chillBonusDmg: 0,
      eliteBonus: 0,
      pickupRange: 74,
      orbitBlades: 0,
    };

    for (const [id, lv] of Object.entries(this.ownedPassive)) {
      const def = PASSIVE_MAP[id];
      if (def?.apply) def.apply(s, lv);
    }
    for (const [id, lv] of Object.entries(this.ownedActive)) {
      const def = ACTIVE_MAP[id];
      if (def?.applyPassive) def.applyPassive(s, lv);
    }

    s.atk = Math.round(b.atk * s.atkMult);
    s.maxHp = Math.round(b.maxHp * (1 + s.hpPct));
    s.moveSpeed = b.moveSpeed * s.moveSpeedMult;
    s.crit = clamp(s.crit, 0, 0.95);
    s.cdr = clamp(s.cdr, 0, 0.65);
    s.skillDmgMult = s.skillDmg;
    return s;
  }

  refreshBattleStats() {
    if (!this.player) return;
    if (this.party?.length) {
      const cur = this.party[this.activeSlot];
      cur.hp = this.player.hp;
      cur.shield = this.player.shield;
      for (const slot of this.party) {
        const oldMax = slot.maxHp;
        slot.stats = this.computeBattleStats(slot.baseStats);
        slot.maxHp = slot.stats.maxHp;
        if (slot.maxHp > oldMax && slot.hp > 0) {
          slot.hp += slot.maxHp - oldMax;
        }
        slot.hp = Math.min(slot.hp, slot.maxHp);
      }
      this.player.stats = cur.stats;
      this.player.maxHp = cur.maxHp;
      this.player.hp = cur.hp;
    } else {
      const oldMax = this.player.maxHp;
      this.player.stats = this.computeBattleStats(this.player.baseStats);
      this.player.maxHp = this.player.stats.maxHp;
      if (this.player.maxHp > oldMax) this.player.hp += this.player.maxHp - oldMax;
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    }
    this.activeCombos = getActiveCombos(this.ownedActive, this.ownedPassive);
  }

  syncSave(newSave) {
    this.save = newSave;
    this.sfx.muted = Boolean(newSave.muted);
    this.previewHeroId = newSave.selectedHero || "xiahoudun";
    if (this.state === "city") {
      this.heroDef = HERO_MAP[this.previewHeroId] ?? HERO_MAP.xiahoudun;
    }
  }

  setPreviewHero(heroId) {
    if (HERO_MAP[heroId]) {
      this.previewHeroId = heroId;
      this.heroDef = HERO_MAP[heroId];
    }
  }

  bindEvents() {
    this._onResize = () => this.resize();
    this._onKeyDown = (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      if (this.state !== "playing") {
        if (code === "Escape" && this.state === "paused") this.togglePause();
        if (this.state === "levelup") {
          if (code === "Digit1") this.chooseLevelUp(0);
          else if (code === "Digit2") this.chooseLevelUp(1);
          else if (code === "Digit3") this.chooseLevelUp(2);
        }
        return;
      }
      if (code === "Digit1" || code === "KeyJ") this.triggerSkill(0);
      else if (code === "Digit2" || code === "KeyK") this.triggerSkill(1);
      else if (code === "Digit3" || code === "KeyL") this.triggerSkill(2);
      else if (code === "Digit4" || code === "KeyQ" || code === "KeyR" || code === "KeyU") this.triggerUlt();
      else if (code === "KeyE") this.triggerExOrGrab();
      else if (code === "Tab" || code === "KeyC") this.swapHero();
      else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") this.triggerDodge();
      else if (code === "KeyF" && !e.repeat) {
        this.holdKeyF.down = true;
        this.holdKeyF.held = 0;
      } else if (code === "Escape" || code === "KeyP") this.togglePause();
    };
    this._onKeyUp = (e) => {
      const code = e.code;
      this.keys.delete(code);
      if (code === "KeyF" && this.holdKeyF.down) {
        const held = this.holdKeyF.held;
        this.holdKeyF.down = false;
        this.holdKeyF.held = 0;
        if (this.state === "playing") {
          if (held >= 0.24 && this.charge.active) {
            this.releaseChargeCleave(this.charge.pct, this.charge.angle);
            this.charge.active = false;
            this.charge.pct = 0;
          } else {
            this.triggerAttack();
          }
        }
      }
    };

    window.addEventListener("resize", this._onResize);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
  }

  destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
  }

  resize() {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    const ratio = rect.height > 0 ? rect.width / rect.height : 16 / 9;
    const newW = clamp(Math.round(VIEW_H * ratio), 480, 580);
    this.viewW = newW;
    this.viewH = VIEW_H;
    const eco = this.save.quality === "eco";
    const resScale = eco ? 1.2 : 1.45;
    this.canvas.width = Math.round(this.viewW * resScale);
    this.canvas.height = Math.round(this.viewH * resScale);
    this.ctx.setTransform(resScale, 0, 0, resScale, 0, 0);
    this.fx.resize(this.viewW, this.viewH, eco ? 0.42 : 0.5);
    this.fx.maxActive = eco ? 6 : 10;
  }

  start() {
    this.lastTs = performance.now();
    const tick = (ts) => {
      const rawDt = Math.max(0, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      if (rawDt > 0.001 && rawDt < 0.5) {
        this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;
      }
      const dt = Math.min(MAX_DT, rawDt);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  // ---------- Run Lifecycle ----------
  startRun(mapId, modeId) {
    this.sfx.unlock();
    const m = MAPS[mapId] ?? MAPS[this.save.selectedMap ?? 0] ?? MAPS[0];
    const mode = MODE_MAP[modeId] ?? MODE_MAP[this.save.selectedMode ?? "normal"] ?? CHALLENGE_MODES[0];
    this.map = m;
    this.mode = mode;
    this.save.selectedMap = m.id;
    this.save.selectedMode = mode.id;
    writeSave(this.save);

    this.resetCombatState();
    this.arena.clearDecals();
    this.fx.clearActive();
    this.fx.clearAmbient();
    this.setupMapAmbient();

    // Grant hero's signature starter roguelite skill feel immediately!
    const starterMap = { xiahoudun: "act_whirl", zhaoyun: "act_fly_sword", guanyu: "act_crescent", zhugeliang: "act_bolt" };
    const starter = starterMap[this.heroDef.id] ?? "act_whirl";
    this.ownedActive[starter] = 1;
    this.activeCooldowns[starter] = 0.6;
    if (!this.save.codex.skills.includes(starter)) this.save.codex.skills.push(starter);
    this.refreshBattleStats();

    this.camX = this.player.x;
    this.camY = this.player.y;
    this.state = "playing";

    // Initial wave
    const startCount = mode.instantBoss ? 6 : mode.treasure ? 14 : 10;
    for (let i = 0; i < startCount; i++) this.spawnEnemyFromPool();
    if (mode.treasure) {
      this.spawnSpecificEnemy("chest", ARENA_W / 2 + 120, ARENA_H / 2);
      this.spawnSpecificEnemy("chest", ARENA_W / 2 - 120, ARENA_H / 2 - 30);
    }
    this.cb.onToast?.(`${m.chapter} · ${m.name}`, `${mode.name} — ${m.terrainHint}`);
    this.cb.onPauseChange?.(false);
    this.emitHud();
  }

  setupMapAmbient() {
    // Braziers now render directly on GPU via arena.js (eliminating 8 CPU pixelfx instances)
    if (this.map.theme === "hulao") {
      this.spawnBarrels(4);
    } else if (this.map.theme === "wuzhang") {
      this.baguaShrines = [
        { x: ARENA_W / 2 - 170, y: ARENA_H / 2, r: 42, cd: 0 },
        { x: ARENA_W / 2 + 170, y: ARENA_H / 2, r: 42, cd: 0 },
      ];
    } else if (this.map.theme === "mausoleum") {
      this.rifts = [
        { x: ARENA_W / 2 - 190, y: ARENA_H / 2 - 90, r: 58 },
        { x: ARENA_W / 2 + 190, y: ARENA_H / 2 + 90, r: 58 },
      ];
    }
  }

  spawnBarrels(count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 110 + Math.random() * 190;
      const x = clamp(this.player.x + Math.cos(ang) * dist, WALL_PAD + 30, ARENA_W - WALL_PAD - 30);
      const y = clamp(this.player.y + Math.sin(ang) * dist * 0.72, WALL_PAD + 30, ARENA_H - WALL_PAD - 30);
      this.spawnSpecificEnemy("barrel", x, y);
    }
  }

  clearGestureState() {
    this.activeGesture = null;
    this.moveTarget = null;
    this.charge.active = false;
    this.charge.pct = 0;
    this.charge.fullChimed = false;
    this.holdKeyF.down = false;
    this.holdKeyF.held = 0;
    this.exHold.down = false;
    this.exHold.held = 0;
  }

  togglePause() {
    if (this.state === "playing") {
      this.clearGestureState();
      this.state = "paused";
      this.cb.onPauseChange?.(true);
    } else if (this.state === "paused") {
      this.state = "playing";
      this.cb.onPauseChange?.(false);
    }
  }

  returnToCity() {
    this.state = "city";
    this.fx.clearActive();
    this.fx.clearAmbient();
    this.keys.clear();
    this.clearGestureState();
    this.joyX = 0;
    this.joyY = 0;
    this.cb.onPauseChange?.(false);
    this.cb.onCityRefresh?.();
  }

  setJoystick(dx, dy) {
    this.joyX = dx;
    this.joyY = dy;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    const ny = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
    const vx = (nx * this.viewW - this.viewW / 2) / (this.zoom || 1) + this.viewW / 2;
    const vy = (ny * this.viewH - this.viewH / 2) / (this.zoom || 1) + this.viewH / 2;
    const camLeft = this.camX - this.viewW / 2;
    const camTop = this.camY - this.viewH / 2;
    return {
      x: clamp(camLeft + vx, WALL_PAD, ARENA_W - WALL_PAD),
      y: clamp(camTop + vy, WALL_PAD, ARENA_H - WALL_PAD),
    };
  }

  handleGestureDown(id, clientX, clientY) {
    if (this.state !== "playing") return;
    this.sfx.unlock();
    if (this.activeGesture) return;

    const w = this.screenToWorld(clientX, clientY);
    const now = performance.now();

    // Double-Tap Dash!
    if (now - this.lastTap.time <= 380 && Math.hypot(clientX - this.lastTap.x, clientY - this.lastTap.y) <= 80) {
      this.lastTap.time = 0;
      this.activeGesture = { id, kind: "dash", startX: clientX, startY: clientY, curX: clientX, curY: clientY, startTime: now, moved: 0 };
      this.moveTarget = null;
      this.charge.active = false;
      this.charge.pct = 0;
      const ang = Math.atan2(w.y - this.player.y, w.x - this.player.x);
      this.groundMarkers.push({ x: w.x, y: w.y, life: 0.36, maxLife: 0.36, kind: "dash" });
      this.triggerDodge(ang);
      return;
    }

    // Single tap: instant move-to or target-lock enemy (0ms latency!)
    this.activeGesture = { id, kind: "pending", startX: clientX, startY: clientY, curX: clientX, curY: clientY, startTime: now, moved: 0 };
    const hitEnemy = this.findNearestEnemy(w.x, w.y, 34);
    this.moveTarget = { x: w.x, y: w.y, enemy: hitEnemy };
    this.groundMarkers.push({ x: hitEnemy ? hitEnemy.x : w.x, y: hitEnemy ? hitEnemy.y : w.y, life: 0.42, maxLife: 0.42, kind: hitEnemy ? "target" : "move" });
    if (this.groundMarkers.length > 5) this.groundMarkers.shift();
  }

  handleGestureMove(id, clientX, clientY) {
    const g = this.activeGesture;
    if (!g || g.id !== id || this.state !== "playing") return;
    g.curX = clientX;
    g.curY = clientY;
    const dist = Math.hypot(clientX - g.startX, clientY - g.startY);
    g.moved = Math.max(g.moved, dist);
    if (g.kind === "dash" || g.kind === "swiped") return;

    const elapsed = performance.now() - g.startTime;
    // Fast Swipe -> EX Blade Wave!
    if (g.kind === "pending" && dist >= 38 && elapsed <= 260 && (dist / Math.max(16, elapsed)) >= 0.22) {
      g.kind = "swiped";
      this.moveTarget = null;
      this.charge.active = false;
      this.charge.pct = 0;
      const w0 = this.screenToWorld(g.startX, g.startY);
      const w1 = this.screenToWorld(clientX, clientY);
      this.swipeTrails.push({ x0: w0.x, y0: w0.y, x1: w1.x, y1: w1.y, life: 0.28, maxLife: 0.28 });
      if (this.swipeTrails.length > 4) this.swipeTrails.shift();
      this.triggerExSwipe(Math.atan2(clientY - g.startY, clientX - g.startX));
      return;
    }

    // Abort charge if dragged far away
    if (g.kind === "charging") {
      if (dist > 64) {
        this.charge.active = false;
        this.charge.pct = 0;
        g.kind = "drag";
        const w = this.screenToWorld(clientX, clientY);
        this.moveTarget = { x: w.x, y: w.y, enemy: null };
      } else if (dist > 10) {
        this.charge.angle = Math.atan2(clientY - g.startY, clientX - g.startX);
      }
      return;
    }

    // Hold-and-lead continuous movement
    if (g.kind === "drag" || (g.kind === "pending" && dist >= 22 && elapsed > 180)) {
      g.kind = "drag";
      const w = this.screenToWorld(clientX, clientY);
      this.moveTarget = { x: w.x, y: w.y, enemy: null };
    }
  }

  handleGestureUp(id, clientX, clientY) {
    const g = this.activeGesture;
    if (!g || g.id !== id) return;
    this.activeGesture = null;

    if (g.kind === "charging") {
      if (this.state === "playing" && this.charge.pct >= 0.22) {
        this.releaseChargeCleave(this.charge.pct, this.charge.angle);
      }
      this.charge.active = false;
      this.charge.pct = 0;
      this.charge.fullChimed = false;
      return;
    }
    if (g.kind === "drag") {
      this.moveTarget = null;
      return;
    }
    if (g.kind === "pending" && g.moved < 24 && (performance.now() - g.startTime) < 320) {
      this.lastTap = { time: performance.now(), x: clientX, y: clientY };
    }
  }

  // ---------- Controls & Hero Combat ----------
  triggerAttack() {
    if (this.state !== "playing") return;
    this.sfx.unlock();
    this.performBasicAttack();
  }

  triggerSkill(slot) {
    if (this.state !== "playing") return;
    this.sfx.unlock();
    const sk = this.heroDef.skills[slot];
    if (!sk || this.heroCd[slot] > 0) return;

    const p = this.player;
    const cdr = clamp(p.stats.cdr + (this.superTimer > 0 ? 0.25 : 0), 0, 0.65);
    this.heroCd[slot] = sk.cd * (1 - cdr);
    p.pose = "slash";
    p.poseTimer = 0.22;
    this.addRage(10);
    const arcColor = { xiahoudun: "#ff8d33", zhaoyun: "#62c5ff", guanyu: "#3cd9ab", zhugeliang: "#ffdc6b" }[this.heroDef.id] ?? "#ffdc6b";
    this.spawnSlashArc(p.x, p.y - 14, p.aimAngle, slot === 0 ? 58 : 48, arcColor, 0.28, true);
    sk.cast(this, p);
    this.recordSkillDmg(sk.name, 0);

    // 赤焰龙魂剑 / 轩辕诛邪剑 unique proc!
    if (p.stats.fireDragonProc && Math.random() < 0.38) {
      const tgt = this.findRandomEnemy(p.x, p.y, 240);
      const tx = tgt ? tgt.x : p.x + Math.cos(p.aimAngle) * 70;
      const ty = tgt ? tgt.y : p.y + Math.sin(p.aimAngle) * 48;
      this.fx.spawn("fire/flame-pillar", { x: tx, y: ty, palette: PALETTES.CRIMSON_BLADE });
      this.fx.spawn("fire/meteor", { x: tx, y: ty, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(tx, ty - 34, "赤焰龙魂!", "#ff9d3b", 0.95);
      this.applyAoeDamage(tx, ty, 78, p.stats.atk * 2.2, { burn: true, knock: 56, skillName: "赤焰龙魂" });
    }
    this.emitHud();
  }

  swapHero(emergency = false) {
    if (this.state !== "playing" || !this.party || this.party.length < 2) return false;
    if (!emergency && this.swapCd > 0) return false;
    const nextIdx = 1 - this.activeSlot;
    const next = this.party[nextIdx];
    if (!next || next.hp <= 0) return false;

    const cur = this.party[this.activeSlot];
    cur.hp = Math.max(0, this.player.hp);
    cur.shield = this.player.shield;
    cur.cds = [...this.heroCd];

    this.activeSlot = nextIdx;
    this.heroDef = next.heroDef;
    this.heroCd = [...next.cds];
    this.player.baseStats = next.baseStats;
    this.player.stats = next.stats;
    this.player.maxHp = next.maxHp;
    this.player.hp = next.hp;
    this.player.shield = next.shield;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.7);
    this.player.pose = "slash";
    this.player.poseTimer = 0.28;
    this.swapCd = emergency ? 4.5 : 3.2;
    this.clearGestureState();

    // Entrance shockwave & golden pillar (Cha_Control.ChangeCharacter inspiration)
    this.sfx.play("levelUp");
    this.addShake(4.8, 0.22);
    this.punchZoom(1.045, 0.2);
    this.fx.spawn("holy/holy-pillar", { x: this.player.x, y: this.player.y, palette: PALETTES.ABYSS_GOLD });
    this.spawnSlashArc(this.player.x, this.player.y - 14, this.player.aimAngle, 68, "#ffdc6b", 0.3, true);
    this.spawnParticles(this.player.x, this.player.y - 10, 14, "#ffdc6b", 150, 0.38, 2.8);
    this.applyAoeDamage(this.player.x, this.player.y, 96, this.player.stats.atk * 2.2, {
      knock: 92,
      breakShield: true,
      skillName: `${next.heroDef.name}·换将登场`,
    });
    this.spawnText(this.player.x, this.player.y - 44, emergency ? `${next.heroDef.name}救驾!` : `${next.heroDef.name}出阵!`, "#ffdc6b", 1.2);
    this.emitHud();
    return true;
  }

  triggerExOrGrab() {
    if (this.state !== "playing") return;
    const p = this.player;
    // Check for low-HP or rooted elite/foe within grab range (Cha_Control.Grab + grabheal_factor inspiration)
    let grabTarget = null;
    let bestD2 = 72 * 72;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead || e.isBarrel || e.isChest || e.isBoss) continue;
      const eligible = e.hp <= e.maxHp * 0.34 || e.rootTimer > 0;
      if (!eligible) continue;
      const d2 = distSq(p.x, p.y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        grabTarget = e;
      }
    }
    if (grabTarget) {
      const ang = Math.atan2(grabTarget.y - p.y, grabTarget.x - p.x);
      p.aimAngle = ang;
      p.facing = Math.cos(ang) >= 0 ? 1 : -1;
      p.pose = "slash";
      p.poseTimer = 0.28;
      p.invulnTimer = Math.max(p.invulnTimer, 0.45);
      p.x = clamp(grabTarget.x - Math.cos(ang) * 18, WALL_PAD, ARENA_W - WALL_PAD);
      p.y = clamp(grabTarget.y - Math.sin(ang) * 14, WALL_PAD, ARENA_H - WALL_PAD);
      this.sfx.play("heavyCleave");
      this.hitStopTimer = 0.04;
      this.addShake(5.0, 0.2);
      this.fx.spawn("impacts/ground-slam", { x: grabTarget.x, y: grabTarget.y, palette: PALETTES.CRIMSON_BLADE });
      this.spawnSlashArc(grabTarget.x, grabTarget.y - 12, ang, 64, "#ff5468", 0.3, true);
      this.damageEnemy(grabTarget, Math.max(grabTarget.hp + 10, p.stats.atk * 4.5), {
        breakShield: true,
        knock: 85,
        skillName: "擒拿处决",
      });
      this.applyAoeDamage(grabTarget.x, grabTarget.y, 72, p.stats.atk * 1.6, { knock: 72, skillName: "擒拿处决" });
      const heal = Math.round(p.maxHp * 0.12);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      this.spawnText(p.x, p.y - 46, `擒拿处决 +${heal}`, "#3cd9ab", 1.18);
      this.addRage(10);
      this.emitHud();
      return;
    }
    this.triggerExSwipe(p.aimAngle);
  }

  startExCharge() {
    if (this.state !== "playing") return;
    this.sfx.unlock();
    this.exHold.down = true;
    this.exHold.held = 0;
  }

  releaseExCharge() {
    if (!this.exHold.down) return;
    const held = this.exHold.held;
    this.exHold.down = false;
    this.exHold.held = 0;
    if (this.state !== "playing") {
      this.charge.active = false;
      this.charge.pct = 0;
      return;
    }
    if (held >= 0.24 && this.charge.active) {
      this.releaseChargeCleave(this.charge.pct, this.charge.angle);
      this.charge.active = false;
      this.charge.pct = 0;
      this.charge.fullChimed = false;
    } else {
      this.charge.active = false;
      this.charge.pct = 0;
      this.triggerExOrGrab();
    }
  }

  triggerUlt() {
    if (this.state !== "playing" || this.rage < 100) return;
    this.sfx.unlock();
    this.rage = 0;
    const p = this.player;
    p.pose = "slash";
    p.poseTimer = 0.45;
    p.invulnTimer = Math.max(p.invulnTimer, 0.95);
    this.spawnSlashArc(p.x, p.y - 16, p.aimAngle, 92, "#ffdc6b", 0.42, true);
    this.spawnSlashArc(p.x, p.y - 16, p.aimAngle + Math.PI, 88, "#ff4838", 0.42, true);
    // CallHorse cavalry shockwave sweep across battlefield
    for (let i = -1; i <= 1; i++) {
      this.spawnPlayerProj({
        x: p.x - Math.cos(p.aimAngle) * 32,
        y: p.y + i * 26,
        angle: p.aimAngle + i * 0.12,
        speed: 340,
        radius: 26,
        dmg: p.stats.atk * 2.4,
        pierce: 18,
        life: 0.9,
        fxId: "projectiles/energy-disc",
        color: "#ff9b42",
        breakShield: true,
        burn: true,
        skillName: "赤兔铁骑",
      });
    }
    this.cb.onToast?.("无双觉醒!", `${this.heroDef.ultimate.name} · 赤兔铁骑冲锋`);
    this.heroDef.ultimate.cast(this, p);
    this.emitHud();
  }

  triggerDodge(forcedAngle = null) {
    if (this.state !== "playing" || this.dodgeCd > 0) return;
    this.sfx.unlock();
    const p = this.player;
    this.dodgeCd = this.superTimer > 0 ? 0.65 : 0.95;
    let ang = forcedAngle;
    if (ang === null) {
      let dx = this.joyX;
      let dy = this.joyY;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) dx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) dx += 1;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) dy -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) dy += 1;
      const len = Math.hypot(dx, dy);
      ang = len > 0.15 ? Math.atan2(dy, dx) : p.aimAngle;
    }
    p.aimAngle = ang;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    p.dashVx = Math.cos(ang) * 360;
    p.dashVy = Math.sin(ang) * 290;
    p.dashTimer = 0.19;
    p.invulnTimer = Math.max(p.invulnTimer, 0.38);
    p.pose = "dash";
    p.poseTimer = 0.24;
    this.attackTimer = 0; // 0ms cancel
    this.sfx.play("dash");
    this.spawnParticles(p.x, p.y - 4, 8, "#c7e8ff", 95, 0.3, 2.6);

    // Perfect Dodge check against nearby enemy projectiles, telegraphs, or lunging foes
    let perfect = false;
    for (const pr of this.enemyProjs) {
      if (distSq(pr.x, pr.y, p.x, p.y) < 52 * 52) { perfect = true; break; }
    }
    if (!perfect) {
      for (const tg of this.telegraphs) {
        if (distSq(tg.x, tg.y, p.x, p.y) < (tg.radius + 14) ** 2) { perfect = true; break; }
      }
    }
    if (!perfect) {
      for (const e of this.enemies) {
        if (!e.dead && e.state === "windup" && distSq(e.x, e.y, p.x, p.y) < 58 * 58) { perfect = true; break; }
      }
    }
    if (perfect) {
      this.slowMoTimer = 0.65;
      this.perfectCritTimer = 2.0;
      this.addRage(18);
      this.sfx.play("parry");
      this.fx.spawn("impacts/parry", { x: p.x, y: p.y - 12, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(p.x, p.y - 40, "极限闪避!", "#ffdc6b", 1.25);
      if (this.heroDef.id === "zhaoyun") {
        this.heroCd[1] = 0;
        this.spawnText(p.x, p.y - 56, "七进七出重置!", "#9ee3ff", 0.95);
      }
    }
    this.emitHud();
  }

  triggerExSwipe(angle) {
    if (this.state !== "playing") return;
    this.sfx.unlock();
    const p = this.player;
    const fullEx = this.exCharges >= 1;
    if (fullEx) this.exCharges--;

    p.aimAngle = angle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    p.pose = "dash";
    p.poseTimer = 0.24;
    p.dashVx = Math.cos(angle) * (fullEx ? 340 : 250);
    p.dashVy = Math.sin(angle) * (fullEx ? 260 : 190);
    p.dashTimer = 0.16;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    this.attackTimer = 0;

    const arcCol = { xiahoudun: "#ff9b42", zhaoyun: "#62c5ff", guanyu: "#3cd9ab", zhugeliang: "#ffdc6b" }[this.heroDef.id] ?? "#ffdc6b";
    this.spawnSlashArc(p.x, p.y - 14, angle, fullEx ? 64 : 48, arcCol, 0.26, true);
    this.spawnPlayerProj({
      x: p.x,
      y: p.y,
      angle,
      speed: 350,
      radius: fullEx ? 22 : 16,
      dmg: p.stats.atk * (fullEx ? 2.15 : 1.15),
      pierce: fullEx ? 10 : 5,
      life: 0.48,
      fxId: fullEx ? "projectiles/energy-disc" : "melee/sword-slash",
      color: arcCol,
      breakShield: true,
      burn: this.heroDef.id === "xiahoudun" && fullEx,
      chill: this.heroDef.id === "zhaoyun" && fullEx ? 2.2 : 0,
      skillName: fullEx ? "EX·破军剑气" : "疾风斩",
    });

    // Immediate slice along the lunge path
    for (let s = 1; s <= 2; s++) {
      this.applyAoeDamage(p.x + Math.cos(angle) * (24 * s), p.y + Math.sin(angle) * (18 * s), fullEx ? 48 : 34, p.stats.atk * (fullEx ? 1.5 : 0.8), {
        knock: fullEx ? 56 : 26,
        breakShield: fullEx,
        skillName: fullEx ? "EX·破军剑气" : "疾风斩",
      });
    }
    this.spawnParticles(p.x + Math.cos(angle) * 18, p.y - 10, fullEx ? 12 : 6, arcCol, 140, 0.34, 2.8);
    if (fullEx) {
      this.fx.spawn("melee/heavy-cleave", { x: p.x + p.facing * 20, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(p.x, p.y - 42, "EX·破军!", arcCol, 1.08);
    }
    this.sfx.play(fullEx ? "heavyCleave" : "slash2");
    this.addShake(fullEx ? 3.8 : 2.0, 0.15);
    this.addRage(fullEx ? 7 : 3);
    this.emitHud();
  }

  releaseChargeCleave(pct, angle) {
    const p = this.player;
    const full = pct >= 0.98;
    const dmgMult = full ? 4.2 : 1.9 + pct * 1.5;
    const rad = full ? 124 : 74 + pct * 34;

    p.aimAngle = angle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    p.pose = "slash";
    p.poseTimer = 0.28;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);

    const col = { xiahoudun: "#ff6b2b", zhaoyun: "#62c5ff", guanyu: "#3cd9ab", zhugeliang: "#ffdc6b" }[this.heroDef.id] ?? "#ffdc6b";
    this.spawnSlashArc(p.x, p.y - 14, angle, rad * 0.62, col, 0.32, true);
    this.spawnSlashArc(p.x, p.y - 14, angle + Math.PI, rad * 0.48, "#fff2c6", 0.26, full);
    this.spawnParticles(p.x, p.y - 10, full ? 18 : 10, col, full ? 185 : 130, 0.42, 3.2);
    this.fx.spawn(full ? "impacts/ground-slam" : "melee/heavy-cleave", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
    if (full) this.fx.spawn("fire/fire-ring", { x: p.x, y: p.y, reach: rad * 0.85, palette: this.heroDef.id === "zhaoyun" ? PALETTES.FROST_STEEL : this.heroDef.id === "guanyu" ? PALETTES.SOUL_JADE : PALETTES.CRIMSON_BLADE });
    this.arena.addDecal(full ? "crack" : "scorch", p.x, p.y, full ? 52 : 34);

    if (full) this.perfectCritTimer = Math.max(this.perfectCritTimer, 0.25);
    this.applyAoeDamage(p.x, p.y, rad, p.stats.atk * dmgMult, {
      burn: this.heroDef.id === "xiahoudun",
      chill: this.heroDef.id === "zhaoyun" ? 3.2 : 0,
      root: this.heroDef.id === "zhugeliang" ? 1.2 : 0,
      knock: this.heroDef.id === "guanyu" ? 115 : full ? 96 : 64,
      breakShield: true,
      skillName: full ? "满蓄·霸王裂地" : "蓄力重劈",
    });

    if (this.heroDef.id === "guanyu") {
      const h = Math.round(p.maxHp * (full ? 0.1 : 0.05));
      p.hp = Math.min(p.maxHp, p.hp + h);
      this.spawnText(p.x, p.y - 54, `+${h}`, "#3cd9ab", 0.95);
    } else if (this.heroDef.id === "zhugeliang") {
      const near = this.findNearestEnemy(p.x, p.y, 180);
      if (near && !near.dead) this.triggerChainLightning(near, full ? 5 : 3, p.stats.atk * 1.1, p.x, p.y);
    }

    this.hitStopTimer = full ? 0.045 : 0.02;
    this.punchZoom(full ? 1.06 : 1.03, 0.22);
    this.addShake(full ? 6.2 : 3.8, 0.24);
    this.addRage(full ? 15 : 8);
    this.sfx.play(full ? "explosion" : "heavyCleave");
    this.spawnText(p.x, p.y - 44, full ? "满蓄·裂地!" : "蓄力重劈!", col, full ? 1.25 : 1.02);
  }

  activateSuperMode(duration = 8.0) {
    this.superTimer = Math.max(this.superTimer, duration);
    this.fx.spawn("arcane/rune-circle", { x: this.player.x, y: this.player.y, maxLife: 1.6, palette: PALETTES.ABYSS_GOLD });
  }

  punchZoom(target = 1.05, dur = 0.2) {
    this.zoomTarget = target;
    this.zoomTimer = dur;
  }

  addShake(amp = 3.5, dur = 0.18) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTimer = Math.max(this.shakeTimer, dur);
  }

  addRage(amount) {
    if (this.superTimer > 0) return;
    this.rage = Math.min(100, this.rage + amount);
  }

  // ---------- Basic Attack (4-step fluid Undead Slayer auto-combo) ----------
  performBasicAttack() {
    const p = this.player;
    const rangeMap = { cleave: 88, spear: 100, wave: 132, talisman: 215 };
    const reach = rangeMap[this.heroDef.basicType] ?? 92;
    const tgt = this.findNearestEnemy(p.x, p.y, reach);
    if (!tgt && this.attackTimer > 0) return false;

    const ang = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.aimAngle;
    p.aimAngle = ang;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    p.pose = "slash";
    p.poseTimer = 0.16;

    // Subtle forward lunge when not dragging away
    if (tgt && !this.moveTarget && Math.hypot(tgt.x - p.x, tgt.y - p.y) > 28) {
      p.x = clamp(p.x + Math.cos(ang) * 3.5, WALL_PAD, ARENA_W - WALL_PAD);
      p.y = clamp(p.y + Math.sin(ang) * 2.5, WALL_PAD, ARENA_H - WALL_PAD);
    }

    const rateMult = p.stats.atkRate * (this.superTimer > 0 ? 1.25 : 1) * (this.baguaBuffTimer > 0 ? 1.15 : 1);
    const baseInterval = 0.44 / Math.max(0.5, rateMult);
    this.attackTimer = baseInterval;
    this.attackStep = (this.attackStep + 1) % 4;
    const isFinisher = this.attackStep === 3;

    const superAtk = this.superTimer > 0 ? 1.25 : 1;
    const baguaAtk = this.baguaBuffTimer > 0 ? 1.18 : 1;
    const dmg = p.stats.atk * superAtk * baguaAtk * (isFinisher ? 1.45 : this.attackStep === 2 ? 1.18 : 1.0);
    const basicArcCol = { cleave: "#ffdc6b", spear: "#62c5ff", wave: "#3cd9ab", talisman: "#b778ff" }[this.heroDef.basicType] ?? "#ffdc6b";
    if (this.heroDef.basicType !== "talisman") {
      this.spawnSlashArc(p.x, p.y - 14, ang, isFinisher ? 56 : 42, basicArcCol, 0.2, isFinisher);
    }

    if (this.heroDef.basicType === "cleave") {
      if (isFinisher) {
        this.fx.spawn("melee/heavy-cleave", { x: p.x + p.facing * 18, y: p.y, flip: p.facing < 0, palette: PALETTES.CRIMSON_BLADE });
        this.hitStopTimer = 0.022;
      }
      this.applyAoeDamage(p.x + Math.cos(ang) * 32, p.y + Math.sin(ang) * 22, isFinisher ? 74 : 54, dmg, {
        knock: isFinisher ? 62 : 24,
        breakShield: isFinisher,
        skillName: this.heroDef.basicName,
      });
      this.sfx.play(isFinisher ? "heavyCleave" : this.attackStep % 2 === 1 ? "slash2" : "slash1");
    } else if (this.heroDef.basicType === "spear") {
      if (isFinisher) {
        this.fx.spawn("melee/spear-sweep", { x: p.x + p.facing * 20, y: p.y, flip: p.facing < 0, palette: PALETTES.FROST_STEEL });
        this.hitStopTimer = 0.02;
      }
      this.applyAoeDamage(p.x + Math.cos(ang) * 42, p.y + Math.sin(ang) * 28, isFinisher ? 72 : 48, dmg * 1.05, {
        chill: isFinisher ? 2.2 : 0,
        knock: isFinisher ? 44 : 20,
        breakShield: isFinisher,
        skillName: this.heroDef.basicName,
      });
      this.spawnPlayerProj({
        x: p.x, y: p.y, angle: ang, speed: 310, radius: 11, dmg: dmg * 0.65,
        pierce: isFinisher ? 5 : 3, life: 0.42, fxId: "ice/ice-lance", color: "#8ee6ff", skillName: this.heroDef.basicName,
      });
      this.sfx.play(isFinisher ? "slash3" : "slash2");
    } else if (this.heroDef.basicType === "wave") {
      if (isFinisher) {
        this.fx.spawn("melee/spin-slash", { x: p.x + p.facing * 16, y: p.y, flip: p.facing < 0, palette: PALETTES.SOUL_JADE });
        this.hitStopTimer = 0.022;
      }
      this.applyAoeDamage(p.x + Math.cos(ang) * 34, p.y + Math.sin(ang) * 24, isFinisher ? 76 : 64, dmg, {
        knock: isFinisher ? 56 : 36, breakShield: true, skillName: this.heroDef.basicName,
      });
      this.spawnPlayerProj({
        x: p.x, y: p.y, angle: ang, speed: 250, radius: isFinisher ? 20 : 16, dmg: dmg * 0.78,
        pierce: 6, life: 0.68, fxId: "projectiles/energy-disc", color: "#48e6bc", skillName: this.heroDef.basicName,
      });
      this.sfx.play(isFinisher ? "heavyCleave" : "slash1");
    } else {
      // Zhuge Liang talisman / feather fan
      const n = isFinisher ? 3 : 1;
      for (let i = 0; i < n; i++) {
        this.spawnPlayerProj({
          x: p.x, y: p.y, angle: ang + (i - (n - 1) / 2) * 0.2, speed: 255, radius: 12,
          dmg: dmg * (n > 1 ? 0.78 : 1.05), pierce: 2, homing: true, life: 1.35,
          fxId: "holy/sunburst", color: "#ffdc6b", skillName: this.heroDef.basicName,
        });
      }
      this.sfx.play("lightning");
    }
    return true;
  }

  // ---------- Update Loop ----------
  update(rawDt) {
    this.elapsed += rawDt;
    if (this.state === "city") {
      this.cityTime += rawDt;
      this.updateEmbers(rawDt);
      return;
    }
    if (this.state !== "playing") {
      // Still gently decay FX while paused/levelup? Keep crisp freeze for levelup/pause
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      return;
    }

    const timeScale = this.slowMoTimer > 0 ? 0.28 : 1.0;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = rawDt * timeScale;

    this.time += dt;
    this.arena.update(dt);
    this.updateDelayed(dt);
    this.updateTimers(rawDt, dt);
    this.updatePlayer(rawDt, dt);
    this.updateAutoSkills(dt);
    this.updateOrbitBlades(dt);
    this.updateSpawning(dt);
    this.updateTerrainProps(dt);
    this.updateSpatialGrid();
    this.updateEnemies(dt);
    this.updateAllies(dt);
    this.updatePlayerProjs(dt);
    this.updateEnemyProjs(dt);
    this.updateHazards(dt);
    this.updateTelegraphs(dt);
    this.updatePickups(dt);
    this.updateTexts(rawDt);
    this.updateCamera(rawDt);

    const camLeft = this.camX - this.viewW / 2;
    const camTop = this.camY - this.viewH / 2;
    this.fx.update(dt, camLeft, camTop);

    // Check target survival timer in non-endless modes (boss mode ends on boss kill or timer)
    if (!this.mode.endless && !this.mode.instantBoss && this.time >= this.mode.targetSec) {
      this.finishRun(true);
      return;
    }

    this.hudTick += rawDt;
    if (this.hudTick >= 0.08) {
      this.hudTick = 0;
      this.emitHud();
    }
  }

  updateEmbers(dt) {
    for (let i = 0; i < this.embers.length; i++) {
      const m = this.embers[i];
      m.phase += dt * 3;
      m.x += (m.vx + Math.sin(m.phase) * 8) * dt;
      m.y += m.vy * dt;
      if (m.y < -12 || m.x < -12 || m.x > this.viewW + 12) {
        this.embers[i] = this._makeEmber(false);
      }
    }
  }

  updateDelayed(dt) {
    for (let i = this.delayedTasks.length - 1; i >= 0; i--) {
      this.delayedTasks[i].t -= dt;
      if (this.delayedTasks[i].t <= 0) {
        const fn = this.delayedTasks[i].fn;
        this.delayedTasks.splice(i, 1);
        fn();
      }
    }
  }

  updateTimers(rawDt, dt) {
    for (let i = 0; i < 3; i++) {
      if (this.heroCd[i] > 0) this.heroCd[i] = Math.max(0, this.heroCd[i] - rawDt);
    }
    if (this.dodgeCd > 0) this.dodgeCd = Math.max(0, this.dodgeCd - rawDt);
    if (this.swapCd > 0) this.swapCd = Math.max(0, this.swapCd - rawDt);
    if (this.critFxCd > 0) this.critFxCd = Math.max(0, this.critFxCd - rawDt);

    // Background sub-hero ticks cooldowns and heals 3.5% HP/sec while tagged out!
    if (this.party && this.party.length >= 2) {
      const sub = this.party[1 - this.activeSlot];
      if (sub) {
        for (let i = 0; i < 3; i++) {
          if (sub.cds[i] > 0) sub.cds[i] = Math.max(0, sub.cds[i] - rawDt);
        }
        if (sub.hp > 0 && sub.hp < sub.maxHp) {
          sub.hp = Math.min(sub.maxHp, sub.hp + sub.maxHp * 0.035 * dt);
        }
      }
    }

    if (this.exCharges < this.exMax) {
      this.exRegenTimer += rawDt;
      const need = this.superTimer > 0 ? 0.75 : 1.15;
      if (this.exRegenTimer >= need) {
        this.exRegenTimer = 0;
        this.exCharges++;
      }
    }
    if (this.superTimer > 0) {
      this.superTimer = Math.max(0, this.superTimer - rawDt);
      if (Math.random() < 0.35) {
        this.spawnParticles(this.player.x + (Math.random() - 0.5) * 24, this.player.y - 6, 1, "#ffdc6b", 48, 0.38, 2.4);
      }
    }
    if (this.perfectCritTimer > 0) this.perfectCritTimer = Math.max(0, this.perfectCritTimer - rawDt);
    if (this.baguaBuffTimer > 0) this.baguaBuffTimer = Math.max(0, this.baguaBuffTimer - dt);
    if (this.trialTimer > 0) this.trialTimer = Math.max(0, this.trialTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
  }

  updatePlayer(rawDt, dt) {
    const p = this.player;
    p.animTime += rawDt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - rawDt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - rawDt);
    if (p.poseTimer > 0) p.poseTimer = Math.max(0, p.poseTimer - rawDt);

    if (p.dashTimer > 0) {
      p.dashTimer -= rawDt;
      this.ghostTick -= rawDt;
      if (this.ghostTick <= 0) {
        this.ghostTick = 0.04;
        const heroKey = this.heroDef.id === "xiahoudun" ? `skin_${this.save.heroSkin || "default"}` : `hero_${this.heroDef.id}`;
        this.dashGhosts.push({ x: p.x, y: p.y, facing: p.facing, key: heroKey, life: 0.24, maxLife: 0.24 });
        if (this.dashGhosts.length > 6) this.dashGhosts.shift();
      }
      p.x = clamp(p.x + p.dashVx * rawDt, WALL_PAD, ARENA_W - WALL_PAD);
      p.y = clamp(p.y + p.dashVy * rawDt, WALL_PAD, ARENA_H - WALL_PAD);
      return;
    }

    // Dedicated EX/Charge orb button hold-to-charge (Zero conflict with wheel movement!)
    if (this.exHold.down) {
      this.exHold.held += rawDt;
      if (!this.charge.active && this.exHold.held >= 0.24) {
        const hasWheelDir = Math.hypot(this.joyX, this.joyY) > 0.15;
        const tgt = !hasWheelDir ? this.findNearestEnemy(p.x, p.y, 180) : null;
        this.charge = {
          active: true,
          pct: 0,
          maxTime: 0.65,
          angle: hasWheelDir ? Math.atan2(this.joyY, this.joyX) : tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.aimAngle,
          fullChimed: false,
        };
        this.moveTarget = null;
      }
    }

    // Keyboard F hold-to-charge
    if (this.holdKeyF.down) {
      this.holdKeyF.held += rawDt;
      if (!this.charge.active && this.holdKeyF.held >= 0.24) {
        const tgt = this.findNearestEnemy(p.x, p.y, 180);
        this.charge = {
          active: true,
          pct: 0,
          maxTime: 0.65,
          angle: tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.aimAngle,
          fullChimed: false,
        };
        this.moveTarget = null;
      }
    }

    // Touch Long-Press hold-to-charge transition (gesture mode)
    if (this.activeGesture && this.activeGesture.kind === "pending") {
      const held = performance.now() - this.activeGesture.startTime;
      if (held >= 260 && this.activeGesture.moved < 26) {
        this.activeGesture.kind = "charging";
        this.moveTarget = null;
        const tgt = this.findNearestEnemy(p.x, p.y, 180);
        const w = this.screenToWorld(this.activeGesture.startX, this.activeGesture.startY);
        this.charge = {
          active: true,
          pct: 0,
          maxTime: 0.65,
          angle: tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : Math.atan2(w.y - p.y, w.x - p.x),
          fullChimed: false,
        };
      }
    }

    // Hold charge stance until release (wheel can still adjust aim angle while charging!)
    if (this.charge.active) {
      this.charge.pct = Math.min(1, this.charge.pct + rawDt / this.charge.maxTime);
      if (Math.hypot(this.joyX, this.joyY) > 0.18) {
        this.charge.angle = Math.atan2(this.joyY, this.joyX);
        p.aimAngle = this.charge.angle;
        p.facing = Math.cos(this.charge.angle) >= 0 ? 1 : -1;
      }
      p.pose = "charge";
      p.vx = 0;
      p.vy = 0;
      if (Math.random() < 0.45) {
        const a = Math.random() * Math.PI * 2;
        const r = 34 * (1 - this.charge.pct * 0.45);
        this.particles.push({
          x: p.x + Math.cos(a) * r,
          y: p.y - 10 + Math.sin(a) * r * 0.65,
          vx: -Math.cos(a) * 65,
          vy: -Math.sin(a) * 44,
          life: 0.24,
          maxLife: 0.24,
          size: 2.2,
          color: this.charge.pct >= 1 ? "#fff4cf" : "#ffdc6b",
        });
        if (this.particles.length > 80) this.particles.shift();
      }
      if (this.charge.pct >= 1 && !this.charge.fullChimed) {
        this.charge.fullChimed = true;
        this.sfx.play("parry");
        this.spawnText(p.x, p.y - 44, "满蓄!", "#ffdc6b", 1.1);
      }
      return;
    }

    const heroRange = this.heroDef.basicType === "talisman" ? 215 : this.heroDef.basicType === "wave" ? 132 : 98;
    let ix = this.joyX;
    let iy = this.joyY;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iy -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iy += 1;

    if (Math.hypot(ix, iy) > 0.12) {
      this.moveTarget = null;
    } else if (this.moveTarget) {
      if (this.moveTarget.enemy) {
        if (this.moveTarget.enemy.dead) this.moveTarget.enemy = null;
        else {
          this.moveTarget.x = this.moveTarget.enemy.x;
          this.moveTarget.y = this.moveTarget.enemy.y;
        }
      }
      const dx = this.moveTarget.x - p.x;
      const dy = this.moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      const stopR = this.moveTarget.enemy ? heroRange * 0.72 : 10;
      if (d > stopR) {
        ix = dx / d;
        iy = dy / d;
      } else if (!this.moveTarget.enemy) {
        this.moveTarget = null;
      }
    }

    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    const spd = p.stats.moveSpeed * (this.superTimer > 0 ? 1.25 : 1) * (this.baguaBuffTimer > 0 ? 1.15 : 1);
    p.vx = ix * spd;
    p.vy = iy * spd;
    p.x = clamp(p.x + p.vx * rawDt, WALL_PAD, ARENA_W - WALL_PAD);
    p.y = clamp(p.y + p.vy * rawDt, WALL_PAD, ARENA_H - WALL_PAD);

    if (Math.abs(ix) > 0.08) p.facing = ix > 0 ? 1 : -1;
    if (mag > 0.12) p.aimAngle = Math.atan2(iy, ix);
    if (p.poseTimer <= 0) p.pose = mag > 0.12 ? "run" : "idle";

    // Auto-target nearest enemy for smooth Undead Slayer AttackOn combat feel
    this.attackTimer -= dt;
    if (this.attackTimer <= 0) {
      if (this.findNearestEnemy(p.x, p.y, heroRange)) {
        this.performBasicAttack();
      } else {
        this.attackTimer = 0.08;
      }
    }
  }

  updateAutoSkills(dt) {
    const p = this.player;
    const cdr = clamp(p.stats.cdr + (this.superTimer > 0 ? 0.25 : 0), 0, 0.65);
    for (const [id, lv] of Object.entries(this.ownedActive)) {
      const def = ACTIVE_MAP[id];
      if (!def || !def.trigger) continue;
      this.activeCooldowns[id] = (this.activeCooldowns[id] ?? 0.5) - dt;
      if (this.activeCooldowns[id] <= 0) {
        const evo = Boolean(def.evoId && this.evolvedSet.has(def.evoId));
        this.activeCooldowns[id] = Math.max(0.55, def.cd * (evo ? 0.85 : 1) * (1 - cdr));
        def.trigger(this, p, lv, evo);
      }
    }
  }

  updateOrbitBlades(dt) {
    const count = this.player.stats.orbitBlades;
    if (!count) return;
    this.orbitAngle += dt * 4.1;
    const rad = 52;
    const now = this.time;
    const dmg = this.player.stats.atk * 0.9 * this.player.stats.skillDmgMult;
    for (let i = 0; i < count; i++) {
      const a = this.orbitAngle + (i * Math.PI * 2) / count;
      const bx = this.player.x + Math.cos(a) * rad;
      const by = this.player.y + Math.sin(a) * rad * 0.72;
      const near = this.grid.query(bx, by, 26, this._queryBuf);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead) continue;
        if (distSq(bx, by, e.x, e.y) > (e.radius + 14) ** 2) continue;
        const lastHit = this.orbitHitMap.get(e) ?? -10;
        if (now - lastHit >= 0.34) {
          this.orbitHitMap.set(e, now);
          this.damageEnemy(e, dmg, { knock: 20, skillName: "剑刃风暴", hitX: bx, hitY: by });
        }
      }
    }
  }

  updateSpawning(dt) {
    const cap = this.save.quality === "eco" ? 48 : 75;
    const t = this.time;
    const rate = this.mode.treasure
      ? 0.42
      : this.mode.instantBoss
      ? 2.2
      : clamp(1.35 - t * 0.0032, 0.32, 1.35);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < cap) {
      this.spawnTimer = rate;
      const batch = this.mode.treasure ? 3 : t > 150 ? 4 : t > 60 ? 3 : 2;
      for (let i = 0; i < batch && this.enemies.length < cap; i++) {
        this.spawnEnemyFromPool();
      }
    }

    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      this.eliteTimer = this.mode.eliteBoost ? 22 : 38;
      const elites = this.map.elites;
      const type = elites[Math.floor(Math.random() * elites.length)];
      this.spawnEnemyTypeNearPlayer(type);
      if (t >= 240 || this.mode.eliteBoost) {
        this.spawnEnemyTypeNearPlayer(elites[(Math.floor(Math.random() * elites.length))]);
      }
      this.cb.onToast?.("精英来袭!", ENEMY_DEFS[type]?.name ?? "精英敌将");
    }

    if (!this.bossSpawned && this.time >= this.mode.bossAtSec) {
      this.bossSpawned = true;
      const bossType = this.map.boss;
      const b = this.spawnEnemyTypeNearPlayer(bossType, 180);
      this.activeBoss = b;
      this.sfx.play("bossRoar");
      this.addShake(6, 0.4);
      this.cb.onToast?.("魔将降临!", `${ENEMY_DEFS[bossType].name} · ${ENEMY_DEFS[bossType].title}`);
    }

    // 8 Random Combat Events!
    this.eventTimer -= dt;
    if (this.eventTimer <= 0 && !this.mode.instantBoss) {
      this.eventTimer = this.mode.treasure ? 20 : 38;
      this.triggerRandomEvent();
    }
  }

  triggerRandomEvent() {
    const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    this.cb.onToast?.(`异变 · ${ev.name}`, ev.sub);
    const p = this.player;
    if (ev.id === "horde") {
      const cap = this.save.quality === "eco" ? 48 : 75;
      for (let i = 0; i < 12 && this.enemies.length < cap; i++) {
        const a = (i * Math.PI * 2) / 12;
        const x = clamp(p.x + Math.cos(a) * 190, WALL_PAD, ARENA_W - WALL_PAD);
        const y = clamp(p.y + Math.sin(a) * 130, WALL_PAD, ARENA_H - WALL_PAD);
        this.spawnSpecificEnemy(this.map.pool[i % this.map.pool.length], x, y);
      }
    } else if (ev.id === "elite_wave") {
      for (let i = 0; i < 2; i++) this.spawnEnemyTypeNearPlayer(this.map.elites[i % this.map.elites.length]);
    } else if (ev.id === "treasure_chest") {
      const x = clamp(p.x + (Math.random() < 0.5 ? -110 : 110), WALL_PAD + 20, ARENA_W - WALL_PAD - 20);
      const y = clamp(p.y + (Math.random() - 0.5) * 90, WALL_PAD + 20, ARENA_H - WALL_PAD - 20);
      this.spawnSpecificEnemy("chest", x, y);
      this.fx.spawn("spawn/spawn-portal", { x, y, palette: PALETTES.ABYSS_GOLD });
    } else if (ev.id === "meteor_rain") {
      for (let i = 0; i < 5; i++) {
        this.delayedTasks.push({
          t: i * 0.45,
          fn: () => {
            const tx = clamp(p.x + (Math.random() - 0.5) * 180, WALL_PAD, ARENA_W - WALL_PAD);
            const ty = clamp(p.y + (Math.random() - 0.5) * 120, WALL_PAD, ARENA_H - WALL_PAD);
            this.telegraphs.push({ x: tx, y: ty, radius: 38, timer: 0.9, maxTimer: 0.9, dmg: 18 + this.map.id * 6, kind: "meteor" });
          },
        });
      }
    } else if (ev.id === "abyss_rift") {
      const rx = clamp(p.x + 120, WALL_PAD + 40, ARENA_W - WALL_PAD - 40);
      const ry = clamp(p.y, WALL_PAD + 40, ARENA_H - WALL_PAD - 40);
      this.fx.spawn("shadow/black-hole", { x: rx, y: ry, maxLife: 3.0, palette: PALETTES.DEMON_VOID });
      for (let i = 0; i < 5; i++) this.spawnSpecificEnemy("bomber", rx + (Math.random() - 0.5) * 40, ry + (Math.random() - 0.5) * 30);
    } else if (ev.id === "hero_phantom") {
      for (let i = 0; i < 2; i++) {
        this.spawnAlly({
          kind: "spirit", x: p.x + (i ? 32 : -32), y: p.y,
          dmg: p.stats.atk * 1.45, life: 15, range: 36, speed: 150, skillName: "英灵幻影",
        });
      }
      this.fx.spawn("holy/holy-pillar", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
    } else if (ev.id === "weapon_trial") {
      this.trialTimer = 14;
      this.spawnEnemyTypeNearPlayer(this.map.elites[0]);
    } else if (ev.id === "demon_boss" && !this.activeBoss) {
      const hidden = Math.random() < 0.5 ? "dongzhuo" : "caocao";
      const hb = this.spawnEnemyTypeNearPlayer(hidden, 190);
      this.activeBoss = hb;
      this.sfx.play("bossRoar");
    }
  }

  updateTerrainProps(dt) {
    this.terrainTimer -= dt;
    if (this.map.theme === "yellow_turban" && this.terrainTimer <= 0) {
      this.terrainTimer = 6.5;
      const tx = clamp(this.player.x + (Math.random() - 0.5) * 200, WALL_PAD, ARENA_W - WALL_PAD);
      const ty = clamp(this.player.y + (Math.random() - 0.5) * 140, WALL_PAD, ARENA_H - WALL_PAD);
      this.telegraphs.push({ x: tx, y: ty, radius: 38, timer: 1.0, maxTimer: 1.0, dmg: 14 + this.map.id * 4, kind: "lightning" });
    } else if (this.map.theme === "chibi" && this.terrainTimer <= 0) {
      this.terrainTimer = 9.0;
      const y = clamp(this.player.y + (Math.random() - 0.5) * 90, WALL_PAD + 30, ARENA_H - WALL_PAD - 30);
      this.hazards.push({
        kind: "firewave", fxId: "fire/fire-breath", palette: PALETTES.CRIMSON_BLADE,
        x: WALL_PAD + 10, y, vx: 88, vy: 0, radius: 44, dmg: this.player.stats.atk * 0.75,
        burn: true, life: 5.5, tickCd: 0, skillName: "连环火船",
      });
      this.fx.spawn("fire/fire-ring", { x: WALL_PAD + 14, y, palette: PALETTES.CRIMSON_BLADE });
    }

    if (this.map.theme === "hulao") {
      this.barrelTimer -= dt;
      if (this.barrelTimer <= 0) {
        this.barrelTimer = 14;
        const barrels = this.enemies.filter((e) => e.type === "barrel" && !e.dead).length;
        if (barrels < 3) this.spawnBarrels(2);
      }
    }

    for (const sh of this.baguaShrines) {
      if (sh.cd > 0) sh.cd -= dt;
      if (sh.cd <= 0 && distSq(this.player.x, this.player.y, sh.x, sh.y) < sh.r * sh.r) {
        sh.cd = 12;
        const heal = Math.round(this.player.maxHp * 0.14);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        this.baguaBuffTimer = 6.0;
        this.fx.spawn("holy/heal-aoe", { x: sh.x, y: sh.y, palette: PALETTES.SOUL_JADE });
        this.spawnText(sh.x, sh.y - 36, `八卦灵阵 +${heal}`, "#7ef7de", 1.1);
      }
    }

    for (const rf of this.rifts) {
      const d = Math.hypot(this.player.x - rf.x, this.player.y - rf.y);
      if (d < rf.r + 30 && d > 8) {
        const pull = (1 - d / (rf.r + 30)) * 28;
        this.player.x += ((rf.x - this.player.x) / d) * pull * dt;
        this.player.y += ((rf.y - this.player.y) / d) * pull * dt;
      }
    }
  }

  spawnEnemyFromPool() {
    const type = this.map.pool[Math.floor(Math.random() * this.map.pool.length)];
    this.spawnEnemyTypeNearPlayer(type);
  }

  spawnEnemyTypeNearPlayer(type, forceDist = 0) {
    const ang = Math.random() * Math.PI * 2;
    const dist = forceDist || (190 + Math.random() * 120);
    const x = clamp(this.player.x + Math.cos(ang) * dist, WALL_PAD, ARENA_W - WALL_PAD);
    const y = clamp(this.player.y + Math.sin(ang) * dist * 0.72, WALL_PAD, ARENA_H - WALL_PAD);
    return this.spawnSpecificEnemy(type, x, y);
  }

  spawnSpecificEnemy(type, x, y) {
    const def = ENEMY_DEFS[type] ?? ENEMY_DEFS.footman;
    const isProp = type === "barrel";
    const scale = isProp ? 1 : (1 + this.map.id * 0.34) * this.mode.mult * (1 + this.time * 0.0028);
    const maxHp = isProp ? 40 : Math.round(def.hp * scale);
    const enemy = {
      type,
      name: def.name,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: x < this.player.x ? 1 : -1,
      radius: isProp ? 14 : def.radius,
      hp: maxHp,
      maxHp,
      speed: isProp ? 0 : def.speed,
      dmg: isProp ? 0 : Math.round(def.dmg * (1 + this.map.id * 0.22) * this.mode.mult * (1 + this.time * 0.0014)),
      xp: def.xp ?? 0,
      gold: def.gold ?? 0,
      soul: def.soul ?? 0,
      range: def.range ?? 24,
      windup: def.windup ?? 0.6,
      cd: def.cd ?? 1.4,
      atkCd: 0.4 + Math.random() * 0.6,
      state: "chase", // chase | windup | recover
      stateTimer: 0,
      hitFlash: 0,
      burnTimer: 0,
      chillTimer: 0,
      rootTimer: 0,
      poisonTimer: 0,
      dotTick: 0,
      animPhase: Math.random() * 6,
      dead: false,
      enraged: false,
      isElite: Boolean(def.isElite),
      isBoss: Boolean(def.isBoss),
      isChest: Boolean(def.isChest),
      isBarrel: isProp,
      ranged: Boolean(def.ranged),
      caster: Boolean(def.caster),
      charge: Boolean(def.charge),
      suicide: Boolean(def.suicide),
      shieldFront: Boolean(def.shieldFront),
      bossTimer: 2.2,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  updateSpatialGrid() {
    this.grid.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.dead) this.grid.insert(e);
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.isBarrel || e.isChest) continue;

      e.animPhase += dt * (e.chillTimer > 0 ? 3 : 6);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.burnTimer > 0) e.burnTimer = Math.max(0, e.burnTimer - dt);
      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
      if (e.rootTimer > 0) e.rootTimer = Math.max(0, e.rootTimer - dt);
      if (e.poisonTimer > 0) e.poisonTimer = Math.max(0, e.poisonTimer - dt);

      // DoTs (burn / poison)
      if (e.burnTimer > 0 || e.poisonTimer > 0) {
        e.dotTick -= dt;
        if (e.dotTick <= 0) {
          e.dotTick = 0.5;
          if (e.burnTimer > 0) this.damageEnemy(e, 8 + p.stats.burnDps * 0.5, { isDot: true, color: "#ff8d33" });
          if (e.poisonTimer > 0 && !e.dead) this.damageEnemy(e, 7 + p.stats.poisonDps * 0.5, { isDot: true, color: "#8ce043" });
          if (e.dead) continue;
        }
      }

      // Boss phase 2 enrage (<30% HP)
      if (e.isBoss && !e.enraged && e.hp < e.maxHp * 0.3) {
        e.enraged = true;
        e.speed *= 1.25;
        e.cd *= 0.78;
        this.sfx.play("bossRoar");
        this.fx.spawn("shadow/dark-explosion", { x: e.x, y: e.y, palette: PALETTES.DEMON_VOID });
        this.cb.onToast?.("首领狂暴!", `${e.name} 进入第二形态!`);
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;

      if (e.atkCd > 0) e.atkCd -= dt;
      const spdMult = (e.chillTimer > 0 ? 0.52 : 1) * (e.rootTimer > 0 ? 0 : 1);

      // Boss special patterns
      if (e.isBoss) {
        e.bossTimer -= dt;
        if (e.bossTimer <= 0) {
          e.bossTimer = e.enraged ? 2.5 : 3.6;
          this.performBossSpecial(e);
        }
      }

      if (e.state === "chase") {
        if (d <= e.range && e.atkCd <= 0) {
          e.state = "windup";
          e.stateTimer = e.windup;
          if (e.charge) {
            this.telegraphs.push({
              x: p.x, y: p.y, radius: 24, timer: e.windup, maxTimer: e.windup, dmg: e.dmg, kind: "charge",
              owner: e, startX: e.x, startY: e.y,
            });
          }
        } else {
          // Move toward player (archers kite slightly if too close)
          let move = 1;
          if ((e.ranged || e.caster) && d < 92) move = -0.5;
          e.vx = (dx / d) * e.speed * spdMult * move;
          e.vy = (dy / d) * e.speed * spdMult * move;
        }
      } else if (e.state === "windup") {
        e.vx *= 0.7;
        e.vy *= 0.7;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          this.executeEnemyAttack(e, dx, dy, d);
          e.state = "chase";
          e.atkCd = e.cd;
        }
      }

      // Spatial-Hash separation
      let sx = 0;
      let sy = 0;
      const near = this.grid.query(e.x, e.y, e.radius * 2 + 8, this._queryBuf);
      for (let j = 0; j < near.length; j++) {
        const o = near[j];
        if (o === e || o.dead || o.isBarrel || o.isChest) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const od2 = ox * ox + oy * oy;
        const minR = e.radius + o.radius - 2;
        if (od2 > 0.01 && od2 < minR * minR) {
          const od = Math.sqrt(od2);
          const push = (minR - od) * 3.5;
          sx += (ox / od) * push;
          sy += (oy / od) * push;
        }
      }

      e.x = clamp(e.x + (e.vx + sx) * dt, WALL_PAD, ARENA_W - WALL_PAD);
      e.y = clamp(e.y + (e.vy + sy) * dt, WALL_PAD, ARENA_H - WALL_PAD);

      // Gentle contact damage
      if (!e.ranged && !e.caster && d < p.radius + e.radius - 2) {
        this.damagePlayer(e.dmg * 0.7, e);
      }
    }
  }

  executeEnemyAttack(e, dx, dy, d) {
    if (e.suicide) {
      this.fx.spawn("explosions/small-explosion", { x: e.x, y: e.y, palette: PALETTES.CRIMSON_BLADE });
      this.sfx.play("explosion");
      if (d < 54) this.damagePlayer(e.dmg, e);
      e.dead = true;
      return;
    }
    if (e.ranged || e.caster) {
      const ang = Math.atan2(dy, dx);
      this.enemyProjs.push({
        x: e.x, y: e.y - 8, vx: Math.cos(ang) * (e.caster ? 135 : 175), vy: Math.sin(ang) * (e.caster ? 135 : 175),
        radius: e.caster ? 8 : 5, dmg: e.dmg, life: 2.8, caster: e.caster,
      });
      return;
    }
    if (e.charge) {
      const ang = Math.atan2(dy, dx);
      e.x = clamp(e.x + Math.cos(ang) * 76, WALL_PAD, ARENA_W - WALL_PAD);
      e.y = clamp(e.y + Math.sin(ang) * 58, WALL_PAD, ARENA_H - WALL_PAD);
      if (distSq(e.x, e.y, this.player.x, this.player.y) < 36 * 36) this.damagePlayer(e.dmg, e);
      return;
    }
    if (d < e.range + 22) {
      this.damagePlayer(e.dmg, e);
    }
  }

  performBossSpecial(b) {
    const p = this.player;
    const roll = Math.random();
    if (roll < 0.36) {
      // Targeted slam telegraph ring
      this.telegraphs.push({ x: p.x, y: p.y, radius: 54, timer: 0.95, maxTimer: 0.95, dmg: b.dmg * 1.25, kind: "boss_slam" });
    } else if (roll < 0.7) {
      // Radial bullet ring
      const n = b.enraged ? 12 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n + this.time;
        this.enemyProjs.push({
          x: b.x, y: b.y - 12, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125,
          radius: 7, dmg: Math.round(b.dmg * 0.75), life: 3.0, caster: true,
        });
      }
      this.fx.spawn("shadow/necro-skulls", { x: b.x, y: b.y, palette: PALETTES.DEMON_VOID });
    } else {
      // Summon guards
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnSpecificEnemy("footman", clamp(b.x + Math.cos(a) * 48, WALL_PAD, ARENA_W - WALL_PAD), clamp(b.y + Math.sin(a) * 36, WALL_PAD, ARENA_H - WALL_PAD));
      }
      this.fx.spawn("spawn/spawn-portal", { x: b.x, y: b.y, palette: PALETTES.DEMON_VOID });
    }
  }

  // ---------- Damage & Combat Helpers (used by heroes.js / skillsV4.js) ----------
  findNearestEnemy(x, y, maxR = 260) {
    let best = null;
    let bestD2 = maxR * maxR;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      const d2 = distSq(x, y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  findRandomEnemy(x, y, maxR = 260) {
    const cands = [];
    const r2 = maxR * maxR;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.dead && !e.isBarrel && distSq(x, y, e.x, e.y) <= r2) cands.push(e);
    }
    if (!cands.length) return this.findNearestEnemy(x, y, maxR);
    return cands[Math.floor(Math.random() * cands.length)];
  }

  applyAoeDamage(x, y, radius, baseDmg, opts = {}) {
    const near = this.grid.query(x, y, radius + 24, this._queryBuf);
    let hits = 0;
    for (let i = 0; i < near.length; i++) {
      const e = near[i];
      if (e.dead) continue;
      if (distSq(x, y, e.x, e.y) <= (radius + e.radius) ** 2) {
        hits++;
        this.damageEnemy(e, baseDmg, opts);
      }
    }
    return hits;
  }

  damageEnemy(e, rawDmg, opts = {}) {
    if (e.dead) return;
    const p = this.player;

    if (e.isBarrel) {
      e.hp -= rawDmg;
      e.hitFlash = 0.1;
      if (e.hp <= 0) {
        e.dead = true;
        this.sfx.play("explosion");
        this.addShake(5.5, 0.25);
        this.fx.spawn("explosions/big-explosion", { x: e.x, y: e.y, palette: PALETTES.CRIMSON_BLADE });
        this.arena.addDecal("scorch", e.x, e.y, 52);
        this.applyAoeDamage(e.x, e.y, 110, Math.max(120, p.stats.atk * 3.8), { burn: true, knock: 90, breakShield: true, skillName: "火药炸桶" });
      }
      return;
    }

    let dmg = rawDmg;
    // Xiahou Dun passive: low HP deals more damage
    if (this.heroDef.id === "xiahoudun") {
      const lostPct = 1 - p.hp / p.maxHp;
      dmg *= 1 + Math.floor(lostPct * 10) * 0.05;
    }
    // Zhao Yun passive: +10% crit
    const baseCrit = p.stats.crit + (this.heroDef.id === "zhaoyun" ? 0.1 : 0) + (this.superTimer > 0 ? 0.18 : 0);
    const isCrit = !opts.isDot && (this.perfectCritTimer > 0 || Math.random() < baseCrit);
    if (isCrit) {
      dmg *= p.stats.critDmg;
      if (this.perfectCritTimer > 0) this.perfectCritTimer = 0;
    }

    // Shielded frontal reduction unless broken
    if (e.shieldFront && !opts.breakShield && !opts.isDot) {
      const fromPlayer = (p.x - e.x) * e.facing > 0;
      if (fromPlayer) dmg *= 0.6;
    }

    // Synergy & passive bonuses
    if (e.chillTimer > 0) {
      if (p.stats.chillBonusDmg > 0) dmg *= 1 + p.stats.chillBonusDmg;
      if (this.activeCombos.some((c) => c.id === "cb_ice_sword")) dmg *= 1.35;
    }
    if ((e.isElite || e.isBoss) && (opts.eliteMult || p.stats.eliteBonus)) {
      dmg *= (opts.eliteMult ?? 1) * (1 + p.stats.eliteBonus);
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    e.hp -= finalDmg;
    e.hitFlash = 0.09;

    if (opts.burn) e.burnTimer = Math.max(e.burnTimer, 3.2);
    if (opts.chill) e.chillTimer = Math.max(e.chillTimer, opts.chill);
    if (opts.root) e.rootTimer = Math.max(e.rootTimer, opts.root);
    if (opts.poison) e.poisonTimer = Math.max(e.poisonTimer, 4.0);

    if (opts.knock && !e.isBoss && !e.isChest) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x = clamp(e.x + (dx / d) * opts.knock * 0.25, WALL_PAD, ARENA_W - WALL_PAD);
      e.y = clamp(e.y + (dy / d) * opts.knock * 0.18, WALL_PAD, ARENA_H - WALL_PAD);
    }

    if (opts.skillName) this.recordSkillDmg(opts.skillName, finalDmg);

    // Lifesteal
    if (!opts.isDot && (p.stats.lifesteal > 0 || (this.heroDef.id === "xiahoudun" && isCrit))) {
      const heal = Math.round(finalDmg * (p.stats.lifesteal + (isCrit && this.heroDef.id === "xiahoudun" ? 0.05 : 0)));
      if (heal > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + heal);
    }

    // Combo synergy: 雷火天罚 on crit!
    if (isCrit && !opts.isSynergy && this.activeCombos.some((c) => c.id === "cb_thunder_fire") && Math.random() < 0.35) {
      this.fx.spawn("holy/smite", { x: e.x, y: e.y, palette: PALETTES.THUNDER_GOLD });
      this.applyAoeDamage(e.x, e.y, 48, p.stats.atk * 1.4, { isSynergy: true, burn: true, skillName: "雷火天罚" });
    }

    if (!opts.isDot) {
      this.spawnText(
        e.x + (Math.random() - 0.5) * 14,
        e.y - 24,
        isCrit ? `${finalDmg}!` : `${finalDmg}`,
        isCrit ? "#ffdc6b" : "#f5efe1",
        isCrit ? 1.18 : 0.88
      );
      if (isCrit) {
        if (this.critFxCd <= 0) {
          this.critFxCd = 0.14;
          this.fx.spawn("impacts/crit-hit", { x: opts.hitX ?? e.x, y: opts.hitY ?? e.y - 10, palette: PALETTES.ABYSS_GOLD });
        }
        this.spawnParticles(opts.hitX ?? e.x, opts.hitY ?? e.y - 10, 5, "#ffdc6b", 125, 0.28, 2.4);
        this.sfx.play("crit");
      } else if (Math.random() < 0.6) {
        this.spawnParticles(opts.hitX ?? e.x, opts.hitY ?? e.y - 10, 3, "#ffe4b5", 90, 0.22, 1.9);
      }
    } else if (Math.random() < 0.4) {
      this.spawnText(e.x, e.y - 18, `${finalDmg}`, opts.color || "#ff8d33", 0.72);
    }

    if (e.hp <= 0) this.onEnemyKilled(e);
  }

  onEnemyKilled(e) {
    e.dead = true;
    this.kills++;
    this.combo++;
    this.comboTimer = 3.2;
    this.addRage(e.isBoss ? 35 : e.isElite ? 12 : 2.2);

    // Guan Yu / Blood-Blade synergy kill heal
    if (this.heroDef.id === "guanyu") {
      this.killHealCounter++;
      if (this.killHealCounter >= 5) {
        this.killHealCounter = 0;
        const h = Math.round(this.player.maxHp * 0.04);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + h);
      }
    }
    if (this.activeCombos.some((c) => c.id === "cb_blood_blade")) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    }

    if (e.isBoss) {
      this.fx.spawn("explosions/big-explosion", { x: e.x, y: e.y - 6, palette: PALETTES.ABYSS_GOLD });
    } else {
      this.spawnParticles(e.x, e.y - 8, e.isElite ? 12 : 6, e.isElite ? "#ffdc6b" : "#4be3b4", e.isElite ? 120 : 88, 0.34, e.isElite ? 2.8 : 2.2);
    }

    const rw = this.mode.rewardMult * this.player.stats.goldMult;
    const goldGain = Math.round(e.gold * rw);
    this.runGold += goldGain;
    this.runSoul += e.soul;
    if (e.isElite) {
      this.eliteKills++;
      this.runIron += this.mode.eliteBoost ? 6 : 3;
      if (Math.random() < 0.48 || this.trialTimer > 0) {
        const gear = rollEquipmentDrop(this.map.id + 1, this.mode.id);
        this.droppedGear.push(gear);
        this.spawnText(e.x, e.y - 42, `掉落:${gear.name}`, "#ffdc6b", 0.96);
      }
    }
    if (e.isChest) {
      this.runGold += 120;
      this.runIron += 6;
      this.runJade += 8;
      const gear = rollEquipmentDrop(this.map.id + 2, this.mode.treasure ? "treasure" : this.mode.id);
      this.droppedGear.push(gear);
      this.cb.onToast?.("开启秘宝玄箱!", `获得 ${gear.name} 与大量金币!`);
    }

    // Spawn XP orb pickup
    this.pickups.push({
      x: e.x, y: e.y, xp: Math.round(e.xp * this.player.stats.xpMult), kind: e.isBoss ? "jade" : e.isElite ? "soul" : "xp",
    });

    if (e.isBoss) {
      this.bossKills++;
      this.runHeroSoul += 8 + this.map.id * 3;
      this.runIron += 10 + this.map.id * 3;
      this.runJade += 22 + this.map.id * 6;
      const gear = rollEquipmentDrop(this.map.id + 3, this.mode.hell ? "hell" : "boss");
      this.droppedGear.push(gear);
      this.activeBoss = null;
      this.bossDefeated = true;
      this.hitStopTimer = 0.08;
      this.addShake(8, 0.45);
      this.sfx.play("victory");
      if (!this.mode.endless) {
        this.delayedTasks.push({ t: 1.0, fn: () => this.finishRun(true) });
      } else {
        this.cb.onToast?.("斩杀首领!", `爆出 ${gear.name} · 无限挑战继续!`);
        this.bossSpawned = false;
      }
    }
  }

  damagePlayer(rawDmg, attacker) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.state !== "playing") return;
    p.invulnTimer = 0.48;
    p.hitFlash = 0.16;

    const defMit = 100 / (100 + p.stats.def * 2.2);
    let dmg = Math.max(1, Math.round(rawDmg * defMit));
    if (p.shield > 0) {
      const absorb = Math.min(p.shield, dmg);
      p.shield -= absorb;
      dmg -= absorb;
      this.fx.spawn("impacts/shield-block", { x: p.x, y: p.y - 10, palette: PALETTES.FROST_STEEL });
    }
    if (dmg > 0) {
      p.hp = Math.max(0, p.hp - dmg);
      this.sfx.play("playerHit");
      this.addShake(4.2, 0.18);
      this.spawnText(p.x, p.y - 34, `-${dmg}`, "#ff5468", 1.05);
    }

    // Thorns reflect!
    if (attacker && !attacker.dead && p.stats.thorns > 0) {
      this.damageEnemy(attacker, rawDmg * p.stats.thorns, { isDot: true, color: "#f0ca75", skillName: "荆棘反伤" });
    }

    if (p.hp <= 0) {
      if (this.swapHero(true)) return;
      this.finishRun(false);
    }
  }

  triggerChainLightning(startEnemy, bounces, dmg, fromX, fromY) {
    const visited = new Set([startEnemy]);
    let cur = startEnemy;
    let px = fromX;
    let py = fromY;
    for (let i = 0; i < bounces && cur; i++) {
      this.fx.spawn("lightning/chain-lightning", { x: cur.x, y: cur.y - 12, palette: PALETTES.THUNDER_GOLD });
      this.fx.spawn("lightning/zap-hit", { x: cur.x, y: cur.y - 12, palette: PALETTES.THUNDER_GOLD });
      this.damageEnemy(cur, dmg * Math.pow(0.88, i), { skillName: "连锁闪电" });
      px = cur.x;
      py = cur.y;
      let next = null;
      let bestD2 = 135 * 135;
      for (const e of this.enemies) {
        if (e.dead || visited.has(e)) continue;
        const d2 = distSq(px, py, e.x, e.y);
        if (d2 < bestD2) { bestD2 = d2; next = e; }
      }
      if (next) visited.add(next);
      cur = next;
    }
  }

  spawnHazard(cfg) {
    const item = {
      ...cfg,
      tickCd: 0,
      fxHandle: this.fx.spawn(cfg.fxId, { x: cfg.x, y: cfg.y, palette: cfg.palette, maxLife: cfg.life }),
    };
    this.hazards.push(item);
  }

  spawnPlayerProj(cfg) {
    this.playerProjs.push({
      ...cfg,
      vx: Math.cos(cfg.angle) * cfg.speed,
      vy: Math.sin(cfg.angle) * cfg.speed,
      hitSet: new Set(),
      fxTick: 0,
    });
  }

  spawnAlly(cfg) {
    this.allies.push({ ...cfg, atkCd: 0.25, animPhase: Math.random() * 6 });
  }

  spawnText(x, y, text, color = "#fff", scale = 1) {
    if (this.texts.length >= 18) this.texts.shift();
    this.texts.push({ x, y, text, color, scale, life: 0.65, maxLife: 0.65, vy: -32 });
  }

  spawnParticles(x, y, count = 6, color = "#ffdc6b", speed = 95, life = 0.3, size = 2.4) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 80) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.78 - 14,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        size: size * (0.75 + Math.random() * 0.5),
        color,
      });
    }
  }

  recordSkillDmg(name, dmg) {
    if (!name) return;
    this.skillDmgLog[name] = (this.skillDmgLog[name] ?? 0) + dmg;
  }

  // ---------- Secondary Entity Updates ----------
  updateAllies(dt) {
    const hasVenomCombo = this.activeCombos.some((c) => c.id === "cb_venom_ghost");
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.life -= dt;
      a.animPhase += dt * 7;
      if (a.life <= 0) { this.allies.splice(i, 1); continue; }
      if (a.atkCd > 0) a.atkCd -= dt;

      const tgt = this.findNearestEnemy(a.x, a.y, 240);
      if (!tgt) {
        const dx = this.player.x - a.x;
        const dy = this.player.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 48) { a.x += (dx / d) * a.speed * 0.7 * dt; a.y += (dy / d) * a.speed * 0.7 * dt; }
        continue;
      }
      const dx = tgt.x - a.x;
      const dy = tgt.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > a.range) {
        a.x += (dx / d) * a.speed * dt;
        a.y += (dy / d) * a.speed * dt;
      } else if (a.atkCd <= 0) {
        a.atkCd = a.ranged ? 1.0 : 0.75;
        if (a.ranged) {
          this.spawnPlayerProj({
            x: a.x, y: a.y, angle: Math.atan2(dy, dx), speed: 240, radius: 10,
            dmg: a.dmg, pierce: 2, life: 1.1, fxId: "projectiles/arrow", palette: PALETTES.SOUL_JADE,
            poison: hasVenomCombo, skillName: a.skillName,
          });
        } else {
          this.fx.spawn("melee/sword-slash", { x: tgt.x, y: tgt.y, palette: PALETTES.SOUL_JADE });
          this.damageEnemy(tgt, a.dmg, { poison: hasVenomCombo, skillName: a.skillName });
        }
      }
    }
  }

  updatePlayerProjs(dt) {
    for (let i = this.playerProjs.length - 1; i >= 0; i--) {
      const pr = this.playerProjs[i];
      pr.life -= dt;
      if (pr.life <= 0) { this.playerProjs.splice(i, 1); continue; }

      if (pr.homing) {
        const tgt = this.findNearestEnemy(pr.x, pr.y, 175);
        if (tgt && !pr.hitSet.has(tgt)) {
          const want = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
          const spd = Math.hypot(pr.vx, pr.vy) || pr.speed;
          pr.vx += (Math.cos(want) * spd - pr.vx) * Math.min(1, dt * 6.5);
          pr.vy += (Math.sin(want) * spd - pr.vy) * Math.min(1, dt * 6.5);
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.angle = Math.atan2(pr.vy, pr.vx);

      const near = this.grid.query(pr.x, pr.y, pr.radius + 16, this._queryBuf);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead || pr.hitSet.has(e)) continue;
        if (distSq(pr.x, pr.y, e.x, e.y) <= (pr.radius + e.radius) ** 2) {
          pr.hitSet.add(e);
          this.damageEnemy(e, pr.dmg, {
            burn: pr.burn,
            chill: pr.chill,
            root: pr.root,
            poison: pr.poison,
            breakShield: pr.breakShield,
            skillName: pr.skillName,
          });
          if (pr.explode) {
            this.fx.spawn("explosions/small-explosion", { x: pr.x, y: pr.y, palette: pr.palette });
            this.applyAoeDamage(pr.x, pr.y, 58, pr.dmg * 0.72, { burn: pr.burn, root: pr.root, skillName: pr.skillName });
          }
          pr.pierce = (pr.pierce ?? 1) - 1;
          if (pr.pierce <= 0) { this.playerProjs.splice(i, 1); break; }
        }
      }
    }
  }

  updateEnemyProjs(dt) {
    const p = this.player;
    for (let i = this.enemyProjs.length - 1; i >= 0; i--) {
      const pr = this.enemyProjs[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.life <= 0 || pr.x < ARENA_WALL || pr.x > ARENA_W - ARENA_WALL || pr.y < ARENA_WALL || pr.y > ARENA_H - ARENA_WALL) {
        this.enemyProjs.splice(i, 1);
        continue;
      }
      if (distSq(pr.x, pr.y, p.x, p.y) <= (pr.radius + p.radius) ** 2) {
        this.damagePlayer(pr.dmg, null);
        this.enemyProjs.splice(i, 1);
      }
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.x += (h.vx ?? 0) * dt;
      h.y += (h.vy ?? 0) * dt;
      if (h.fxHandle) this.fx.move(h.fxHandle, h.x, h.y);
      if (h.pull) {
        const near = this.grid.query(h.x, h.y, h.radius + 32, this._queryBuf);
        for (const e of near) {
          if (e.dead || e.isBoss || e.isChest || e.isBarrel) continue;
          const dx = h.x - e.x;
          const dy = h.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          e.x += (dx / d) * h.pull * dt;
          e.y += (dy / d) * h.pull * dt;
        }
      }
      h.tickCd -= dt;
      if (h.tickCd <= 0) {
        h.tickCd = 0.42;
        this.applyAoeDamage(h.x, h.y, h.radius, h.dmg, {
          burn: h.burn, chill: h.chill, poison: h.poison, skillName: h.skillName,
        });
      }
      if (h.life <= 0) this.hazards.splice(i, 1);
    }
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.timer -= dt;
      if (tg.timer <= 0) {
        if (tg.kind === "meteor" || tg.kind === "boss_slam") {
          this.fx.spawn(tg.kind === "meteor" ? "fire/meteor" : "impacts/ground-slam", { x: tg.x, y: tg.y, palette: PALETTES.CRIMSON_BLADE });
          this.sfx.play("explosion");
          this.addShake(4.8, 0.22);
          if (distSq(tg.x, tg.y, this.player.x, this.player.y) <= (tg.radius + 8) ** 2) {
            this.damagePlayer(tg.dmg, tg.owner ?? null);
          }
          if (tg.kind === "meteor") this.applyAoeDamage(tg.x, tg.y, tg.radius, 45, { burn: true });
        } else if (tg.kind === "lightning") {
          this.fx.spawn("lightning/lightning-strike", { x: tg.x, y: tg.y, palette: PALETTES.THUNDER_GOLD });
          this.sfx.play("lightning");
          if (distSq(tg.x, tg.y, this.player.x, this.player.y) <= tg.radius ** 2) {
            this.damagePlayer(tg.dmg, null);
          }
          this.applyAoeDamage(tg.x, tg.y, tg.radius, 52, { root: 0.4 });
        }
        this.telegraphs.splice(i, 1);
      }
    }
  }

  updatePickups(dt) {
    const p = this.player;
    const magR = p.stats.pickupRange * (this.superTimer > 0 ? 1.8 : 1);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const g = this.pickups[i];
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < magR && d > 1) {
        const pull = 220 + (magR - d) * 3;
        g.x += (dx / d) * pull * dt;
        g.y += (dy / d) * pull * dt;
      }
      if (d < 18) {
        this.gainXp(g.xp);
        this.sfx.play("xp");
        this.spawnParticles(g.x, g.y - 4, 4, g.kind === "jade" ? "#ffdc6b" : "#4be3b4", 72, 0.24, 2.1);
        this.pickups.splice(i, 1);
      }
    }
  }

  gainXp(amount) {
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.round(this.xpNext * 1.32 + 18);
      this.pendingLevels++;
    }
    if (this.pendingLevels > 0 && this.state === "playing") {
      this.openNextLevelUp();
    }
  }

  openNextLevelUp() {
    this.pendingLevels--;
    this.levelChoices = rollLevelUpChoices(this.ownedActive, this.ownedPassive, this.evolvedSet);
    if (!this.levelChoices.length) return;
    this.clearGestureState();
    this.state = "levelup";
    this.sfx.play("levelUp");
    this.cb.onLevelUp?.(this.levelChoices, this.level, this.activeCombos);
  }

  chooseLevelUp(index) {
    if (this.state !== "levelup") return;
    const pick = this.levelChoices[index];
    if (!pick) return;

    if (pick.kind === "evo") {
      this.evolvedSet.add(pick.def.id);
      if (!this.save.codex.evos.includes(pick.def.id)) this.save.codex.evos.push(pick.def.id);
      this.cb.onToast?.("★ 技能进化!", pick.def.name);
      this.fx.spawn("holy/holy-pillar", { x: this.player.x, y: this.player.y, palette: PALETTES.ABYSS_GOLD });
    } else if (pick.kind === "active") {
      this.ownedActive[pick.def.id] = (this.ownedActive[pick.def.id] ?? 0) + 1;
      if (this.activeCooldowns[pick.def.id] === undefined) this.activeCooldowns[pick.def.id] = 0.25;
      if (!this.save.codex.skills.includes(pick.def.id)) this.save.codex.skills.push(pick.def.id);
    } else {
      this.ownedPassive[pick.def.id] = (this.ownedPassive[pick.def.id] ?? 0) + 1;
      if (!this.save.codex.skills.includes(pick.def.id)) this.save.codex.skills.push(pick.def.id);
    }
    this.refreshBattleStats();

    if (this.pendingLevels > 0) {
      this.openNextLevelUp();
    } else {
      this.state = "playing";
      this.emitHud();
    }
  }

  spawnSlashArc(x, y, angle, radius = 44, color = "#ffdc6b", life = 0.22, wide = false) {
    if (this.slashArcs.length > 14) this.slashArcs.shift();
    this.slashArcs.push({ x, y, angle, radius, color, life, maxLife: life, wide });
  }

  updateTexts(dt) {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.94;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.groundMarkers.length - 1; i >= 0; i--) {
      this.groundMarkers[i].life -= dt;
      if (this.groundMarkers[i].life <= 0) this.groundMarkers.splice(i, 1);
    }
    for (let i = this.swipeTrails.length - 1; i >= 0; i--) {
      this.swipeTrails[i].life -= dt;
      if (this.swipeTrails[i].life <= 0) this.swipeTrails.splice(i, 1);
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }
  }

  updateCamera(dt) {
    const p = this.player;
    this.camX += (p.x - this.camX) * Math.min(1, dt * 7);
    this.camY += (p.y - this.camY) * Math.min(1, dt * 7);
    const halfW = this.viewW / 2;
    const halfH = this.viewH / 2;
    this.camX = clamp(this.camX, halfW, ARENA_W - halfW);
    this.camY = clamp(this.camY, halfH, ARENA_H - halfH);

    if (this.zoomTimer > 0) {
      this.zoomTimer -= dt;
      if (this.zoomTimer <= 0) this.zoomTarget = 1;
    }
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 10);
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) this.shakeAmp = 0;
    }
  }

  // ---------- Settlement & Offline Save ----------
  finishRun(victory) {
    this.clearGestureState();
    this.state = "settled";
    const clearBonus = victory ? 180 + this.map.id * 90 : 0;
    const gold = Math.round((this.runGold + clearBonus) * this.mode.rewardMult * 0.65);
    const soul = this.runSoul + (victory ? 30 + this.map.id * 12 : 0);
    const iron = this.runIron + (victory ? 8 + this.map.id * 2 : 0);
    const heroSoul = this.runHeroSoul + (victory ? 5 : 0);
    const jade = this.runJade + (victory ? 18 : 0);
    const runXp = this.kills * 12 + this.eliteKills * 45 + this.bossKills * 180;

    if (victory && this.droppedGear.length === 0) {
      this.droppedGear.push(rollEquipmentDrop(this.map.id + 1, this.mode.id));
    }

    this.save.currencies.gold += gold;
    this.save.currencies.soulStone += soul;
    this.save.currencies.iron += iron;
    this.save.currencies.heroSoul += heroSoul;
    this.save.currencies.jade += jade;
    this.save.inventory.push(...this.droppedGear);

    this.save.stats.totalKills += this.kills;
    this.save.stats.eliteKills += this.eliteKills;
    this.save.stats.bossKills += this.bossKills;
    this.save.stats.totalRuns++;

    const recKey = `${this.map.id}_${this.mode.id}`;
    const prev = this.save.records[recKey] ?? { bestSec: 0, bestKills: 0, clears: 0 };
    this.save.records[recKey] = {
      bestSec: Math.max(prev.bestSec, Math.floor(this.time)),
      bestKills: Math.max(prev.bestKills, this.kills),
      clears: prev.clears + (victory ? 1 : 0),
    };
    writeSave(this.save);

    const bestEntry = Object.entries(this.skillDmgLog).sort((a, b) => b[1] - a[1])[0];
    const summary = {
      victory,
      mapName: `${this.map.chapter} · ${this.map.name}`,
      modeName: this.mode.name,
      durationSec: Math.floor(this.time),
      kills: this.kills,
      level: this.level,
      eliteKills: this.eliteKills,
      bossKills: this.bossKills,
      gold, soul, iron, heroSoul, jade, runXp,
      gear: this.droppedGear,
      bestSkill: bestEntry ? `${bestEntry[0]} (${Math.round(bestEntry[1])})` : this.heroDef.basicName,
      claimableAch: ACHIEVEMENTS.filter((a) => !this.save.claimedAch.includes(a.id) && a.req(this.save)).length,
    };
    this.sfx.play(victory ? "victory" : "defeat");
    this.cb.onSettle?.(summary);
  }

  emitHud() {
    const p = this.player;
    const sub = this.party && this.party.length >= 2 ? this.party[1 - this.activeSlot] : null;
    const waveNum = Math.floor(this.time / 45) + 1;
    const stagePct = this.mode.instantBoss
      ? 100
      : this.mode.endless
      ? Math.min(100, Math.round(((this.time % 60) / 60) * 100))
      : Math.min(100, Math.round((this.time / Math.max(1, this.mode.bossAtSec || this.mode.targetSec)) * 100));
    this.cb.onHud?.({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      shield: Math.ceil(p.shield),
      xp: this.xp,
      xpNext: this.xpNext,
      level: this.level,
      time: Math.floor(this.time),
      kills: this.kills,
      combo: this.combo,
      rage: Math.floor(this.rage),
      superLeft: +this.superTimer.toFixed(1),
      exCharges: this.exCharges,
      exMax: this.exMax,
      chargePct: this.charge.active ? this.charge.pct : 0,
      fps: Math.round(this.fps),
      controlMode: this.save.controlMode || "wheel",
      waveNum,
      stagePct,
      partner: sub ? {
        id: sub.heroDef.id,
        name: sub.heroDef.name,
        hp: Math.ceil(sub.hp),
        maxHp: sub.maxHp,
        swapCd: this.swapCd,
      } : null,
      hero: this.heroDef,
      cds: [...this.heroCd],
      dodgeCd: this.dodgeCd,
      boss: this.activeBoss && !this.activeBoss.dead ? {
        type: this.activeBoss.type,
        name: this.activeBoss.name,
        hp: Math.ceil(this.activeBoss.hp),
        maxHp: this.activeBoss.maxHp,
        enraged: this.activeBoss.enraged,
      } : null,
      combos: this.activeCombos.map((c) => c.name),
      muted: this.sfx.muted,
    });
  }

  // ---------- Rendering (60 FPS GPU-optimized: zero ctx.filter, zero per-frame gradients, zero strokeText) ----------
  drawPlayerProjs(ctx, camLeft, camTop) {
    for (let i = 0; i < this.playerProjs.length; i++) {
      const pr = this.playerProjs[i];
      const px = pr.x - camLeft;
      const py = pr.y - camTop - 8;
      if (px < -40 || px > this.viewW + 40 || py < -40 || py > this.viewH + 40) continue;
      const ang = pr.angle ?? Math.atan2(pr.vy, pr.vx);
      const col = pr.color || (pr.palette?.accent ?? pr.palette?.glow ?? "#ffdc6b");
      const fxId = pr.fxId || "";

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      if (fxId.includes("ice-lance") || fxId.includes("arrow") || fxId.includes("sword")) {
        // Sleek glowing lance / flying sword blade
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.38;
        ctx.fillRect(-18, -3, 18, 6);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -4.5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-4, -1.2, 13, 2.4);
      } else if (fxId.includes("energy-disc") || fxId.includes("sword-slash")) {
        // Bold crescent blade wave
        const r = Math.max(12, pr.radius * 0.95);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = col;
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(-r * 0.45, 0, r, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(-r * 0.45, 0, r + 1.5, -Math.PI * 0.36, Math.PI * 0.36);
        ctx.stroke();
      } else {
        // Glowing talisman / fireball / sunburst orb
        const r = Math.max(5.5, pr.radius * 0.65);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8dc";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    if (this.state === "city") {
      ctx.save();
      for (const m of this.embers) {
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(m.phase));
        ctx.fillStyle = m.gold ? "#ffdc6b" : "#ff6b33";
        ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      }
      ctx.restore();
      return;
    }

    const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp * 2 : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeAmp * 2 : 0;
    const camLeft = this.camX - this.viewW / 2 + sx;
    const camTop = this.camY - this.viewH / 2 + sy;

    ctx.save();
    if (this.zoom !== 1) {
      ctx.translate(this.viewW / 2, this.viewH / 2);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.viewW / 2, -this.viewH / 2);
    }

    // 1. Painted stone battlefield & GPU braziers
    ctx.imageSmoothingEnabled = true;
    this.arena.drawBackground(ctx, camLeft, camTop, this.viewW, this.viewH, this.map.theme, this.time);

    // 2. Map shrines / rifts / enemy telegraphs
    for (const sh of this.baguaShrines) {
      const x = sh.x - camLeft;
      const y = sh.y - camTop;
      ctx.strokeStyle = sh.cd > 0 ? "rgba(126,247,222,0.22)" : "#7ef7de";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, sh.r, sh.r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = sh.cd > 0 ? "rgba(60,217,171,0.05)" : "rgba(60,217,171,0.16)";
      ctx.fill();
    }
    const voidGlow = getGlowSprite("void");
    for (const rf of this.rifts) {
      const x = rf.x - camLeft;
      const y = rf.y - camTop;
      if (voidGlow) ctx.drawImage(voidGlow, x - rf.r, y - rf.r * 0.72, rf.r * 2, rf.r * 1.44);
    }
    for (const tg of this.telegraphs) {
      const pct = 1 - tg.timer / tg.maxTimer;
      const x = tg.x - camLeft;
      const y = tg.y - camTop;
      ctx.strokeStyle = tg.kind === "lightning" ? "#ffdc6b" : "#ff4038";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x, y, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = tg.kind === "lightning" ? `rgba(255,220,107,${0.12 + pct * 0.25})` : `rgba(255,64,56,${0.14 + pct * 0.28})`;
      ctx.beginPath(); ctx.ellipse(x, y, tg.radius * pct, tg.radius * 0.72 * pct, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Ground tap-to-move / target-lock / dash markers
    for (let i = 0; i < this.groundMarkers.length; i++) {
      const gm = this.groundMarkers[i];
      const t = gm.life / gm.maxLife;
      const gx = gm.x - camLeft;
      const gy = gm.y - camTop;
      const r = gm.kind === "target" ? 16 + (1 - t) * 10 : gm.kind === "dash" ? 12 + (1 - t) * 20 : 10 + (1 - t) * 14;
      ctx.save();
      ctx.globalAlpha = t * 0.9;
      ctx.strokeStyle = gm.kind === "target" ? "#ff4d3d" : gm.kind === "dash" ? "#62c5ff" : "#ffdc6b";
      ctx.lineWidth = gm.kind === "target" ? 2.2 : 1.8;
      ctx.beginPath();
      ctx.ellipse(gx, gy, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 4);
      ctx.lineTo(gx + 4, gy);
      ctx.lineTo(gx, gy + 4);
      ctx.lineTo(gx - 4, gy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Back pixelfx pass (smart-skipped when no ground-plane FX active!)
    this.fx.renderLayers(camLeft, camTop);
    if (this.fx.hasBackDraw) {
      ctx.imageSmoothingEnabled = false;
      this.fx.compositeBack(ctx, 0.9);
      ctx.imageSmoothingEnabled = true;
    }

    // 4. Pickups
    for (let i = 0; i < this.pickups.length; i++) {
      const g = this.pickups[i];
      const gx = g.x - camLeft;
      const gy = g.y - camTop;
      const s = g.kind === "xp" ? 3.0 : 4.6;
      ctx.fillStyle = g.kind === "jade" ? "#ffdc6b" : g.kind === "soul" ? "#ff8d33" : "#48e6bc";
      ctx.beginPath(); ctx.arc(gx, gy - 3, s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#10090c"; ctx.lineWidth = 1; ctx.stroke();
    }

    // 5. Depth-sorted actors (reuse pre-allocated array)
    const drawList = this._drawList;
    drawList.length = 0;
    drawList.push({ y: this.player.y, kind: "player" });
    for (let i = 0; i < this.enemies.length; i++) {
      if (!this.enemies[i].dead) drawList.push({ y: this.enemies[i].y, kind: "enemy", obj: this.enemies[i] });
    }
    for (let i = 0; i < this.allies.length; i++) {
      drawList.push({ y: this.allies[i].y, kind: "ally", obj: this.allies[i] });
    }
    drawList.sort((a, b) => a.y - b.y);

    // Dash ghost afterimages
    for (let i = 0; i < this.dashGhosts.length; i++) {
      const gh = this.dashGhosts[i];
      const gspr = getChibiSprite(gh.key);
      if (!gspr.ready) continue;
      const gx = gh.x - camLeft;
      const gy = gh.y - camTop;
      const th = 44;
      const tw = th * (gspr.w / gspr.h);
      const flipX = (gh.facing < 0 ? -1 : 1) * (gspr.flipNative ? -1 : 1);
      ctx.save();
      ctx.globalAlpha = (gh.life / gh.maxLife) * 0.42;
      ctx.translate(gx, gy);
      ctx.scale(flipX, 1);
      ctx.drawImage(gspr.flash || gspr.normal, -tw / 2, -th, tw, th);
      ctx.restore();
    }

    for (let i = 0; i < drawList.length; i++) {
      const it = drawList[i];
      if (it.kind === "player") this.drawPlayer(ctx, camLeft, camTop);
      else if (it.kind === "enemy") this.drawEnemy(ctx, it.obj, camLeft, camTop);
      else this.drawAlly(ctx, it.obj, camLeft, camTop);
    }

    // GPU Charge Cleave aura ring around hero
    if (this.charge.active) {
      const px = this.player.x - camLeft;
      const py = this.player.y - camTop - 12;
      const pct = this.charge.pct;
      const full = pct >= 0.98;
      const r = 24 + pct * 22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = full ? "#fff4cf" : "rgba(255,212,96,0.88)";
      ctx.lineWidth = full ? 4.5 : 3.2;
      ctx.beginPath();
      ctx.arc(px, py, r, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.25 + pct * 0.35;
      ctx.strokeStyle = full ? "#ffdc6b" : "#ff8c3a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + 12, r * 1.45, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // GPU Painted Player Projectiles
    this.drawPlayerProjs(ctx, camLeft, camTop);

    // Calligraphic swipe EX slash trails
    for (let i = 0; i < this.swipeTrails.length; i++) {
      const sw = this.swipeTrails[i];
      const t = sw.life / sw.maxLife;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.globalAlpha = t * 0.65;
      ctx.strokeStyle = "#ff9b42";
      ctx.lineWidth = 10 * t;
      ctx.beginPath();
      ctx.moveTo(sw.x0 - camLeft, sw.y0 - camTop - 6);
      ctx.lineTo(sw.x1 - camLeft, sw.y1 - camTop - 6);
      ctx.stroke();
      ctx.globalAlpha = t;
      ctx.strokeStyle = "#fff8dc";
      ctx.lineWidth = 3.2 * t;
      ctx.beginPath();
      ctx.moveTo(sw.x0 - camLeft, sw.y0 - camTop - 6);
      ctx.lineTo(sw.x1 - camLeft, sw.y1 - camTop - 6);
      ctx.stroke();
      ctx.restore();
    }

    // Luminous painted crescent slash arcs
    for (let i = 0; i < this.slashArcs.length; i++) {
      const arc = this.slashArcs[i];
      const t = arc.life / arc.maxLife;
      const ax = arc.x - camLeft;
      const ay = arc.y - camTop;
      const sweep = arc.wide ? Math.PI * 0.96 : Math.PI * 0.78;
      const r = arc.radius * (1.06 - t * 0.14);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(arc.angle);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.globalAlpha = t * 0.48;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = (arc.wide ? 14 : 9) * t;
      ctx.beginPath();
      ctx.arc(0, 0, r, -sweep / 2, sweep / 2);
      ctx.stroke();
      ctx.globalAlpha = t * 0.9;
      ctx.strokeStyle = "#fff8dc";
      ctx.lineWidth = (arc.wide ? 5.5 : 3.5) * t;
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, -sweep * 0.44, sweep * 0.44);
      ctx.stroke();
      ctx.restore();
    }

    // Lightweight pooled GPU particles
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - camLeft - pt.size * 0.5, pt.y - camTop - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Orbiting blades visual
    if (this.player.stats.orbitBlades > 0) {
      for (let i = 0; i < this.player.stats.orbitBlades; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / this.player.stats.orbitBlades;
        const bx = this.player.x + Math.cos(a) * 52 - camLeft;
        const by = this.player.y + Math.sin(a) * 52 * 0.72 - camTop - 10;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = "#9ee3ff";
        ctx.strokeStyle = "#10090c";
        ctx.lineWidth = 1.2;
        ctx.fillRect(-3, -10, 6, 20);
        ctx.strokeRect(-3, -10, 6, 20);
        ctx.restore();
      }
    }

    // Enemy projectiles
    for (let i = 0; i < this.enemyProjs.length; i++) {
      const pr = this.enemyProjs[i];
      const px = pr.x - camLeft;
      const py = pr.y - camTop;
      ctx.fillStyle = pr.caster ? "#ff667a" : "#f5e3c6";
      ctx.beginPath(); ctx.arc(px, py, pr.radius * 0.75, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#1a0a0c"; ctx.lineWidth = 1.2; ctx.stroke();
    }

    // 6. Front pixelfx pass (smart-skipped when idle!)
    if (this.fx.hasFrontDraw) {
      ctx.imageSmoothingEnabled = false;
      this.fx.compositeFront(ctx, 1.0);
      ctx.imageSmoothingEnabled = true;
    }

    // 7. Ambient motes
    this.arena.drawAmbientMotes(ctx, camLeft, camTop, this.viewW, this.viewH, this.map.theme);

    // 8. Floating damage numbers (fast 1px shadow fillText instead of expensive strokeText)
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      ctx.globalAlpha = clamp((t.life / t.maxLife) * 1.4, 0, 1);
      const fs = Math.round(11.5 * t.scale);
      ctx.font = `900 ${fs}px "Noto Serif SC", serif`;
      const tx = t.x - camLeft;
      const ty = t.y - camTop;
      ctx.fillStyle = "#12080a";
      ctx.fillText(t.text, tx + 1, ty + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, tx, ty);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawPlayer(ctx, camLeft, camTop) {
    const p = this.player;
    const x = p.x - camLeft;
    const y = p.y - camTop;

    // Super Mode aura (cached glow sprite)
    if (this.superTimer > 0) {
      const g = getGlowSprite("gold");
      if (g) ctx.drawImage(g, x - 42, y - 38, 84, 52);
    }
    // Ground contact shadow
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath(); ctx.ellipse(x, y, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    // Iconic under-foot directional guide_circle + arrowpos (Cha_Control inspiration)
    const steering = Math.hypot(p.vx, p.vy) > 8 || this.charge.active;
    const guideAng = this.charge.active ? this.charge.angle : p.aimAngle;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.62);
    ctx.strokeStyle = steering ? "rgba(255,220,107,0.82)" : "rgba(232,188,92,0.34)";
    ctx.lineWidth = steering ? 2.1 : 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    // Bright directional chevron arrow pointing along movement/aim vector
    ctx.rotate(guideAng);
    ctx.fillStyle = this.charge.active ? "#fff4cf" : steering ? "#ffdc6b" : "rgba(255,220,107,0.6)";
    ctx.beginPath();
    ctx.moveTo(steering ? 33 : 29, 0);
    ctx.lineTo(22, -5.5);
    ctx.lineTo(24.5, 0);
    ctx.lineTo(22, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Shield ring
    if (p.shield > 0) {
      ctx.strokeStyle = "rgba(126,247,222,0.85)";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(x, y - 18, 20, 24, 0, 0, Math.PI * 2); ctx.stroke();
    }

    const heroKey = this.heroDef.id === "xiahoudun" ? `skin_${this.save.heroSkin || "default"}` : `hero_${this.heroDef.id}`;
    const spr = getChibiSprite(heroKey);
    if (!spr.ready) return;

    const targetH = 44;
    const dw = targetH * (spr.w / spr.h);
    const dh = targetH;
    const flipX = (p.facing < 0 ? -1 : 1) * (spr.flipNative ? -1 : 1);

    let ox = 0;
    let oy = 0;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    if (p.pose === "charge") {
      const pulse = Math.sin(p.animTime * 28) * 0.03;
      sy = 0.86 + pulse;
      sx = 1.14 - pulse;
      ox = -p.facing * 2;
      rot = -p.facing * 0.08;
    } else if (p.pose === "run") {
      const s = Math.sin(p.animTime * 13);
      oy = -Math.abs(s) * 4.2;
      rot = s * 0.085;
      sy = 1 + Math.abs(s) * 0.04;
      sx = 1 - Math.abs(s) * 0.03;
    } else if (p.pose === "slash") {
      ox = p.facing * 5;
      sx = 1.15;
      sy = 0.89;
      rot = p.facing * 0.09;
    } else if (p.pose === "dash") {
      sx = 1.18;
      sy = 0.86;
      rot = p.facing * 0.16;
    } else {
      const b = Math.sin(p.animTime * 4.2);
      sy = 1 + b * 0.032;
      sx = 1 - b * 0.018;
    }

    const img = p.hitFlash > 0 ? spr.flash : spr.normal;
    ctx.save();
    ctx.translate(x + ox, y + oy);
    ctx.rotate(rot);
    ctx.scale(flipX * sx, sy);
    ctx.drawImage(img, -dw / 2, -dh, dw, dh);
    ctx.restore();
  }

  drawEnemy(ctx, e, camLeft, camTop) {
    const x = e.x - camLeft;
    const y = e.y - camTop;
    if (x < -90 || x > this.viewW + 90 || y < -90 || y > this.viewH + 90) return;

    // Boss ground aura (cached glow sprite)
    if (e.isBoss) {
      const pulse = 0.9 + Math.sin(this.elapsed * (e.enraged ? 12 : 5)) * 0.1;
      const g = getGlowSprite(e.enraged ? "crimson" : "gold");
      if (g) {
        const rw = 44 * pulse;
        const rh = 22 * pulse;
        ctx.drawImage(g, x - rw, y - rh - 2, rw * 2, rh * 2);
      }
    }

    ctx.fillStyle = "rgba(0,0,0,0.44)";
    ctx.beginPath(); ctx.ellipse(x, y, e.radius * 1.15, e.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    const spr = getChibiSprite(e.type);
    if (!spr.ready) return;

    let targetH = 34;
    if (e.isBoss) targetH = e.type === "lubu" ? 72 : 66;
    else if (e.type === "catapult" || e.type === "cavalry") targetH = 48;
    else if (e.type === "general" || e.type === "elite_shield" || e.type === "elite_warlock") targetH = 44;
    else if (e.type === "brute") targetH = 42;
    else if (e.isBarrel || e.isChest) targetH = 28;
    else if (e.type === "spearman" || e.type === "shield") targetH = 37;

    const dw = targetH * (spr.w / spr.h);
    const dh = targetH;
    const isStatic = e.isBarrel || e.isChest;
    const flipX = isStatic ? 1 : (e.facing < 0 ? -1 : 1) * (spr.flipNative ? -1 : 1);

    let oy = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    if (!isStatic) {
      const s = Math.sin(e.animPhase * 1.8);
      oy = -Math.abs(s) * (e.isBoss ? 2.8 : 3.2);
      rot = s * (e.type === "catapult" ? 0.025 : 0.065);
      if (e.state === "windup") {
        sy = 0.9;
        sx = 1.1;
      }
    }

    // ZERO ctx.filter! Use pre-baked frost-blue tint canvas when chilled.
    const img = e.hitFlash > 0 ? spr.flash : e.chillTimer > 0 ? (spr.chill || spr.normal) : spr.normal;
    ctx.save();
    ctx.translate(x, y + oy);
    ctx.rotate(rot);
    ctx.scale(flipX * sx, sy);
    ctx.drawImage(img, -dw / 2, -dh, dw, dh);
    ctx.restore();

    if (e.state === "windup" && !isStatic) {
      ctx.fillStyle = "#ff4733";
      ctx.fillRect(x - 10, y - dh - 4, 20, 2.5);
    }

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.isElite || e.isChest ? 32 : 20;
      const by = y - dh - 2;
      ctx.fillStyle = "rgba(0,0,0,0.68)";
      ctx.fillRect(x - bw / 2, by, bw, 3);
      ctx.fillStyle = e.isChest ? "#ffdc6b" : e.isElite ? "#ff9b42" : "#e63b2e";
      ctx.fillRect(x - bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), 3);
    }
  }

  drawAlly(ctx, a, camLeft, camTop) {
    const x = a.x - camLeft;
    const y = a.y - camTop;
    const key = a.kind === "wolf" ? "ally_wolf" : a.kind === "archer" ? "ally_archer" : "ally_spirit";
    const spr = getChibiSprite(key);
    if (!spr.ready) return;
    const targetH = a.kind === "wolf" ? 28 : 38;
    const dw = targetH * (spr.w / spr.h);
    const dh = targetH;
    const oy = -Math.abs(Math.sin(a.animPhase)) * 3;
    const img = a.kind !== "wolf" ? (spr.spirit || spr.normal) : spr.normal;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(img, x - dw / 2, y + oy - dh, dw, dh);
    ctx.restore();
  }
}
