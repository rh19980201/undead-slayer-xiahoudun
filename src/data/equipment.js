// V4.0 Equipment System: 60 Equipment Templates (6 Slots x 10 Templates spanning 6 Rarities),
// 6 Complete Sets (2/4/6-piece bonuses), Enhance (+0..+20), Merge (3->1), Reforge, Dismantle.

export const EQUIP_SLOTS = [
  { id: "weapon", name: "武器" },
  { id: "helm", name: "头盔" },
  { id: "armor", name: "铠甲" },
  { id: "bracer", name: "护腕" },
  { id: "boots", name: "战靴" },
  { id: "accessory", name: "饰品" },
];

export const RARITIES = {
  common: { id: "common", name: "普通", color: "#d4d0c8", mult: 1.0, order: 0 },
  uncommon: { id: "uncommon", name: "优秀", color: "#4cd97b", mult: 1.28, order: 1 },
  rare: { id: "rare", name: "稀有", color: "#4ea8ff", mult: 1.65, order: 2 },
  epic: { id: "epic", name: "史诗", color: "#b778ff", mult: 2.15, order: 3 },
  legendary: { id: "legendary", name: "传说", color: "#ff9d3b", mult: 2.8, order: 4 },
  mythic: { id: "mythic", name: "神话", color: "#ff4858", mult: 3.6, order: 5 },
};

export const RARITY_ORDER = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

export const EQUIP_SETS = {
  qinglong: {
    id: "qinglong",
    name: "青龙套装",
    color: "#3cd9ab",
    bonuses: {
      2: { desc: "攻击 +14%", stats: { atkPct: 0.14 } },
      4: { desc: "技能范围与伤害 +22%", stats: { skillDmg: 0.22 } },
      6: { desc: "青龙圣威：暴击率 +15% · 攻速 +18%", stats: { crit: 0.15, atkSpeed: 0.18 } },
    },
  },
  baihu: {
    id: "baihu",
    name: "白虎套装",
    color: "#e6eefc",
    bonuses: {
      2: { desc: "暴击率 +10%", stats: { crit: 0.1 } },
      4: { desc: "暴击伤害 +45%", stats: { critDmg: 0.45 } },
      6: { desc: "白虎煞星：攻击 +28% · 暴击 +12%", stats: { atkPct: 0.28, crit: 0.12 } },
    },
  },
  zhuque: {
    id: "zhuque",
    name: "朱雀套装",
    color: "#f2561d",
    bonuses: {
      2: { desc: "技能伤害 +16%", stats: { skillDmg: 0.16 } },
      4: { desc: "冷却缩减 +14%", stats: { cdr: 0.14 } },
      6: { desc: "朱雀焚天：攻击 +25% · 技能伤害 +35%", stats: { atkPct: 0.25, skillDmg: 0.35 } },
    },
  },
  xuanwu: {
    id: "xuanwu",
    name: "玄武套装",
    color: "#62c5ff",
    bonuses: {
      2: { desc: "最大生命 +18%", stats: { hpPct: 0.18 } },
      4: { desc: "防御 +25% · 反伤 +20%", stats: { def: 20, thorns: 0.2 } },
      6: { desc: "玄武不动：最大生命 +35% · 护甲 +35", stats: { hpPct: 0.35, def: 35 } },
    },
  },
  leishen: {
    id: "leishen",
    name: "雷神套装",
    color: "#ffdc6b",
    bonuses: {
      2: { desc: "攻速 +12%", stats: { atkSpeed: 0.12 } },
      4: { desc: "冷却缩减 +16% · 移速 +12%", stats: { cdr: 0.16, moveSpeed: 0.12 } },
      6: { desc: "九霄雷怒：技能伤害 +40% · 暴击 +10%", stats: { skillDmg: 0.4, crit: 0.1 } },
    },
  },
  xuemo: {
    id: "xuemo",
    name: "血魔套装",
    color: "#ff5468",
    bonuses: {
      2: { desc: "吸血 +6%", stats: { lifesteal: 0.06 } },
      4: { desc: "生命 +16% · 吸血 +8%", stats: { hpPct: 0.16, lifesteal: 0.08 } },
      6: { desc: "血神不死：攻击 +30% · 吸血 +12%", stats: { atkPct: 0.3, lifesteal: 0.12 } },
    },
  },
};

const SET_KEYS = Object.keys(EQUIP_SETS);

// 60 Distinct Templates (10 per slot!)
const SLOT_TEMPLATES = {
  weapon: [
    ["铁铸朴刀", "common", null, { atk: 14, crit: 0.02 }],
    ["青锋长剑", "uncommon", "qinglong", { atk: 20, crit: 0.03 }],
    ["精钢戟", "uncommon", "baihu", { atk: 22, crit: 0.04 }],
    ["寒铁龙枪", "rare", "xuanwu", { atk: 28, crit: 0.05 }],
    ["雷纹羽扇", "rare", "leishen", { atk: 26, skillDmg: 0.08 }],
    ["血饮断刀", "epic", "xuemo", { atk: 38, lifesteal: 0.04 }],
    ["青龙偃月影", "epic", "qinglong", { atk: 42, crit: 0.06 }],
    ["赤焰龙魂剑", "legendary", "zhuque", { atk: 58, crit: 0.1 }, "fire_dragon"],
    ["方天鬼神戟", "legendary", "baihu", { atk: 62, crit: 0.12 }],
    ["轩辕诛邪剑", "mythic", "leishen", { atk: 88, crit: 0.14, skillDmg: 0.18 }, "fire_dragon"],
  ],
  helm: [
    ["皮制战盔", "common", null, { hp: 38, def: 4 }],
    ["青铜束发冠", "uncommon", "qinglong", { hp: 56, def: 6 }],
    ["虎头铁盔", "uncommon", "baihu", { hp: 62, def: 6 }],
    ["玄铁兜鍪", "rare", "xuanwu", { hp: 90, def: 9 }],
    ["紫电道冠", "rare", "leishen", { hp: 78, cdr: 0.05 }],
    ["血煞面甲", "epic", "xuemo", { hp: 118, lifesteal: 0.03 }],
    ["朱雀羽冠", "epic", "zhuque", { hp: 110, skillDmg: 0.1 }],
    ["白虎战神盔", "legendary", "baihu", { hp: 165, def: 15, crit: 0.06 }],
    ["玄武镇岳盔", "legendary", "xuanwu", { hp: 210, def: 20 }],
    ["九幽帝皇冕", "mythic", "qinglong", { hp: 280, def: 26, atk: 22 }],
  ],
  armor: [
    ["粗布战袍", "common", null, { hp: 52, def: 6 }],
    ["青鳞锁甲", "uncommon", "qinglong", { hp: 76, def: 9 }],
    ["赤铜胸甲", "uncommon", "zhuque", { hp: 82, def: 10 }],
    ["玄武重铠", "rare", "xuanwu", { hp: 120, def: 14 }],
    ["虎啸战袍", "rare", "baihu", { hp: 108, crit: 0.04, def: 11 }],
    ["雷霆道袍", "epic", "leishen", { hp: 142, def: 14, cdr: 0.06 }],
    ["血魔鳞甲", "epic", "xuemo", { hp: 165, def: 16, lifesteal: 0.04 }],
    ["朱雀焚天甲", "legendary", "zhuque", { hp: 220, def: 22, skillDmg: 0.12 }],
    ["玄武霸王铠", "legendary", "xuanwu", { hp: 290, def: 30, thorns: 0.15 }],
    ["太古龙神铠", "mythic", "xuemo", { hp: 380, def: 36, lifesteal: 0.06 }],
  ],
  bracer: [
    ["麻布护腕", "common", null, { atk: 7, atkSpeed: 0.03 }],
    ["精钢护臂", "uncommon", "baihu", { atk: 11, atkSpeed: 0.05 }],
    ["青龙腕甲", "uncommon", "qinglong", { atk: 12, skillDmg: 0.05 }],
    ["赤炎束腕", "rare", "zhuque", { atk: 16, skillDmg: 0.08 }],
    ["惊雷铁腕", "rare", "leishen", { atk: 15, atkSpeed: 0.08 }],
    ["嗜血爪套", "epic", "xuemo", { atk: 24, lifesteal: 0.03 }],
    ["玄甲铁箍", "epic", "xuanwu", { atk: 22, def: 10, thorns: 0.1 }],
    ["白虎利爪", "legendary", "baihu", { atk: 36, critDmg: 0.25, atkSpeed: 0.1 }],
    ["雷神雷臂", "legendary", "leishen", { atk: 34, cdr: 0.1, skillDmg: 0.14 }],
    ["混沌霸王腕", "mythic", "zhuque", { atk: 52, atkSpeed: 0.14, skillDmg: 0.2 }],
  ],
  boots: [
    ["行军草履", "common", null, { moveSpeed: 0.04, hp: 24 }],
    ["鹿皮快靴", "uncommon", "leishen", { moveSpeed: 0.07, hp: 36 }],
    ["追风战靴", "uncommon", "qinglong", { moveSpeed: 0.08, crit: 0.02 }],
    ["赤兔铁蹄", "rare", "zhuque", { moveSpeed: 0.1, atk: 10 }],
    ["寒霜疾靴", "rare", "xuanwu", { moveSpeed: 0.09, def: 6 }],
    ["幽冥影履", "epic", "xuemo", { moveSpeed: 0.13, lifesteal: 0.02 }],
    ["白虎踏雪", "epic", "baihu", { moveSpeed: 0.12, crit: 0.05 }],
    ["御风神靴", "legendary", "leishen", { moveSpeed: 0.16, cdr: 0.08 }],
    ["青龙腾云", "legendary", "qinglong", { moveSpeed: 0.16, skillDmg: 0.1 }],
    ["九霄星步", "mythic", "baihu", { moveSpeed: 0.2, crit: 0.08, atk: 20 }],
  ],
  accessory: [
    ["铜制护符", "common", null, { hp: 25, atk: 5 }],
    ["翡翠勾玉", "uncommon", "qinglong", { atk: 9, skillDmg: 0.04 }],
    ["朱砂腰佩", "uncommon", "zhuque", { atk: 10, crit: 0.03 }],
    ["雷击木牌", "rare", "leishen", { cdr: 0.06, skillDmg: 0.07 }],
    ["玄武龟印", "rare", "xuanwu", { hp: 85, def: 8 }],
    ["血玉指环", "epic", "xuemo", { lifesteal: 0.04, atk: 16 }],
    ["虎符将令", "epic", "baihu", { crit: 0.07, critDmg: 0.18 }],
    ["传国玉玺残", "legendary", "zhuque", { atk: 32, skillDmg: 0.15, hp: 120 }],
    ["龙魂珠", "legendary", "qinglong", { atk: 30, cdr: 0.1, crit: 0.08 }],
    ["九幽神印", "mythic", "xuanwu", { atk: 44, hp: 220, skillDmg: 0.2 }],
  ],
};

export const EQUIP_TEMPLATES = [];
let tplIdx = 1;
for (const [slot, list] of Object.entries(SLOT_TEMPLATES)) {
  for (const [name, rarity, setId, baseStats, uniqueEffect] of list) {
    EQUIP_TEMPLATES.push({
      tplId: `${slot}_${tplIdx++}`,
      name,
      slot,
      rarity,
      setId,
      baseStats,
      uniqueEffect: uniqueEffect || null,
    });
  }
}

const AFFIX_POOL = [
  { key: "atk", label: "攻击", val: (m) => Math.round(6 * m) },
  { key: "hp", label: "生命", val: (m) => Math.round(28 * m) },
  { key: "def", label: "防御", val: (m) => Math.round(4 * m) },
  { key: "crit", label: "暴击", val: (m) => +(0.018 * m).toFixed(3), pct: true },
  { key: "skillDmg", label: "技伤", val: (m) => +(0.03 * m).toFixed(3), pct: true },
  { key: "lifesteal", label: "吸血", val: (m) => +(0.012 * m).toFixed(3), pct: true },
  { key: "cdr", label: "冷却", val: (m) => +(0.02 * m).toFixed(3), pct: true },
];

let nextUid = Date.now() % 1000000;

export function createEquipmentInstance(tpl, enhance = 0) {
  const rar = RARITIES[tpl.rarity];
  const aff = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
  return {
    uid: `eq_${++nextUid}_${Math.floor(Math.random() * 999)}`,
    tplId: tpl.tplId,
    name: tpl.name,
    slot: tpl.slot,
    rarity: tpl.rarity,
    setId: tpl.setId,
    uniqueEffect: tpl.uniqueEffect,
    baseStats: { ...tpl.baseStats },
    enhance,
    stars: 1,
    affix: { key: aff.key, label: aff.label, val: aff.val(rar.mult), pct: Boolean(aff.pct) },
  };
}

export function rollEquipmentDrop(mapTier = 1, mode = "normal") {
  const luck = mode === "hell" ? 0.35 : mode === "boss" ? 0.28 : mode === "treasure" ? 0.22 : 0.08 + mapTier * 0.03;
  const r = Math.random() + luck;
  let rarity = "common";
  if (r > 1.18) rarity = "mythic";
  else if (r > 0.96) rarity = "legendary";
  else if (r > 0.72) rarity = "epic";
  else if (r > 0.48) rarity = "rare";
  else if (r > 0.24) rarity = "uncommon";

  const pool = EQUIP_TEMPLATES.filter((t) => t.rarity === rarity);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? EQUIP_TEMPLATES[0];
  return createEquipmentInstance(chosen, 0);
}

export function getEnhanceCost(item) {
  return 120 + item.enhance * 110 + RARITIES[item.rarity].order * 80;
}

export function getDismantleValue(item) {
  const o = RARITIES[item.rarity].order;
  return { gold: 40 + o * 55 + item.enhance * 35, iron: 2 + o * 3 };
}

export function reforgeItem(item) {
  const rar = RARITIES[item.rarity];
  const aff = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
  item.affix = { key: aff.key, label: aff.label, val: aff.val(rar.mult * (1 + Math.random() * 0.3)), pct: Boolean(aff.pct) };
  return item;
}

export function mergeNextRarity(rarity) {
  const idx = RARITY_ORDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  const next = RARITY_ORDER[idx + 1];
  const pool = EQUIP_TEMPLATES.filter((t) => t.rarity === next);
  return createEquipmentInstance(pool[Math.floor(Math.random() * pool.length)], 0);
}

/** Aggregate stats & active 2/4/6 set bonuses from equipped items. */
export function computeGearStats(equippedMap) {
  const out = {
    atk: 0, hp: 0, def: 0, crit: 0, critDmg: 0, atkSpeed: 0,
    skillDmg: 0, moveSpeed: 0, lifesteal: 0, cdr: 0, thorns: 0,
    atkPct: 0, hpPct: 0,
    fireDragonProc: false,
    setCounts: {},
    activeSets: [],
  };

  for (const item of Object.values(equippedMap ?? {})) {
    if (!item) continue;
    const enhMult = 1 + (item.enhance ?? 0) * 0.08 + ((item.stars ?? 1) - 1) * 0.12;
    for (const [k, v] of Object.entries(item.baseStats ?? {})) {
      if (k === "atk" || k === "hp" || k === "def") out[k] += Math.round(v * enhMult);
      else out[k] = (out[k] ?? 0) + v * (1 + (item.enhance ?? 0) * 0.015);
    }
    if (item.affix) {
      out[item.affix.key] = (out[item.affix.key] ?? 0) + item.affix.val;
    }
    if (item.uniqueEffect === "fire_dragon") out.fireDragonProc = true;
    if (item.setId) {
      out.setCounts[item.setId] = (out.setCounts[item.setId] ?? 0) + 1;
    }
  }

  for (const [sid, cnt] of Object.entries(out.setCounts)) {
    const setDef = EQUIP_SETS[sid];
    if (!setDef) continue;
    for (const req of [2, 4, 6]) {
      if (cnt >= req) {
        const b = setDef.bonuses[req];
        out.activeSets.push({ name: setDef.name, req, desc: b.desc, color: setDef.color });
        for (const [k, v] of Object.entries(b.stats)) {
          out[k] = (out[k] ?? 0) + v;
        }
      }
    }
  }
  return out;
}

export function getSetKeys() {
  return SET_KEYS;
}
