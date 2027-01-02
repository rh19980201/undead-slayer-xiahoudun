// 《铁壁防线 / IRON BULWARK》V5.0 — Offline Save & 24-Node Permanent Memory Upgrade System

export const SAVE_KEY = "iron_bulwark_v5";

export const MEMORY_TABS = [
  { id: "wall", label: "城防" },
  { id: "soldiers", label: "兵种" },
  { id: "heroes", label: "英雄" },
  { id: "shop", label: "商店" },
];

// 24 Permanent Meta Upgrades (6 per tab)
export const MEMORY_NODES = [
  // Wall / Bastion (6)
  { id: "wall_dmg", tab: "wall", name: "守城誓约", max: 10, baseCost: 12, step: 8, perLv: 3, unit: "%", desc: (v) => `全军伤害 +${v}%` },
  { id: "wall_spd", tab: "wall", name: "轮班节奏", max: 8, baseCost: 14, step: 10, perLv: 3, unit: "%", desc: (v) => `全军攻速 +${v}%` },
  { id: "wall_hp", tab: "wall", name: "钢筋地基", max: 6, baseCost: 10, step: 9, perLv: 15, unit: "", desc: (v) => `初始城防与上限 +${v}` },
  { id: "wall_shield", tab: "wall", name: "外环屏障", max: 5, baseCost: 16, step: 12, perLv: 10, unit: "", desc: (v) => `开局护盾与上限 +${v}` },
  { id: "wall_shock_init", tab: "wall", name: "余温", max: 5, baseCost: 16, step: 12, perLv: 12, unit: "%", desc: (v) => `初始震荡波充能 +${v}%` },
  { id: "wall_shock_rate", tab: "wall", name: "蓄能站", max: 5, baseCost: 20, step: 14, perLv: 10, unit: "%", desc: (v) => `自然与击杀充能 +${v}%` },

  // Soldier Class Mastery (6)
  { id: "sol_rifle", tab: "soldiers", name: "步枪专精", max: 6, baseCost: 14, step: 10, perLv: 8, unit: "%", desc: (v, lv) => `民兵/步枪伤害 +${v}%，暴击 +${lv}%` },
  { id: "sol_shotgun", tab: "soldiers", name: "霰弹专精", max: 6, baseCost: 14, step: 10, perLv: 8, unit: "%", desc: (v, lv) => `霰弹兵伤害 +${v}%，击退 +${lv * 4}%` },
  { id: "sol_sniper", tab: "soldiers", name: "狙击专精", max: 6, baseCost: 16, step: 12, perLv: 8, unit: "%", desc: (v, lv) => `狙击手伤害 +${v}%，暴击 +${lv}%` },
  { id: "sol_cryo", tab: "soldiers", name: "冰霜专精", max: 6, baseCost: 16, step: 12, perLv: 8, unit: "%", desc: (v, lv) => `冰霜兵伤害 +${v}%，减速 +${lv * 2}%` },
  { id: "sol_tesla", tab: "soldiers", name: "电磁专精", max: 6, baseCost: 16, step: 12, perLv: 8, unit: "%", desc: (v, lv) => `电磁兵伤害 +${v}%，暴击 +${lv}%` },
  { id: "sol_support", tab: "soldiers", name: "爆破工程", max: 6, baseCost: 18, step: 12, perLv: 8, unit: "%", desc: (v, lv) => `爆破/工程伤害 +${v}%，维修 +${lv}` },

  // Hero & Tactical Mastery (6)
  { id: "hero_dmg", tab: "heroes", name: "指挥官共鸣", max: 6, baseCost: 18, step: 12, perLv: 8, unit: "%", desc: (v) => `英雄伤害 +${v}%` },
  { id: "hero_cdr", tab: "heroes", name: "战术疾速", max: 6, baseCost: 20, step: 14, perLv: 5, unit: "%", desc: (v) => `英雄技能冷却 -${v}%` },
  { id: "hero_syn", tab: "heroes", name: "双雄协同", max: 5, baseCost: 22, step: 16, perLv: 15, unit: "%", desc: (v) => `羁绊联动加成 +${v}%` },
  { id: "hero_boss", tab: "heroes", name: "破绽猎手", max: 5, baseCost: 18, step: 14, perLv: 15, unit: "%", desc: (v) => `首领与弱点伤害 +${v}%` },
  { id: "hero_crate", tab: "heroes", name: "空投信标", max: 5, baseCost: 16, step: 12, perLv: 12, unit: "%", desc: (v) => `补给箱与英雄箱伤害 +${v}%` },
  { id: "hero_turret", tab: "heroes", name: "炮台超频", max: 6, baseCost: 18, step: 12, perLv: 10, unit: "%", desc: (v) => `电弧塔/霜环塔伤害 +${v}%` },

  // Shop & Economy (6)
  { id: "shop_start", tab: "shop", name: "战备预算", max: 6, baseCost: 12, step: 10, perLv: 35, unit: "", desc: (v) => `开局晶核 +${v}` },
  { id: "shop_drop", tab: "shop", name: "晶核提纯", max: 6, baseCost: 14, step: 12, perLv: 10, unit: "%", desc: (v) => `击杀晶核掉落 +${v}%` },
  { id: "shop_disc", tab: "shop", name: "后勤折扣", max: 5, baseCost: 18, step: 14, perLv: 4, unit: "%", desc: (v) => `战备商店价格 -${v}%` },
  { id: "shop_cap", tab: "shop", name: "初始扩编", max: 2, baseCost: 35, step: 45, perLv: 1, unit: "", desc: (v) => `初始士兵上限 +${v}` },
  { id: "shop_mem", tab: "shop", name: "记忆回响", max: 6, baseCost: 22, step: 16, perLv: 10, unit: "%", desc: (v) => `战局记忆获取 +${v}%` },
  { id: "shop_repair", tab: "shop", name: "应急维修", max: 5, baseCost: 16, step: 12, perLv: 6, unit: "", desc: (v) => `每波结束回复城防 +${v}` },
];

export const MEMORY_NODE_MAP = Object.fromEntries(MEMORY_NODES.map((n) => [n.id, n]));

export function createDefaultSave() {
  return {
    version: 5,
    memory: 0,
    totalMemoryEarned: 0,
    tech: {},
    selectedSector: 0,
    mode: "standard",
    unlockedSector: 0,
    unlockAllSectors: false,
    autoAim: false,
    autoShock: false,
    speedIdx: 1,
    muted: false,
    tutorialDone: false,
    records: {},
    stats: {
      runs: 0,
      clears: 0,
      kills: 0,
      bossKills: 0,
      cratesBroken: 0,
      bestDps: 0,
    },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    const base = createDefaultSave();
    return {
      ...base,
      ...parsed,
      tech: { ...(parsed.tech || {}) },
      records: { ...(parsed.records || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

export function getNodeLevel(save, id) {
  return Math.max(0, Math.min(MEMORY_NODE_MAP[id]?.max ?? 0, save.tech?.[id] ?? 0));
}

export function getNodeCost(node, lv) {
  return node.baseCost + lv * node.step;
}

export function getTotalTechPoints(save) {
  let sum = 0;
  for (const n of MEMORY_NODES) sum += getNodeLevel(save, n.id);
  return sum;
}

export function getMaxTechPoints() {
  let sum = 0;
  for (const n of MEMORY_NODES) sum += n.max;
  return sum;
}

export function buyMemoryNode(save, id) {
  const node = MEMORY_NODE_MAP[id];
  if (!node) return false;
  const lv = getNodeLevel(save, id);
  if (lv >= node.max) return false;
  const cost = getNodeCost(node, lv);
  if (save.memory < cost) return false;
  save.memory -= cost;
  save.tech[id] = lv + 1;
  writeSave(save);
  return true;
}

export function autoUpgradeMemory(save) {
  let bought = 0;
  while (bought < 200) {
    let best = null;
    let bestCost = Infinity;
    for (const node of MEMORY_NODES) {
      const lv = getNodeLevel(save, node.id);
      if (lv >= node.max) continue;
      const cost = getNodeCost(node, lv);
      if (cost <= save.memory && cost < bestCost) {
        best = node;
        bestCost = cost;
      }
    }
    if (!best) break;
    save.memory -= bestCost;
    save.tech[best.id] = getNodeLevel(save, best.id) + 1;
    bought++;
  }
  if (bought > 0) writeSave(save);
  return bought;
}

export function resetMemory(save) {
  let refund = 0;
  for (const node of MEMORY_NODES) {
    const lv = getNodeLevel(save, node.id);
    for (let i = 0; i < lv; i++) refund += getNodeCost(node, i);
  }
  save.memory += refund;
  save.tech = {};
  writeSave(save);
  return refund;
}

export function computeMetaBonuses(save) {
  const g = (id) => getNodeLevel(save, id);
  return {
    dmgMult: g("wall_dmg") * 0.03,
    fireRate: g("wall_spd") * 0.03,
    wallHp: g("wall_hp") * 15,
    wallShield: g("wall_shield") * 10,
    shockInit: g("wall_shock_init") * 12,
    shockRate: g("wall_shock_rate") * 0.1,
    classDmg: {
      militia: g("sol_rifle") * 0.08,
      rifle: g("sol_rifle") * 0.08,
      shotgun: g("sol_shotgun") * 0.08,
      sniper: g("sol_sniper") * 0.08,
      cryo: g("sol_cryo") * 0.08,
      tesla: g("sol_tesla") * 0.08,
      mortar: g("sol_support") * 0.08,
      engineer: g("sol_support") * 0.08,
    },
    classCrit: {
      militia: g("sol_rifle") * 0.01,
      rifle: g("sol_rifle") * 0.01,
      sniper: g("sol_sniper") * 0.01,
      tesla: g("sol_tesla") * 0.01,
    },
    shotgunKb: g("sol_shotgun") * 0.04,
    cryoSlowBonus: g("sol_cryo") * 0.02,
    repairBonus: g("sol_support"),
    heroDmg: g("hero_dmg") * 0.08,
    heroCdr: g("hero_cdr") * 0.05,
    synBoost: 1 + g("hero_syn") * 0.15,
    bossMult: g("hero_boss") * 0.15,
    crateMult: g("hero_crate") * 0.12,
    turretMult: g("hero_turret") * 0.1,
    startCores: g("shop_start") * 35,
    coreMult: g("shop_drop") * 0.1,
    shopDiscount: g("shop_disc") * 0.04,
    extraCap: g("shop_cap"),
    memMult: 1 + g("shop_mem") * 0.1,
    waveRepair: g("shop_repair") * 6,
  };
}

export function exportSaveCode(save) {
  const json = JSON.stringify(save);
  try {
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "IB5:" + btoa(bin);
  } catch {
    return json;
  }
}

export function importSaveCode(code) {
  const trimmed = String(code || "").trim();
  if (!trimmed) throw new Error("empty");
  let json = trimmed;
  if (trimmed.startsWith("IB5:")) {
    const bin = atob(trimmed.slice(4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    json = new TextDecoder().decode(bytes);
  }
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object") throw new Error("invalid");
  const base = createDefaultSave();
  return {
    ...base,
    ...parsed,
    version: 5,
    tech: { ...(parsed.tech || {}) },
    records: { ...(parsed.records || {}) },
    stats: { ...base.stats, ...(parsed.stats || {}) },
  };
}
