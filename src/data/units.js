// 《铁壁防线 / IRON BULWARK》V5.0 — Soldiers, Heroes, Turrets, Synergies, Shop Items & Relics

export const TAG_LABELS = {
  assault: { label: "突击", color: "#ffd25a" },
  heavy: { label: "重火", color: "#ff8c42" },
  control: { label: "控场", color: "#5cd8ff" },
  arc: { label: "电弧", color: "#36e2c4" },
  blast: { label: "爆破", color: "#ff665c" },
  precision: { label: "精确", color: "#b184ff" },
  shield: { label: "护盾", color: "#6ee7b7" },
};

// 8 Soldier classes (starter Militia + 7 recruitable/promotable classes)
export const SOLDIERS = [
  {
    id: "militia",
    name: "民兵",
    role: "远程先遣",
    tags: ["assault"],
    color: "#5fa8d3",
    dmg: 6,
    interval: 0.72,
    range: 520,
    crit: 0.08,
    bulletSpeed: 560,
    burst: 1,
    projectile: "tracer",
    crateHp: 14,
    desc: "轻型制式步枪，稳健过渡并可晋升强化",
  },
  {
    id: "rifle",
    name: "步枪兵",
    role: "连射突击",
    tags: ["assault"],
    color: "#f0b63a",
    dmg: 7,
    interval: 0.62,
    range: 540,
    crit: 0.14,
    bulletSpeed: 640,
    burst: 3,
    projectile: "tracer",
    crateHp: 18,
    desc: "三连发高射速点射，暴击手感极佳",
  },
  {
    id: "shotgun",
    name: "霰弹兵",
    role: "近墙压制",
    tags: ["heavy"],
    color: "#ff8c42",
    dmg: 6,
    interval: 1.05,
    range: 360,
    crit: 0.1,
    bulletSpeed: 520,
    pellets: 5,
    knockback: 15,
    projectile: "pellet",
    crateHp: 24,
    desc: "扇形 5 颗钢珠齐射，强力击退逼近尸潮",
  },
  {
    id: "sniper",
    name: "狙击手",
    role: "穿甲点杀",
    tags: ["precision"],
    color: "#b184ff",
    dmg: 28,
    interval: 1.48,
    range: 620,
    crit: 0.25,
    bulletSpeed: 980,
    pierce: 3,
    bossMult: 1.4,
    crateMult: 1.4,
    projectile: "rail",
    crateHp: 28,
    desc: "高速穿透弹贯穿 3 名敌人，对首领与补给箱 +40% 伤害",
  },
  {
    id: "cryo",
    name: "冰霜兵",
    role: "寒流控场",
    tags: ["control"],
    color: "#5cd8ff",
    dmg: 9,
    interval: 0.92,
    range: 500,
    crit: 0.1,
    bulletSpeed: 500,
    chillSec: 2.6,
    chillSlow: 0.42,
    splash: 34,
    projectile: "cryo",
    crateHp: 24,
    desc: "液氮冰晶弹减速敌群 42%，配合电弧触发超导",
  },
  {
    id: "tesla",
    name: "电磁兵",
    role: "连锁电弧",
    tags: ["arc"],
    color: "#36e2c4",
    dmg: 12,
    interval: 1.08,
    range: 490,
    crit: 0.12,
    chainCount: 4,
    chainRange: 105,
    armorShred: true,
    projectile: "arc",
    crateHp: 26,
    desc: "高能电弧跳弹 4 个目标，无视护盾尸正面减伤",
  },
  {
    id: "mortar",
    name: "爆破兵",
    role: "焦土范围",
    tags: ["blast"],
    color: "#ea4348",
    dmg: 20,
    interval: 1.62,
    range: 560,
    crit: 0.1,
    bulletSpeed: 390,
    splash: 66,
    burnSec: 3.0,
    burnDps: 5,
    projectile: "mortar",
    crateHp: 28,
    desc: "抛射燃烧榴弹轰炸大片敌群并附加灼烧",
  },
  {
    id: "engineer",
    name: "工程兵",
    role: "城防维修",
    tags: ["shield"],
    color: "#6ee7b7",
    dmg: 8,
    interval: 0.88,
    range: 480,
    crit: 0.08,
    bulletSpeed: 540,
    repairEvery: 6.0,
    repairHp: 5,
    repairShield: 6,
    projectile: "rivet",
    crateHp: 26,
    desc: "等离子铆钉射流，每 6 秒修复城防 +5 并补充 +6 护盾",
  },
];

export const SOLDIER_MAP = Object.fromEntries(SOLDIERS.map((s) => [s.id, s]));

// Recruitable soldier pool from regular crates (excludes militia so crates feel exciting)
export const RECRUIT_POOL = SOLDIERS.filter((s) => s.id !== "militia").map((s) => s.id);

// 6 Commander Heroes (up to 2 deployed from golden Hero Crates on Wave 2 & Wave 4)
export const HEROES = [
  {
    id: "baiya",
    name: "白鸦",
    title: "战术指挥",
    tags: ["assault", "precision"],
    color: "#ffd25a",
    dmg: 14,
    interval: 0.42,
    crit: 0.2,
    burst: 2,
    projectile: "tracer_gold",
    skillName: "饱和标记",
    skillCd: 16,
    skillDesc: "标记全场敌军 5 秒，使其承受伤害 +35%",
    desc: "双持战术连射步枪，指挥全军集火标靶",
  },
  {
    id: "tiezhen",
    name: "铁砧",
    title: "重盾工兵",
    tags: ["heavy", "shield"],
    color: "#ff9b42",
    dmg: 22,
    interval: 0.84,
    crit: 0.12,
    pellets: 4,
    knockback: 22,
    projectile: "pellet",
    skillName: "应急壁垒",
    skillCd: 18,
    skillDesc: "立刻获得 +24 城防护盾并击退近墙全部敌军",
    desc: "重型防空霰弹炮，强力震退与城防加固专家",
  },
  {
    id: "lingdu",
    name: "零度",
    title: "极寒特工",
    tags: ["control", "precision"],
    color: "#5cd8ff",
    dmg: 26,
    interval: 0.92,
    crit: 0.2,
    pierce: 4,
    chillSec: 3.0,
    chillSlow: 0.48,
    projectile: "cryo_lance",
    skillName: "绝对零域",
    skillCd: 20,
    skillDesc: "冻结道路上全部敌人 3.2 秒并造成极寒爆裂伤害",
    desc: "穿透冰棱磁轨枪，掌控全场节奏",
  },
  {
    id: "chihu",
    name: "赤狐",
    title: "爆破专家",
    tags: ["blast", "assault"],
    color: "#ff5c5c",
    dmg: 28,
    interval: 1.05,
    crit: 0.15,
    splash: 58,
    burnSec: 3.0,
    burnDps: 8,
    projectile: "missile",
    skillName: "地毯轰炸",
    skillCd: 19,
    skillDesc: "呼叫 7 枚战术航弹覆盖道路造成范围重创与灼烧",
    desc: "微缩制导火箭巢，清理尸潮核心输出",
  },
  {
    id: "leisun",
    name: "雷隼",
    title: "磁轨游侠",
    tags: ["arc", "precision"],
    color: "#36e2c4",
    dmg: 32,
    interval: 0.98,
    crit: 0.24,
    chainCount: 5,
    chainRange: 120,
    armorShred: true,
    projectile: "arc_hi",
    skillName: "天穹雷柱",
    skillCd: 18,
    skillDesc: "召唤 5 道轨道雷柱轰击血量最高的敌军与首领",
    desc: "高压磁轨连锁电弧，专克重甲与首领弱点",
  },
  {
    id: "chiyi",
    name: "炽翼",
    title: "战地支援",
    tags: ["assault", "shield"],
    color: "#6ee7b7",
    dmg: 16,
    interval: 0.52,
    crit: 0.15,
    burst: 2,
    projectile: "rivet",
    skillName: "过载激发",
    skillCd: 18,
    skillDesc: "全军攻速 +55% 持续 5 秒，并修复城防 +14 生命",
    desc: "等离子速射器与战场超频支援光环",
  },
];

export const HERO_MAP = Object.fromEntries(HEROES.map((h) => [h.id, h]));

// 2 Buildable / Upgradeable Wall Bastion Turrets
export const TURRETS = {
  arc: {
    id: "arc",
    name: "电弧塔",
    side: "左侧",
    color: "#36e2c4",
    baseLv: 1,
    maxLv: 6,
    buildCost: 0,
    baseCost: 75,
    costStep: 55,
    desc: "高速拦截近敌，Lv.2 起连锁跳跃，无视护盾减伤",
    statsAt(lv) {
      const l = Math.max(1, lv);
      return {
        dmg: 6 + (l - 1) * 5,
        interval: Math.max(0.45, 0.92 - (l - 1) * 0.08),
        targets: l >= 6 ? 4 : l >= 4 ? 3 : l >= 2 ? 2 : 1,
        slowSec: l >= 4 ? 1.1 : 0,
        range: 360 + l * 18,
      };
    },
    milestones: [
      { lv: 2, label: "跳电", desc: "连锁打击 2 名目标" },
      { lv: 4, label: "磁暴", desc: "3 目标并附带 1.1s 麻痹减速" },
      { lv: 6, label: "连锁雷暴", desc: "4 目标暴伤 +40%" },
    ],
  },
  frost: {
    id: "frost",
    name: "霜环塔",
    side: "右侧",
    color: "#5cd8ff",
    baseLv: 0,
    maxLv: 6,
    buildCost: 90,
    baseCost: 85,
    costStep: 60,
    desc: "释放寒潮环脉冲，大范围减速逼近尸群并提高易伤",
    statsAt(lv) {
      const l = Math.max(1, lv);
      return {
        dmg: 5 + (l - 1) * 4,
        interval: Math.max(0.95, 1.65 - (l - 1) * 0.12),
        targets: l >= 6 ? 9 : l >= 4 ? 6 : l >= 2 ? 5 : 3,
        slowSec: l >= 4 ? 2.4 : 1.5,
        vulnBonus: l >= 4 ? 0.18 : 0.08,
        range: 250 + l * 28,
      };
    },
    milestones: [
      { lv: 2, label: "寒潮扩域", desc: "霜环半径大幅扩大，波及 5 目标" },
      { lv: 4, label: "深冻易伤", desc: "深冻 2.4s 并附加 +18% 易伤" },
      { lv: 6, label: "极寒冰环", desc: "冻结近墙最多 9 名目标" },
    ],
  },
};

export function getTurretUpgradeCost(id, currentLv) {
  const t = TURRETS[id];
  if (!t) return 9999;
  if (currentLv <= 0) return t.buildCost;
  return Math.round(t.baseCost + (currentLv - 1) * t.costStep + Math.pow(currentLv, 1.55) * 14);
}

// 6 Tactical Synergies (Bonds)
export const SYNERGIES = [
  {
    id: "assault",
    name: "火力倾泻",
    tag: "assault",
    req: "突击 2/4",
    tiers: [2, 4],
    desc: "突击单位达 2/4 名：全军攻速 +15% / +35%",
    color: "#ffd25a",
    check(counts) {
      const n = counts.assault || 0;
      const tier = n >= 4 ? 2 : n >= 2 ? 1 : 0;
      return { active: tier > 0, tier, count: n, max: 4 };
    },
  },
  {
    id: "heavy",
    name: "钢铁洪流",
    tag: "heavy",
    req: "重火 2/3",
    tiers: [2, 3],
    desc: "重火单位达 2/3 名：近墙增伤 +30% / +65%，击退增强",
    color: "#ff8c42",
    check(counts) {
      const n = counts.heavy || 0;
      const tier = n >= 3 ? 2 : n >= 2 ? 1 : 0;
      return { active: tier > 0, tier, count: n, max: 3 };
    },
  },
  {
    id: "superconduct",
    name: "极寒超导",
    tag: "control",
    req: "控场+电弧",
    tiers: [1],
    desc: "控场与电弧各≥1名：受减速目标承受电弧伤害 +55% 并脆裂",
    color: "#36e2c4",
    check(counts) {
      const ok = (counts.control || 0) >= 1 && (counts.arc || 0) >= 1;
      return { active: ok, tier: ok ? 1 : 0, count: Math.min(1, counts.control || 0) + Math.min(1, counts.arc || 0), max: 2 };
    },
  },
  {
    id: "scorched",
    name: "焦土轰炸",
    tag: "blast",
    req: "爆破 2/3",
    tiers: [2, 3],
    desc: "爆破单位达 2/3 名：爆炸范围 +28% / +48%，灼烧加强",
    color: "#ea4348",
    check(counts) {
      const n = counts.blast || 0;
      const tier = n >= 3 ? 2 : n >= 2 ? 1 : 0;
      return { active: tier > 0, tier, count: n, max: 3 };
    },
  },
  {
    id: "precision",
    name: "精准猎杀",
    tag: "precision",
    req: "精确 2/3",
    tiers: [2, 3],
    desc: "精确单位达 2/3 名：全军暴击 +16% / +28%，首领箱体 +30%",
    color: "#b184ff",
    check(counts) {
      const n = counts.precision || 0;
      const tier = n >= 3 ? 2 : n >= 2 ? 1 : 0;
      return { active: tier > 0, tier, count: n, max: 3 };
    },
  },
  {
    id: "bulwark",
    name: "壁垒协防",
    tag: "shield",
    req: "护盾 2",
    tiers: [2],
    desc: "护盾单位达 2 名：每波开局 +20 护盾，城防减伤 20%",
    color: "#6ee7b7",
    check(counts) {
      const n = counts.shield || 0;
      const ok = n >= 2;
      return { active: ok, tier: ok ? 1 : 0, count: n, max: 2 };
    },
  },
];

export function computeActiveSynergies(soldiers, heroes) {
  const counts = {};
  for (const s of soldiers) {
    const def = SOLDIER_MAP[s.id];
    if (!def) continue;
    for (const tag of def.tags) counts[tag] = (counts[tag] || 0) + 1;
  }
  for (const h of heroes) {
    const def = HERO_MAP[h.id];
    if (!def) continue;
    for (const tag of def.tags) counts[tag] = (counts[tag] || 0) + 1;
  }
  return SYNERGIES.map((syn) => ({ ...syn, ...syn.check(counts) }));
}

// 12 Shop Items (6 Base + 6 Crafted Advanced / Mythic with auto-synthesis!)
export const SHOP_ITEMS = [
  // Base (60-95)
  { id: "copper", name: "赤铜片", tier: "base", cost: 65, color: "#ff8c42", stats: { dmgMult: 0.18 }, desc: "全军伤害 +18%" },
  { id: "hummingbird", name: "蜂鸟轮", tier: "base", cost: 72, color: "#36e2c4", stats: { fireRate: 0.18 }, desc: "全军攻速 +18%" },
  { id: "hunter_mark", name: "猎痕", tier: "base", cost: 85, color: "#ea4348", stats: { crit: 0.15 }, desc: "全军暴击率 +15%" },
  { id: "frost_shard", name: "冻雨晶", tier: "base", cost: 75, color: "#5cd8ff", stats: { chillBonus: 0.15 }, desc: "普攻附带寒意减速 15%" },
  { id: "pulse_core", name: "脉冲芯", tier: "base", cost: 88, color: "#f0b63a", stats: { chainChance: 0.22 }, desc: "攻击 22% 概率溅射电弧" },
  { id: "patrol_lamp", name: "巡灯", tier: "base", cost: 78, color: "#6ee7b7", stats: { coreBonus: 0.25 }, desc: "晶核掉落 +25%，每波回城防 +5" },

  // Crafted / Advanced & Mythic
  {
    id: "scorch_sun",
    name: "焦日",
    tier: "adv",
    cost: 210,
    recipe: ["copper", "hunter_mark"],
    color: "#ff5c5c",
    stats: { dmgMult: 0.36, crit: 0.22, critDmg: 0.35 },
    desc: "合成[赤铜+猎痕]：伤害+36%，暴击+22%，暴伤+35%",
  },
  {
    id: "swift_wing",
    name: "疾羽",
    tier: "adv",
    cost: 225,
    recipe: ["hummingbird", "pulse_core"],
    color: "#36e2c4",
    stats: { fireRate: 0.34, chainChance: 0.35 },
    desc: "合成[蜂鸟+脉冲]：攻速+34%，35%触发连锁电弧",
  },
  {
    id: "frost_flask",
    name: "霜月瓶",
    tier: "adv",
    cost: 215,
    recipe: ["frost_shard", "patrol_lamp"],
    color: "#5cd8ff",
    stats: { chillBonus: 0.3, coreBonus: 0.4, wallRegen: 8 },
    desc: "合成[冻雨+巡灯]：强力减速，晶核+40%，波次回血+8",
  },
  {
    id: "star_goggle",
    name: "逐星目镜",
    tier: "adv",
    cost: 235,
    recipe: ["hunter_mark", "hummingbird"],
    color: "#b184ff",
    stats: { crit: 0.26, fireRate: 0.28, bossMult: 0.28 },
    desc: "合成[猎痕+蜂鸟]：暴击+26%，攻速+28%，首领增伤+28%",
  },
  {
    id: "permafrost",
    name: "永冻极光",
    tier: "mythic",
    cost: 340,
    recipe: ["frost_shard", "pulse_core"],
    color: "#7dd3fc",
    stats: { chillBonus: 0.42, chainChance: 0.5, dmgMult: 0.28 },
    desc: "神话[冻雨+脉冲]：群冻超导电弧，伤害+28%",
  },
  {
    id: "dawn_vault",
    name: "曙光宝库",
    tier: "mythic",
    cost: 320,
    recipe: ["copper", "patrol_lamp"],
    color: "#ffd25a",
    stats: { dmgMult: 0.32, coreBonus: 0.5, wallRegen: 12, shieldGain: 18 },
    desc: "神话[赤铜+巡灯]：伤害+32%，晶核+50%，波次回血护盾",
  },
];

export const SHOP_ITEM_MAP = Object.fromEntries(SHOP_ITEMS.map((it) => [it.id, it]));

export function findCraftRecipe(ownedIds, incomingId) {
  for (const out of SHOP_ITEMS) {
    if (!out.recipe) continue;
    const [a, b] = out.recipe;
    if (incomingId === a && ownedIds.includes(b)) return { result: out, consume: b };
    if (incomingId === b && ownedIds.includes(a)) return { result: out, consume: a };
  }
  return null;
}

// 15 Roguelite 3-Choice Relics (from Airdrop Crates & Wave Milestones)
export const RELICS = [
  { id: "ext_mag", name: "连发弹匣", tag: "火力", color: "#ffd25a", desc: "全军攻速 +18%", apply(b) { b.fireRate += 0.18; } },
  { id: "ap_rounds", name: "穿甲弹头", tag: "破甲", color: "#b184ff", desc: "全军伤害 +20%，对防暴盾尸无视减伤", apply(b) { b.dmgMult += 0.2; b.ignoreArmor = true; } },
  { id: "he_shell", name: "高爆弹药", tag: "爆破", color: "#ea4348", desc: "所有攻击 25% 概率小范围爆炸", apply(b) { b.splashChance = Math.min(1, b.splashChance + 0.25); } },
  { id: "over_coil", name: "过载线圈", tag: "电弧", color: "#36e2c4", desc: "震荡波充能速度 +30%，伤害 +35%", apply(b) { b.shockCharge += 0.3; b.shockDmg += 0.35; } },
  { id: "ln2_casing", name: "液氮弹壳", tag: "控场", color: "#5cd8ff", desc: "命中敌人 30% 概率减速 2 秒", apply(b) { b.chillChance = Math.min(1, b.chillChance + 0.3); } },
  { id: "thermal_scope", name: "热成像镜", tag: "暴击", color: "#ff8c42", desc: "暴击率 +14%，暴击伤害 +35%", apply(b) { b.crit += 0.14; b.critDmg += 0.35; } },
  { id: "shock_amp", name: "震荡增幅", tag: "控制", color: "#36e2c4", desc: "震荡波击退距离 +45% 并回复 8 城防", apply(b) { b.shockKb += 0.45; b.shockHeal += 8; } },
  { id: "drop_breaker", name: "空投破甲", tag: "补给", color: "#ffd25a", desc: "对补给箱与英雄箱伤害 +55%", apply(b) { b.crateMult += 0.55; } },
  { id: "squad_plus", name: "阵地扩编", tag: "编队", color: "#6ee7b7", desc: "士兵上限 +1，立刻增派 1 名步枪兵", apply(b, eng) { eng.expandSquad(1, true); } },
  { id: "field_weld", name: "紧急焊补", tag: "城防", color: "#6ee7b7", desc: "城防上限 +24，立刻回复 30 生命与 20 护盾", apply(b, eng) { eng.healWall(30, 24, 20); } },
  { id: "bounty_radar", name: "赏金雷达", tag: "经济", color: "#f0b63a", desc: "击杀晶核 +30%，立刻获得 +120 晶核", apply(b, eng) { b.coreMult += 0.3; eng.cores += 120; } },
  { id: "turret_oc", name: "超频炮台", tag: "塔防", color: "#5cd8ff", desc: "电弧塔与霜环塔攻速 +35%、伤害 +35%", apply(b) { b.turretMult += 0.35; } },
  { id: "boss_slayer", name: "破绽猎印", tag: "首领", color: "#ea4348", desc: "对首领与弱点伤害 +42%", apply(b) { b.bossMult += 0.42; } },
  { id: "focus_lens", name: "裂帆炮镜", tag: "诅咒", color: "#b184ff", cursed: true, desc: "手动集火伤害 +32%，非集火 -10%", apply(b) { b.focusBonus += 0.32; b.nonFocusPenalty += 0.1; } },
  { id: "tsunami_cell", name: "海啸电池", tag: "诅咒", color: "#36e2c4", cursed: true, desc: "释放震荡波返还 28% 能量，伤害 -18%", apply(b) { b.shockRefund = Math.min(0.45, b.shockRefund + 0.28); b.shockDmg -= 0.18; } },
];

export const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
