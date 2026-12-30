import { FxManager, PORTRAIT_W, PORTRAIT_H, LANDSCAPE_W, LANDSCAPE_H } from "../vfx/fxManager.js";
import { PALETTES } from "../vfx/catalog.js";
import { getSpriteAtlas } from "../render/sprites.js";
import { ArenaRenderer, ARENA_W, ARENA_H, ARENA_WALL } from "../render/arena.js";
import { SoundEngine } from "../audio/sfx.js";
import { EventBus } from "./eventBus.js";
import { BLESSING_MAP, getActiveSynergies, rollBlessingChoices } from "../data/blessings.js";
import { ENEMY_DEFS, STAGES, ENDLESS_STAGE } from "../data/stages.js";
import { SKILL_MAP, castMusouUltimate } from "../data/skills.js";
import { loadMeta, saveMeta, CAMP_UPGRADES, getUpgradeCost } from "../data/meta.js";

const MAX_CONCURRENT_ATTACKERS = 3;
const INPUT_BUFFER_TIME = 0.18;
const DASH_CHARGES_MAX = 2;
const DASH_RECHARGE = 1.65;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export class GameEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cb = callbacks;

    this.meta = loadMeta();
    this.orientation = this.meta.orientation === "landscape" ? "landscape" : "portrait";
    this.viewW = this.orientation === "portrait" ? PORTRAIT_W : LANDSCAPE_W;
    this.viewH = this.orientation === "portrait" ? PORTRAIT_H : LANDSCAPE_H;
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;

    this.atlas = getSpriteAtlas();
    this.arena = new ArenaRenderer();
    this.fx = new FxManager(this.viewW, this.viewH);
    this.sfx = new SoundEngine();
    this.bus = new EventBus();

    this.state = "lobby"; // lobby | playing | levelup | paused | victory | gameover
    this.currentStage = STAGES[this.meta.selectedStage ?? 0] ?? STAGES[0];
    this.previewThemeKey = this.currentStage.theme;
    this.difficulty = this.meta.difficulty || "normal";
    this.isEndless = false;
    this.autoAttack = Boolean(this.meta.autoAttack);

    this.rafId = null;
    this.lastTime = 0;
    this.worldTime = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.flashTimer = 0;
    this.hudTimer = 0;

    // Camera with punch zoom
    this.camX = ARENA_W / 2 - this.viewW / 2;
    this.camY = ARENA_H / 2 - this.viewH / 2;
    this.camZoom = 1;
    this.camZoomTarget = 1;
    this.shakeAmp = 0;
    this.shakeTime = 0;

    // Entities & pools
    this.player = null;
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.drops = [];
    this.texts = [];
    this.telegraphs = [];
    this.afterimages = [];
    this.delayedTasks = [];
    this.lightningArcs = [];
    this.capeNodes = [];

    // Run metrics
    this.waveIdx = 0;
    this.waveKills = 0;
    this.endlessLoop = 0;
    this.spawnTimer = 0;
    this.bossSpawned = false;
    this.bossRef = null;
    this.totalRunKills = 0;
    this.runJade = 0;
    this.runGold = 0;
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

    // Controls: keyboard + floating virtual joystick + touch swipe
    this.keys = new Set();
    this.joyPointerId = null;
    this.joyOrigin = null; // screen coords inside canvas
    this.joyKnob = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyStartTime = 0;
    this.attackHeld = false;
    this.attackHoldTime = 0;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.setupAmbientFlames();
    this.resetPlayer();
    this.initCape();
    this.bindInputs();
  }

  setOrientation(mode) {
    this.orientation = mode === "landscape" ? "landscape" : "portrait";
    this.meta.orientation = this.orientation;
    saveMeta(this.meta);

    this.viewW = this.orientation === "portrait" ? PORTRAIT_W : LANDSCAPE_W;
    this.viewH = this.orientation === "portrait" ? PORTRAIT_H : LANDSCAPE_H;
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;
    this.fx.resize(this.viewW, this.viewH);

    this.camX = clamp(this.player.x - this.viewW / 2, 0, ARENA_W - this.viewW);
    this.camY = clamp(this.player.y - this.viewH / 2, 0, ARENA_H - this.viewH);
    this.cb.onOrientationChange?.(this.orientation);
  }

  previewTheme(themeKey) {
    this.previewThemeKey = themeKey;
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

  initCape() {
    this.capeNodes = [];
    for (let i = 0; i < 5; i++) {
      this.capeNodes.push({ x: this.player.x - i * 4, y: this.player.y - 22 + i * 2 });
    }
  }

  computeStats() {
    const up = this.meta.upgrades;
    const stats = {
      maxHp: 165 + (up.hp ?? 0) * 28,
      atk: 30 * (1 + (up.atk ?? 0) * 0.14),
      atkMult: 1,
      atkSpeed: 1 + (up.spd ?? 0) * 0.06,
      moveSpeed: 122 * (1 + (up.spd ?? 0) * 0.06),
      moveSpeedMult: 1,
      critChance: 0.18 + (up.crit ?? 0) * 0.04,
      critMult: 1.9,
      rageMult: 1 + (up.rage ?? 0) * 0.18,
      jadeMult: 1 + (up.greed ?? 0) * 0.15,
      pickupRange: 64 + (up.greed ?? 0) * 16,
      burnDps: 0,
      chillBonusDmg: 0,
      orbitLevel: 0,
    };
    for (const [id, lv] of Object.entries(this.ownedBlessings)) {
      const def = BLESSING_MAP[id];
      if (def?.applyStats && lv > 0) def.applyStats(stats, lv);
    }
    stats.atk = Math.round(stats.atk * stats.atkMult);
    stats.moveSpeed *= stats.moveSpeedMult;
    stats.critChance = Math.min(0.85, stats.critChance);
    return stats;
  }

  resetPlayer() {
    const stats = this.computeStats();
    const skillIds = this.meta.equippedSkills;
    const maxCd = skillIds.map((id) => SKILL_MAP[id]?.cd ?? 6);
    this.player = {
      x: ARENA_W / 2,
      y: ARENA_H / 2 + 12,
      facing: 1,
      aimAngle: 0,
      radius: 10,
      hp: stats.maxHp,
      hpTrail: stats.maxHp,
      maxHp: stats.maxHp,
      xp: 0,
      xpNext: 48,
      level: 1,
      rage: 35, // start with slight rage so Ultimate charges quickly in mobile sessions
      guaranteedCrit: false,
      fsm: "idle", // idle | move | attack | heavy | dash | dashStrike | skill | dead
      fsmTimer: 0,
      fsmDur: 0,
      comboStep: 0, // 1..4
      comboResetTimer: 0,
      hitPhase: 0, // tracks double-hit on step 2
      attackAngle: 0,
      invulnTimer: 0,
      hitFlash: 0,
      dashCharges: DASH_CHARGES_MAX,
      dashRecharge: 0,
      dashDirX: 1,
      dashDirY: 0,
      dashStrikeWindow: 0,
      chargeTime: 0,
      isCharging: false,
      animTime: 0,
      skillIds: [...skillIds],
      skillCd: [0, 0, 0],
      skillMaxCd: maxCd,
      stats,
    };
  }

  rebuildEventBus() {
    this.bus.clear();
    const api = this.makeCombatApi();
    for (const [id, lv] of Object.entries(this.ownedBlessings)) {
      const def = BLESSING_MAP[id];
      if (def?.register && lv > 0) def.register(this.bus, api, lv);
    }
    const syn = getActiveSynergies(this.ownedBlessings);
    this.schoolCounts = syn.counts;
    this.activeSynergies = syn.active;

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
        this.spawnText(this.player.x, this.player.y - 38, `+${gained}`, "#7ef7de", 1.1);
      },
      delayed: (delay, fn) => this.delayedTasks.push({ t: delay, fn }),
      applyStatus: (enemy, status, dur) => {
        if (!enemy || enemy.dead) return;
        if (status === "burn") enemy.burnTimer = Math.max(enemy.burnTimer, dur);
        if (status === "chill") enemy.chillTimer = Math.max(enemy.chillTimer, dur);
        if (status === "root") enemy.rootTimer = Math.max(enemy.rootTimer, dur);
      },
      aoeDamage: (x, y, radius, dmg, opts = {}) => this.applyAoeDamage(x, y, radius, dmg, opts),
      spawnProjectile: (proj) => {
        this.projectiles.push({ ...proj, hitIds: new Set(), age: 0 });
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
        this.spawnHazard({
          kind: "blackhole",
          fxId: "shadow/black-hole",
          palette: PALETTES.DEMON_VOID,
          x,
          y,
          vx: 0,
          vy: 0,
          radius: 125,
          pull: 98,
          dmg: dps * 0.4,
          life: dur,
        });
      },
    };
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(rawDt);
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

  // ---------- Stage Launch & Progression ----------
  startStage(stageId, diff = "normal") {
    this.sfx.unlock();
    this.isEndless = false;
    this.difficulty = diff === "hell" ? "hell" : "normal";
    this.currentStage = STAGES[clamp(stageId, 0, STAGES.length - 1)];
    this.previewThemeKey = this.currentStage.theme;
    this.meta.selectedStage = this.currentStage.id;
    this.meta.difficulty = this.difficulty;
    saveMeta(this.meta);
    this.beginBattle();
  }

  startEndless() {
    this.sfx.unlock();
    this.isEndless = true;
    this.difficulty = "hell";
    this.currentStage = ENDLESS_STAGE;
    this.previewThemeKey = ENDLESS_STAGE.theme;
    this.endlessLoop = 0;
    this.beginBattle();
  }

  beginBattle() {
    this.fx.clearActive();
    this.arena.clearDecals();
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.drops = [];
    this.texts = [];
    this.telegraphs = [];
    this.afterimages = [];
    this.delayedTasks = [];
    this.lightningArcs = [];
    this.orbitHitTimers.clear();

    this.waveIdx = 0;
    this.waveKills = 0;
    this.spawnTimer = 0.35;
    this.bossSpawned = false;
    this.bossRef = null;
    this.totalRunKills = 0;
    this.runJade = 0;
    this.runGold = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.critCount = 0;
    this.ownedBlessings = {};
    this.activeSynergies = [];
    this.schoolCounts = { fire: 0, ice: 0, lightning: 0, shadow: 0 };
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.flashTimer = 0;
    this.camZoom = 1;
    this.camZoomTarget = 1;
    this.shakeAmp = 0;
    this.shakeTime = 0;

    this.resetPlayer();
    this.initCape();
    this.rebuildEventBus();
    this.setState("playing");

    // Pre-spawn a welcoming front pack so combat starts instantly!
    const wave0 = this.currentStage.waves[0];
    for (let i = 0; i < 4; i++) {
      const t = wave0.pool[i % wave0.pool.length];
      this.spawnEnemyNearCenter(t, 120 + i * 18, (i * Math.PI) / 2);
    }

    const diffLabel = this.difficulty === "hell" ? " · 炼狱" : "";
    this.cb.onBanner?.(`${this.currentStage.name}${diffLabel}`, this.currentStage.sub);
    this.emitHud();
  }

  setState(next) {
    this.state = next;
    this.cb.onStateChange?.(next);
  }

  togglePause() {
    if (this.state === "playing") this.setState("paused");
    else if (this.state === "paused") this.setState("playing");
  }

  toggleAutoAttack() {
    this.autoAttack = !this.autoAttack;
    this.meta.autoAttack = this.autoAttack;
    saveMeta(this.meta);
    this.emitHud();
  }

  selectBlessing(id) {
    if (this.state !== "levelup") return;
    this.ownedBlessings[id] = (this.ownedBlessings[id] ?? 0) + 1;
    this.rebuildEventBus();
    this.sfx.play("xp");
    this.fx.spawn("pickups/collect-burst", { x: this.player.x, y: this.player.y - 16, palette: PALETTES.ABYSS_GOLD });
    this.setState("playing");
    this.emitHud();
  }

  purchaseUpgrade(id) {
    const upLevel = this.meta.upgrades[id] ?? 0;
    const def = CAMP_UPGRADES.find((u) => u.id === id);
    if (!def || upLevel >= def.maxLv) return false;
    const cost = getUpgradeCost(def, upLevel);
    if (this.meta.jade < cost) return false;
    this.meta.jade -= cost;
    this.meta.upgrades[id] = upLevel + 1;
    saveMeta(this.meta);
    this.sfx.play("levelUp");
    return true;
  }

  equipSkill(slotIdx, skillId) {
    if (slotIdx < 0 || slotIdx > 2 || !SKILL_MAP[skillId]) return;
    const eq = [...this.meta.equippedSkills];
    const existing = eq.indexOf(skillId);
    if (existing !== -1 && existing !== slotIdx) {
      // swap
      eq[existing] = eq[slotIdx];
    }
    eq[slotIdx] = skillId;
    this.meta.equippedSkills = eq;
    saveMeta(this.meta);
    this.sfx.play("xp");
  }

  // ---------- Touch & Mobile Control Public API ----------
  pressAttack() {
    if (this.state !== "playing" || !this.player || this.player.fsm === "dead") return;
    this.sfx.unlock();
    this.attackHeld = true;
    this.attackHoldTime = 0;
    this.queueAction("attack");
  }

  releaseAttack() {
    if (this.state === "playing" && this.player && this.player.isCharging && this.player.chargeTime >= 0.28) {
      this.queueAction("heavy");
    }
    this.attackHeld = false;
    this.attackHoldTime = 0;
    if (this.player) {
      this.player.isCharging = false;
      this.player.chargeTime = 0;
    }
  }

  pressDash() {
    if (this.state !== "playing" || !this.player || this.player.fsm === "dead") return;
    this.sfx.unlock();
    this.queueAction("dash");
  }

  castEquippedSkill(slotIdx) {
    if (this.state !== "playing" || !this.player || this.player.fsm === "dead") return;
    this.sfx.unlock();
    this.queueAction(`skill_${slotIdx}`);
  }

  castUltimate() {
    if (this.state !== "playing" || !this.player || this.player.fsm === "dead") return;
    if (this.player.rage < 100) return;
    this.sfx.unlock();
    this.queueAction("ultimate");
  }

  queueAction(action) {
    this.bufferedAction = action;
    this.bufferTimer = INPUT_BUFFER_TIME;
  }

  punchZoom(target = 1.045, dur = 0.2) {
    this.camZoom = Math.max(this.camZoom, target);
    this.camZoomTarget = 1.0;
    this._zoomDecay = dur > 0 ? 1 / dur : 6;
  }

  addShake(amp, dur) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  addDecal(kind, x, y, r) {
    this.arena.addDecal(kind, x, y, r);
  }

  addRage(amt) {
    if (!this.player) return;
    this.player.rage = Math.min(100, this.player.rage + amt * this.player.stats.rageMult);
  }

  spawnText(x, y, text, color = "#fff4e0", scale = 1.0) {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 12,
      y,
      vy: -42 - Math.random() * 14,
      text,
      color,
      scale,
      life: 0.72,
      age: 0,
    });
  }

  spawnHazard(h) {
    const item = { ...h, age: 0, tick: 0 };
    this.hazards.push(item);
    this.fx.spawn(h.fxId, {
      x: h.x,
      y: h.y,
      palette: h.palette,
      maxLife: h.life,
      follow: () => (item._dead ? null : { x: item.x, y: item.y }),
    });
  }

  hasSynergy(id) {
    return this.activeSynergies.some((s) => s.id === id);
  }

  // ---------- Input Binding (Keyboard + Mobile Floating Thumbstick) ----------
  bindInputs() {
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && this.state === "playing") {
        e.preventDefault();
      }
      this.keys.add(k);

      if (this.state === "levelup") {
        if (k === "1" || k === "2" || k === "3") this.cb.onQuickPick?.(parseInt(k, 10) - 1);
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
      if (k === " " || k === "shift") this.pressDash();
      else if (k === "j") this.pressAttack();
      else if (k === "q" || k === "1") this.castEquippedSkill(0);
      else if (k === "e" || k === "2") this.castEquippedSkill(1);
      else if (k === "r" || k === "3") {
        if (this.player.rage >= 100) this.castUltimate();
        else this.castEquippedSkill(2);
      } else if (k === "u") this.castUltimate();
      else if (k === "f") this.toggleAutoAttack();
    });

    window.addEventListener("keyup", (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === "j") this.releaseAttack();
    });

    const getCanvasPos = (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * this.viewW,
        y: ((ev.clientY - rect.top) / rect.height) * this.viewH,
      };
    };

    this.canvas.addEventListener("pointerdown", (ev) => {
      if (this.state !== "playing") return;
      ev.preventDefault();
      this.sfx.unlock();
      if (ev.button === 2) {
        this.pressDash();
        return;
      }
      this.joyPointerId = ev.pointerId;
      const p = getCanvasPos(ev);
      this.joyOrigin = p;
      this.joyKnob = p;
      this.joyVecX = 0;
      this.joyVecY = 0;
      this.joyStartTime = performance.now();
    });

    window.addEventListener("pointermove", (ev) => {
      if (this.joyPointerId !== ev.pointerId || !this.joyOrigin) return;
      const p = getCanvasPos(ev);
      const dx = p.x - this.joyOrigin.x;
      const dy = p.y - this.joyOrigin.y;
      const d = Math.hypot(dx, dy);
      const maxR = 30;
      if (d > 4) {
        const clamped = Math.min(d, maxR);
        this.joyVecX = dx / d;
        this.joyVecY = dy / d;
        this.joyKnob = {
          x: this.joyOrigin.x + this.joyVecX * clamped,
          y: this.joyOrigin.y + this.joyVecY * clamped,
        };
      } else {
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyKnob = p;
      }
    });

    const endJoy = (ev) => {
      if (this.joyPointerId !== ev.pointerId) return;
      if (this.state === "playing" && this.joyOrigin && this.joyKnob) {
        const elapsed = performance.now() - this.joyStartTime;
        const d = Math.hypot(this.joyKnob.x - this.joyOrigin.x, this.joyKnob.y - this.joyOrigin.y);
        if (elapsed < 190 && d > 22) {
          // Quick flick swipe -> Dash in swipe direction!
          this.player.dashDirX = this.joyVecX;
          this.player.dashDirY = this.joyVecY;
          this.pressDash();
        } else if (elapsed < 180 && d < 6) {
          // Single quick tap -> snappy combo attack
          this.pressAttack();
          this.releaseAttack();
        }
      }
      this.joyPointerId = null;
      this.joyOrigin = null;
      this.joyKnob = null;
      this.joyVecX = 0;
      this.joyVecY = 0;
    };
    window.addEventListener("pointerup", endJoy);
    window.addEventListener("pointercancel", endJoy);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ---------- Main Update Loop ----------
  update(rawDt) {
    this.worldTime += rawDt;

    // Camera zoom spring always updates smoothly
    this.camZoom += (this.camZoomTarget - this.camZoom) * Math.min(1, rawDt * 9);
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - rawDt);
      if (this.shakeTime === 0) this.shakeAmp = 0;
    }
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - rawDt);

    if (this.state === "lobby") {
      this.camX = ARENA_W / 2 - this.viewW / 2 + Math.sin(this.worldTime * 0.35) * 14;
      this.camY = ARENA_H / 2 - this.viewH / 2 - 20 + Math.cos(this.worldTime * 0.25) * 8;
      this.player.animTime += rawDt;
      this.updateCape(rawDt, 24, 0);
      this.arena.update(rawDt);
      this.fx.update(rawDt, this.camX, this.camY);
      return;
    }

    if (this.state !== "playing") return;

    // Non-stuttering hitstop: freeze entities, keep VFX & shake alive!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.fx.update(rawDt * 0.45, this.camX, this.camY);
      return;
    }

    // Bullet-time slow motion (Perfect Dodge / Ultimate)
    let timeScale = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      timeScale = 0.28;
    }
    const dt = rawDt * timeScale;

    for (let i = this.delayedTasks.length - 1; i >= 0; i--) {
      this.delayedTasks[i].t -= dt;
      if (this.delayedTasks[i].t <= 0) {
        const task = this.delayedTasks.splice(i, 1)[0];
        task.fn();
      }
    }

    this.arena.update(dt);
    this.updateWaves(dt);
    this.updatePlayer(rawDt * (this.slowMoTimer > 0 ? 0.85 : 1.0));
    this.updateEnemies(dt);
    this.updateHazards(dt);
    this.updateOrbits(dt);
    this.updateProjectiles(dt);
    this.updateEnemyProjectiles(dt);
    this.updateDrops(dt);
    this.updateTelegraphs(dt);
    this.updateTexts(rawDt);
    this.updateAfterimages(rawDt);
    this.updateLightningArcs(rawDt);

    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Camera spring follow (slight look-ahead in facing direction)
    const targetCamX = clamp(this.player.x + this.player.facing * 12 - this.viewW / 2, 0, ARENA_W - this.viewW);
    const targetCamY = clamp(this.player.y - this.viewH / 2 - 12, 0, ARENA_H - this.viewH);
    this.camX += (targetCamX - this.camX) * Math.min(1, rawDt * 9);
    this.camY += (targetCamY - this.camY) * Math.min(1, rawDt * 9);

    this.fx.update(this.slowMoTimer > 0 ? rawDt * 0.65 : rawDt, this.camX, this.camY);

    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.06) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  updateCape(dt, windX = 0, windY = 0) {
    if (this.capeNodes.length === 0) return;
    const p = this.player;
    const anchorX = p.x - p.facing * 6;
    const anchorY = p.y - 25;
    this.capeNodes[0].x = anchorX;
    this.capeNodes[0].y = anchorY;

    for (let i = 1; i < this.capeNodes.length; i++) {
      const prev = this.capeNodes[i - 1];
      const cur = this.capeNodes[i];
      cur.x += (-p.facing * 32 + windX + Math.sin(this.worldTime * 8 + i) * 14) * dt;
      cur.y += (26 + windY) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy);
      const seg = 5.2;
      if (d > seg) {
        cur.x = prev.x + (dx / d) * seg;
        cur.y = prev.y + (dy / d) * seg;
      }
    }
  }

  // ---------- Waves & 6 Boss Spawner ----------
  updateWaves(dt) {
    const stageDef = this.currentStage;
    const waveDef = stageDef.waves[this.waveIdx];
    if (!waveDef) return;

    const diffMult = this.difficulty === "hell" ? 1.55 : 1.0;
    const endlessMult = this.isEndless ? 1 + this.endlessLoop * 0.35 : 1.0;
    const scale = diffMult * endlessMult;

    if (!this.bossSpawned && this.enemies.length < waveDef.maxAlive) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = waveDef.interval / Math.sqrt(endlessMult);
        const type = waveDef.pool[Math.floor(Math.random() * waveDef.pool.length)];
        this.spawnEnemy(type, scale);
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
      if (this.isEndless) {
        this.endlessLoop++;
        this.waveKills = 0;
        this.bossSpawned = true;
        const bossPool = ["huaxiong", "xurong", "yanliang", "zhangjiao", "zhouyu", "lubu"];
        const bt = bossPool[this.endlessLoop % bossPool.length];
        this.bossRef = this.spawnEnemy(bt, scale, true);
        this.sfx.play("bossRoar");
        this.punchZoom(1.06, 0.3);
        this.addShake(6, 0.4);
        this.cb.onBanner?.(ENEMY_DEFS[bt].name, `无尽第 ${this.endlessLoop} 劫`);
      } else if (waveDef.bossSpawn) {
        this.bossSpawned = true;
        this.bossRef = this.spawnEnemy(stageDef.boss, scale, true);
        this.sfx.play("bossRoar");
        this.punchZoom(1.065, 0.32);
        this.addShake(6, 0.45);
        this.cb.onBanner?.(ENEMY_DEFS[stageDef.boss].name, ENEMY_DEFS[stageDef.boss].title);
      } else {
        this.waveIdx++;
        this.cb.onBanner?.(`第 ${this.waveIdx + 1} / ${stageDef.waves.length} 波`, "杀退亡灵 · 迎击敌将");
      }
    }
  }

  spawnEnemyNearCenter(type, radius, angle) {
    const x = clamp(this.player.x + Math.cos(angle) * radius, ARENA_WALL + 28, ARENA_W - ARENA_WALL - 28);
    const y = clamp(this.player.y + Math.sin(angle) * (radius * 0.8), ARENA_WALL + 28, ARENA_H - ARENA_WALL - 28);
    return this._createEnemy(type, x, y, this.difficulty === "hell" ? 1.5 : 1.0, false);
  }

  spawnEnemy(type, hpMult = 1, forceBoss = false) {
    const pad = ARENA_WALL + 26;
    let x = ARENA_W / 2;
    let y = ARENA_H / 2;
    if (forceBoss) {
      x = clamp(this.player.x, pad + 60, ARENA_W - pad - 60);
      y = clamp(this.player.y - 125, pad + 40, ARENA_H - pad - 40);
    } else {
      const ang = Math.random() * Math.PI * 2;
      const r = 135 + Math.random() * 55;
      x = clamp(this.player.x + Math.cos(ang) * r, pad, ARENA_W - pad);
      y = clamp(this.player.y + Math.sin(ang) * r, pad, ARENA_H - pad);
    }
    return this._createEnemy(type, x, y, hpMult, forceBoss);
  }

  _createEnemy(type, x, y, hpMult, isBossFlag) {
    const def = ENEMY_DEFS[type];
    const scaledHp = Math.round(def.hp * hpMult);
    const e = {
      id: this.nextEnemyId++,
      type,
      name: def.name,
      isBoss: Boolean(def.isBoss || isBossFlag),
      x,
      y,
      vx: 0,
      vy: 0,
      facing: 1,
      radius: def.radius,
      hp: scaledHp,
      maxHp: scaledHp,
      dmg: Math.round(def.dmg * (this.difficulty === "hell" ? 1.3 : 1.0)),
      speed: def.speed,
      xp: def.xp,
      jade: Math.round(def.jade * (this.difficulty === "hell" ? 1.8 : 1.0)),
      gold: Math.round((def.gold ?? 8) * (this.difficulty === "hell" ? 1.6 : 1.0)),
      range: def.range,
      ranged: Boolean(def.ranged),
      caster: Boolean(def.caster),
      suicide: Boolean(def.suicide),
      shieldFront: Boolean(def.shieldFront),
      windup: def.windup,
      cd: def.cd,
      state: "chase",
      stateTimer: 0.35 + Math.random() * 0.45,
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
    const hpRatio = this.player.hp / this.player.maxHp;
    const stars = 1 + (hpRatio >= 0.5 ? 1 : 0) + (this.maxCombo >= 25 ? 1 : 0);

    const sid = this.currentStage.id;
    const prevRec = this.meta.stageStars[sid] ?? { normal: 0, hell: 0 };
    const firstClear = prevRec[this.difficulty] === 0;
    const bonusJade = firstClear ? this.currentStage.firstClearJade * (this.difficulty === "hell" ? 2 : 1) : 0;

    prevRec[this.difficulty] = Math.max(prevRec[this.difficulty], stars);
    this.meta.stageStars[sid] = prevRec;
    if (sid + 2 > this.meta.unlockedStage) {
      this.meta.unlockedStage = Math.min(STAGES.length, sid + 2);
    }

    this.runJade += bonusJade;
    this.persistRunRecords();
    this.setState("victory");
    this.cb.onGameOver?.(true, {
      ...this.getRunSummary(),
      stars,
      bonusJade,
      hasNextStage: !this.isEndless && sid < STAGES.length - 1,
    });
  }

  // ---------- Player FSM (4-Hit Combo + Magnetic Target Assist + Dash-Strike) ----------
  updatePlayer(dt) {
    const p = this.player;
    p.animTime += dt;
    p.hpTrail += (p.hp - p.hpTrail) * Math.min(1, dt * 5);

    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.dashStrikeWindow > 0) p.dashStrikeWindow -= dt;
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    if (p.dashCharges < DASH_CHARGES_MAX) {
      p.dashRecharge += dt;
      if (p.dashRecharge >= DASH_RECHARGE) {
        p.dashRecharge = 0;
        p.dashCharges++;
      }
    }

    for (let i = 0; i < 3; i++) {
      if (p.skillCd[i] > 0) p.skillCd[i] = Math.max(0, p.skillCd[i] - dt);
    }

    // Combined move input (keyboard + floating joystick)
    let mx = this.joyVecX;
    let my = this.joyVecY;
    if (this.keys.has("w") || this.keys.has("arrowup")) my -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) my += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) mx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) mx += 1;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) {
      mx /= mLen;
      my /= mLen;
    }

    // Magnetic auto-aim toward closest threat
    const nearest = this.findNearestEnemy(p.x, p.y, 128);
    if (nearest) {
      p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    } else if (mLen > 0.1) {
      p.aimAngle = Math.atan2(my, mx);
    }

    // Hold attack button to charge Heavy Cleave
    if (this.attackHeld && p.fsm !== "dash" && p.fsm !== "skill" && p.fsm !== "heavy") {
      this.attackHoldTime += dt;
      if (this.attackHoldTime > 0.22) {
        p.isCharging = true;
        p.chargeTime = Math.min(1.0, p.chargeTime + dt);
      }
    }

    // Auto-slash mode
    if (this.autoAttack && !this.bufferedAction && !p.isCharging) {
      const target = this.findNearestEnemy(p.x, p.y, 78);
      if (target && (p.fsm === "idle" || p.fsm === "move")) {
        this.queueAction("attack");
      }
    }

    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }

    // Priority cancel: dash (0ms!) > ultimate > skill > heavy > attack > move
    const tryConsume = (action) => {
      if (action === "dash") {
        if (p.dashCharges <= 0 || p.fsm === "dash") return false;
        this.startDash(mx, my);
        return true;
      }
      if (action === "ultimate") {
        if (p.rage < 100) return false;
        p.rage = 0;
        p.fsm = "skill";
        p.fsmTimer = 0;
        p.fsmDur = 0.45;
        p.invulnTimer = 1.05;
        this.bus.emit("onSkillCast", { key: "R", x: p.x, y: p.y, angle: p.aimAngle });
        castMusouUltimate(this, p);
        return true;
      }
      if (action.startsWith("skill_")) {
        const slot = parseInt(action.split("_")[1], 10);
        if (p.skillCd[slot] > 0) return false;
        const skillDef = SKILL_MAP[p.skillIds[slot]];
        if (!skillDef) return false;
        p.skillCd[slot] = skillDef.cd;
        p.fsm = "skill";
        p.fsmTimer = 0;
        p.fsmDur = 0.25;
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        this.bus.emit("onSkillCast", { key: ["Q", "E", "R"][slot], x: p.x, y: p.y, angle: p.aimAngle });
        skillDef.cast(this, p);
        return true;
      }
      if (action === "heavy") {
        this.startHeavyCleave();
        return true;
      }
      if (action === "attack") {
        if (p.fsm === "idle" || p.fsm === "move") {
          if (p.dashStrikeWindow > 0) this.startDashStrike();
          else this.startAttack();
          return true;
        }
        if (p.fsm === "attack" && p.fsmTimer >= p.fsmDur * 0.56) {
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

    p.fsmTimer += dt;
    if (p.fsm === "dash") {
      p.x += p.dashDirX * 365 * dt;
      p.y += p.dashDirY * 290 * dt;
      if (Math.floor(p.fsmTimer * 50) !== Math.floor((p.fsmTimer - dt) * 50)) {
        this.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22, maxLife: 0.22 });
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "dashStrike") {
      if (p.fsmTimer < 0.1) {
        p.x += Math.cos(p.attackAngle) * 260 * dt;
        p.y += Math.sin(p.attackAngle) * 200 * dt;
      }
      if (p.hitPhase === 0 && p.fsmTimer >= 0.04) {
        p.hitPhase = 1;
        this.resolveMeleeSwing(0, false, true);
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "attack") {
      // Forward magnetic step-in lunge!
      if (p.fsmTimer < 0.08) {
        const lunge = p.comboStep === 4 ? 140 : 108;
        p.x += Math.cos(p.attackAngle) * lunge * dt;
        p.y += Math.sin(p.attackAngle) * (lunge * 0.78) * dt;
      }
      if (p.comboStep === 2) {
        // Double-hit X slash!
        if (p.hitPhase === 0 && p.fsmTimer >= 0.04) {
          p.hitPhase = 1;
          this.resolveMeleeSwing(2, false, false);
        } else if (p.hitPhase === 1 && p.fsmTimer >= 0.11) {
          p.hitPhase = 2;
          this.resolveMeleeSwing(2, false, false);
        }
      } else if (p.hitPhase === 0 && p.fsmTimer >= 0.04) {
        p.hitPhase = 1;
        this.resolveMeleeSwing(p.comboStep, p.comboStep === 4, false);
      }
      if (p.fsmTimer >= p.fsmDur) {
        p.fsm = "idle";
        p.fsmTimer = 0;
      }
    } else if (p.fsm === "heavy") {
      if (p.hitPhase === 0 && p.fsmTimer >= 0.06) {
        p.hitPhase = 1;
        this.resolveMeleeSwing(4, true, false);
        this.fx.spawn("impacts/ground-slam", { x: p.x + Math.cos(p.attackAngle) * 28, y: p.y, palette: PALETTES.ABYSS_GOLD });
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
      const sp = p.isCharging ? 0.55 : 1.0;
      p.x += mx * p.stats.moveSpeed * sp * dt;
      p.y += my * p.stats.moveSpeed * sp * dt;
      if (mLen > 0.08) {
        p.facing = Math.abs(mx) > 0.05 ? Math.sign(mx) : p.facing;
        p.fsm = "move";
      } else {
        p.fsm = "idle";
      }
    }

    p.x = clamp(p.x, ARENA_WALL + 14, ARENA_W - ARENA_WALL - 14);
    p.y = clamp(p.y, ARENA_WALL + 20, ARENA_H - ARENA_WALL - 10);

    this.updateCape(dt, -mx * 45, -my * 20);
  }

  startDash(mx, my) {
    const p = this.player;
    p.dashCharges--;
    const dx = Math.hypot(mx, my) > 0.1 ? mx : Math.cos(p.aimAngle);
    const dy = Math.hypot(mx, my) > 0.1 ? my : Math.sin(p.aimAngle);
    p.dashDirX = dx;
    p.dashDirY = dy;
    p.facing = dx >= 0 ? 1 : -1;
    p.fsm = "dash";
    p.fsmTimer = 0;
    p.fsmDur = 0.18;
    p.invulnTimer = 0.3;
    p.dashStrikeWindow = 0.32;
    p.isCharging = false;
    p.chargeTime = 0;

    const nearThreat =
      this.enemies.some((e) => !e.dead && e.state === "windup" && dist(e.x, e.y, p.x, p.y) < e.range + 52) ||
      this.enemyProjectiles.some((pr) => dist(pr.x, pr.y, p.x, p.y) < 42);

    this.sfx.play("dash");
    this.bus.emit("onDodge", { x: p.x, y: p.y });

    if (nearThreat) {
      this.sfx.play("parry");
      this.slowMoTimer = 0.65;
      this.flashTimer = 0.1;
      this.punchZoom(1.06, 0.28);
      this.addShake(4.8, 0.2);
      p.guaranteedCrit = true;
      this.addRage(22);
      this.fx.spawn("impacts/parry", { x: p.x, y: p.y - 16, palette: PALETTES.ABYSS_GOLD });
      this.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
      this.spawnText(p.x, p.y - 42, "瞬闪!", "#ffd95c", 1.35);
      this.bus.emit("onPerfectDodge", { x: p.x, y: p.y });

      if (this.hasSynergy("thunder_shadow")) {
        this.fx.spawn("melee/thrust", { x: p.x, y: p.y, flip: Math.cos(p.aimAngle) < 0, palette: PALETTES.SOUL_JADE });
        this.applyAoeDamage(p.x + Math.cos(p.aimAngle) * 44, p.y + Math.sin(p.aimAngle) * 32, 74, p.stats.atk * 2.2, { knock: 64, breakShield: true });
      }
    }
  }

  startDashStrike() {
    const p = this.player;
    p.dashStrikeWindow = 0;
    p.attackAngle = p.aimAngle;
    p.facing = Math.cos(p.attackAngle) >= 0 ? 1 : -1;
    p.fsm = "dashStrike";
    p.fsmTimer = 0;
    p.fsmDur = 0.24;
    p.hitPhase = 0;
    this.sfx.play("slash3");
    this.punchZoom(1.04, 0.16);
    this.fx.spawn("melee/thrust", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
    this.spawnText(p.x, p.y - 40, "疾刺!", "#ffd95c", 1.05);
  }

  startAttack() {
    const p = this.player;
    p.comboStep = (p.comboStep % 4) + 1;
    p.comboResetTimer = 0.95;
    p.attackAngle = p.aimAngle;
    p.facing = Math.cos(p.attackAngle) >= 0 ? 1 : -1;
    p.fsm = "attack";
    p.fsmTimer = 0;
    p.hitPhase = 0;
    const baseDurs = [0, 0.17, 0.21, 0.24, 0.33];
    p.fsmDur = baseDurs[p.comboStep] / p.stats.atkSpeed;

    const flip = p.facing < 0;
    if (p.comboStep === 1) {
      this.sfx.play("slash1");
      this.fx.spawn("melee/sword-slash", { x: p.x, y: p.y, flip, palette: PALETTES.CRIMSON_BLADE });
    } else if (p.comboStep === 2) {
      this.sfx.play("slash2");
      this.fx.spawn("melee/double-slash", { x: p.x, y: p.y, flip, palette: PALETTES.CRIMSON_BLADE });
    } else if (p.comboStep === 3) {
      this.sfx.play("slash3");
      this.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, flip, palette: PALETTES.ABYSS_GOLD });
    } else {
      this.sfx.play("heavyCleave");
      this.punchZoom(1.045, 0.2);
      this.fx.spawn("melee/heavy-cleave", { x: p.x, y: p.y, flip, palette: PALETTES.ABYSS_GOLD });
      this.fx.spawn("impacts/ground-slam", { x: p.x + p.facing * 26, y: p.y, palette: PALETTES.CRIMSON_BLADE });
      this.addDecal("crack", p.x + p.facing * 24, p.y, 34);
    }
  }

  startHeavyCleave() {
    const p = this.player;
    p.attackAngle = p.aimAngle;
    p.facing = Math.cos(p.attackAngle) >= 0 ? 1 : -1;
    p.fsm = "heavy";
    p.fsmTimer = 0;
    p.fsmDur = 0.34;
    p.hitPhase = 0;
    p.isCharging = false;
    p.chargeTime = 0;
    this.sfx.play("heavyCleave");
    this.punchZoom(1.055, 0.24);
    this.fx.spawn("melee/heavy-cleave", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
    this.addDecal("crack", p.x + p.facing * 28, p.y, 40);
  }

  resolveMeleeSwing(comboStep, isHeavy, isDashStrike) {
    const p = this.player;
    const angle = p.attackAngle;
    const range = isHeavy ? 96 : isDashStrike ? 92 : comboStep === 3 ? 88 : 74;
    const arc = isHeavy ? Math.PI * 1.2 : comboStep === 3 ? Math.PI * 2 : Math.PI * 0.95;
    const dmgMult = isDashStrike ? 1.65 : isHeavy ? 2.25 : comboStep === 3 ? 1.45 : comboStep === 2 ? 0.85 : 1.05;

    this.bus.emit("onAttack", { combo: comboStep, x: p.x, y: p.y, angle, heavy: isHeavy });

    let hitAny = false;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = (e.y - p.y) * 1.15;
      if (Math.hypot(dx, dy) > range + e.radius) continue;

      if (arc < Math.PI * 1.9) {
        const ea = Math.atan2(e.y - p.y, e.x - p.x);
        let diff = Math.abs(ea - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > arc / 2) continue;
      }

      if (e.shieldFront && !isHeavy && !isDashStrike && comboStep < 3) {
        if (Math.sign(p.x - e.x) === e.facing) {
          this.fx.spawn("impacts/shield-block", { x: e.x, y: e.y, flip: e.facing < 0, palette: PALETTES.ABYSS_GOLD });
          this.sfx.play("parry");
          this.spawnText(e.x, e.y - 32, "格挡", "#9ee3ff", 0.95);
          this.damageEnemy(e, p.stats.atk * 0.35, { knock: 20, noCrit: true });
          hitAny = true;
          continue;
        }
      }

      this.damageEnemy(e, p.stats.atk * dmgMult, {
        knock: isHeavy ? 96 : comboStep === 3 ? 72 : 44,
        heavy: isHeavy,
        critBonus: isHeavy ? 0.3 : 0,
      });
      hitAny = true;
    }

    if (hitAny) {
      if (isHeavy) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
        this.addShake(4.8, 0.2);
      } else if (comboStep === 3 || isDashStrike) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.038);
        this.addShake(2.8, 0.14);
      } else {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
      }
    }
  }

  // ---------- Damage, Kills & Synergies ----------
  damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.dead) return;
    const p = this.player;
    const isCrit =
      !opts.noCrit &&
      (p.guaranteedCrit || Math.random() < p.stats.critChance + (opts.critBonus ?? 0));
    if (p.guaranteedCrit && isCrit) p.guaranteedCrit = false;

    let dmg = rawDmg * (isCrit ? p.stats.critMult : 1.0);
    if (e.chillTimer > 0 && p.stats.chillBonusDmg > 0) dmg *= 1 + p.stats.chillBonusDmg;
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    e.hitFlash = 0.09;
    if (opts.burn) e.burnTimer = Math.max(e.burnTimer, 3.5);
    if (opts.chill) e.chillTimer = Math.max(e.chillTimer, opts.chill);
    if (opts.root) e.rootTimer = Math.max(e.rootTimer, opts.root);

    if (opts.knock) {
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      const resist = e.isBoss ? 0.16 : 1.0;
      e.vx += Math.cos(a) * opts.knock * resist;
      e.vy += Math.sin(a) * opts.knock * resist * 0.78;
    }

    this.comboCount++;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboTimer = 2.8;
    this.addRage(isCrit ? 4.5 : 2.2);

    if (isCrit) {
      this.critCount++;
      this.sfx.play("crit");
      this.punchZoom(1.03, 0.12);
      this.fx.spawn("impacts/crit-hit", { x: e.x, y: e.y - 12, palette: PALETTES.ABYSS_GOLD });
      this.spawnText(e.x, e.y - (e.isBoss ? 54 : 34), `${dmg}!`, "#ffd95c", 1.32);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
      this.bus.emit("onCrit", { enemy: e, x: e.x, y: e.y, now: this.worldTime });

      if (this.hasSynergy("thunder_fire")) {
        this.fx.spawn("holy/smite", { x: e.x, y: e.y, palette: PALETTES.ABYSS_GOLD });
        e.hp -= Math.round(p.stats.atk * 0.9);
      }
    } else {
      this.sfx.play("hit");
      this.fx.spawn("impacts/hit-spark", {
        x: e.x,
        y: e.y - 12,
        flip: p.x > e.x,
        palette: PALETTES.CRIMSON_BLADE,
      });
      this.spawnText(
        e.x,
        e.y - (e.isBoss ? 48 : 30),
        `${dmg}`,
        e.chillTimer > 0 ? "#9ee3ff" : "#fff4e0",
        1.0
      );
    }

    if (this.hasSynergy("melt_blast") && e.burnTimer > 0 && e.chillTimer > 0 && !e._meltCd) {
      e._meltCd = 1.1;
      this.fx.spawn("explosions/plasma-explosion", { x: e.x, y: e.y });
      this.sfx.play("explosion");
      this.spawnText(e.x, e.y - 42, "融爆!", "#7ef7de", 1.2);
      this.applyAoeDamage(e.x, e.y, 74, p.stats.atk * 1.4, { noCrit: true, knock: 48 });
    }

    this.bus.emit("onHit", { enemy: e, x: e.x, y: e.y, dmg, isCrit, now: this.worldTime });

    if (e.hp <= 0 && !e.dead) this.killEnemy(e);
  }

  applyAoeDamage(x, y, radius, dmg, opts = {}) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      if (dist(x, y, e.x, e.y) <= radius + e.radius) this.damageEnemy(e, dmg, opts);
    }
  }

  killEnemy(e) {
    e.dead = true;
    this.waveKills++;
    this.totalRunKills++;
    this.addRage(e.isBoss ? 40 : 4);

    if (e.isBoss) {
      this.hitstopTimer = 0.14;
      this.flashTimer = 0.16;
      this.punchZoom(1.09, 0.45);
      this.addShake(8, 0.55);
      this.fx.spawn("impacts/impact-frame", { x: e.x, y: e.y });
      this.fx.spawn("explosions/big-explosion", { x: e.x, y: e.y, palette: PALETTES.ABYSS_GOLD });
      this.sfx.play("explosion");
    } else if (e.suicide) {
      this.fx.spawn("explosions/small-explosion", { x: e.x, y: e.y });
      this.sfx.play("explosion");
    } else {
      this.fx.spawn("spawn/poof", { x: e.x, y: e.y, palette: PALETTES.SOUL_JADE });
    }

    this.drops.push({ kind: "xp", x: e.x, y: e.y, value: e.xp, bob: Math.random() * 6 });
    this.runGold += e.gold ?? 6;
    const jadeDrop = Math.max(1, Math.round(e.jade * this.player.stats.jadeMult));
    if (e.isBoss || Math.random() < 0.55) {
      this.drops.push({
        kind: "jade",
        x: e.x + (Math.random() - 0.5) * 14,
        y: e.y + (Math.random() - 0.5) * 10,
        value: jadeDrop,
        bob: Math.random() * 6,
      });
    }
    if (e.isBoss || Math.random() < 0.1) {
      this.drops.push({
        kind: "heal",
        x: e.x + (Math.random() - 0.5) * 12,
        y: e.y + (Math.random() - 0.5) * 10,
        value: e.isBoss ? 55 : 26,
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
      this.lightningArcs.push({ x1: prevX, y1: prevY, x2: cur.x, y2: cur.y - 12, life: 0.22 });
      this.damageEnemy(cur, dmg, { knock: 12, noCrit: true });
      prevX = cur.x;
      prevY = cur.y - 12;
      let next = null;
      let bestD = 135;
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
    this.addRage(8);
    this.sfx.play("playerHit");
    this.addShake(4.2, 0.2);
    this.spawnText(p.x, p.y - 40, `-${dmg}`, "#ff5e6c", 1.18);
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
    this.meta.gold += this.runGold;
    this.meta.totalKills += this.totalRunKills;
    if (this.totalRunKills > this.meta.bestKills) this.meta.bestKills = this.totalRunKills;
    saveMeta(this.meta);
  }

  getRunSummary() {
    return {
      stageId: this.currentStage.id,
      stageName: this.currentStage.name,
      difficulty: this.difficulty,
      wave: this.waveIdx + 1,
      kills: this.totalRunKills,
      maxCombo: this.maxCombo,
      crits: this.critCount,
      jadeEarned: this.runJade,
      goldEarned: this.runGold,
      level: this.player.level,
      blessings: Object.entries(this.ownedBlessings).map(([id, lv]) => ({
        def: BLESSING_MAP[id],
        lv,
      })),
      synergies: this.activeSynergies,
    };
  }

  // ---------- Enemy & 6-Boss AI ----------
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

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.5) {
          e.burnTick = 0;
          const bDmg = Math.max(4, Math.round((p.stats.burnDps || 10) * 0.5));
          e.hp -= bDmg;
          this.spawnText(e.x, e.y - 26, `${bDmg}`, "#ff8d33", 0.85);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.002, dt);
      e.vy *= Math.pow(0.002, dt);

      // Soft separation
      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        if (o.dead) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const minD = e.radius + o.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 2.4 * dt;
          e.x += (dx / d) * push;
          e.y += (dy / d) * push;
          o.x -= (dx / d) * push;
          o.y -= (dy / d) * push;
        }
      }

      const dToP = dist(e.x, e.y, p.x, p.y);
      const speedMod = (e.chillTimer > 0 ? 0.52 : 1.0) * (e.rootTimer > 0 ? 0.05 : 1.0);

      if (e.isBoss && e.hp <= e.maxHp * 0.5 && e.bossPhase === 1) {
        e.bossPhase = 2;
        this.sfx.play("bossRoar");
        this.punchZoom(1.06, 0.28);
        this.addShake(5.5, 0.32);
        this.fx.spawn("arcane/mana-burst", { x: e.x, y: e.y, palette: PALETTES.DEMON_VOID });
        this.spawnText(e.x, e.y - 60, "狂暴!", "#ff5e6c", 1.38);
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
        if (dToP <= e.range + 14 && e.stateTimer <= 0 && canAttack) {
          e.state = "windup";
          e.stateTimer = e.windup * (e.bossPhase === 2 ? 0.8 : 1.0);
          e.targetX = p.x;
          e.targetY = p.y;
          if (!e.isBoss) activeAttackers++;

          if (e.isBoss) {
            e.bossAttackCycle = (e.bossAttackCycle + 1) % 3;
            const r = e.type === "zhangjiao" || e.type === "zhouyu" ? 58 : e.bossAttackCycle === 1 ? 82 : 66;
            this.telegraphs.push({
              x: e.type === "zhangjiao" || e.type === "zhouyu" ? p.x : e.x,
              y: e.type === "zhangjiao" || e.type === "zhouyu" ? p.y : e.y,
              rx: r,
              ry: r * 0.65,
              life: e.stateTimer,
              maxLife: e.stateTimer,
            });
          } else if (e.suicide) {
            this.telegraphs.push({ x: e.x, y: e.y, rx: 56, ry: 38, life: e.stateTimer, maxLife: e.stateTimer });
          } else if (!e.ranged && !e.caster) {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            this.telegraphs.push({
              x: e.x + Math.cos(ang) * 18,
              y: e.y + Math.sin(ang) * 12,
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
        if (e.stateTimer <= 0) e.state = "chase";
      }

      e.x = clamp(e.x, ARENA_WALL + e.radius, ARENA_W - ARENA_WALL - e.radius);
      e.y = clamp(e.y, ARENA_WALL + e.radius, ARENA_H - ARENA_WALL - e.radius);
    }
  }

  executeEnemyAttack(e) {
    const p = this.player;
    if (e.dead) return;

    if (e.isBoss) {
      if (e.type === "huaxiong" || e.type === "yanliang") {
        if (e.bossAttackCycle === 1) {
          this.fx.spawn("impacts/ground-slam", { x: e.x, y: e.y, palette: e.type === "yanliang" ? PALETTES.FROST_STEEL : PALETTES.CRIMSON_BLADE });
          this.sfx.play("explosion");
          this.addShake(5.5, 0.25);
          if (dist(e.x, e.y, p.x, p.y) < 88) this.damagePlayer(e.dmg * 1.15);
        } else {
          this.fx.spawn(e.type === "yanliang" ? "melee/heavy-cleave" : "melee/hammer-smash", {
            x: e.x,
            y: e.y,
            flip: p.x < e.x,
            palette: e.type === "yanliang" ? PALETTES.FROST_STEEL : PALETTES.ABYSS_GOLD,
          });
          this.sfx.play("heavyCleave");
          if (dist(e.x, e.y, p.x, p.y) < 78) this.damagePlayer(e.dmg);
        }
      } else if (e.type === "xurong") {
        if (e.bossAttackCycle === 1) {
          this.fx.spawn("fire/fire-ring", { x: e.x, y: e.y, palette: PALETTES.CRIMSON_BLADE, reach: 92 });
          this.sfx.play("fire");
          if (dist(e.x, e.y, p.x, p.y) < 92) this.damagePlayer(e.dmg * 1.1);
        } else {
          this.fx.spawn("fire/flame-pillar", { x: e.targetX, y: e.targetY, palette: PALETTES.CRIMSON_BLADE });
          this.sfx.play("explosion");
          if (dist(e.targetX, e.targetY, p.x, p.y) < 58) this.damagePlayer(e.dmg);
        }
      } else if (e.type === "zhangjiao") {
        this.fx.spawn("lightning/lightning-strike", { x: e.targetX, y: e.targetY, palette: PALETTES.THUNDER_GOLD });
        this.sfx.play("lightning");
        if (dist(e.targetX, e.targetY, p.x, p.y) < 58) this.damagePlayer(e.dmg);
        if (e.bossAttackCycle === 2) {
          this.fx.spawn("arcane/star-fall", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
          if (this.enemies.length < 22) this.spawnEnemy("footman", 1.1);
        }
      } else if (e.type === "zhouyu") {
        if (e.bossAttackCycle === 1) {
          this.fx.spawn("fire/fire-tornado", { x: e.targetX, y: e.targetY, palette: PALETTES.CRIMSON_BLADE, maxLife: 2.0 });
          this.sfx.play("fire");
          if (dist(e.targetX, e.targetY, p.x, p.y) < 62) this.damagePlayer(e.dmg);
        } else {
          this.fx.spawn("fire/meteor", { x: e.targetX, y: e.targetY, palette: PALETTES.CRIMSON_BLADE });
          this.delayedTasks.push({
            t: 0.34,
            fn: () => {
              this.sfx.play("explosion");
              if (dist(e.targetX, e.targetY, this.player.x, this.player.y) < 72) this.damagePlayer(e.dmg * 1.15);
            },
          });
        }
      } else if (e.type === "lubu") {
        if (e.bossAttackCycle === 0) {
          this.fx.spawn("melee/heavy-cleave", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.DEMON_VOID });
          this.sfx.play("heavyCleave");
          if (dist(e.x, e.y, p.x, p.y) < 82) this.damagePlayer(e.dmg);
        } else if (e.bossAttackCycle === 1) {
          this.fx.spawn("melee/spin-slash", { x: e.x, y: e.y, palette: PALETTES.DEMON_VOID });
          this.sfx.play("slash3");
          if (dist(e.x, e.y, p.x, p.y) < 94) this.damagePlayer(e.dmg * 1.1);
        } else {
          this.fx.spawn("fire/meteor", { x: e.targetX, y: e.targetY, palette: PALETTES.DEMON_VOID });
          this.delayedTasks.push({
            t: 0.34,
            fn: () => {
              this.sfx.play("explosion");
              this.addShake(5.5, 0.25);
              if (dist(e.targetX, e.targetY, this.player.x, this.player.y) < 76) this.damagePlayer(e.dmg * 1.25);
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
        y: e.y - 12,
        vx: Math.cos(a) * 165,
        vy: Math.sin(a) * 165,
        dmg: e.dmg,
        radius: 6,
        life: 2.2,
        color: "#ffd98c",
        kind: "arrow",
      });
      return;
    }

    if (e.caster) {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      for (const spread of [-0.18, 0.18]) {
        this.enemyProjectiles.push({
          x: e.x,
          y: e.y - 14,
          vx: Math.cos(a + spread) * 112,
          vy: Math.sin(a + spread) * 112,
          dmg: e.dmg,
          radius: 7,
          life: 2.5,
          color: "#7ef7de",
          kind: "orb",
        });
      }
      return;
    }

    if (e.type === "ghoul") {
      this.fx.spawn("melee/claw-swipe", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.CRIMSON_BLADE });
    } else if (e.type === "reaper") {
      this.fx.spawn("melee/scythe-reap", { x: e.x, y: e.y, flip: p.x < e.x, palette: PALETTES.SOUL_JADE });
    }
    if (dist(e.x, e.y, p.x, p.y) <= e.range + p.radius + 8) this.damagePlayer(e.dmg);
  }

  // ---------- Hazards, Projectiles, Orbits, Drops ----------
  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.age += dt;
      h.tick += dt;
      h.x = clamp(h.x + h.vx * dt, ARENA_WALL + 16, ARENA_W - ARENA_WALL - 16);
      h.y = clamp(h.y + h.vy * dt, ARENA_WALL + 16, ARENA_H - ARENA_WALL - 16);
      if (h.age >= h.life) {
        h._dead = true;
        this.hazards.splice(i, 1);
        continue;
      }
      if (h.pull) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = dist(h.x, h.y, e.x, e.y);
          if (d > 6 && d < h.radius * 1.4) {
            const strength = (e.isBoss ? h.pull * 0.2 : h.pull) * dt;
            e.x += ((h.x - e.x) / d) * strength;
            e.y += ((h.y - e.y) / d) * strength;
          }
        }
      }
      if (h.tick >= 0.34) {
        h.tick = 0;
        this.applyAoeDamage(h.x, h.y, h.radius, h.dmg, {
          burn: h.burn,
          chill: h.chill,
          noCrit: true,
        });
      }
    }
  }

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
          this.damageEnemy(e, pr.dmg, { burn: pr.burn, chill: pr.chill, knock: 26 });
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
      if (dist(pr.x, pr.y, p.x, p.y - 12) <= pr.radius + p.radius) {
        this.damagePlayer(pr.dmg);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  updateOrbits(dt) {
    const lv = this.player.stats.orbitLevel;
    if (lv <= 0) return;
    this.orbitAngle += dt * (2.8 + lv * 0.35);
    const count = Math.min(4, 1 + lv);
    for (let k = 0; k < count; k++) {
      const a = this.orbitAngle + (k * Math.PI * 2) / count;
      const sx = this.player.x + Math.cos(a) * 44;
      const sy = this.player.y + Math.sin(a) * 32 - 12;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const last = this.orbitHitTimers.get(e.id) ?? -10;
        if (this.worldTime - last < 0.5) continue;
        if (dist(sx, sy, e.x, e.y - 12) < 18 + e.radius) {
          this.orbitHitTimers.set(e.id, this.worldTime);
          this.damageEnemy(e, 16 + lv * 10, { knock: 20, noCrit: true });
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
      const dp = dist(d.x, d.y, p.x, p.y);
      if (dp < range) {
        const pull = 250 * dt;
        d.x += ((p.x - d.x) / Math.max(1, dp)) * pull;
        d.y += ((p.y - d.y) / Math.max(1, dp)) * pull;
      }
      if (dp < 16) {
        if (d.kind === "xp") {
          p.xp += d.value;
          this.sfx.play("xp");
          if (p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.level++;
            p.xpNext = Math.round(p.xpNext * 1.25 + 18);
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
            this.fx.spawn("pickups/collect-burst", { x: p.x, y: p.y - 12, palette: PALETTES.SOUL_JADE });
          }
        } else if (d.kind === "heal") {
          const healed = Math.min(p.maxHp - p.hp, d.value);
          p.hp += healed;
          this.spawnText(p.x, p.y - 36, `+${healed || d.value}`, "#7ef7de", 1.05);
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
      t.vy += 105 * dt;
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

  findRandomEnemy(x, y, maxR) {
    const list = this.enemies.filter((e) => !e.dead && dist(x, y, e.x, e.y) <= maxR);
    if (list.length === 0) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  // ---------- Render Pipeline ----------
  render() {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const themeKey = this.state === "lobby" ? this.previewThemeKey : this.currentStage.theme;

    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;
    const camLeft = Math.floor(this.camX + shakeX);
    const camTop = Math.floor(this.camY + shakeY);

    ctx.save();
    if (this.camZoom > 1.002) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-W / 2, -H / 2);
    }

    // 1. Arena background & decals
    this.arena.drawBackground(ctx, camLeft, camTop, W, H, themeKey, this.worldTime);

    // 2. Enemy telegraphs
    for (const tg of this.telegraphs) {
      const progress = 1 - tg.life / tg.maxLife;
      const sx = tg.x - camLeft;
      const sy = tg.y - camTop;
      ctx.strokeStyle = `rgba(255, 76, 60, ${(0.55 + progress * 0.4).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(sx, sy, tg.rx, tg.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(240, 48, 42, ${(0.14 + progress * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, tg.rx * progress, tg.ry * progress, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Back pixelfx layer (TRUE additive glow!)
    this.fx.renderLayers(camLeft, camTop);
    this.fx.compositeBack(ctx, 0.9);

    // 4. Drops
    for (const d of this.drops) {
      const sx = Math.round(d.x - camLeft);
      const sy = Math.round(d.y - camTop + Math.sin(d.bob) * 2.2);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(sx, d.y - camTop + 2, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (d.kind === "xp") {
        ctx.fillStyle = "#48b6f7";
        ctx.fillRect(sx - 2, sy - 5, 5, 5);
        ctx.fillStyle = "#e3f7ff";
        ctx.fillRect(sx - 1, sy - 4, 2, 2);
      } else if (d.kind === "jade") {
        ctx.fillStyle = "#159c84";
        ctx.fillRect(sx - 3, sy - 6, 6, 7);
        ctx.fillStyle = "#7ef7de";
        ctx.fillRect(sx - 1, sy - 5, 3, 4);
      } else {
        ctx.fillStyle = "#e63b2e";
        ctx.fillRect(sx - 3, sy - 6, 6, 6);
        ctx.fillStyle = "#ffe08a";
        ctx.fillRect(sx - 1, sy - 4, 2, 2);
      }
    }

    // 5. Dash ghost afterimages
    const dashSpr = this.atlas.hero.dash[0];
    for (const img of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (img.life / img.maxLife) * 0.5;
      ctx.translate(Math.round(img.x - camLeft), Math.round(img.y - camTop));
      ctx.scale(img.facing, 1);
      ctx.drawImage(dashSpr.flash, -Math.floor(dashSpr.w / 2), -dashSpr.h + 5);
      ctx.restore();
    }

    // 6. Y-sorted entities
    const drawList = [{ y: this.player.y, isPlayer: true }];
    for (const e of this.enemies) drawList.push({ y: e.y, e });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      if (item.isPlayer) this.drawPlayer(ctx, camLeft, camTop);
      else this.drawEnemy(ctx, item.e, camLeft, camTop);
    }

    // 7. Orbiting necro skulls
    if (this.player.stats.orbitLevel > 0) {
      const count = Math.min(4, 1 + this.player.stats.orbitLevel);
      for (let k = 0; k < count; k++) {
        const a = this.orbitAngle + (k * Math.PI * 2) / count;
        const ox = Math.round(this.player.x + Math.cos(a) * 44 - camLeft);
        const oy = Math.round(this.player.y + Math.sin(a) * 32 - 12 - camTop);
        ctx.fillStyle = "#159c84";
        ctx.fillRect(ox - 4, oy - 4, 8, 7);
        ctx.fillStyle = "#dcfff6";
        ctx.fillRect(ox - 3, oy - 3, 6, 5);
        ctx.fillStyle = "#120c10";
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
      ctx.strokeStyle = "#fff8b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x1 - camLeft, arc.y1 - camTop);
      const midX = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 14 - camLeft;
      const midY = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 12 - camTop;
      ctx.lineTo(midX, midY);
      ctx.lineTo(arc.x2 - camLeft, arc.y2 - camTop);
      ctx.stroke();
    }

    // 10. Front pixelfx layer (TRUE additive glow!)
    this.fx.compositeFront(ctx, 1.0);

    // 11. Floating theme embers / motes
    this.arena.drawAmbientMotes(ctx, camLeft, camTop, W, H, themeKey);

    // 12. Floating damage numbers
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of this.texts) {
      const alpha = Math.max(0, 1 - t.age / t.life);
      const pop = t.age < 0.08 ? 1.32 : 1.0;
      const fontSize = Math.round(12 * t.scale * pop);
      ctx.font = `900 ${fontSize}px monospace`;
      const sx = Math.round(t.x - camLeft);
      const sy = Math.round(t.y - camTop);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = "#120c10";
      ctx.strokeText(t.text, sx, sy);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 13. Theme ambient tint + low HP crimson pulse vignette
    const hpRatio = this.player.hp / this.player.maxHp;
    this.arena.drawVignette(ctx, W, H, themeKey, hpRatio < 0.3 ? (0.3 - hpRatio) / 0.3 : 0);

    // 14. Full-screen dramatic impact flash (covers top/bottom edges of portrait phone!)
    if (this.flashTimer > 0) {
      ctx.fillStyle = this.flashTimer > 0.08 ? "rgba(255,250,235,0.45)" : "rgba(20,10,14,0.35)";
      ctx.fillRect(0, 0, W, H);
    }

    // 15. Subtle carved-bronze floating virtual thumbstick overlay
    if (this.state === "playing" && this.joyOrigin && this.joyKnob) {
      ctx.strokeStyle = "rgba(240, 194, 101, 0.55)";
      ctx.fillStyle = "rgba(20, 14, 18, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.joyOrigin.x, this.joyOrigin.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(240, 194, 101, 0.78)";
      ctx.beginPath();
      ctx.arc(this.joyKnob.x, this.joyKnob.y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlayer(ctx, camLeft, camTop) {
    const p = this.player;
    const sx = Math.round(p.x - camLeft);
    const sy = Math.round(p.y - camTop);

    // Contact shadow
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Charge Cleave golden ring
    if (p.isCharging) {
      const pct = Math.min(1, p.chargeTime / 0.28);
      ctx.strokeStyle = pct >= 1 ? "#fff06e" : "#f0c265";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, 16 + pct * 9, 9 + pct * 5, 0, 0, Math.PI * 2 * pct);
      ctx.stroke();
    }

    // 5-node dynamic fluttering crimson cape behind hero!
    if (this.capeNodes.length >= 2) {
      ctx.beginPath();
      for (let i = 0; i < this.capeNodes.length; i++) {
        const nx = this.capeNodes[i].x - camLeft;
        const ny = this.capeNodes[i].y - camTop - (4 - i) * 0.4;
        if (i === 0) ctx.moveTo(nx, ny);
        else ctx.lineTo(nx, ny);
      }
      for (let i = this.capeNodes.length - 1; i >= 0; i--) {
        const nx = this.capeNodes[i].x - camLeft;
        const ny = this.capeNodes[i].y - camTop + 5 + i * 1.4;
        ctx.lineTo(nx, ny);
      }
      ctx.closePath();
      ctx.fillStyle = "#b82422";
      ctx.fill();
      ctx.strokeStyle = "#f0c265";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    let spr;
    if (p.fsm === "dash") spr = this.atlas.hero.dash[0];
    else if (p.fsm === "heavy") spr = this.atlas.hero.slam[0];
    else if (p.fsm === "attack" || p.fsm === "dashStrike" || p.fsm === "skill") {
      if (p.comboStep === 3) spr = this.atlas.hero.spin[0];
      else if (p.comboStep === 4) spr = this.atlas.hero.slam[0];
      else spr = p.fsmTimer < 0.04 ? this.atlas.hero.windup[0] : this.atlas.hero.slash[p.comboStep === 2 ? 1 : 0];
    } else if (p.fsm === "move") {
      spr = this.atlas.hero.run[Math.floor(p.animTime * 12) % 4];
    } else {
      spr = this.atlas.hero.idle[Math.floor(p.animTime * 2.8) % 2];
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(p.facing, 1);
    ctx.drawImage(p.hitFlash > 0 ? spr.flash : spr.normal, -Math.floor(spr.w / 2), -spr.h + 5);
    ctx.restore();
  }

  drawEnemy(ctx, e, camLeft, camTop) {
    const sx = Math.round(e.x - camLeft);
    const sy = Math.round(e.y - camTop);
    const sprSet = this.atlas.enemies[e.type];
    const spr = sprSet[Math.floor(e.animTime * (e.isBoss ? 3.5 : 5)) % 2];

    ctx.fillStyle = "rgba(0,0,0,0.44)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, e.isBoss ? 22 : 10, e.isBoss ? 8 : 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.chillTimer > 0) {
      ctx.strokeStyle = "rgba(158,227,255,0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, e.radius + 3, (e.radius + 3) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(e.facing, 1);
    ctx.drawImage(e.hitFlash > 0 ? spr.flash : spr.normal, -Math.floor(spr.w / 2), -spr.h + 4);
    ctx.restore();

    if (e.burnTimer > 0) {
      ctx.fillStyle = Math.sin(this.worldTime * 20 + e.id) > 0 ? "#ff8d33" : "#fff06e";
      ctx.fillRect(sx - 2, sy - (e.isBoss ? 38 : 20), 4, 5);
    }

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 20;
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = "#120c10";
      ctx.fillRect(sx - bw / 2 - 1, sy - spr.h, bw + 2, 4);
      ctx.fillStyle = "#eb4f42";
      ctx.fillRect(sx - bw / 2, sy - spr.h + 1, Math.round(bw * pct), 2);
    }
  }

  emitHud() {
    const p = this.player;
    const waveDef = this.currentStage.waves[this.waveIdx] ?? this.currentStage.waves[this.currentStage.waves.length - 1];
    this.cb.onHudUpdate?.({
      hp: p.hp,
      hpTrail: p.hpTrail,
      maxHp: p.maxHp,
      xp: p.xp,
      xpNext: p.xpNext,
      level: p.level,
      rage: p.rage,
      stageName: this.isEndless ? `无尽 · 第${this.endlessLoop + 1}劫` : this.currentStage.name,
      wave: this.waveIdx + 1,
      waveTotal: this.currentStage.waves.length,
      totalKills: this.totalRunKills,
      jade: this.meta.jade + this.runJade,
      combo: this.comboCount,
      dashCharges: p.dashCharges,
      skillIds: [...p.skillIds],
      skillCd: [...p.skillCd],
      skillMaxCd: [...p.skillMaxCd],
      chargePct: p.isCharging ? Math.min(1, p.chargeTime / 0.28) : 0,
      boss:
        this.bossRef && !this.bossRef.dead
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
      autoAttack: this.autoAttack,
      muted: this.sfx.muted,
    });
  }
}
