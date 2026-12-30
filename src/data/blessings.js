// 18 Roguelite Blessings across 4 schools + 4 automatic school synergies, wired via EventBus + patch-gg/pixelfx.
import { PALETTES } from "../vfx/catalog.js";

export const SCHOOLS = {
  fire: { id: "fire", name: "炎狱", color: "#e85c34", badge: "火" },
  ice: { id: "ice", name: "寒霜", color: "#5cb8f2", badge: "冰" },
  lightning: { id: "lightning", name: "天雷", color: "#f2cb4d", badge: "雷" },
  shadow: { id: "shadow", name: "幽冥霸王", color: "#44d4a6", badge: "冥" },
};

export const RARITY_COLORS = {
  common: "#c69c53", // bronze
  rare: "#44d4a6", // soul jade
  epic: "#ffd25a", // imperial gold
};

export const RARITY_LABELS = {
  common: "凡品",
  rare: "灵品",
  epic: "绝品",
};

export const BLESSINGS = [
  // ---- FIRE (炎狱) ----
  {
    id: "fire_combo_orb",
    name: "业火剑气",
    school: "fire",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `第三段普攻释放业火弹，造成 ${Math.round(28 + lv * 14)} 范围火焰伤害并附加灼烧。`,
    register(bus, api, lv) {
      bus.on("onAttack", ({ combo, x, y, angle }) => {
        if (combo === 3) {
          api.spawnProjectile({
            kind: "fireball",
            x,
            y,
            angle,
            speed: 210,
            radius: 18,
            dmg: 28 + lv * 14,
            pierce: 2 + Math.floor(lv / 2),
            life: 1.5,
            burn: true,
            fxId: "fire/fireball",
          });
          api.sfx("fire");
        }
      });
    },
  },
  {
    id: "fire_dash_ring",
    name: "烈焰步",
    school: "fire",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `闪避后在原地燃起烈焰火环，灼伤周围亡灵 ${Math.round(22 + lv * 13)} 伤害。`,
    register(bus, api, lv) {
      bus.on("onDodge", ({ x, y }) => {
        api.fx("fire/fire-ring", { x, y, palette: PALETTES.CRIMSON_BLADE, reach: 66 + lv * 6 });
        api.aoeDamage(x, y, 70 + lv * 8, 22 + lv * 13, { burn: true, knock: 42 });
        api.sfx("fire");
      });
    },
  },
  {
    id: "fire_kill_pillar",
    name: "焚尸柱",
    school: "fire",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `击杀敌人时 ${Math.min(60, 18 + lv * 10)}% 概率升起焚尸火柱，引爆附近 ${Math.round(35 + lv * 18)} 伤害。`,
    register(bus, api, lv) {
      bus.on("onKill", ({ x, y }) => {
        if (Math.random() < Math.min(0.6, 0.18 + lv * 0.1)) {
          api.fx("fire/flame-pillar", { x, y, palette: PALETTES.CRIMSON_BLADE });
          api.aoeDamage(x, y, 56 + lv * 4, 35 + lv * 18, { burn: true, knock: 50 });
          api.sfx("fire");
        }
      });
    },
  },
  {
    id: "fire_crit_meteor",
    name: "陨星斩",
    school: "fire",
    rarity: "epic",
    maxLv: 3,
    desc: (lv) => `暴击时召唤天降陨星轰击目标，造成 ${Math.round(58 + lv * 32)} 爆炸伤害（冷却 ${Math.max(1.2, 2.8 - lv * 0.4).toFixed(1)}s）。`,
    register(bus, api, lv) {
      let last = -10;
      bus.on("onCrit", ({ x, y, now }) => {
        const cd = Math.max(1.2, 2.8 - lv * 0.4);
        if (now - last < cd) return;
        last = now;
        api.delayed(0.32, () => {
          api.aoeDamage(x, y, 76, 58 + lv * 32, { burn: true, knock: 72 });
          api.shake(4.5, 0.22);
          api.sfx("explosion");
        });
        api.fx("fire/meteor", { x, y, palette: PALETTES.CRIMSON_BLADE });
      });
    },
  },
  {
    id: "fire_scorch",
    name: "焦土灼烧",
    school: "fire",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `所有攻击附加灼烧效果（每秒 ${Math.round(6 + lv * 5)} 伤害），攻击力 +${lv * 10}%。`,
    applyStats(stats, lv) {
      stats.atkMult += lv * 0.1;
      stats.burnDps += 6 + lv * 5;
    },
    register(bus, api) {
      bus.on("onHit", ({ enemy }) => {
        if (enemy) api.applyStatus(enemy, "burn", 3.5);
      });
    },
  },

  // ---- ICE (寒霜) ----
  {
    id: "ice_dodge_nova",
    name: "霜寒新星",
    school: "ice",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `闪避或释放技能时迸发霜寒新星，冻结减速周围敌人并造成 ${Math.round(20 + lv * 14)} 伤害。`,
    register(bus, api, lv) {
      const trigger = ({ x, y }) => {
        api.fx("ice/frost-nova", { x, y, palette: PALETTES.FROST_STEEL });
        api.aoeDamage(x, y, 86 + lv * 10, 20 + lv * 14, { chill: 3.2, knock: 34 });
        api.sfx("ice");
      };
      bus.on("onDodge", trigger);
      bus.on("onSkillCast", trigger);
    },
  },
  {
    id: "ice_lance_attack",
    name: "冰枪穿刺",
    school: "ice",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `每次挥刀 ${Math.min(75, 30 + lv * 9)}% 概率射出穿透寒冰长枪，造成 ${Math.round(18 + lv * 10)} 伤害并冰缓。`,
    register(bus, api, lv) {
      bus.on("onAttack", ({ x, y, angle }) => {
        if (Math.random() < Math.min(0.75, 0.3 + lv * 0.09)) {
          api.spawnProjectile({
            kind: "ice_lance",
            x,
            y,
            angle,
            speed: 270,
            radius: 12,
            dmg: 18 + lv * 10,
            pierce: 3 + lv,
            life: 1.2,
            chill: 2.5,
            fxId: "ice/ice-lance",
          });
          api.sfx("ice");
        }
      });
    },
  },
  {
    id: "ice_heavy_spikes",
    name: "极冰地刺",
    school: "ice",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `蓄力重斩或 Q 技能沿刀锋方向刺出极冰地刺，造成 ${Math.round(42 + lv * 22)} 范围伤害并定身。`,
    register(bus, api, lv) {
      const cast = ({ x, y, angle, heavy, key }) => {
        if (!heavy && key !== "Q") return;
        const tx = x + Math.cos(angle) * 58;
        const ty = y + Math.sin(angle) * 44;
        api.fx("ice/ice-spikes", {
          x: tx,
          y: ty,
          flip: Math.cos(angle) < 0,
          palette: PALETTES.FROST_STEEL,
        });
        api.aoeDamage(tx, ty, 64 + lv * 8, 42 + lv * 22, { chill: 3.8, root: 1.0, knock: 28 });
        api.sfx("ice");
      };
      bus.on("onAttack", cast);
      bus.on("onSkillCast", cast);
    },
  },
  {
    id: "ice_shatter",
    name: "碎冰连爆",
    school: "ice",
    rarity: "epic",
    maxLv: 4,
    desc: (lv) => `对冰缓敌人伤害 +${25 + lv * 15}%，击杀冰缓目标时碎裂爆出 ${Math.round(28 + lv * 18)} 寒霜伤害。`,
    applyStats(stats, lv) {
      stats.chillBonusDmg += 0.25 + lv * 0.15;
    },
    register(bus, api, lv) {
      bus.on("onKill", ({ x, y, enemy }) => {
        if (enemy && enemy.chillTimer > 0) {
          api.fx("ice/frost-nova", { x, y, palette: PALETTES.FROST_STEEL });
          api.aoeDamage(x, y, 68, 28 + lv * 18, { chill: 2.0 });
          api.sfx("ice");
        }
      });
    },
  },

  // ---- LIGHTNING (天雷) ----
  {
    id: "bolt_chain",
    name: "奔雷连锁",
    school: "lightning",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `命中敌人 ${Math.min(70, 26 + lv * 8)}% 概率激发奔雷连锁，跳跃打击最多 ${2 + lv} 名亡灵。`,
    register(bus, api, lv) {
      let last = -10;
      bus.on("onHit", ({ enemy, x, y, now }) => {
        if (!enemy || now - last < 0.22) return;
        if (Math.random() < Math.min(0.7, 0.26 + lv * 0.08)) {
          last = now;
          api.chainLightning(enemy, 2 + lv, 16 + lv * 11, x, y);
          api.sfx("lightning");
        }
      });
    },
  },
  {
    id: "bolt_crit_strike",
    name: "九霄落雷",
    school: "lightning",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `暴击时降下九霄落雷劈击目标，造成 ${Math.round(44 + lv * 24)} 雷电伤害（冷却 ${Math.max(0.5, 1.3 - lv * 0.18).toFixed(1)}s）。`,
    register(bus, api, lv) {
      let last = -10;
      bus.on("onCrit", ({ x, y, now }) => {
        const cd = Math.max(0.5, 1.3 - lv * 0.18);
        if (now - last < cd) return;
        last = now;
        api.fx("lightning/lightning-strike", { x, y });
        api.aoeDamage(x, y, 52, 44 + lv * 24, { knock: 25 });
        api.shake(3.0, 0.14);
        api.sfx("lightning");
      });
    },
  },
  {
    id: "bolt_thunder_dodge",
    name: "雷霆万钧",
    school: "lightning",
    rarity: "epic",
    maxLv: 4,
    desc: (lv) => `完美闪避或释放 E 技能释放雷霆万钧，震晕周围敌人并造成 ${Math.round(46 + lv * 26)} 伤害。`,
    register(bus, api, lv) {
      const boom = ({ x, y, key }) => {
        if (key && key !== "E") return;
        api.fx("lightning/thunderclap", { x, y });
        api.aoeDamage(x, y, 108, 46 + lv * 26, { root: 0.7, knock: 65 });
        api.shake(4, 0.18);
        api.sfx("lightning");
      };
      bus.on("onPerfectDodge", boom);
      bus.on("onSkillCast", boom);
    },
  },
  {
    id: "bolt_haste",
    name: "疾风电掣",
    school: "lightning",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `攻速 +${lv * 11}%，移速 +${lv * 7}%，暴击率 +${lv * 4}%。`,
    applyStats(stats, lv) {
      stats.atkSpeed += lv * 0.11;
      stats.moveSpeedMult += lv * 0.07;
      stats.critChance += lv * 0.04;
    },
  },

  // ---- SHADOW & BLADE (幽冥霸王) ----
  {
    id: "shadow_kill_boom",
    name: "嗜血冥爆",
    school: "shadow",
    rarity: "rare",
    maxLv: 4,
    desc: (lv) => `击杀亡灵时 ${Math.min(65, 22 + lv * 10)}% 概率引发嗜血冥爆，造成 ${Math.round(32 + lv * 18)} 幽冥伤害。`,
    register(bus, api, lv) {
      bus.on("onKill", ({ x, y }) => {
        if (Math.random() < Math.min(0.65, 0.22 + lv * 0.1)) {
          api.fx("shadow/dark-explosion", { x, y, palette: PALETTES.DEMON_VOID });
          api.aoeDamage(x, y, 76, 32 + lv * 18, { knock: 48 });
          api.sfx("explosion");
        }
      });
    },
  },
  {
    id: "shadow_necro_orbit",
    name: "幽魂护体",
    school: "shadow",
    rarity: "common",
    maxLv: 4,
    desc: (lv) => `周身环绕亡灵髑髅护体，定期撞击并造成 ${Math.round(14 + lv * 9)} 范围幽冥伤害。`,
    applyStats(stats, lv) {
      stats.orbitLevel = Math.max(stats.orbitLevel, lv);
    },
  },
  {
    id: "shadow_flurry",
    name: "疾风乱舞",
    school: "shadow",
    rarity: "common",
    maxLv: 5,
    desc: (lv) => `普攻 ${Math.min(75, 28 + lv * 10)}% 概率追加疾风乱舞连击，额外造成 ${Math.round(20 + lv * 10)} 伤害。`,
    register(bus, api, lv) {
      bus.on("onAttack", ({ x, y, angle, heavy }) => {
        if (heavy) return;
        if (Math.random() < Math.min(0.75, 0.28 + lv * 0.1)) {
          const tx = x + Math.cos(angle) * 34;
          const ty = y + Math.sin(angle) * 26;
          api.fx("melee/dagger-flurry", {
            x: x + Math.cos(angle) * 14,
            y: y + Math.sin(angle) * 10,
            flip: Math.cos(angle) < 0,
            palette: PALETTES.CRIMSON_BLADE,
          });
          api.aoeDamage(tx, ty, 44, 20 + lv * 10, { knock: 16 });
        }
      });
    },
  },
  {
    id: "shadow_lifesteal",
    name: "霸王吸血",
    school: "shadow",
    rarity: "epic",
    maxLv: 3,
    desc: (lv) => `暴击恢复 ${2 + lv * 2} 点气血，每击杀 20 名亡灵自动绽放回春圣环。`,
    register(bus, api, lv) {
      let kills = 0;
      bus.on("onCrit", () => {
        api.heal(2 + lv * 2);
      });
      bus.on("onKill", ({ x, y }) => {
        kills++;
        if (kills % 20 === 0) {
          api.heal(18 + lv * 10);
          api.fx("holy/heal-aoe", { x, y, palette: PALETTES.SOUL_JADE });
          api.sfx("xp");
        }
      });
    },
  },
  {
    id: "shadow_black_hole",
    name: "破阵黑洞",
    school: "shadow",
    rarity: "epic",
    maxLv: 3,
    desc: (lv) => `释放 R 无双绝技时额外撕开破阵黑洞，聚拢并碾压周围敌人 ${Math.round(35 + lv * 25)} 伤害/秒。`,
    register(bus, api, lv) {
      bus.on("onSkillCast", ({ x, y, key }) => {
        if (key === "R") {
          api.spawnBlackHole(x, y, 3.2 + lv * 0.4, 35 + lv * 25);
        }
      });
    },
  },
];

export const BLESSING_MAP = Object.fromEntries(BLESSINGS.map((b) => [b.id, b]));

export const SYNERGIES = [
  {
    id: "melt_blast",
    name: "冰火融爆",
    schools: ["fire", "ice"],
    desc: "命中同时灼烧与冰缓的亡灵时触发高能融爆。",
  },
  {
    id: "thunder_fire",
    name: "雷炎天罚",
    schools: ["fire", "lightning"],
    desc: "暴击时额外降下金色天罚真伤。",
  },
  {
    id: "thunder_shadow",
    name: "雷影瞬杀",
    schools: ["lightning", "shadow"],
    desc: "完美闪避触发黑白斩帧与破阵突刺反击。",
  },
  {
    id: "frost_grave",
    name: "冰霜冥域",
    schools: ["ice", "shadow"],
    desc: "击杀时召唤冥爪拘魂定身周边敌军。",
  },
];

/** Count owned blessing picks per school and return active synergies. */
export function getActiveSynergies(ownedMap) {
  const counts = { fire: 0, ice: 0, lightning: 0, shadow: 0 };
  for (const [id, lv] of Object.entries(ownedMap)) {
    const b = BLESSING_MAP[id];
    if (b && lv > 0) counts[b.school] += 1;
  }
  const active = SYNERGIES.filter((s) => s.schools.every((sc) => counts[sc] >= 2));
  return { counts, active };
}

/** Pick 3 weighted random blessings not already maxed. */
export function rollBlessingChoices(ownedMap) {
  const pool = BLESSINGS.filter((b) => (ownedMap[b.id] ?? 0) < b.maxLv);
  const picks = [];
  const remaining = [...pool];
  while (picks.length < 3 && remaining.length > 0) {
    const weights = remaining.map((b) => {
      const ownedBoost = ownedMap[b.id] ? 1.25 : 1.0;
      const base = b.rarity === "common" ? 1.4 : b.rarity === "rare" ? 1.0 : 0.7;
      return base * ownedBoost;
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    let idx = 0;
    for (; idx < remaining.length; idx++) {
      r -= weights[idx];
      if (r <= 0) break;
    }
    const chosen = remaining.splice(Math.min(idx, remaining.length - 1), 1)[0];
    picks.push(chosen);
  }
  return picks;
}
