// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Offline Save & Permanent Citadel Progression
export const SAVE_KEY = "citadel_watch_3d_v6";

export const CITADEL_UPGRADES = [
  { id: "gate_hp", name: "城门加固", max: 8, base: 18, step: 14, per: 20, desc: (v) => `圣堡城门上限 +${v}` },
  { id: "init_soul", name: "军需储备", max: 8, base: 20, step: 15, per: 15, desc: (v) => `开局魂晶 +${v}` },
  { id: "trap_dmg", name: "机关大师", max: 8, base: 22, step: 16, per: 12, desc: (v) => `地刺与火药桶伤害 +${v}%` },
  { id: "mana_rate", name: "奥术涌泉", max: 8, base: 22, step: 16, per: 10, desc: (v) => `法术魔力回复 +${v}%` },
];

export function createDefaultSave() {
  return {
    version: 6,
    crests: 60, // small starter crests so player can try upgrades right away
    totalCrests: 60,
    heroRanks: { knight: 1, barbarian: 1, mage: 1, rogue: 1, ranger: 1 },
    citadel: { gate_hp: 0, init_soul: 0, trap_dmg: 0, mana_rate: 0 },
    selectedChapter: 0,
    unlockedChapter: 0,
    unlockAllChapters: false,
    speedIdx: 0, // 0 -> 1x, 1 -> 1.5x, 2 -> 2x
    muted: false,
    records: {},
    stats: { runs: 0, clears: 0, kills: 0, merges: 0, bossKills: 0 },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const p = JSON.parse(raw);
    const b = createDefaultSave();
    return {
      ...b,
      ...p,
      heroRanks: { ...b.heroRanks, ...(p.heroRanks || {}) },
      citadel: { ...b.citadel, ...(p.citadel || {}) },
      records: { ...(p.records || {}) },
      stats: { ...b.stats, ...(p.stats || {}) },
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota errors in restricted webviews
  }
}

export function getHeroRankCost(rank) {
  return 22 + (rank - 1) * 20;
}

export function upgradeHeroRank(save, heroId) {
  const cur = save.heroRanks[heroId] ?? 1;
  if (cur >= 10) return false;
  const cost = getHeroRankCost(cur);
  if (save.crests < cost) return false;
  save.crests -= cost;
  save.heroRanks[heroId] = cur + 1;
  writeSave(save);
  return true;
}

export function getCitadelCost(id, lv) {
  const def = CITADEL_UPGRADES.find((u) => u.id === id);
  return def ? def.base + lv * def.step : 999;
}

export function upgradeCitadel(save, id) {
  const def = CITADEL_UPGRADES.find((u) => u.id === id);
  const lv = save.citadel[id] ?? 0;
  if (!def || lv >= def.max) return false;
  const cost = getCitadelCost(id, lv);
  if (save.crests < cost) return false;
  save.crests -= cost;
  save.citadel[id] = lv + 1;
  writeSave(save);
  return true;
}

export function exportSaveCode(save) {
  const json = JSON.stringify(save);
  try {
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "CW6:" + btoa(bin);
  } catch {
    return json;
  }
}

export function importSaveCode(code) {
  const t = String(code || "").trim();
  if (!t) throw new Error("empty");
  let json = t;
  if (t.startsWith("CW6:")) {
    const bin = atob(t.slice(4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    json = new TextDecoder().decode(bytes);
  }
  const p = JSON.parse(json);
  if (!p || typeof p !== "object") throw new Error("invalid");
  const b = createDefaultSave();
  return {
    ...b,
    ...p,
    version: 6,
    heroRanks: { ...b.heroRanks, ...(p.heroRanks || {}) },
    citadel: { ...b.citadel, ...(p.citadel || {}) },
    records: { ...(p.records || {}) },
    stats: { ...b.stats, ...(p.stats || {}) },
  };
}
