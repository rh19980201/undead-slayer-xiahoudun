// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Real 3D Hero Classes, Bridge Traps, Spells, Blessings & Bonds

export const HERO_CLASSES = [
  {
    id: "knight",
    name: "圣殿骑士",
    title: "重装剑士",
    model: "knight",
    portrait: "./assets/portraits/knight.webp",
    attackAnim: "1H_Melee_Attack_Slice_Diagonal",
    color: "#f2c15a",
    role: "剑气击退 · 守门护盾",
    dmg: 18,
    interval: 1.02,
    crit: 0.14,
    projKind: "wave",
    projSpeed: 17,
    knockback: 0.85,
    starDesc: [
      "挥斩 1 道金色圣光剑气并轻度击退",
      "挥斩 2 道裂地剑气，强力击退护盾骸骨",
      "挥斩 3 道宽幅圣光十字斩，附带破甲与震飞",
    ],
  },
  {
    id: "barbarian",
    name: "狂斧战神",
    title: "回旋战斧",
    model: "barbarian",
    portrait: "./assets/portraits/barbarian.webp",
    attackAnim: "Throw",
    color: "#ea583d",
    role: "穿透巨斧 · 烈焰爆破",
    dmg: 24,
    interval: 1.24,
    crit: 0.16,
    projKind: "axe",
    projSpeed: 15,
    pierce: 3,
    starDesc: [
      "投掷穿透 3 名骸骨的回旋重斧",
      "双斧齐飞，对近桥敌军额外 +35% 伤害",
      "巨型烈焰战斧引爆落点，造成范围灼烧",
    ],
  },
  {
    id: "mage",
    name: "奥术魔导",
    title: "烈焰秘法",
    model: "mage",
    portrait: "./assets/portraits/mage.webp",
    attackAnim: "Spellcast_Shoot",
    color: "#60a5fa",
    role: "范围火球 · 持续灼烧",
    dmg: 22,
    interval: 1.18,
    crit: 0.15,
    projKind: "fireball",
    projSpeed: 14,
    splash: 2.3,
    starDesc: [
      "发射奥术火球，命中造成小范围爆燃",
      "连发双枚霜火弹，爆炸半径扩大并灼烧",
      "陨炎大爆破，对减速目标造成 +50% 伤害",
    ],
  },
  {
    id: "rogue",
    name: "影刃刺客",
    title: "剧毒连镖",
    model: "rogue",
    portrait: "./assets/portraits/rogue.webp",
    attackAnim: "Throw",
    color: "#34d399",
    role: "极速连发 · 宝箱首领杀手",
    dmg: 11,
    interval: 0.56,
    crit: 0.28,
    projKind: "dagger",
    projSpeed: 22,
    bossMult: 1.38,
    starDesc: [
      "高速掷出剧毒飞刃，暴击率极高",
      "连掷 2 枚毒镖，对宝箱与首领 +38% 伤害",
      "三连暗影淬毒镖，高额流血斩杀",
    ],
  },
  {
    id: "ranger",
    name: "霜林游侠",
    title: "极寒穿云",
    model: "ranger",
    portrait: "./assets/portraits/archer.webp",
    attackAnim: "2H_Ranged_Shoot",
    color: "#38bdf8",
    role: "冰霜穿透 · 群体减速",
    dmg: 17,
    interval: 0.9,
    crit: 0.2,
    projKind: "arrow",
    projSpeed: 24,
    pierce: 2,
    chillSec: 2.8,
    starDesc: [
      "射出穿透 2 敌的寒冰箭，减速 38%",
      "双箭齐射冰封敌群并附加 +15% 易伤",
      "三箭冰晶扇射，冻结强敌并穿透 4 目标",
    ],
  },
];

export const HERO_CLASS_MAP = Object.fromEntries(HERO_CLASSES.map((h) => [h.id, h]));

export const BRIDGE_TRAPS = {
  spikes: {
    id: "spikes",
    name: "钢铁地刺阵",
    model: "spikes",
    cost: 50,
    maxLv: 3,
    desc: "布设在石桥主道上，刺穿踏过骸骨、破盾并减速 45%",
    dmgAt: (lv) => 16 + (lv - 1) * 14,
  },
  keg: {
    id: "keg",
    name: "烈焰火药桶",
    model: "barrel_large",
    cost: 35,
    blastRadius: 4.3,
    desc: "投放到石桥中央，点按或射击即刻引爆！连锁炸晕首领",
    dmgAt: (wave) => 68 + wave * 18,
  },
};

export const SPELLS = [
  {
    id: "meteor",
    name: "天降陨炎",
    short: "陨炎",
    cost: 40,
    radius: 4.2,
    color: "#f97316",
    desc: "指定石桥区域降下 3 枚巨型燃烧陨石，造成毁灭爆破",
  },
  {
    id: "blizzard",
    name: "极寒霜域",
    short: "冰域",
    cost: 35,
    radius: 4.6,
    color: "#38bdf8",
    desc: "冰封石桥大范围骸骨 3.5 秒，冻结目标易伤 +35%",
  },
  {
    id: "aegis",
    name: "圣盾战吼",
    short: "圣盾",
    cost: 30,
    color: "#f2c15a",
    desc: "城门回复 +22 生命与 +28 圣盾，全军欢呼攻速 +45% (5s)",
  },
];

export const SPELL_MAP = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

export const BLESSINGS = [
  { id: "twin_shot", name: "双发圣印", tag: "齐射", color: "#f2c15a", desc: "全军额外 +1 枚弹幕概率提升至 35%", apply(b) { b.extraShotChance += 0.35; } },
  { id: "frost_edge", name: "寒霜淬刃", tag: "控制", color: "#38bdf8", desc: "所有攻击 30% 概率减速敌人 2.2 秒", apply(b) { b.chillChance += 0.3; } },
  { id: "keg_chain", name: "炼金桶链", tag: "爆炸", color: "#ea583d", desc: "火药桶爆炸伤害 +55%、范围 +25%", apply(b) { b.kegMult += 0.55; b.kegRadius += 0.25; } },
  { id: "pierce_seal", name: "穿甲圣矢", tag: "破甲", color: "#c084fc", desc: "全军伤害 +22% 且无视骸骨盾甲减伤", apply(b) { b.dmgMult += 0.22; b.ignoreArmor = true; } },
  { id: "arcane_echo", name: "奥术回响", tag: "爆破", color: "#60a5fa", desc: "魔法与火球爆炸半径 +35%、伤害 +25%", apply(b) { b.splashMult += 0.35; b.mageMult += 0.25; } },
  { id: "holy_crit", name: "圣印暴击", tag: "暴击", color: "#fde047", desc: "全军暴击率 +16%，暴击伤害 +40%", apply(b) { b.crit += 0.16; b.critDmg += 0.4; } },
  { id: "iron_gate", name: "铁铸城门", tag: "守御", color: "#34d399", desc: "城门上限 +35，立即回复 35 生命与 25 圣盾", apply(b, eng) { eng.healGate(35, 35, 25); } },
  { id: "soul_plunder", name: "魂晶掠夺", tag: "经济", color: "#fbbf24", desc: "击杀魂晶 +30%，立即获得 +80 魂晶", apply(b, eng) { b.soulMult += 0.3; eng.souls += 80; } },
  { id: "spike_venom", name: "淬毒地刺", tag: "机关", color: "#a3e635", desc: "地刺阵伤害 +60% 并造成持续流血", apply(b) { b.trapMult += 0.6; } },
  { id: "mana_well", name: "涌泉秘井", tag: "魔力", color: "#38bdf8", desc: "魔力回复速度 +45%，立即回复 +35 魔力", apply(b, eng) { b.manaRegen += 0.45; eng.mana = Math.min(100, eng.mana + 35); } },
  { id: "boss_bane", name: "屠王铭文", tag: "首领", color: "#f87171", desc: "对章首领与黄金宝箱伤害 +45%", apply(b) { b.bossMult += 0.45; b.chestMult += 0.45; } },
  { id: "hero_haste", name: "英灵共振", tag: "攻速", color: "#fbbf24", desc: "全军攻击速度 +22%", apply(b) { b.fireRate += 0.22; } },
];

export const REALM_BONDS = [
  {
    id: "vanguard",
    name: "圣光战线",
    req: "骑士 + 狂战",
    color: "#f2c15a",
    desc: "近桥伤害 +32%，城门承伤 -15%",
    check: (set) => set.has("knight") && set.has("barbarian"),
  },
  {
    id: "elemental",
    name: "元素交响",
    req: "魔导 + 游侠",
    color: "#38bdf8",
    desc: "减速敌人受伤害 +40%",
    check: (set) => set.has("mage") && set.has("ranger"),
  },
  {
    id: "shadow",
    name: "暗影收割",
    req: "刺客 + 游侠",
    color: "#34d399",
    desc: "全军暴击率 +18%，宝箱与首领 +30%",
    check: (set) => set.has("rogue") && set.has("ranger"),
  },
  {
    id: "pentagram",
    name: "五圣齐聚",
    req: "3 / 5 种职业",
    color: "#c084fc",
    desc: "全军攻速 +16% / +35%",
    check: (set) => set.size >= 3,
    tierOf: (set) => (set.size >= 5 ? 2 : set.size >= 3 ? 1 : 0),
  },
];

export function computeBonds(slots) {
  const set = new Set();
  for (const h of slots) {
    if (h) set.add(h.id);
  }
  return REALM_BONDS.map((b) => {
    const active = b.check(set);
    const tier = b.tierOf ? b.tierOf(set) : active ? 1 : 0;
    return { ...b, active, tier };
  });
}
