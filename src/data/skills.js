// 6 equipable choreographed Active Skills + Musou Ultimate (无双·霸王灭世) powered by patch-gg/pixelfx.
import { PALETTES } from "../vfx/catalog.js";

export const SKILL_LIST = [
  {
    id: "inferno_vortex",
    name: "焚天火龙卷",
    shortName: "火龙卷",
    tag: "炎狱",
    cd: 5.5,
    color: "#f2561d",
    desc: "烈焰火环与旋风斩爆开后，释放向前推进的焚天火龙卷持续灼烧拉扯敌军。",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2c2.5 3 5 5.5 5 9a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1.5 3 3 3-1-2.5-.5-5 0-7z" fill="currentColor" fill-opacity="0.28"/><path d="M6 19h12M8 22h8"/></svg>`,
    cast(engine, p) {
      const ang = p.aimAngle;
      engine.sfx.play("fire");
      engine.punchZoom(1.045, 0.2);
      engine.addShake(4.2, 0.22);
      engine.fx.spawn("fire/fire-ring", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE, reach: 94 });
      engine.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
      engine.applyAoeDamage(p.x, p.y, 94, p.stats.atk * 1.9, { burn: true, knock: 64, breakShield: true });
      engine.addDecal("scorch", p.x, p.y, 44);
      // Spawn roaming fire tornado hazard!
      engine.spawnHazard({
        kind: "tornado",
        fxId: "fire/fire-tornado",
        palette: PALETTES.CRIMSON_BLADE,
        x: p.x + Math.cos(ang) * 24,
        y: p.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 58,
        vy: Math.sin(ang) * 44,
        radius: 52,
        pull: 48,
        dmg: p.stats.atk * 0.65,
        burn: true,
        life: 2.7,
      });
      engine.delayedTasks.push({
        t: 0.28,
        fn: () => {
          const ex = p.x + Math.cos(ang) * 58;
          const ey = p.y + Math.sin(ang) * 44;
          engine.fx.spawn("explosions/small-explosion", { x: ex, y: ey, palette: PALETTES.CRIMSON_BLADE });
          engine.applyAoeDamage(ex, ey, 68, p.stats.atk * 1.6, { burn: true, knock: 72, breakShield: true });
          engine.sfx.play("explosion");
        },
      });
    },
  },
  {
    id: "storm_frost",
    name: "极冰九霄雷",
    shortName: "雷霜爆",
    tag: "冰雷",
    cd: 7.0,
    color: "#48b6f7",
    desc: "冰封新星与暴风冰涡席卷四周，同时引落 4 道九霄雷霆精准劈击敌人并触发连锁闪电。",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h6l-1 8 10-12h-6l0-8z" fill="currentColor" fill-opacity="0.28"/></svg>`,
    cast(engine, p) {
      engine.sfx.play("lightning");
      engine.punchZoom(1.05, 0.24);
      engine.addShake(4.8, 0.25);
      engine.fx.spawn("ice/frost-nova", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
      engine.fx.spawn("lightning/thunderclap", { x: p.x, y: p.y, palette: PALETTES.THUNDER_GOLD });
      engine.addDecal("frost", p.x, p.y, 50);
      engine.applyAoeDamage(p.x, p.y, 114, p.stats.atk * 2.1, { chill: 3.8, root: 0.8, knock: 60, breakShield: true });
      engine.spawnHazard({
        kind: "blizzard",
        fxId: "ice/blizzard-vortex",
        palette: PALETTES.FROST_STEEL,
        x: p.x,
        y: p.y,
        vx: Math.cos(p.aimAngle) * 34,
        vy: Math.sin(p.aimAngle) * 26,
        radius: 64,
        pull: 24,
        dmg: p.stats.atk * 0.5,
        chill: 2.5,
        life: 2.5,
      });
      // 4 staggered sky bolts targeting live enemies
      for (let i = 0; i < 4; i++) {
        engine.delayedTasks.push({
          t: 0.1 + i * 0.12,
          fn: () => {
            const target = engine.findRandomEnemy(p.x, p.y, 165);
            const tx = target ? target.x : p.x + Math.cos(i * 1.57) * 62;
            const ty = target ? target.y : p.y + Math.sin(i * 1.57) * 48;
            engine.fx.spawn("lightning/lightning-strike", { x: tx, y: ty, palette: PALETTES.THUNDER_GOLD });
            engine.applyAoeDamage(tx, ty, 54, p.stats.atk * 1.45, { chill: 2.2, knock: 34 });
            engine.sfx.play("lightning");
            if (target && !target.dead) {
              engine.triggerChainLightning(target, 3, p.stats.atk * 0.7, p.x, p.y);
            }
          },
        });
      }
    },
  },
  {
    id: "abyss_reaper",
    name: "幽冥斩魂破",
    shortName: "斩魂破",
    tag: "幽冥",
    cd: 6.5,
    color: "#2be0bd",
    desc: "前闪挥出幽镰收割并开启黑洞聚怪，随后涌出冥爪拘魂与嗜血冥爆收割残血。",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 18C7 9 13 4 21 5c-4 2-6 5-7 8"/><path d="M5 20L19 6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`,
    cast(engine, p) {
      const ang = p.aimAngle;
      const destX = Math.max(66, Math.min(840 - 66, p.x + Math.cos(ang) * 68));
      const destY = Math.max(66, Math.min(840 - 66, p.y + Math.sin(ang) * 54));
      engine.fx.spawn("shadow/shadow-flames", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE, maxLife: 0.7 });
      engine.fx.spawn("melee/scythe-reap", { x: destX, y: destY, flip: Math.cos(ang) < 0, palette: PALETTES.DEMON_VOID });
      engine.sfx.play("slash3");
      engine.punchZoom(1.05, 0.22);
      engine.addShake(4.0, 0.2);

      engine.spawnHazard({
        kind: "blackhole",
        fxId: "shadow/black-hole",
        palette: PALETTES.DEMON_VOID,
        x: destX,
        y: destY,
        vx: 0,
        vy: 0,
        radius: 118,
        pull: 92,
        dmg: p.stats.atk * 0.65,
        life: 2.8,
      });
      engine.applyAoeDamage(destX, destY, 82, p.stats.atk * 1.9, { root: 0.9, knock: -40, breakShield: true });

      engine.delayedTasks.push({
        t: 0.35,
        fn: () => {
          engine.fx.spawn("shadow/grasping-hands", { x: destX, y: destY, palette: PALETTES.SOUL_JADE });
          engine.applyAoeDamage(destX, destY, 84, p.stats.atk * 1.1, { root: 1.4 });
        },
      });
      engine.delayedTasks.push({
        t: 0.85,
        fn: () => {
          engine.fx.spawn("shadow/dark-explosion", { x: destX, y: destY, palette: PALETTES.DEMON_VOID });
          engine.applyAoeDamage(destX, destY, 96, p.stats.atk * 2.4, { knock: 78, breakShield: true });
          engine.sfx.play("explosion");
          engine.addShake(5.5, 0.26);
        },
      });
    },
  },
  {
    id: "earth_breaker",
    name: "地裂崩山斩",
    shortName: "崩山斩",
    tag: "地脉",
    cd: 6.0,
    color: "#e09b24",
    desc: "重锤震地撕开裂谷，连续炸出 3 道岩刺冲击波，破盾击飞并造成高额震荡伤害。",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20l6-6 3 3 7-11-3-3-11 7 3 3-5 7z" fill="currentColor" fill-opacity="0.25"/><path d="M3 20h18"/></svg>`,
    cast(engine, p) {
      const ang = p.aimAngle;
      engine.sfx.play("heavyCleave");
      engine.punchZoom(1.055, 0.24);
      engine.addShake(6.0, 0.3);
      engine.fx.spawn("melee/hammer-smash", { x: p.x, y: p.y, flip: Math.cos(ang) < 0, palette: PALETTES.ABYSS_GOLD });
      engine.fx.spawn("impacts/ground-slam", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
      engine.fx.spawn("nature/quake", { x: p.x + Math.cos(ang) * 28, y: p.y + Math.sin(ang) * 20, flip: Math.cos(ang) < 0 });
      engine.addDecal("crack", p.x, p.y, 48);
      engine.applyAoeDamage(p.x, p.y, 102, p.stats.atk * 2.4, { root: 0.9, knock: 96, breakShield: true });

      for (let i = 1; i <= 3; i++) {
        engine.delayedTasks.push({
          t: i * 0.14,
          fn: () => {
            const tx = p.x + Math.cos(ang) * (36 * i);
            const ty = p.y + Math.sin(ang) * (28 * i);
            engine.fx.spawn("nature/earth-spike", { x: tx, y: ty, flip: Math.cos(ang) < 0 });
            engine.applyAoeDamage(tx, ty, 58, p.stats.atk * 1.35, { knock: 70, breakShield: true });
            engine.sfx.play("explosion");
          },
        });
      }
    },
  },
  {
    id: "holy_judgment",
    name: "九天圣裁",
    shortName: "圣裁",
    tag: "神罚",
    cd: 8.0,
    color: "#ffd95c",
    desc: "启封八卦圣阵，降下九天圣柱与三道天罚神雷，同时为夏侯惇恢复 18% 气血。",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 2v20M2 12h20" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>`,
    cast(engine, p) {
      engine.sfx.play("levelUp");
      engine.punchZoom(1.045, 0.25);
      engine.addShake(3.8, 0.24);
      engine.fx.spawn("arcane/magic-circle-cast", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
      engine.fx.spawn("holy/holy-pillar", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
      engine.fx.spawn("holy/heal-aoe", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
      const healAmt = Math.round(p.maxHp * 0.18);
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      engine.spawnText(p.x, p.y - 42, `+${healAmt}`, "#7ef7de", 1.15);
      engine.applyAoeDamage(p.x, p.y, 118, p.stats.atk * 2.2, { knock: 72, breakShield: true });

      for (let i = 0; i < 3; i++) {
        engine.delayedTasks.push({
          t: 0.16 + i * 0.18,
          fn: () => {
            const target = engine.findRandomEnemy(p.x, p.y, 180);
            const tx = target ? target.x : p.x + Math.cos(i * 2.1) * 58;
            const ty = target ? target.y : p.y + Math.sin(i * 2.1) * 44;
            engine.fx.spawn("holy/smite", { x: tx, y: ty, palette: PALETTES.ABYSS_GOLD });
            engine.applyAoeDamage(tx, ty, 56, p.stats.atk * 1.9, { knock: 50, breakShield: true });
            engine.sfx.play("crit");
          },
        });
      }
    },
  },
  {
    id: "blade_tempest",
    name: "万刃百裂",
    shortName: "万刃裂",
    tag: "斩击",
    cd: 5.0,
    color: "#ff667a",
    desc: "疾风乱舞、横扫千军与十字双斩三连爆发，最后轰出贯穿前方的赤血剑气光束！",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20L20 4M9 4l11 11M4 9l11 11"/></svg>`,
    cast(engine, p) {
      const ang = p.aimAngle;
      const flip = Math.cos(ang) < 0;
      engine.sfx.play("slash2");
      engine.punchZoom(1.04, 0.2);
      engine.fx.spawn("melee/dagger-flurry", { x: p.x + Math.cos(ang) * 14, y: p.y + Math.sin(ang) * 10, flip, palette: PALETTES.CRIMSON_BLADE });
      engine.applyAoeDamage(p.x + Math.cos(ang) * 38, p.y + Math.sin(ang) * 28, 62, p.stats.atk * 1.4, { knock: 20 });

      engine.delayedTasks.push({
        t: 0.14,
        fn: () => {
          engine.sfx.play("slash3");
          engine.fx.spawn("melee/spear-sweep", { x: p.x, y: p.y, flip, palette: PALETTES.ABYSS_GOLD });
          engine.fx.spawn("melee/double-slash", { x: p.x + Math.cos(ang) * 16, y: p.y + Math.sin(ang) * 12, flip, palette: PALETTES.CRIMSON_BLADE });
          engine.applyAoeDamage(p.x + Math.cos(ang) * 44, p.y + Math.sin(ang) * 32, 74, p.stats.atk * 1.75, { knock: 42, breakShield: true });
        },
      });
      engine.delayedTasks.push({
        t: 0.28,
        fn: () => {
          engine.sfx.play("heavyCleave");
          engine.fx.spawn("arcane/arcane-beam", {
            x: p.x + Math.cos(ang) * 16,
            y: p.y - 16 + Math.sin(ang) * 10,
            angle: ang,
            maxLife: 0.65,
            palette: PALETTES.CRIMSON_BLADE,
          });
          // Piercing line damage
          for (let s = 1; s <= 4; s++) {
            const lx = p.x + Math.cos(ang) * (s * 38);
            const ly = p.y + Math.sin(ang) * (s * 30);
            engine.applyAoeDamage(lx, ly, 36, p.stats.atk * 1.65, { knock: 56, breakShield: true });
          }
          engine.addShake(4.2, 0.22);
        },
      });
    },
  },
];

export const SKILL_MAP = Object.fromEntries(SKILL_LIST.map((s) => [s.id, s]));

/** Ultimate: 无双·霸王灭世 (Requires 100 Rage) */
export function castMusouUltimate(engine, p) {
  engine.sfx.play("bossRoar");
  engine.sfx.play("explosion");
  engine.slowMoTimer = 0.22;
  engine.flashTimer = 0.16;
  engine.punchZoom(1.095, 0.48);
  engine.addShake(8.0, 0.65);

  engine.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
  engine.fx.spawn("arcane/magic-circle-cast", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
  engine.fx.spawn("holy/holy-pillar", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
  engine.fx.spawn("nature/quake", { x: p.x, y: p.y });
  engine.addDecal("scorch", p.x, p.y, 76);

  engine.cb.onBanner?.("无双 · 霸王灭世", "独眼修罗 · 斩尽八荒");
  engine.applyAoeDamage(p.x, p.y, 178, p.stats.atk * 3.8, { burn: true, knock: 112, breakShield: true });

  // Staggered meteor shower + climactic big explosion
  const offsets = [
    [48, -28],
    [-54, -18],
    [36, 42],
    [-40, 48],
  ];
  offsets.forEach(([ox, oy], i) => {
    engine.delayedTasks.push({
      t: 0.15 + i * 0.16,
      fn: () => {
        const tx = p.x + ox;
        const ty = p.y + oy;
        engine.fx.spawn("fire/meteor", { x: tx, y: ty, palette: PALETTES.CRIMSON_BLADE });
        engine.delayedTasks.push({
          t: 0.26,
          fn: () => {
            engine.sfx.play("explosion");
            engine.addShake(6, 0.25);
            engine.addDecal("scorch", tx, ty, 38);
            engine.applyAoeDamage(tx, ty, 84, p.stats.atk * 2.1, { burn: true, knock: 80, breakShield: true });
          },
        });
      },
    });
  });

  engine.delayedTasks.push({
    t: 0.82,
    fn: () => {
      engine.fx.spawn("explosions/big-explosion", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
      engine.sfx.play("explosion");
      engine.punchZoom(1.07, 0.32);
      engine.addShake(8.5, 0.42);
      engine.applyAoeDamage(p.x, p.y, 190, p.stats.atk * 3.2, { burn: true, knock: 120, breakShield: true });
    },
  });
}
