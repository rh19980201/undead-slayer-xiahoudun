// V4.0 Playable Generals (4 Representative Archetypes — easily extensible to 18)
import { PALETTES } from "../vfx/catalog.js";

const ICON = {
  blade: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5l-9 11-2-2 11-9zM7 13l4 4-6 4 2-8z"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.5 1.2-4.8 3-6.5 0 2.5 1.8 3.5 3 3.5-1-3-.5-5.5 0-8z"/></svg>`,
  dash: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 3l8 9-8 9v-5H3v-8h10V3z"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6.2c0 5 3.4 9.5 8 10.8 4.6-1.3 8-5.8 8-10.8V5l-8-3z"/></svg>`,
  spear: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3l-5.5 8.5-2.5-2.5L21 3zm-9 7.5L13.5 12 4 21.5 2.5 20 12 10.5z"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 10-12h-6l0-8z"/></svg>`,
  bagua: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12,2 19,5 22,12 19,19 12,22 5,19 2,12 5,5"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
  wind: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 9h12a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h9"/></svg>`,
  blood: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2s7 7.2 7 12.2A7 7 0 1 1 5 14.2C5 9.2 12 2 12 2z"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6L22 9.3l-5.4 4.8L18.2 21 12 17.3 5.8 21l1.6-6.9L2 9.3l7.1-.7L12 2z"/></svg>`,
};

export const HEROES = [
  {
    id: "xiahoudun",
    name: "夏侯惇",
    kingdom: "魏",
    title: "独眼修罗 · 重剑爆发",
    color: "#d93829",
    accent: "#ffdc6b",
    unlockCost: null,
    basicType: "cleave",
    basicName: "玄铁三连斩",
    weapon: { name: "赤焰霸王刀", bonus: "攻击 +18% · 暴击吸血 +5%", iconUrl: "./assets/chibi/weapons/blade.webp" },
    passive: { name: "拔矢啖睛", desc: "气血每降低 10%，伤害 +5%，暴击自带吸血。" },
    base: { maxHp: 220, atk: 34, def: 12, crit: 0.2, spd: 118, atkRate: 1.0 },
    growth: { maxHp: 28, atk: 5.5, def: 1.8 },
    skills: [
      {
        id: "xh_cleave",
        name: "烈焰裂地斩",
        cd: 5.0,
        icon: ICON.flame,
        iconUrl: "./assets/chibi/icons/sweep.webp",
        color: "#f2561d",
        desc: "烈焰火环与重劈裂地，造成 280% 伤害并附加灼烧。",
        cast(eng, p) {
          eng.sfx.play("heavyCleave");
          eng.punchZoom(1.045, 0.2);
          eng.addShake(4.8, 0.24);
          eng.fx.spawn("fire/fire-ring", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE, reach: 96 });
          eng.fx.spawn("melee/heavy-cleave", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.CRIMSON_BLADE });
          eng.arena.addDecal("scorch", p.x, p.y, 46);
          eng.applyAoeDamage(p.x, p.y, 98, p.stats.atk * 2.8, { burn: true, knock: 76, breakShield: true, skillName: "烈焰裂地斩" });
        },
      },
      {
        id: "xh_rush",
        name: "独眼冲锋",
        cd: 6.2,
        icon: ICON.dash,
        color: "#ff9b42",
        desc: "EX 霸王冲刺贯穿敌阵，撞飞并眩晕路径敌人。",
        cast(eng, p) {
          const ang = p.aimAngle;
          eng.sfx.play("slash3");
          eng.fx.spawn("melee/thrust", { x: p.x, y: p.y, flip: Math.cos(ang) < 0, palette: PALETTES.ABYSS_GOLD });
          const nx = Math.max(66, Math.min(eng.arenaW - 66, p.x + Math.cos(ang) * 90));
          const ny = Math.max(66, Math.min(eng.arenaH - 66, p.y + Math.sin(ang) * 68));
          for (let s = 1; s <= 4; s++) {
            const lx = p.x + (nx - p.x) * (s / 4);
            const ly = p.y + (ny - p.y) * (s / 4);
            eng.fx.spawn("explosions/small-explosion", { x: lx, y: ly, palette: PALETTES.CRIMSON_BLADE });
            eng.applyAoeDamage(lx, ly, 48, p.stats.atk * 1.9, { root: 1.0, knock: 82, breakShield: true, skillName: "独眼冲锋" });
          }
          p.x = nx;
          p.y = ny;
          p.invulnTimer = Math.max(p.invulnTimer, 0.4);
          eng.addShake(4, 0.18);
        },
      },
      {
        id: "xh_blood",
        name: "嗜血战魂",
        cd: 9.0,
        icon: ICON.blood,
        color: "#e63b2e",
        desc: "唤起护体血盾（30% 生命）并恢复 18% 气血，引发冥爆。",
        cast(eng, p) {
          eng.sfx.play("levelUp");
          p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.3));
          const heal = Math.round(p.maxHp * 0.18);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          eng.spawnText(p.x, p.y - 42, `+${heal}`, "#3cd9ab", 1.15);
          eng.fx.spawn("shadow/dark-explosion", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
          eng.fx.spawn("holy/heal-aoe", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
          eng.applyAoeDamage(p.x, p.y, 108, p.stats.atk * 2.1, { burn: true, knock: 64, skillName: "嗜血战魂" });
        },
      },
    ],
    ultimate: {
      id: "xh_ult",
      name: "霸王灭世",
      icon: ICON.star,
      desc: "全屏黑白斩帧 + 天降陨石 + 灭世大爆 + 开启 8 秒无双觉醒！",
      cast(eng, p) {
        eng.sfx.play("bossRoar");
        eng.activateSuperMode(8.0);
        eng.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
        eng.fx.spawn("arcane/magic-circle-cast", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
        eng.fx.spawn("holy/holy-pillar", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE });
        eng.applyAoeDamage(p.x, p.y, 190, p.stats.atk * 4.2, { burn: true, knock: 110, breakShield: true, skillName: "霸王灭世" });
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2 + 0.4;
          const tx = p.x + Math.cos(ang) * 64;
          const ty = p.y + Math.sin(ang) * 44;
          eng.delayedTasks.push({
            t: 0.14 + i * 0.14,
            fn: () => {
              eng.fx.spawn("fire/meteor", { x: tx, y: ty, palette: PALETTES.CRIMSON_BLADE });
              eng.delayedTasks.push({
                t: 0.25,
                fn: () => {
                  eng.sfx.play("explosion");
                  eng.addShake(6, 0.25);
                  eng.applyAoeDamage(tx, ty, 84, p.stats.atk * 2.4, { burn: true, knock: 78, skillName: "霸王灭世" });
                },
              });
            },
          });
        }
        eng.delayedTasks.push({
          t: 0.78,
          fn: () => {
            eng.fx.spawn("explosions/big-explosion", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
            eng.sfx.play("explosion");
            eng.punchZoom(1.08, 0.35);
            eng.applyAoeDamage(p.x, p.y, 200, p.stats.atk * 3.5, { burn: true, knock: 120, skillName: "霸王灭世" });
          },
        });
      },
    },
  },
  {
    id: "zhaoyun",
    name: "赵云",
    kingdom: "蜀",
    title: "常山龙胆 · 银枪突进",
    color: "#48b6f7",
    accent: "#dcf5ff",
    unlockCost: null,
    basicType: "spear",
    basicName: "龙胆连刺",
    weapon: { name: "亮银龙胆枪", bonus: "攻速 +18% · 穿透 +2", iconUrl: "./assets/chibi/weapons/spear.webp" },
    passive: { name: "浑身是胆", desc: "暴击率 +10%；每次完美闪避重置「七进七出」冷却。" },
    base: { maxHp: 185, atk: 32, def: 9, crit: 0.28, spd: 136, atkRate: 1.25 },
    growth: { maxHp: 22, atk: 5.2, def: 1.4 },
    skills: [
      {
        id: "zy_sweep",
        name: "横扫千军",
        cd: 4.5,
        icon: ICON.spear,
        color: "#62c5ff",
        desc: "宽弧银枪横扫并刺出极冰地刺，冻结减速周围敌人。",
        cast(eng, p) {
          eng.sfx.play("ice");
          eng.fx.spawn("melee/spear-sweep", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.FROST_STEEL });
          eng.fx.spawn("ice/ice-spikes", { x: p.x + Math.cos(p.aimAngle) * 44, y: p.y + Math.sin(p.aimAngle) * 30, flip: p.facing < 0, palette: PALETTES.FROST_STEEL });
          eng.applyAoeDamage(p.x, p.y, 102, p.stats.atk * 2.5, { chill: 3.4, root: 0.9, knock: 70, breakShield: true, skillName: "横扫千军" });
        },
      },
      {
        id: "zy_seven",
        name: "七进七出",
        cd: 5.5,
        icon: ICON.dash,
        color: "#9ee3ff",
        desc: "化作雷霆银光连续三段穿梭突刺，斩杀路径敌军。",
        cast(eng, p) {
          p.invulnTimer = Math.max(p.invulnTimer, 0.55);
          for (let i = 0; i < 3; i++) {
            eng.delayedTasks.push({
              t: i * 0.11,
              fn: () => {
                const target = eng.findRandomEnemy(p.x, p.y, 180);
                const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.aimAngle;
                const tx = Math.max(66, Math.min(eng.arenaW - 66, p.x + Math.cos(ang) * 72));
                const ty = Math.max(66, Math.min(eng.arenaH - 66, p.y + Math.sin(ang) * 56));
                p.facing = Math.cos(ang) >= 0 ? 1 : -1;
                eng.fx.spawn("melee/thrust", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.FROST_STEEL });
                eng.fx.spawn("lightning/zap-hit", { x: tx, y: ty - 12, palette: PALETTES.FROST_STEEL });
                eng.sfx.play("slash2");
                eng.applyAoeDamage(tx, ty, 60, p.stats.atk * 1.95, { chill: 2.0, knock: 42, breakShield: true, skillName: "七进七出" });
                p.x = tx;
                p.y = ty;
              },
            });
          }
        },
      },
      {
        id: "zy_shield",
        name: "龙胆护体",
        cd: 8.5,
        icon: ICON.shield,
        color: "#7ef7de",
        desc: "凝结寒冰龙盾并唤起暴风冰涡，大幅提高移速与攻速。",
        cast(eng, p) {
          eng.sfx.play("ice");
          p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.25));
          eng.fx.spawn("ice/frost-nova", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
          eng.spawnHazard({
            kind: "blizzard",
            fxId: "ice/blizzard-vortex",
            palette: PALETTES.FROST_STEEL,
            x: p.x,
            y: p.y,
            vx: Math.cos(p.aimAngle) * 46,
            vy: Math.sin(p.aimAngle) * 34,
            radius: 74,
            pull: 36,
            dmg: p.stats.atk * 0.85,
            chill: 2.8,
            life: 3.4,
            skillName: "龙胆护体",
          });
          eng.applyAoeDamage(p.x, p.y, 108, p.stats.atk * 1.8, { chill: 3.5, knock: 56, skillName: "龙胆护体" });
        },
      },
    ],
    ultimate: {
      id: "zy_ult",
      name: "常山龙魂",
      icon: ICON.star,
      desc: "银龙贯日激光 + 满天星陨 + 冰霜飓风 + 8 秒无双觉醒！",
      cast(eng, p) {
        eng.sfx.play("bossRoar");
        eng.activateSuperMode(8.0);
        eng.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
        eng.fx.spawn("arcane/star-fall", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
        eng.fx.spawn("arcane/arcane-beam", { x: p.x, y: p.y - 16, angle: p.aimAngle, maxLife: 1.0, palette: PALETTES.FROST_STEEL });
        eng.fx.spawn("nature/tornado", { x: p.x + 28, y: p.y, maxLife: 2.8, palette: PALETTES.FROST_STEEL });
        eng.applyAoeDamage(p.x, p.y, 200, p.stats.atk * 4.5, { chill: 4.5, root: 1.2, knock: 96, breakShield: true, skillName: "常山龙魂" });
        eng.punchZoom(1.08, 0.35);
      },
    },
  },
  {
    id: "guanyu",
    name: "关羽",
    kingdom: "蜀",
    title: "武圣青龙 · 霸道刀气",
    color: "#2ec995",
    accent: "#ffdc6b",
    unlockCost: { heroSoul: 15, jade: 60 },
    basicType: "wave",
    basicName: "青龙刀气",
    weapon: { name: "青龙偃月刀", bonus: "范围 +22% · 击杀回血 +4", iconUrl: "./assets/chibi/weapons/blade.webp" },
    passive: { name: "义薄云天", desc: "每击杀 5 名敌军回复 4% 气血并提升刀气威力。" },
    base: { maxHp: 240, atk: 38, def: 13, crit: 0.22, spd: 112, atkRate: 0.96 },
    growth: { maxHp: 30, atk: 6.2, def: 2.0 },
    skills: [
      {
        id: "gy_moon",
        name: "青龙偃月",
        cd: 5.2,
        icon: ICON.blade,
        color: "#3cd9ab",
        desc: "劈出超巨型青龙旋斩与穿透剑气，撕裂整片敌群。",
        cast(eng, p) {
          eng.sfx.play("heavyCleave");
          eng.punchZoom(1.05, 0.22);
          eng.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
          eng.fx.spawn("melee/double-slash", { x: p.x + p.facing * 24, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
          eng.spawnPlayerProj({
            x: p.x,
            y: p.y,
            angle: p.aimAngle,
            speed: 220,
            radius: 26,
            dmg: p.stats.atk * 2.6,
            pierce: 12,
            life: 1.5,
            fxId: "projectiles/energy-disc",
            palette: PALETTES.SOUL_JADE,
            skillName: "青龙偃月",
          });
          eng.applyAoeDamage(p.x, p.y, 114, p.stats.atk * 2.6, { knock: 74, breakShield: true, skillName: "青龙偃月" });
        },
      },
      {
        id: "gy_solo",
        name: "单刀赴会",
        cd: 6.0,
        icon: ICON.dash,
        color: "#f0ca75",
        desc: "跃步重劈震地，破盾并击飞前方大范围敌军。",
        cast(eng, p) {
          const tx = Math.max(66, Math.min(eng.arenaW - 66, p.x + Math.cos(p.aimAngle) * 58));
          const ty = Math.max(66, Math.min(eng.arenaH - 66, p.y + Math.sin(p.aimAngle) * 44));
          p.x = tx;
          p.y = ty;
          eng.sfx.play("explosion");
          eng.fx.spawn("melee/hammer-smash", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.SOUL_JADE });
          eng.fx.spawn("impacts/ground-slam", { x: p.x, y: p.y, palette: PALETTES.ABYSS_GOLD });
          eng.arena.addDecal("crack", p.x, p.y, 48);
          eng.applyAoeDamage(p.x, p.y, 108, p.stats.atk * 3.1, { root: 1.1, knock: 96, breakShield: true, skillName: "单刀赴会" });
        },
      },
      {
        id: "gy_aura",
        name: "武圣威压",
        cd: 8.8,
        icon: ICON.shield,
        color: "#7ef7de",
        desc: "震退并减速周边敌人，自身恢复 22% 气血并获护盾。",
        cast(eng, p) {
          eng.sfx.play("levelUp");
          const heal = Math.round(p.maxHp * 0.22);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.22));
          eng.spawnText(p.x, p.y - 44, `+${heal}`, "#3cd9ab", 1.2);
          eng.fx.spawn("holy/heal-aoe", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
          eng.fx.spawn("nature/quake", { x: p.x, y: p.y });
          eng.applyAoeDamage(p.x, p.y, 128, p.stats.atk * 2.0, { chill: 3.0, knock: 105, skillName: "武圣威压" });
        },
      },
    ],
    ultimate: {
      id: "gy_ult",
      name: "青龙破阵",
      icon: ICON.star,
      desc: "九天青龙圣柱 + 地裂山崩 + 八方旋斩 + 8 秒无双觉醒！",
      cast(eng, p) {
        eng.sfx.play("bossRoar");
        eng.activateSuperMode(8.0);
        eng.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
        eng.fx.spawn("holy/holy-pillar", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
        eng.fx.spawn("nature/quake", { x: p.x, y: p.y });
        eng.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
        eng.applyAoeDamage(p.x, p.y, 210, p.stats.atk * 5.0, { knock: 120, breakShield: true, skillName: "青龙破阵" });
        eng.punchZoom(1.085, 0.36);
      },
    },
  },
  {
    id: "zhugeliang",
    name: "诸葛亮",
    kingdom: "蜀",
    title: "卧龙军师 · 八卦雷法",
    color: "#f2cb4d",
    accent: "#7ef7de",
    unlockCost: { heroSoul: 20, jade: 80 },
    basicType: "talisman",
    basicName: "雷火羽扇",
    weapon: { name: "白羽八卦扇", bonus: "技能伤害 +24% · 冷却 -12%", iconUrl: "./assets/chibi/weapons/fan.webp" },
    passive: { name: "神机妙算", desc: "全技能冷却缩减 18%，技能伤害提高 22%。" },
    base: { maxHp: 170, atk: 36, def: 8, crit: 0.24, spd: 118, atkRate: 1.15 },
    growth: { maxHp: 20, atk: 6.0, def: 1.3 },
    skills: [
      {
        id: "zg_bagua",
        name: "八卦奇阵",
        cd: 5.5,
        icon: ICON.bagua,
        color: "#ffdc6b",
        desc: "在目标处启封八卦法阵，持续雷击与聚怪。",
        cast(eng, p) {
          const t = eng.findNearestEnemy(p.x, p.y, 220);
          const x = t ? t.x : p.x + Math.cos(p.aimAngle) * 58;
          const y = t ? t.y : p.y + Math.sin(p.aimAngle) * 44;
          eng.sfx.play("lightning");
          eng.fx.spawn("arcane/magic-circle-cast", { x, y, palette: PALETTES.THUNDER_GOLD });
          eng.spawnHazard({
            kind: "bagua",
            fxId: "arcane/rune-circle",
            palette: PALETTES.THUNDER_GOLD,
            x,
            y,
            vx: 0,
            vy: 0,
            radius: 90,
            pull: 55,
            dmg: p.stats.atk * 1.15,
            chill: 1.2,
            life: 4.0,
            skillName: "八卦奇阵",
          });
          eng.applyAoeDamage(x, y, 92, p.stats.atk * 2.2, { root: 0.8, skillName: "八卦奇阵" });
        },
      },
      {
        id: "zg_blink",
        name: "奇门遁甲",
        cd: 5.8,
        icon: ICON.dash,
        color: "#62c5ff",
        desc: "原地冻结敌军并瞬移拉开距离，落下天雷。",
        cast(eng, p) {
          const ox = p.x;
          const oy = p.y;
          eng.fx.spawn("ice/frost-nova", { x: ox, y: oy, palette: PALETTES.FROST_STEEL });
          eng.applyAoeDamage(ox, oy, 108, p.stats.atk * 2.1, { chill: 4.0, root: 1.5, skillName: "奇门遁甲" });
          const ang = p.aimAngle + Math.PI;
          p.x = Math.max(66, Math.min(eng.arenaW - 66, ox + Math.cos(ang) * 86));
          p.y = Math.max(66, Math.min(eng.arenaH - 66, oy + Math.sin(ang) * 64));
          p.invulnTimer = Math.max(p.invulnTimer, 0.45);
          eng.fx.spawn("lightning/lightning-strike", { x: ox, y: oy, palette: PALETTES.THUNDER_GOLD });
          eng.sfx.play("ice");
        },
      },
      {
        id: "zg_eastwind",
        name: "借东风",
        cd: 7.5,
        icon: ICON.wind,
        color: "#ff8d33",
        desc: "同时唤起焚天火龙卷与暴风冰涡席卷全场！",
        cast(eng, p) {
          eng.sfx.play("fire");
          eng.spawnHazard({
            kind: "tornado",
            fxId: "fire/fire-tornado",
            palette: PALETTES.CRIMSON_BLADE,
            x: p.x + 22,
            y: p.y,
            vx: Math.cos(p.aimAngle) * 52,
            vy: Math.sin(p.aimAngle) * 40,
            radius: 62,
            pull: 58,
            dmg: p.stats.atk * 0.9,
            burn: true,
            life: 3.6,
            skillName: "借东风",
          });
          eng.spawnHazard({
            kind: "blizzard",
            fxId: "ice/blizzard-vortex",
            palette: PALETTES.FROST_STEEL,
            x: p.x - 22,
            y: p.y,
            vx: Math.cos(p.aimAngle + 0.5) * 42,
            vy: Math.sin(p.aimAngle + 0.5) * 32,
            radius: 62,
            pull: 40,
            dmg: p.stats.atk * 0.85,
            chill: 2.8,
            life: 3.6,
            skillName: "借东风",
          });
        },
      },
    ],
    ultimate: {
      id: "zg_ult",
      name: "九霄天雷劫",
      icon: ICON.bolt,
      desc: "雷云压城 + 6 道九霄神雷连环轰击 + 8 秒无双觉醒！",
      cast(eng, p) {
        eng.sfx.play("bossRoar");
        eng.activateSuperMode(8.0);
        eng.fx.spawn("impacts/impact-frame", { x: p.x, y: p.y });
        eng.fx.spawn("lightning/thunderclap", { x: p.x, y: p.y, palette: PALETTES.THUNDER_GOLD });
        eng.fx.spawn("lightning/storm-cloud", { x: p.x, y: p.y - 40, maxLife: 2.6 });
        for (let i = 0; i < 6; i++) {
          eng.delayedTasks.push({
            t: i * 0.14,
            fn: () => {
              const target = eng.findRandomEnemy(p.x, p.y, 230);
              const tx = target ? target.x : p.x + (Math.random() - 0.5) * 160;
              const ty = target ? target.y : p.y + (Math.random() - 0.5) * 100;
              eng.fx.spawn("lightning/lightning-strike", { x: tx, y: ty, palette: PALETTES.THUNDER_GOLD });
              eng.sfx.play("lightning");
              eng.applyAoeDamage(tx, ty, 68, p.stats.atk * 2.4, { root: 0.5, skillName: "九霄天雷劫" });
              if (target && !target.dead) eng.triggerChainLightning(target, 4, p.stats.atk * 1.1, p.x, p.y);
            },
          });
        }
        eng.punchZoom(1.08, 0.35);
      },
    },
  },
];

export const HERO_MAP = Object.fromEntries(HEROES.map((h) => [h.id, h]));

export function computeHeroStats(heroDef, progress = { level: 1, bt: 0 }) {
  const lv = Math.max(1, Math.min(60, progress.level ?? 1));
  const bt = Math.max(0, Math.min(6, progress.bt ?? 0));
  const btMult = 1 + bt * 0.22;
  return {
    maxHp: Math.round((heroDef.base.maxHp + (lv - 1) * heroDef.growth.maxHp) * btMult),
    atk: Math.round((heroDef.base.atk + (lv - 1) * heroDef.growth.atk) * btMult),
    def: Math.round((heroDef.base.def + (lv - 1) * heroDef.growth.def) * btMult),
    crit: heroDef.base.crit + bt * 0.025,
    spd: heroDef.base.spd + bt * 4,
    atkRate: heroDef.base.atkRate + bt * 0.04,
  };
}
