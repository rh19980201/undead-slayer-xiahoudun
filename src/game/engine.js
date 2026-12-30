import { FxManager, VIEW_W, VIEW_H } from "../vfx/fxManager.js";
import { PALETTES } from "../vfx/catalog.js";
import { getSpriteAtlas } from "../render/sprites.js";
import { ArenaRenderer, ARENA_W, ARENA_H, ARENA_WALL } from "../render/arena.js";
import { SoundEngine } from "../audio/sfx.js";
import { EventBus } from "./eventBus.js";
import {
  BLESSING_MAP,
  getActiveSynergies,
  rollBlessingChoices,
} from "../data/blessings.js";
import { ENEMY_DEFS, STAGES } from "../data/stages.js";
import { loadMeta, saveMeta, CAMP_UPGRADES, getUpgradeCost } from "../data/meta.js";

const MAX_CONCURRENT_ATTACKERS = 3;
const INPUT_BUFFER_TIME = 0.16;
const DASH_CHARGES_MAX = 2;
const DASH_RECHARGE = 2.0;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.canvas.width = VIEW_W;
    this.canvas.height = VIEW_H;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;

    this.cb = callbacks;
    this.atlas = getSpriteAtlas();
    this.arena = new ArenaRenderer();
    this.fx = new FxManager(VIEW_W, VIEW_H);
    this.sfx = new SoundEngine();
    this.bus = new EventBus();

    this.meta = loadMeta();
    this.state = "title"; // title | playing | levelup | paused | victory | gameover | lab
    this.endless = false;
    this.autoAttack = false;
    this.controlMode = this.meta.controlMode || "desktop";

    this.rafId = null;
    this.lastTime = 0;
    this.worldTime = 0;
    this.hitstopTimer = 0;
    this.hudTimer = 0;

    // Camera
    this.camX = ARENA_W / 2 - VIEW_W / 2;
    this.camY = ARENA_H / 2 - VIEW_H / 2;
    this.shakeAmp = 0;
    this.shakeTime = 0;

    // Entities & pools
    this.player = null;
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.drops = [];
    this.texts = [];
    this.telegraphs = [];
    this.afterimages = [];
    this.blackHoles = [];
    this.delayedTasks = [];
    this.lightningArcs = [];

    // Run state
    this.stageIdx = 0;
    this.waveIdx = 0;
    this.waveKills = 0;
    this.spawnTimer = 0;
    this.bossSpawned = false;
    this.bossRef = null;
    this.totalRunKills = 0;
    this.runJade = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.critCount = 0;
    this.ownedBlessings = {};
    this.activeSynergies = [];
    this.schoolCounts = { fire: 0, ice: 0, lightning: 0, shadow: 0 };
    this.lastCollectFxTime = -10;
    this.orbitHitTimers = new Map();
    this.orbitAngle = 0;
    this.nextEnemyId = 1;

    // Input state
    this.keys = new Set();
    this.mouseScreenX = VIEW_W / 2 + 40;
    this.mouseScreenY = VIEW_H / 2;
    this.mouseDown = false;
    this.mouseHoldTime = 0;
    this.lastTapTime = 0;
    this.dragOrigin = null;
    this.dragCurrent = null;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.setupAmbientFlames();
    this.resetPlayer();
    this.bindInputs();
  }

  setupAmbientFlames() {
    this.fx.clearAmbient();
    for (const s of this.arena.brazierSpots) {
      this.fx.addAmbient("fire/brazier", {
        x: s.x,
        y: s.y - 2,
        palette: PALETTES.CRIMSON_BLADE,
      });
    }
    for (const s of this.arena.spiritSpots) {
      this.fx.addAmbient("fire/spirit-flame", {
        x: s.x,
        y: s.y,
        palette: PALETTES.SOUL_JADE,
      });
    }
  }

  computeStats() {
    const up = this.meta.upgrades;
    const stats = {
      maxHp: 140 + (up.hp ?? 0) * 24,
      atk: 26 * (1 + (up.atk ?? 0) * 0.12),
      atkMult: 1,
      atkSpeed: 1 + (up.spd ?? 0) * 0.05,
      moveSpeed: 112 * (1 + (up.spd ?? 0) * 0.05),
      moveSpeedMult: 1,
      critChance: 0.14 + (up.crit ?? 0) * 0.04,
      critMult: 1.85,
      jadeMult: 1 + (up.greed ?? 0) * 0.15,
      pickupRange: 54 + (up.greed ?? 0) * 14,
      burnDps: 0,
      chillBonusDmg: 0,
      orbitLevel: 0,
    };

    for (const [id, lv] of Object.entries(this.ownedBlessings)) {
      const def = BLESSING_MAP[id];
      if (def?.applyStats && lv > 0) {
        def.applyStats(stats, lv);
      }
    }
    stats.atk = Math.round(stats.atk * stats.atkMult);
    stats.moveSpeed = stats.moveSpeed * stats.moveSpeedMult;
    stats.critChance = Math.min(0.85, stats.critChance);
    return stats;
  }

  resetPlayer() {
    const stats = this.computeStats();
    this.player = {
      x: ARENA_W / 2,
      y: ARENA_H / 2 + 12,
      vx: 0,
      vy: 0,
      facing: 1, // 1 right, -1 left
      aimAngle: 0,
      radius: 9,
      hp: stats.maxHp,
      hpTrail: stats.maxHp,
      maxHp: stats.maxHp,
      xp: 0,
      xpNext: 55,
      level: 1,
      fsm: "idle", // idle | move | attack | heavy | dash | skill | dead
      fsmTimer: 0,
      fsmDur: 0,
      comboStep: 0, // 1, 2, 3
      comboResetTimer: 0,
      attackDidHit: false,
      attackAngle: 0,
      invulnTimer: 0,
      hitFlash: 0,
      dashCharges: DASH_CHARGES_MAX,
      dashRecharge: 0,
      dashDirX: 1,
      dashDirY: 0,
      chargeTime: 0,
      isCharging: false,
      animTime: 0,
      skillCd: { Q: 0, E: 0, R: 0 },
      skillMaxCd: { Q: 5.0, E: 7.0, R: 14.0 },
      stats,
    };
  }

  rebuildEventBus() {
    this.bus.clear();
    const api = this.makeCombatApi();
    for (const [id, lv] of Object.entries(this.ownedBlessings)) {
      const def = BLESSING_MAP[id];
      if (def?.register && lv > 0) {
        def.register(this.bus, api, lv);
      }
    }
    const syn = getActiveSynergies(this.ownedBlessings);
    this.schoolCounts = syn.counts;
    this.activeSynergies = syn.active;

    // Recompute stats & keep current hp ratio
    if (this.player) {
      const prevMax = this.player.maxHp;
      const newStats = this.computeStats();
      this.player.stats = newStats;
      this.player.maxHp = newStats.maxHp;
      if (newStats.maxHp > prevMax) {
        this.player.hp = Math.min(newStats.maxHp, this.player.hp + (newStats.maxHp - prevMax));
      } else {
        this.player.hp = Math.min(newStats.maxHp, this.player.hp);
      }
    }
  }

  makeCombatApi() {
    return {
      fx: (id, opts) => this.fx.spawn(id, opts),
      sfx: (name) => this.sfx.play(name),
      shake: (amp, dur) => this.addShake(amp, dur),
      heal: (amount) => {
        if (!this.player || this.player.fsm === "dead") return;
        const gained = Math.min(this.player.maxHp - this.player.hp, Math.round(amount));
        if (gained <= 0) return;
        this.player.hp += gained;
        this.spawnText(this.player.x, this.player.y - 32, `+${gained}`, "#7cf0d4", 1.0);
      },
      delayed: (delay, fn) => {
        this.delayedTasks.push({ t: delay, fn });
      },
      applyStatus: (enemy, status, dur) => {
        if (!enemy || enemy.dead) return;
        if (status === "burn") enemy.burnTimer = Math.max(enemy.burnTimer, dur);
        if (status === "chill") enemy.chillTimer = Math.max(enemy.chillTimer, dur);
        if (status === "root") enemy.rootTimer = Math.max(enemy.rootTimer, dur);
      },
      aoeDamage: (x, y, radius, dmg, opts = {}) => {
        this.applyAoeDamage(x, y, radius, dmg, opts);
      },
      spawnProjectile: (proj) => {
        this.projectiles.push({
          ...proj,
          hitIds: new Set(),
          age: 0,
        });
        if (proj.fxId) {
          this.fx.spawn(proj.fxId, {
            x: proj.x,
            y: proj.y - 12,
            angle: proj.angle,
            maxLife: proj.life ?? 1.2,
            follow: () => (proj._dead ? null : { x: proj.x, y: proj.y - 12 }),
          });
        }
      },
      chainLightning: (startEnemy, maxJumps, dmg, sx, sy) => {
        this.triggerChainLightning(startEnemy, maxJumps, dmg, sx, sy);
      },
      spawnBlackHole: (x, y, dur, dps) => {
        this.blackHoles.push({ x, y, life: dur, maxLife: dur, dps, tick: 0 });
        this.fx.spawn("shadow/black-hole", {
          x,
          y: y - 8,
          maxLife: dur,
          palette: PALETTES.DEMON_VOID,
        });
        this.sfx.play("explosion");
      },
    };
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.update(dt);
      this.render();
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

  startNewRun(endlessStart = false) {
    this.sfx.unlock();
    this.fx.clearActive();
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.drops = [];
    this.texts = [];
    this.telegraphs = [];
    this.afterimages = [];
    this.blackHoles = [];
    this.delayedTasks = [];
    this.lightningArcs = [];
    this.orbitHitTimers.clear();

    this.endless = endlessStart;
    this.stageIdx = endlessStart ? 2 : 0;
    this.waveIdx = 0;
    this.waveKills = 0;
    this.spawnTimer = 0.6;
    this.bossSpawned = false;
    this.bossRef = null;
    this.totalRunKills = 0;
    this.runJade = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.critCount = 0;
    this.ownedBlessings = {};
    this.activeSynergies = [];
    this.schoolCounts = { fire: 0, ice: 0, lightning: 0, shadow: 0 };
    this.hitstopTimer = 0;
    this.shakeAmp = 0;
    this.shakeTime = 0;

    this.resetPlayer();
    this.rebuildEventBus();
    this.setState("playing");
    const st = STAGES[this.stageIdx % STAGES.length];
    this.cb.onBanner?.(st.name, st.sub);
    this.emitHud();
  }

  continueEndless() {
    this.sfx.unlock();
    this.endless = true;
    this.stageIdx += 1;
    this.waveIdx = 0;
    this.waveKills = 0;
    this.bossSpawned = false;
    this.bossRef = null;
    this.spawnTimer = 0.5;
    this.setState("playing");
    this.cb.onBanner?.(`无尽炼狱 · 第 ${this.stageIdx + 1} 幕`, "群魔复苏 · 战意无歇");
    this.emitHud();
  }

  setState(next) {
    this.state = next;
    this.cb.onStateChange?.(next);
  }

  togglePause() {
    if (this.state === "playing") {
      this.setState("paused");
    } else if (this.state === "paused") {
      this.setState("playing");
    }
  }

  setControlMode(mode) {
    this.controlMode = mode;
    this.meta.controlMode = mode;
    saveMeta(this.meta);
    this.emitHud();
  }

  toggleAutoAttack() {
    this.autoAttack = !this.autoAttack;
    this.emitHud();
  }

  selectBlessing(id) {
    if (this.state !== "levelup") return;
    this.ownedBlessings[id] = (this.ownedBlessings[id] ?? 0) + 1;
    this.rebuildEventBus();
    this.sfx.play("xp");
    this.fx.spawn("pickups/collect-burst", {
      x: this.player.x,
      y: this.player.y - 16,
      palette: PALETTES.ABYSS_GOLD,
    });
    this.setState("playing");
    this.emitHud();
  }

  purchaseUpgrade(id) {
    const upLevel = this.meta.upgrades[id] ?? 0;
    const def = CAMP_UPGRADES.find((u) => u.id === id);
    if (!def || upLevel >= def.maxLv) return;
    const cost = getUpgradeCost(def, upLevel);
    if (this.meta.jade < cost) return;
    this.meta.jade -= cost;
    this.meta.upgrades[id] = upLevel + 1;
    saveMeta(this.meta);
    this.sfx.play("levelUp");
    this.emitHud();
  }

  triggerSkill(key) {
    if (this.state !== "playing" || !this.player || this.player.fsm === "dead") return;
    this.sfx.unlock();
    this.queueAction(`skill_${key}`);
  }

  queueAction(action) {
    this.bufferedAction = action;
    this.bufferTimer = INPUT_BUFFER_TIME;
  }

  addShake(amp, dur) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  spawnText(x, y, text, color = "#efe5d4", scale = 1.0) {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vy: -36 - Math.random() * 14,
      text,
      color,
      scale,
      life: 0.72,
      age: 0,
    });
  }

  hasSynergy(id) {
    return this.activeSynergies.some((s) => s.id === id);
  }

  // ---------- Input Handling ----------
  bindInputs() {
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        if (this.state === "playing") e.preventDefault();
      }
      this.keys.add(k);

      if (this.state === "levelup") {
        if (k === "1" || k === "2" || k === "3") {
          this.cb.onQuickPick?.(parseInt(k, 10) - 1);
        }
        return;
      }

      if (k === "escape" || k === "p") {
        if (this.state === "playing" || this.state === "paused") this.togglePause();
        return;
      }
      if (k === "m") {
        this.sfx.toggleMute();
        this.emitHud();
        return;
      }
      if (this.state !== "playing") return;

      this.sfx.unlock();
      if (k === " " || k === "shift") this.queueAction("dash");
      else if (k === "j") this.queueAction("attack");
      else if (k === "q") this.queueAction("skill_Q");
      else if (k === "e") this.queueAction("skill_E");
      else if (k === "r") this.queueAction("skill_R");
      else if (k === "f") this.toggleAutoAttack();
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    const getCanvasPos = (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * VIEW_W,
        y: ((ev.clientY - rect.top) / rect.height) * VIEW_H,
      };
    };

    this.canvas.addEventListener("pointermove", (ev) => {
      const p = getCanvasPos(ev);
      this.mouseScreenX = p.x;
      this.mouseScreenY = p.y;
      if (this.dragOrigin && this.controlMode === "classic") {
        this.dragCurrent = p;
      }
    });

    this.canvas.addEventListener("pointerdown", (ev) => {
      if (this.state !== "playing") return;
      this.sfx.unlock();
      const p = getCanvasPos(ev);
      this.mouseScreenX = p.x;
      this.mouseScreenY = p.y;

      if (ev.button === 2) {
        this.queueAction("dash");
        return;
      }

      const now = performance.now();
      if (this.controlMode === "classic") {
        if (now - this.lastTapTime < 260) {
          this.queueAction("dash");
        }
        this.lastTapTime = now;
        this.dragOrigin = p;
        this.dragCurrent = p;
      }

      this.mouseDown = true;
      this.mouseHoldTime = 0;
      if (this.controlMode === "desktop") {
        this.queueAction("attack");
      }
    });

    window.addEventListener("pointerup", (ev) => {
      if (ev.button === 2) return;
      if (this.state === "playing" && this.player && this.player.isCharging && this.player.chargeTime >= 0.38) {
        this.queueAction("heavy");
      }
      this.mouseDown = false;
      this.mouseHoldTime = 0;
      if (this.player) {
        this.player.isCharging = false;
        this.player.chargeTime = 0;
      }
      this.dragOrigin = null;
      this.dragCurrent = null;
    });

    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ---------- Main Update ----------
  update(dt) {
    this.worldTime += dt;

    if (this.state === "title") {
      // Gently orbit camera around center ring on title screen
      this.camX = ARENA_W / 2 - VIEW_W / 2 + Math.sin(this.worldTime * 0.25) * 28;
      this.camY = ARENA_H / 2 - VIEW_H / 2 + Math.cos(this.worldTime * 0.2) * 14;
      this.player.animTime += dt;
      this.fx.update(dt, this.camX, this.camY);
      return;
    }

    if (this.state !== "playing") {
      // Freeze simulation on pause/levelup/settlement
      return;
    }

    // Hitstop micro-freeze for crunchy melee impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      return;
    }

    // Delayed tasks (e.g. meteor impact damage)
    for (let i = this.delayedTasks.length - 1; i >= 0; i--) {
      this.delayedTasks[i].t -= dt;
      if (this.delayedTasks[i].t <= 0) {
        const task = this.delayedTasks.splice(i, 1)[0];
        task.fn();
      }
    }

    this.updateWaves(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBlackHoles(dt);
    this.updateOrbits(dt);
    this.updateProjectiles(dt);
    this.updateEnemyProjectiles(dt);
    this.updateDrops(dt);
    this.updateTelegraphs(dt);
    this.updateTexts(dt);
    this.updateAfterimages(dt);
    this.updateLightningArcs(dt);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Camera spring follow
    const targetCamX = clamp(this.player.x - VIEW_W / 2, 0, ARENA_W - VIEW_W);
    const targetCamY = clamp(this.player.y - VIEW_H / 2 - 12, 0, ARENA_H - VIEW_H);
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8.5);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeAmp = 0;
    }

    this.fx.update(dt, this.camX, this.camY);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  // ---------- Wave & Boss Spawner ----------
  updateWaves(dt) {
    const stageDef = STAGES[this.stageIdx % STAGES.length];
    const waveDef = stageDef.waves[this.waveIdx];
    if (!waveDef) return;

    const endlessMult = this.endless ? 1 + (this.stageIdx - 2) * 0.35 : 1;

    if (!this.bossSpawned && this.enemies.length < waveDef.maxAlive) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = waveDef.interval / Math.sqrt(endlessMult);
        const type = waveDef.pool[Math.floor(Math.random() * waveDef.pool.length)];
        this.spawnEnemy(type, endlessMult);
      }
    }

    if (this.bossSpawned) {
      if (this.bossRef && this.bossRef.dead) {
        this.bossRef = null;
        this.bossSpawned = false;
        this.onStageCleared();
      }
      return;
    }

    if (this.waveKills >= waveDef.targetKills) {
      if (waveDef.bossSpawn) {
        this.bossSpawned = true;
        this.bossRef = this.spawnEnemy(stageDef.boss, endlessMult, true);
        this.sfx.play("bossRoar");
        this.addShake(5.5, 0.45);
        this.cb.onBanner?.(ENEMY_DEFS[stageDef.boss].name, ENEMY_DEFS[stageDef.boss].title);
      } else {
        this.waveIdx++;
        this.cb.onBanner?.(`${stageDef.name} · 第 ${this.waveIdx + 1} 波`, "亡灵大军涌来！");
      }
    }
  }

  spawnEnemy(type, hpMult = 1, forceBoss = false) {
    const def = ENEMY_DEFS[type];
    const side = Math.floor(Math.random() * 4);
    let x = ARENA_W / 2;
    let y = ARENA_H / 2;
    const pad = ARENA_WALL + 26;

    if (forceBoss) {
      x = clamp(this.player.x + (Math.random() > 0.5 ? 160 : -160), pad + 40, ARENA_W - pad - 40);
      y = clamp(this.player.y - 60, pad + 40, ARENA_H - pad - 40);
    } else if (side === 0) {
      x = pad + Math.random() * (ARENA_W - pad * 2);
      y = pad;
    } else if (side === 1) {
      x = pad + Math.random() * (ARENA_W - pad * 2);
      y = ARENA_H - pad;
    } else if (side === 2) {
      x = pad;
      y = pad + Math.random() * (ARENA_H - pad * 2);
    } else {
      x = ARENA_W - pad;
      y = pad + Math.random() * (ARENA_H - pad * 2);
    }

    const scaledHp = Math.round(def.hp * hpMult * (1 + this.stageIdx * 0.25));
    const e = {
      id: this.nextEnemyId++,
      type,
      name: def.name,
      isBoss: Boolean(def.isBoss),
      x,
      y,
      vx: 0,
      vy: 0,
      facing: 1,
      radius: def.radius,
      hp: scaledHp,
      maxHp: scaledHp,
      dmg: Math.round(def.dmg * (1 + this.stageIdx * 0.14)),
      speed: def.speed,
      xp: def.xp,
      jade: def.jade,
      range: def.range,
      ranged: Boolean(def.ranged),
      caster: Boolean(def.caster),
      suicide: Boolean(def.suicide),
      shieldFront: Boolean(def.shieldFront),
      windup: def.windup,
      cd: def.cd,
      state: "chase", // chase | windup | recover
      stateTimer: 0.4 + Math.random() * 0.5,
      hitFlash: 0,
      burnTimer: 0,
      burnTick: 0,
      chillTimer: 0,
      rootTimer: 0,
      animTime: Math.random() * 2,
      dead: false,
      bossPhase: 1,
      bossAttackCycle: 0,
      targetX: x,
      targetY: y,
    };

    this.enemies.push(e);
    if (e.isBoss) {
      this.fx.spawn("spawn/spawn-portal", { x, y, palette: PALETTES.DEMON_VOID });
    } else if (Math.random() < 0.35) {
      this.fx.spawn("spawn/poof", { x, y, palette: PALETTES.SOUL_JADE });
    }
    return e;
  }

  onStageCleared() {
    this.sfx.play("victory");
    if (!this.endless && this.stageIdx < STAGES.length - 1) {
      this.stageIdx++;
      this.waveIdx = 0;
      this.waveKills = 0;
      this.spawnTimer = 1.6;
      const st = STAGES[this.stageIdx];
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.4));
      this.fx.spawn("holy/heal-aoe", { x: this.player.x, y: this.player.y, palette: PALETTES.SOUL_JADE });
      this.cb.onBanner?.(`幕章推进 · ${st.name}`, st.sub);
      this.emitHud();
    } else {
      // Campaign Victory or endless boss milestone!
      this.persistRunRecords();
      if (!this.endless) {
        this.setState("victory");
        this.cb.onGameOver?.(true, this.getRunSummary());
      } else {
        this.stageIdx++;
        this.waveIdx = 0;
        this.waveKills = 0;
        this.spawnTimer = 1.4;
        this.cb.onBanner?.(`无尽炼狱 · 第 ${this.stageIdx + 1} 幕`, "鬼神已伏，再战八方！");
      }
    }
  }

  // ---------- Player FSM ----------
  updatePlayer(dt) {
    const p = this.player;
    p.animTime += dt;
    p.hpTrail += (p.hp - p.hpTrail) * Math.min(1, dt * 4.5);

    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    // Dash charge recovery
    if (p.dashCharges < DASH_CHARGES_MAX) {
      p.dashRecharge += dt;
      if (p.dashRecharge >= DASH_RECHARGE) {
        p.dashRecharge = 0;
        p.dashCharges++;
      }
    }

    // Skill cooldowns
    for (const k of ["Q", "E", "R"]) {
      if (p.skillCd[k] > 0) p.skillCd[k] = Math.max(0, p.skillCd[k] - dt);
    }

    // Movement vector from current control mode
    let mx = 0;
    let my = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) my -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) my += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) mx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) mx += 1;

    if (this.controlMode === "classic" && this.dragOrigin && this.dragCurrent) {
      const dx = this.dragCurrent.x - this.dragOrigin.x;
      const dy = this.dragCurrent.y - this.dragOrigin.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        mx = dx / d;
        my = dy / d;
      }
    }

    const mLen = Math.hypot(mx, my);
    if (mLen > 0) {
      mx /= mLen;
      my /= mLen;
    }

    // Aim direction
    if (this.controlMode === "classic" || this.autoAttack) {
      const nearest = this.findNearestEnemy(p.x, p.y, 190);
      if (nearest) {
        p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else if (mLen > 0) {
        p.aimAngle = Math.atan2(my, mx);
      }
    } else {
      const worldMouseX = this.camX + this.mouseScreenX;
      const worldMouseY = this.camY + this.mouseScreenY;
      p.aimAngle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
    }

    // Hold-to-charge Heavy Cleave
    if (this.mouseDown && p.fsm !== "dash" && p.fsm !== "skill" && p.fsm !== "heavy") {
      this.mouseHoldTime += dt;
      if (this.mouseHoldTime > 0.22 && (this.controlMode === "desktop" || mLen === 0)) {
        p.isCharging = true;
        p.chargeTime = Math.min(1.0, p.chargeTime + dt);
      }
    }

    // Classic auto-attack or desktop auto-attack toggle
    if ((this.controlMode === "classic" || this.autoAttack) && !this.bufferedAction && !p.isCharging) {
      const nearby = this.findNearestEnemy(p.x, p.y, 64);
      if (nearby && (p.fsm === "idle" || p.fsm === "move")) {
        this.queueAction("attack");
      }
    }

    // Input buffer decay
    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }

    // Priority cancellation: dash > skill > heavy > attack > move
    const tryConsume = (action) => {
      if (action === "dash") {
        if (p.dashCharges <= 0 || p.fsm === "dash") return false;
        this.startDash(mx, my);
        return true;
      }
      if (action.startsWith("skill_")) {
        const key = action.split("_")[1];
        if (p.skillCd[key] > 0 || p.fsm === "dash") return false;
        this.castSkill(key);
        return true;
      }
      if (action === "heavy") {
        if (p.fsm === "dash" || p.fsm === "skill") return false;
        this.startHeavyCleave();
        return true;
      }
      if (action === "attack") {
        if (p.fsm === "idle" || p.fsm === "move") {
          this.startAttack();
          return true;
        }
        // Cancel late recovery of previous attack into next combo hit
        if (p.fsm === "attack" && p.fsmTimer >= p.fsmDur * 0.62) {
          this.startAttack();
          return true;
        }
      }
      return false;
    };

    if (this.bufferedAction && tryConsume(this.bufferedAction)) {
      this.bufferedAction = null;
      this.bufferTimer = 0;
    }

    // Execute current FSM state
    p.fsmTimer += dt;
    if (p.fsm === "dash") {
      p.x += p.dashDirX * 320 * dt;
      p.y += p.dashDirY * 250 * dt;
      if (Math.floor(p.fsmTimer * 40) !== Math.floor((p.fsmTimer - dt) * 40)) {
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "attack") {
      // Slight forward combat lunge
      if (p.fsmTimer < 0.08) {
        p.x += Math.cos(p.attackAngle) * 76 * dt;
        p.y += Math.sin(p.attackAngle) * 58 * dt;
      }
      // Hit detection on active swing frame
      if (!p.attackDidHit && p.fsmTimer >= p.fsmDur * 0.22) {
        p.attackDidHit = true;
        this.resolveMeleeSwing(p.comboStep, false);
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "heavy") {
      if (!p.attackDidHit && p.fsmTimer >= p.fsmDur * 0.28) {
        p.attackDidHit = true;
        this.resolveMeleeSwing(0, true);
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "skill") {
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else {
      // Free movement
      const speedMult = p.isCharging ? 0.5 : 1.0;
      p.x += mx * p.stats.moveSpeed * speedMult * dt;
      p.y += my * p.stats.moveSpeed * speedMult * dt;
      if (mLen > 0) {
        p.facing = mx !== 0 ? Math.sign(mx) : p.facing;
        p.fsm = "move";
      } else {
        p.fsm = "idle";
      }
    }

    // Clamp player within arena bounds
    p.x = clamp(p.x, ARENA_WALL + 14, ARENA_W - ARENA_WALL - 14);
    p.y = clamp(p.y, ARENA_WALL + 18, ARENA_H - ARENA_WALL - 10);
  }

  startDash(mx, my) {
    const p = this.player;
    p.dashCharges--;
    const dx = mx !== 0 || my !== 0 ? mx : Math.cos(p.aimAngle);
    const dy = mx !== 0 || my !== 0 ? my : Math.sin(p.aimAngle);
    p.dashDirX = dx;
    p.dashDirY = dy;
    p.facing = dx >= 0 ? 1 : -1;
    p.fsm = "dash";
    p.fsmTimer = 0;
    p.fsmDur = 0.2;
    p.invulnTimer = 0.28;
    p.isCharging = false;
    p.chargeTime = 0;

    // Check Perfect Dodge (近身擦弹/敌方红圈前摇内闪避!)
    const nearThreat = this.enemies.some(
      (e) => !e.dead && e.state === "windup" && dist(e.x, e.y, p.x, p.y) < e.range + 48
    ) || this.enemyProjectiles.some((pr) => dist(pr.x, pr.y, p.x, p.y) < 38);

    this.sfx.play("dash");
    this.bus.emit("onDodge", { x: p.x, y: p.y });

    if (nearThreat) {
      this.sfx.play("parry");
      this.hitstopTimer = 0.085;
      this.addShake(4, 0.16);
      this.fx.spawn("impacts/parry", { x: p.x, y: p.y - 16, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(p.x, p.y - 36, "瞬闪!", "#ffd25a", 1.25);
      this.bus.emit("onPerfectDodge", { x: p.x, y: p.y });

      if (this.hasSynergy("thunder_shadow")) {
        this.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
        this.fx.spawn("melee/thrust", {
          x: p.x,
          y: p.y,
          flip: Math.cos(p.aimAngle) < 0,
          palette: PALETTES.SOUL_JADE,
        });
        this.applyAoeDamage(
          p.x + Math.cos(p.aimAngle) * 44,
          p.y + Math.sin(p.aimAngle) * 32,
          72,
          p.stats.atk * 2.2,
          { knock: 64, breakShield: true }
        );
      }
    }
  }

  startAttack() {
    const p = this.player;
    p.comboStep = (p.comboStep % 3) + 1;
    p.comboResetTimer = 0.9;
    p.attackAngle = p.aimAngle;
    p.facing = Math.cos(p.attackAngle) >= 0 ? 1 : -1;
    p.fsm = "attack";
    p.fsmTimer = 0;
    const baseDur = p.comboStep === 3 ? 0.36 : 0.25;
    p.fsmDur = baseDur / p.stats.atkSpeed;
    p.attackDidHit = false;

    const flip = p.facing < 0;
    if (p.comboStep === 1) {
      this.sfx.play("slash1");
      this.fx.spawn("melee/sword-slash", { x: p.x, y: p.y, flip, palette: PALETTES.CRIMSON_BLADE });
    } else if (p.comboStep === 2) {
      this.sfx.play("slash2");
      this.fx.spawn("melee/double-slash", { x: p.x, y: p.y, flip, palette: PALETTES.CRIMSON_BLADE });
    } else {
      this.sfx.play("slash3");
      this.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, flip, palette: PALETTES.ABYSS_GOLD });
    }
  }

  startHeavyCleave() {
    const p = this.player;
    p.attackAngle = p.aimAngle;
    p.facing = Math.cos(p.attackAngle) >= 0 ? 1 : -1;
    p.fsm = "heavy";
    p.fsmTimer = 0;
    p.fsmDur = 0.42;
    p.attackDidHit = false;
    p.isCharging = false;
    p.chargeTime = 0;
    this.sfx.play("heavyCleave");
    this.fx.spawn("melee/heavy-cleave", {
      x: p.x,
      y: p.y,
      flip: p.facing < 0,
      palette: PALETTES.ABYSS_GOLD,
    });
  }

  resolveMeleeSwing(comboStep, isHeavy) {
    const p = this.player;
    const angle = p.attackAngle;
    const range = isHeavy ? 88 : comboStep === 3 ? 82 : 66;
    const arc = isHeavy ? Math.PI * 1.15 : comboStep === 3 ? Math.PI * 2 : Math.PI * 0.9;
    const dmgMult = isHeavy ? 2.45 : comboStep === 3 ? 1.55 : comboStep === 2 ? 1.18 : 1.0;

    this.bus.emit("onAttack", {
      combo: comboStep,
      x: p.x,
      y: p.y,
      angle,
      heavy: isHeavy,
    });

    let hitAny = false;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = (e.y - p.y) * 1.2; // slight 2.5D ellipse correction
      const d = Math.hypot(dx, dy);
      if (d > range + e.radius) continue;

      if (arc < Math.PI * 1.9) {
        const ea = Math.atan2(e.y - p.y, e.x - p.x);
        let diff = Math.abs(ea - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > arc / 2) continue;
      }

      // Shield block check on frontal light hits
      if (e.shieldFront && !isHeavy && comboStep !== 3) {
        const sameFace = Math.sign(p.x - e.x) === e.facing;
        if (sameFace) {
          this.fx.spawn("impacts/shield-block", {
            x: e.x,
            y: e.y,
            flip: e.facing < 0,
            palette: PALETTES.ABYSS_GOLD,
          });
          this.sfx.play("parry");
          this.spawnText(e.x, e.y - 26, "格挡", "#9cd8ff", 0.9);
          this.damageEnemy(e, p.stats.atk * 0.3, { knock: 20, noCrit: true });
          hitAny = true;
          continue;
        }
      }

      const knocked = isHeavy ? 96 : comboStep === 3 ? 68 : 40;
      this.damageEnemy(e, p.stats.atk * dmgMult, { knock: knocked, heavy: isHeavy });
      hitAny = true;
    }

    if (hitAny) {
      if (isHeavy) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.068);
        this.addShake(4.8, 0.2);
      } else if (comboStep === 3) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        this.addShake(2.8, 0.12);
      } else {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);
      }
    }
  }

  castSkill(key) {
    const p = this.player;
    p.skillCd[key] = p.skillMaxCd[key];
    p.fsm = "skill";
    p.fsmTimer = 0;
    p.fsmDur = 0.28;
    p.invulnTimer = Math.max(p.invulnTimer, 0.35);

    this.bus.emit("onSkillCast", { key, x: p.x, y: p.y, angle: p.aimAngle });

    if (key === "Q") {
      // 烈焰旋斩 (Fire Ring + Spin Slash)
      this.sfx.play("fire");
      this.addShake(3.6, 0.18);
      this.fx.spawn("fire/fire-ring", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE, reach: 90 });
      this.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
      this.applyAoeDamage(p.x, p.y, 96, p.stats.atk * 2.1, { burn: true, knock: 72, breakShield: true });
    } else if (key === "E") {
      // 雷霜破阵 (Thunderclap + Frost Nova visual synergy!)
      this.sfx.play("lightning");
      this.addShake(4.4, 0.22);
      this.fx.spawn("lightning/thunderclap", { x: p.x, y: p.y });
      this.fx.spawn("ice/frost-nova", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
      this.applyAoeDamage(p.x, p.y, 114, p.stats.atk * 2.4, {
        chill: 3.6,
        root: 0.9,
        knock: 78,
        breakShield: true,
      });
    } else if (key === "R") {
      // 无双绝技 (Impact Frame + Arcane Star Fall + Meteor!)
      this.sfx.play("explosion");
      this.hitstopTimer = 0.08;
      this.addShake(6.5, 0.45);
      this.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
      this.fx.spawn("arcane/star-fall", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
      this.fx.spawn("fire/meteor", { x: p.x + 28, y: p.y, palette: PALETTES.CRIMSON_BLADE });
      this.fx.spawn("fire/meteor", { x: p.x - 36, y: p.y + 12, palette: PALETTES.CRIMSON_BLADE });
      this.cb.onBanner?.("无双 · 破军斩魔", "星陨落火 · 斩尽幽冥");
      this.applyAoeDamage(p.x, p.y, 165, p.stats.atk * 3.8, {
        burn: true,
        knock: 105,
        breakShield: true,
      });
      this.delayedTasks.push({
        t: 0.36,
        fn: () => {
          this.applyAoeDamage(p.x, p.y, 175, p.stats.atk * 2.6, {
            burn: true,
            knock: 90,
            breakShield: true,
          });
          this.sfx.play("explosion");
          this.addShake(5, 0.25);
        },
      });
    }
  }

  // ---------- Damage & Combat Reactions ----------
  damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.dead) return;
    const p = this.player;
    const isCrit = !opts.noCrit && Math.random() < p.stats.critChance;
    let dmg = rawDmg * (isCrit ? p.stats.critMult : 1.0);
    if (e.chillTimer > 0 && p.stats.chillBonusDmg > 0) {
      dmg *= 1 + p.stats.chillBonusDmg;
    }
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    e.hitFlash = 0.085;

    if (opts.burn) e.burnTimer = Math.max(e.burnTimer, 3.5);
    if (opts.chill) e.chillTimer = Math.max(e.chillTimer, opts.chill);
    if (opts.root) e.rootTimer = Math.max(e.rootTimer, opts.root);

    // Knockback away from hero (reduced on bosses)
    if (opts.knock) {
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      const resist = e.isBoss ? 0.16 : 1.0;
      e.vx += Math.cos(a) * opts.knock * resist;
      e.vy += Math.sin(a) * opts.knock * resist * 0.75;
    }

    // Combo tracking
    this.comboCount++;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboTimer = 2.6;

    // VFX & SFX
    if (isCrit) {
      this.critCount++;
      this.sfx.play("crit");
      this.fx.spawn("impacts/crit-hit", { x: e.x, y: e.y - 10, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(e.x, e.y - (e.isBoss ? 48 : 28), `${dmg}!`, "#ffd25a", 1.28);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.bus.emit("onCrit", { enemy: e, x: e.x, y: e.y, now: this.worldTime });

      if (this.hasSynergy("thunder_fire")) {
        this.fx.spawn("holy/smite", { x: e.x, y: e.y, palette: PALETTES.ABYSS_GOLD });
        e.hp -= Math.round(p.stats.atk * 0.9);
      }
    } else {
      this.sfx.play("hit");
      this.fx.spawn("impacts/hit-spark", {
        x: e.x,
        y: e.y - 10,
        flip: p.x > e.x,
        palette: PALETTES.CRIMSON_BLADE,
      });
      this.spawnText(
        e.x,
        e.y - (e.isBoss ? 44 : 24),
        `${dmg}`,
        e.chillTimer > 0 ? "#9cd8ff" : "#efe5d4",
        1.0
      );
    }

    // Fire + Ice synergy: Melt Blast!
    if (this.hasSynergy("melt_blast") && e.burnTimer > 0 && e.chillTimer > 0 && !e._meltCd) {
      e._meltCd = 1.2;
      this.fx.spawn("explosions/plasma-explosion", { x: e.x, y: e.y });
      this.sfx.play("explosion");
      this.spawnText(e.x, e.y - 36, "融爆!", "#7cf0d4", 1.15);
      this.applyAoeDamage(e.x, e.y, 70, p.stats.atk * 1.4, { noProcMelt: true, knock: 48 });
    }

    this.bus.emit("onHit", { enemy: e, x: e.x, y: e.y, dmg, isCrit, now: this.worldTime });

    if (e.hp <= 0 && !e.dead) {
      this.killEnemy(e);
    }
  }

  applyAoeDamage(x, y, radius, dmg, opts = {}) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      if (dist(x, y, e.x, e.y) <= radius + e.radius) {
        this.damageEnemy(e, dmg, opts);
      }
    }
  }

  killEnemy(e) {
    e.dead = true;
    this.waveKills++;
    this.totalRunKills++;

    if (e.isBoss) {
      this.hitstopTimer = 0.14;
      this.addShake(8, 0.55);
      this.fx.spawn("impacts/impact-frame", { x: e.x, y: e.y });
      this.fx.spawn("shadow/dark-explosion", { x: e.x, y: e.y, palette: PALETTES.ABYSS_GOLD });
      this.sfx.play("explosion");
    } else if (e.suicide) {
      this.fx.spawn("explosions/small-explosion", { x: e.x, y: e.y });
      this.sfx.play("explosion");
    } else {
      this.fx.spawn("spawn/poof", { x: e.x, y: e.y, palette: PALETTES.SOUL_JADE });
    }

    // Drop XP orb + Soul Jade + occasional heal peach/heart
    this.drops.push({ kind: "xp", x: e.x, y: e.y, value: e.xp, bob: Math.random() * 6 });
    const jadeDrop = Math.max(1, Math.round(e.jade * this.player.stats.jadeMult));
    if (e.isBoss || Math.random() < 0.48) {
      this.drops.push({
        kind: "jade",
        x: e.x + (Math.random() - 0.5) * 14,
        y: e.y + (Math.random() - 0.5) * 10,
        value: jadeDrop,
        bob: Math.random() * 6,
      });
    }
    if (e.isBoss || Math.random() < 0.085) {
      this.drops.push({
        kind: "heal",
        x: e.x + (Math.random() - 0.5) * 12,
        y: e.y + (Math.random() - 0.5) * 10,
        value: e.isBoss ? 50 : 22,
        bob: Math.random() * 6,
      });
    }

    this.bus.emit("onKill", { enemy: e, x: e.x, y: e.y });

    if (this.hasSynergy("frost_grave")) {
      this.fx.spawn("shadow/grasping-hands", { x: e.x, y: e.y, palette: PALETTES.FROST_STEEL });
      for (const other of this.enemies) {
        if (!other.dead && dist(e.x, e.y, other.x, other.y) < 76) {
          other.rootTimer = Math.max(other.rootTimer, 1.3);
        }
      }
    }
  }

  triggerChainLightning(startEnemy, maxJumps, dmg, sx, sy) {
    const visited = new Set([startEnemy.id]);
    let cur = startEnemy;
    let prevX = sx;
    let prevY = sy - 14;
    this.fx.spawn("lightning/chain-lightning", {
      x: this.player.x,
      y: this.player.y,
      flip: cur.x < this.player.x,
    });
    for (let j = 0; j < maxJumps; j++) {
      this.lightningArcs.push({
        x1: prevX,
        y1: prevY,
        x2: cur.x,
        y2: cur.y - 12,
        life: 0.2,
      });
      this.damageEnemy(cur, dmg, { knock: 12, noCrit: true });
      prevX = cur.x;
      prevY = cur.y - 12;

      let next = null;
      let bestD = 128;
      for (const other of this.enemies) {
        if (other.dead || visited.has(other.id)) continue;
        const d = dist(cur.x, cur.y, other.x, other.y);
        if (d < bestD) {
          bestD = d;
          next = other;
        }
      }
      if (!next) break;
      visited.add(next.id);
      cur = next;
    }
  }

  damagePlayer(rawDmg) {
    const p = this.player;
    if (p.invulnTimer > 0 || p.fsm === "dead") return;
    const dmg = Math.max(1, Math.round(rawDmg));
    p.hp = Math.max(0, p.hp - dmg);
    p.hitFlash = 0.16;
    p.invulnTimer = 0.65;
    this.comboCount = 0;
    this.sfx.play("playerHit");
    this.addShake(4.2, 0.22);
    this.spawnText(p.x, p.y - 34, `-${dmg}`, "#ff5e6c", 1.15);
    this.bus.emit("onDamageTaken", { dmg, x: p.x, y: p.y });

    if (p.hp <= 0) {
      p.fsm = "dead";
      this.sfx.play("defeat");
      this.persistRunRecords();
      this.setState("gameover");
      this.cb.onGameOver?.(false, this.getRunSummary());
    }
  }

  persistRunRecords() {
    this.meta.jade += this.runJade;
    this.meta.totalKills += this.totalRunKills;
    const waveNum = this.stageIdx * 3 + this.waveIdx + 1;
    if (waveNum > this.meta.bestWave) this.meta.bestWave = waveNum;
    if (this.totalRunKills > this.meta.bestKills) this.meta.bestKills = this.totalRunKills;
    saveMeta(this.meta);
  }

  getRunSummary() {
    return {
      stage: this.stageIdx + 1,
      wave: this.waveIdx + 1,
      stageName: STAGES[this.stageIdx % STAGES.length].name,
      kills: this.totalRunKills,
      maxCombo: this.maxCombo,
      crits: this.critCount,
      jadeEarned: this.runJade,
      level: this.player.level,
      blessings: Object.entries(this.ownedBlessings).map(([id, lv]) => ({
        def: BLESSING_MAP[id],
        lv,
      })),
      synergies: this.activeSynergies,
    };
  }

  // ---------- Enemy AI + Attack Token Pool + Separation ----------
  updateEnemies(dt) {
    const p = this.player;
    let activeAttackers = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].state === "windup") activeAttackers++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }

      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e._meltCd > 0) e._meltCd = Math.max(0, e._meltCd - dt);
      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
      if (e.rootTimer > 0) e.rootTimer = Math.max(0, e.rootTimer - dt);

      // Burn DOT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.5) {
          e.burnTick = 0;
          const bDmg = Math.max(3, Math.round((p.stats.burnDps || 8) * 0.5));
          e.hp -= bDmg;
          this.spawnText(e.x, e.y - 22, `${bDmg}`, "#ff8a2a", 0.78);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      // Apply knockback decay
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.002, dt);
      e.vy *= Math.pow(0.002, dt);

      // Soft separation force from neighbors
      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        if (o.dead) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const minD = e.radius + o.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 2.2 * dt;
          const nx = dx / d;
          const ny = dy / d;
          e.x += nx * push;
          e.y += ny * push;
          o.x -= nx * push;
          o.y -= ny * push;
        }
      }

      const dToP = dist(e.x, e.y, p.x, p.y);
      const speedMod = (e.chillTimer > 0 ? 0.52 : 1.0) * (e.rootTimer > 0 ? 0.05 : 1.0);

      if (e.isBoss && e.hp <= e.maxHp * 0.5 && e.bossPhase === 1) {
        e.bossPhase = 2;
        this.sfx.play("bossRoar");
        this.addShake(5.5, 0.35);
        this.fx.spawn("arcane/mana-burst", { x: e.x, y: e.y, palette: PALETTES.DEMON_VOID });
        this.spawnText(e.x, e.y - 54, "狂暴!", "#ff5e6c", 1.35);
      }

      if (e.state === "chase") {
        e.facing = p.x >= e.x ? 1 : -1;
        e.stateTimer -= dt;

        const desiredRange = e.ranged || e.caster ? e.range * 0.78 : e.range * 0.85;
        if (dToP > desiredRange) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.x += Math.cos(a) * e.speed * speedMod * dt;
          e.y += Math.sin(a) * e.speed * speedMod * dt;
        }

        const canAttack = e.isBoss || activeAttackers < MAX_CONCURRENT_ATTACKERS;
        if (dToP <= e.range + 12 && e.stateTimer <= 0 && canAttack) {
          e.state = "windup";
          e.stateTimer = e.windup * (e.bossPhase === 2 ? 0.8 : 1.0);
          e.targetX = p.x;
          e.targetY = p.y;
          if (!e.isBoss) activeAttackers++;

          // Queue telegraph indicator
          if (e.isBoss) {
            e.bossAttackCycle = (e.bossAttackCycle + 1) % 3;
            const r = e.type === "zhangjiao" ? 56 : e.bossAttackCycle === 1 ? 82 : 66;
            this.telegraphs.push({
              x: e.type === "zhangjiao" ? p.x : e.x,
              y: e.type === "zhangjiao" ? p.y : e.y,
              rx: r,
              ry: r * 0.65,
              life: e.stateTimer,
              maxLife: e.stateTimer,
            });
          } else if (e.suicide) {
            this.telegraphs.push({
              x: e.x,
              y: e.y,
              rx: 56,
              ry: 38,
              life: e.stateTimer,
              maxLife: e.stateTimer,
            });
          } else if (!e.ranged && !e.caster) {
            this.telegraphs.push({
              x: e.x + Math.cos(Math.atan2(p.y - e.y, p.x - e.x)) * 18,
              y: e.y + Math.sin(Math.atan2(p.y - e.y, p.x - e.x)) * 12,
              rx: 26,
              ry: 18,
              life: e.stateTimer,
              maxLife: e.stateTimer,
            });
          }
        }
      } else if (e.state === "windup") {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          this.executeEnemyAttack(e);
          e.state = "recover";
          e.stateTimer = e.cd * (e.bossPhase === 2 ? 0.78 : 1.0);
        }
      } else {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = "chase";
        }
      }

      e.x = clamp(e.x, ARENA_WALL + e.radius, ARENA_W - ARENA_WALL - e.radius);
      e.y = clamp(e.y, ARENA_WALL + e.radius, ARENA_H - ARENA_WALL - e.radius);
    }
  }

  executeEnemyAttack(e) {
    const p = this.player;
    if (e.dead) return;

    if (e.isBoss) {
      if (e.type === "huaxiong") {
        if (e.bossAttackCycle === 1) {
          this.fx.spawn("impacts/ground-slam", { x: e.x, y: e.y, palette: PALETTES.CRIMSON_BLADE });
          this.sfx.play("explosion");
          this.addShake(5.5, 0.25);
          if (dist(e.x, e.y, p.x, p.y) < 88) this.damagePlayer(e.dmg * 1.15);
        } else {
          this.fx.spawn("melee/hammer-smash", { x: e.x, y: e.y, flip: p.x < e.x });
          this.sfx.play("heavyCleave");
          if (dist(e.x, e.y, p.x, p.y) < 76) this.damagePlayer(e.dmg);
        }
      } else if (e.type === "zhangjiao") {
        this.fx.spawn("lightning/lightning-strike", { x: e.targetX, y: e.targetY });
        this.sfx.play("lightning");
        if (dist(e.targetX, e.targetY, p.x, p.y) < 58) this.damagePlayer(e.dmg);
        if (e.bossAttackCycle === 2) {
          this.fx.spawn("arcane/star-fall", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
          if (this.enemies.length < 22) this.spawnEnemy("footman", 1.1);
        }
      } else if (e.type === "lubu") {
        if (e.bossAttackCycle === 0) {
          this.fx.spawn("melee/heavy-cleave", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.DEMON_VOID });
          this.sfx.play("heavyCleave");
          if (dist(e.x, e.y, p.x, p.y) < 80) this.damagePlayer(e.dmg);
        } else if (e.bossAttackCycle === 1) {
          this.fx.spawn("melee/spin-slash", { x: e.x, y: e.y, palette: PALETTES.DEMON_VOID });
          this.sfx.play("slash3");
          if (dist(e.x, e.y, p.x, p.y) < 92) this.damagePlayer(e.dmg * 1.1);
        } else {
          this.fx.spawn("fire/meteor", { x: p.x, y: p.y, palette: PALETTES.DEMON_VOID });
          this.delayedTasks.push({
            t: 0.34,
            fn: () => {
              this.sfx.play("explosion");
              this.addShake(5.5, 0.25);
              if (dist(e.targetX, e.targetY, this.player.x, this.player.y) < 76) {
                this.damagePlayer(e.dmg * 1.25);
              }
            },
          });
        }
      }
      return;
    }

    if (e.suicide) {
      this.fx.spawn("explosions/small-explosion", { x: e.x, y: e.y });
      this.sfx.play("explosion");
      this.addShake(4, 0.18);
      if (dist(e.x, e.y, p.x, p.y) < 58) this.damagePlayer(e.dmg);
      e.dead = true;
      this.waveKills++;
      return;
    }

    if (e.ranged) {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      this.enemyProjectiles.push({
        x: e.x,
        y: e.y - 10,
        vx: Math.cos(a) * 165,
        vy: Math.sin(a) * 165,
        dmg: e.dmg,
        radius: 6,
        life: 2.2,
        color: "#ffd085",
        kind: "arrow",
      });
      return;
    }

    if (e.caster) {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      for (const spread of [-0.18, 0.18]) {
        this.enemyProjectiles.push({
          x: e.x,
          y: e.y - 12,
          vx: Math.cos(a + spread) * 115,
          vy: Math.sin(a + spread) * 115,
          dmg: e.dmg,
          radius: 7,
          life: 2.6,
          color: "#7cf0d4",
          kind: "orb",
        });
      }
      return;
    }

    // Melee undead swipe
    if (e.type === "ghoul") {
      this.fx.spawn("melee/claw-swipe", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.CRIMSON_BLADE });
    } else if (e.type === "reaper") {
      this.fx.spawn("melee/scythe-reap", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.SOUL_JADE });
    }
    if (dist(e.x, e.y, p.x, p.y) <= e.range + p.radius + 8) {
      this.damagePlayer(e.dmg);
    }
  }

  // ---------- Projectiles, Black Holes, Orbits, Drops ----------
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      pr.x += Math.cos(pr.angle) * pr.speed * dt;
      pr.y += Math.sin(pr.angle) * pr.speed * dt;

      if (pr.age >= pr.life || pr.x < ARENA_WALL || pr.x > ARENA_W - ARENA_WALL || pr.y < ARENA_WALL || pr.y > ARENA_H - ARENA_WALL) {
        pr._dead = true;
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const e of this.enemies) {
        if (e.dead || pr.hitIds.has(e.id)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
          pr.hitIds.add(e.id);
          this.damageEnemy(e, pr.dmg, {
            burn: pr.burn,
            chill: pr.chill,
            knock: 26,
          });
          pr.pierce--;
          if (pr.pierce <= 0) {
            pr._dead = true;
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  updateEnemyProjectiles(dt) {
    const p = this.player;
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const pr = this.enemyProjectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.life <= 0 || pr.x < ARENA_WALL || pr.x > ARENA_W - ARENA_WALL || pr.y < ARENA_WALL || pr.y > ARENA_H - ARENA_WALL) {
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (dist(pr.x, pr.y, p.x, p.y - 10) <= pr.radius + p.radius) {
        this.damagePlayer(pr.dmg);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  updateBlackHoles(dt) {
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      bh.tick += dt;
      if (bh.life <= 0) {
        this.blackHoles.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = dist(bh.x, bh.y, e.x, e.y);
        if (d > 6 && d < 145) {
          const pull = (e.isBoss ? 22 : 95) * dt;
          e.x += ((bh.x - e.x) / d) * pull;
          e.y += ((bh.y - e.y) / d) * pull;
        }
      }
      if (bh.tick >= 0.35) {
        bh.tick = 0;
        this.applyAoeDamage(bh.x, bh.y, 82, bh.dps * 0.35, { noCrit: true });
      }
    }
  }

  updateOrbits(dt) {
    const lv = this.player.stats.orbitLevel;
    if (lv <= 0) return;
    this.orbitAngle += dt * (2.6 + lv * 0.35);
    const count = Math.min(4, 1 + lv);
    const rad = 42;

    for (let k = 0; k < count; k++) {
      const a = this.orbitAngle + (k * Math.PI * 2) / count;
      const sx = this.player.x + Math.cos(a) * rad;
      const sy = this.player.y + Math.sin(a) * (rad * 0.72) - 10;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const last = this.orbitHitTimers.get(e.id) ?? -10;
        if (this.worldTime - last < 0.55) continue;
        if (dist(sx, sy, e.x, e.y - 10) < 18 + e.radius) {
          this.orbitHitTimers.set(e.id, this.worldTime);
          this.damageEnemy(e, 14 + lv * 9, { knock: 20, noCrit: true });
        }
      }
    }
  }

  updateDrops(dt) {
    const p = this.player;
    const range = p.stats.pickupRange;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.bob += dt * 5;
      const distP = dist(d.x, d.y, p.x, p.y);
      if (distP < range) {
        const pull = 220 * dt;
        d.x += ((p.x - d.x) / Math.max(1, distP)) * pull;
        d.y += ((p.y - d.y) / Math.max(1, distP)) * pull;
      }
      if (distP < 14) {
        if (d.kind === "xp") {
          p.xp += d.value;
          this.sfx.play("xp");
          if (p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.level++;
            p.xpNext = Math.round(p.xpNext * 1.28 + 20);
            this.sfx.play("levelUp");
            this.fx.spawn("arcane/mana-burst", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
            const choices = rollBlessingChoices(this.ownedBlessings);
            if (choices.length > 0) {
              this.setState("levelup");
              this.cb.onLevelUp?.(choices, p.level, this.ownedBlessings);
            }
          }
        } else if (d.kind === "jade") {
          this.runJade += d.value;
          if (this.worldTime - this.lastCollectFxTime > 0.25) {
            this.lastCollectFxTime = this.worldTime;
            this.fx.spawn("pickups/collect-burst", {
              x: p.x,
              y: p.y - 12,
              palette: PALETTES.SOUL_JADE,
            });
          }
        } else if (d.kind === "heal") {
          const healed = Math.min(p.maxHp - p.hp, d.value);
          p.hp += healed;
          this.spawnText(p.x, p.y - 30, `+${healed || d.value}`, "#7cf0d4", 1.0);
          this.fx.spawn("holy/heal-aoe", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
          this.sfx.play("xp");
        }
        this.drops.splice(i, 1);
      }
    }
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      this.telegraphs[i].life -= dt;
      if (this.telegraphs[i].life <= 0) this.telegraphs.splice(i, 1);
    }
  }

  updateTexts(dt) {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.age += dt;
      t.y += t.vy * dt;
      t.vy += 88 * dt;
      if (t.age >= t.life) this.texts.splice(i, 1);
    }
  }

  updateAfterimages(dt) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  updateLightningArcs(dt) {
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
  }

  findNearestEnemy(x, y, maxR) {
    let best = null;
    let bestD = maxR;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ---------- Rendering Pipeline ----------
  render() {
    const ctx = this.ctx;
    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    const camLeft = Math.floor(this.camX + shakeX);
    const camTop = Math.floor(this.camY + shakeY);

    // 1. Arena terrain & brazier ground light pools
    this.arena.drawBackground(ctx, camLeft, camTop, VIEW_W, VIEW_H, this.stageIdx, this.worldTime);

    // 2. Ground telegraphs
    for (const tg of this.telegraphs) {
      const progress = 1 - tg.life / tg.maxLife;
      const sx = tg.x - camLeft;
      const sy = tg.y - camTop;
      ctx.strokeStyle = `rgba(235, 68, 56, ${(0.45 + progress * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, tg.rx, tg.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(220, 48, 42, ${(0.12 + progress * 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, tg.rx * progress, tg.ry * progress, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Prepare pixelfx dual frames & draw back layer
    this.fx.renderLayers(camLeft, camTop);
    this.fx.compositeBack(ctx, 1.15);

    // 4. Drops
    for (const d of this.drops) {
      const sx = Math.round(d.x - camLeft);
      const sy = Math.round(d.y - camTop + Math.sin(d.bob) * 2);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(sx, d.y - camTop + 2, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (d.kind === "xp") {
        ctx.fillStyle = "#5cb8f2";
        ctx.fillRect(sx - 2, sy - 4, 4, 4);
        ctx.fillStyle = "#dff4ff";
        ctx.fillRect(sx - 1, sy - 3, 2, 2);
      } else if (d.kind === "jade") {
        ctx.fillStyle = "#178572";
        ctx.fillRect(sx - 2, sy - 5, 5, 6);
        ctx.fillStyle = "#7cf0d4";
        ctx.fillRect(sx - 1, sy - 4, 3, 4);
      } else {
        ctx.fillStyle = "#d93b32";
        ctx.fillRect(sx - 3, sy - 5, 6, 5);
        ctx.fillStyle = "#ffd085";
        ctx.fillRect(sx - 1, sy - 4, 2, 2);
      }
    }

    // 5. Dash ghost afterimages
    const dashSprite = this.atlas.hero.dash[0];
    for (const img of this.afterimages) {
      const alpha = (img.life / img.maxLife) * 0.48;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sx = Math.round(img.x - camLeft);
      const sy = Math.round(img.y - camTop);
      ctx.translate(sx, sy);
      ctx.scale(img.facing, 1);
      ctx.drawImage(dashSprite.flash, -Math.floor(dashSprite.w / 2), -dashSprite.h + 4);
      ctx.restore();
    }

    // 6. Y-sorted entities (Hero + Enemies)
    const drawList = [{ y: this.player.y, isPlayer: true }];
    for (const e of this.enemies) drawList.push({ y: e.y, e });
    drawList.sort((a, b) => a.y - b.y);

    for (const entry of drawList) {
      if (entry.isPlayer) {
        this.drawPlayer(ctx, camLeft, camTop);
      } else {
        this.drawEnemy(ctx, entry.e, camLeft, camTop);
      }
    }

    // 7. Orbiting necro skulls
    if (this.player.stats.orbitLevel > 0) {
      const count = Math.min(4, 1 + this.player.stats.orbitLevel);
      for (let k = 0; k < count; k++) {
        const a = this.orbitAngle + (k * Math.PI * 2) / count;
        const ox = Math.round(this.player.x + Math.cos(a) * 42 - camLeft);
        const oy = Math.round(this.player.y + Math.sin(a) * 30 - 10 - camTop);
        ctx.fillStyle = "#178572";
        ctx.fillRect(ox - 4, oy - 4, 8, 7);
        ctx.fillStyle = "#d6fff3";
        ctx.fillRect(ox - 3, oy - 3, 6, 5);
        ctx.fillStyle = "#140814";
        ctx.fillRect(ox - 2, oy - 1, 1, 2);
        ctx.fillRect(ox + 1, oy - 1, 1, 2);
      }
    }

    // 8. Enemy projectiles
    for (const pr of this.enemyProjectiles) {
      const sx = Math.round(pr.x - camLeft);
      const sy = Math.round(pr.y - camTop);
      ctx.fillStyle = pr.color;
      if (pr.kind === "arrow") {
        const a = Math.atan2(pr.vy, pr.vx);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a);
        ctx.fillRect(-5, -1, 10, 2);
        ctx.fillStyle = "#fff";
        ctx.fillRect(3, -1, 3, 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
    }

    // 9. Chain lightning crisp arcs
    for (const arc of this.lightningArcs) {
      ctx.strokeStyle = "#d6f5ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x1 - camLeft, arc.y1 - camTop);
      const midX = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 14 - camLeft;
      const midY = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 12 - camTop;
      ctx.lineTo(midX, midY);
      ctx.lineTo(arc.x2 - camLeft, arc.y2 - camTop);
      ctx.stroke();
    }

    // 10. Composite pixelfx front layer (slashes, meteors, thunder, hit sparks!)
    this.fx.compositeFront(ctx, 1.15);

    // 11. Floating combat damage numbers
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of this.texts) {
      const alpha = Math.max(0, 1 - t.age / t.life);
      const pop = t.age < 0.08 ? 1.3 : 1.0;
      const fontSize = Math.round(11 * t.scale * pop);
      ctx.font = `bold ${fontSize}px monospace`;
      const sx = Math.round(t.x - camLeft);
      const sy = Math.round(t.y - camTop);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#0e090c";
      ctx.strokeText(t.text, sx, sy);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    // 12. Subtle atmospheric vignette (pulses crimson on low HP)
    const hpRatio = this.player.hp / this.player.maxHp;
    this.arena.drawVignette(ctx, VIEW_W, VIEW_H, hpRatio < 0.3 ? (0.3 - hpRatio) / 0.3 : 0);
  }

  drawPlayer(ctx, camLeft, camTop) {
    const p = this.player;
    const sx = Math.round(p.x - camLeft);
    const sy = Math.round(p.y - camTop);

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Charge Cleave ring indicator
    if (p.isCharging) {
      const pct = Math.min(1, p.chargeTime / 0.38);
      ctx.strokeStyle = pct >= 1 ? "#ffd25a" : "#c69c53";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, 14 + pct * 8, 8 + pct * 5, 0, 0, Math.PI * 2 * pct);
      ctx.stroke();
    }

    let spr;
    if (p.fsm === "dash") spr = this.atlas.hero.dash[0];
    else if (p.fsm === "attack" || p.fsm === "heavy" || p.fsm === "skill") {
      spr = p.fsmTimer < p.fsmDur * 0.2 ? this.atlas.hero.windup[0] : this.atlas.hero.slash[p.comboStep === 2 ? 1 : 0];
    } else if (p.fsm === "move") {
      spr = this.atlas.hero.run[Math.floor(p.animTime * 11) % 4];
    } else {
      spr = this.atlas.hero.idle[Math.floor(p.animTime * 2.5) % 2];
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(p.facing, 1);
    const img = p.hitFlash > 0 ? spr.flash : spr.normal;
    ctx.drawImage(img, -Math.floor(spr.w / 2), -spr.h + 4);
    ctx.restore();
  }

  drawEnemy(ctx, e, camLeft, camTop) {
    const sx = Math.round(e.x - camLeft);
    const sy = Math.round(e.y - camTop);
    const sprSet = this.atlas.enemies[e.type];
    const spr = sprSet[Math.floor(e.animTime * (e.isBoss ? 3.5 : 5)) % 2];

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, e.isBoss ? 18 : 8, e.isBoss ? 7 : 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle chill aura under feet
    if (e.chillTimer > 0) {
      ctx.strokeStyle = "rgba(156,216,255,0.65)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, e.radius + 2, (e.radius + 2) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(e.facing, 1);
    const img = e.hitFlash > 0 ? spr.flash : spr.normal;
    ctx.drawImage(img, -Math.floor(spr.w / 2), -spr.h + 4);
    ctx.restore();

    // Burn ember dot
    if (e.burnTimer > 0) {
      ctx.fillStyle = Math.sin(this.worldTime * 20 + e.id) > 0 ? "#ff8a2a" : "#ffe26b";
      ctx.fillRect(sx - 2, sy - (e.isBoss ? 34 : 18), 3, 4);
    }

    // Mini HP bar above damaged non-boss enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 18;
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = "#0e090c";
      ctx.fillRect(sx - bw / 2 - 1, sy - spr.h + 1, bw + 2, 4);
      ctx.fillStyle = "#c9332b";
      ctx.fillRect(sx - bw / 2, sy - spr.h + 2, Math.round(bw * pct), 2);
    }
  }

  emitHud() {
    const p = this.player;
    const st = STAGES[this.stageIdx % STAGES.length];
    const waveDef = st.waves[this.waveIdx] ?? st.waves[st.waves.length - 1];
    this.cb.onHudUpdate?.({
      hp: p.hp,
      hpTrail: p.hpTrail,
      maxHp: p.maxHp,
      xp: p.xp,
      xpNext: p.xpNext,
      level: p.level,
      stageName: this.endless ? `无尽 · 第${this.stageIdx + 1}幕` : st.name,
      wave: this.waveIdx + 1,
      waveTotal: st.waves.length,
      waveKills: this.waveKills,
      waveTarget: waveDef.targetKills,
      totalKills: this.totalRunKills,
      jade: this.meta.jade + this.runJade,
      runJade: this.runJade,
      combo: this.comboCount,
      dashCharges: p.dashCharges,
      dashRecharge: p.dashRecharge / DASH_RECHARGE,
      skillCd: { ...p.skillCd },
      skillMaxCd: { ...p.skillMaxCd },
      boss: this.bossRef && !this.bossRef.dead
        ? {
            name: this.bossRef.name,
            title: ENEMY_DEFS[this.bossRef.type].title,
            hp: this.bossRef.hp,
            maxHp: this.bossRef.maxHp,
            phase: this.bossRef.bossPhase,
          }
        : null,
      synergies: this.activeSynergies,
      schoolCounts: this.schoolCounts,
      controlMode: this.controlMode,
      autoAttack: this.autoAttack,
      muted: this.sfx.muted,
      meta: this.meta,
      chargePct: p.isCharging ? Math.min(1, p.chargeTime / 0.38) : 0,
    });
  }
}
