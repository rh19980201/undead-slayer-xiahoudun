// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Offline LocalStorage Progression & HR7 Save Code
import { HERO_MAP } from "./heroes.js";

const SAVE_KEY = "hero_rush_3d_v7";

export const TALENTS = [
  {
    id: "atk",
    name: "神兵淬炼",
    desc: "全军攻击力 +8%",
    baseCost: 45,
    step: 38,
    max: 10,
    color: "#f97316",
    icon: `<svg viewBox="0 0 36 36"><path d="M27 7l2 2-15 15-3-3z" fill="#e2e8f0" stroke="#13203b" stroke-width="2"/><path d="M10 19l7 7-3 3-3-3-3 3-2-2 3-3-2-2z" fill="#f59e0b" stroke="#13203b" stroke-width="2"/></svg>`,
  },
  {
    id: "hp",
    name: "圣铠护体",
    desc: "最大生命 +18",
    baseCost: 40,
    step: 34,
    max: 10,
    color: "#ef4444",
    icon: `<svg viewBox="0 0 36 36"><path d="M18 30s-11-6.8-11-15a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8.2-11 15-11 15z" fill="#f43f5e" stroke="#13203b" stroke-width="2.2"/><path d="M12 13a3 3 0 0 1 4-1" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`,
  },
  {
    id: "spd",
    name: "疾风战靴",
    desc: "移动速度 +4%",
    baseCost: 45,
    step: 40,
    max: 10,
    color: "#38bdf8",
    icon: `<svg viewBox="0 0 36 36"><path d="M9 10h9v11l8 2v5H8V18z" fill="#38bdf8" stroke="#13203b" stroke-width="2.2" stroke-linejoin="round"/><path d="M4 15h4M5 20h3" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "crit",
    name: "鹰眼洞察",
    desc: "暴击率 +2.5%",
    baseCost: 55,
    step: 45,
    max: 10,
    color: "#facc15",
    icon: `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="10" fill="none" stroke="#facc15" stroke-width="2.8"/><circle cx="18" cy="18" r="3.5" fill="#f97316"/><path d="M18 4v5M18 27v5M4 18h5M27 18h5" stroke="#13203b" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: "magnet",
    name: "灵石引力",
    desc: "宝石拾取范围 +18%",
    baseCost: 40,
    step: 32,
    max: 10,
    color: "#22d3ee",
    icon: `<svg viewBox="0 0 36 36"><path d="M18 5l10 13-10 13L8 18z" fill="#22d3ee" stroke="#13203b" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 9l5 9-5 5z" fill="#fff" opacity="0.55"/></svg>`,
  },
  {
    id: "ally",
    name: "英灵号角",
    desc: "3D伙伴伤害 +12%",
    baseCost: 60,
    step: 48,
    max: 10,
    color: "#22c55e",
    icon: `<svg viewBox="0 0 36 36"><path d="M18 5l11 4v8c0 7-5 11-11 14-6-3-11-7-11-14V9z" fill="#22c55e" stroke="#13203b" stroke-width="2.2"/><path d="M18 11l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#fde047"/></svg>`,
  },
];

export function createDefaultSave() {
  return {
    v: 7,
    gold: 180,
    crests: 40,
    selectedHero: "knight",
    selectedStage: 0,
    unlockedStage: 0,
    unlockAll: false,
    unlockedHeroes: ["knight", "ranger"],
    heroLevels: { knight: 1, ranger: 1, barbarian: 1, mage: 1, rogue: 1 },
    talents: { atk: 0, hp: 0, spd: 0, crit: 0, magnet: 0, ally: 0 },
    muted: false,
    records: {},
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
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
        ? Array.from(new Set(["knight", "ranger", ...parsed.unlockedHeroes]))
        : base.unlockedHeroes,
      heroLevels: { ...base.heroLevels, ...(parsed.heroLevels || {}) },
      talents: { ...base.talents, ...(parsed.talents || {}) },
      records: { ...(parsed.records || {}) },
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

export function getTalentCost(t, lv) {
  return t.baseCost + lv * t.step;
}

export function upgradeTalent(save, id) {
  const t = TALENTS.find((x) => x.id === id);
  if (!t) return false;
  const lv = save.talents[id] ?? 0;
  if (lv >= t.max) return false;
  const cost = getTalentCost(t, lv);
  if (save.gold < cost) return false;
  save.gold -= cost;
  save.talents[id] = lv + 1;
  writeSave(save);
  return true;
}

export function getHeroUpgradeCost(level) {
  return 60 + (level - 1) * 55;
}

export function unlockOrUpgradeHero(save, heroId) {
  const def = HERO_MAP[heroId];
  if (!def) return { ok: false, reason: "missing" };
  const unlocked = save.unlockedHeroes.includes(heroId);
  if (!unlocked) {
    if (save.gold < def.unlockCost) return { ok: false, reason: "gold" };
    save.gold -= def.unlockCost;
    save.unlockedHeroes.push(heroId);
    save.heroLevels[heroId] = Math.max(1, save.heroLevels[heroId] ?? 1);
    writeSave(save);
    return { ok: true, action: "unlock" };
  }
  const lv = save.heroLevels[heroId] ?? 1;
  if (lv >= 10) return { ok: false, reason: "max" };
  const cost = getHeroUpgradeCost(lv);
  if (save.gold < cost) return { ok: false, reason: "gold" };
  save.gold -= cost;
  save.heroLevels[heroId] = lv + 1;
  writeSave(save);
  return { ok: true, action: "upgrade" };
}

export function exportSaveCode(save) {
  const json = JSON.stringify(save);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return "HR7:" + btoa(bin);
}

export function importSaveCode(code) {
  const trimmed = String(code || "").trim();
  if (!trimmed.startsWith("HR7:")) throw new Error("无效存档码");
  const bin = atob(trimmed.slice(4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== "object") throw new Error("存档解析失败");
  const base = createDefaultSave();
  const next = {
    ...base,
    ...parsed,
    unlockedHeroes: Array.isArray(parsed.unlockedHeroes)
      ? Array.from(new Set(["knight", "ranger", ...parsed.unlockedHeroes]))
      : base.unlockedHeroes,
    heroLevels: { ...base.heroLevels, ...(parsed.heroLevels || {}) },
    talents: { ...base.talents, ...(parsed.talents || {}) },
    records: { ...(parsed.records || {}) },
  };
  writeSave(next);
  return next;
}
