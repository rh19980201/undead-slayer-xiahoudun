// Persistent v2 player profile: Soul Jade, Gold, 3-star stage records, unlock toggle, skill loadout, orientation.

const META_KEY = "undead_slayer_meta_v2";

export const CAMP_UPGRADES = [
  { id: "atk", name: "神威刃锋", desc: "基础攻击力 +14% / 级", maxLv: 10, baseCost: 18, costStep: 18 },
  { id: "hp", name: "玄铁重甲", desc: "最大气血 +28 / 级", maxLv: 10, baseCost: 18, costStep: 18 },
  { id: "crit", name: "独眼洞察", desc: "基础暴击率 +4% / 级", maxLv: 6, baseCost: 22, costStep: 20 },
  { id: "spd", name: "千里奔袭", desc: "移速与攻速 +6% / 级", maxLv: 6, baseCost: 22, costStep: 20 },
  { id: "rage", name: "修罗战意", desc: "无双怒气获取 +18% / 级", maxLv: 5, baseCost: 25, costStep: 22 },
  { id: "greed", name: "聚魂勾玉", desc: "魂玉获取 +15% & 磁吸扩大", maxLv: 6, baseCost: 26, costStep: 22 },
];

const DEFAULT_META = {
  jade: 40, // starter jade so players can immediately feel progression
  gold: 0,
  unlockedStage: 1, // 1..6 (0-indexed count = unlocked up to index unlockedStage - 1)
  unlockAllPreview: false,
  selectedStage: 0,
  difficulty: "normal", // "normal" | "hell"
  stageStars: {}, // { [stageId]: { normal: 0..3, hell: 0..3 } }
  equippedSkills: ["inferno_vortex", "storm_frost", "abyss_reaper"],
  orientation: "portrait", // "portrait" | "landscape"
  autoAttack: false,
  bestKills: 0,
  totalKills: 0,
  upgrades: { atk: 0, hp: 0, crit: 0, spd: 0, rage: 0, greed: 0 },
};

export function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return structuredClone(DEFAULT_META);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_META),
      ...parsed,
      upgrades: { ...DEFAULT_META.upgrades, ...(parsed.upgrades ?? {}) },
      stageStars: parsed.stageStars ?? {},
      equippedSkills:
        Array.isArray(parsed.equippedSkills) && parsed.equippedSkills.length === 3
          ? parsed.equippedSkills
          : [...DEFAULT_META.equippedSkills],
    };
  } catch {
    return structuredClone(DEFAULT_META);
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function getUpgradeCost(def, level) {
  return def.baseCost + level * def.costStep;
}

export function getCombatPower(meta) {
  const u = meta.upgrades;
  return (
    160 +
    (u.atk ?? 0) * 65 +
    (u.hp ?? 0) * 40 +
    (u.crit ?? 0) * 55 +
    (u.spd ?? 0) * 48 +
    (u.rage ?? 0) * 50 +
    (u.greed ?? 0) * 28
  );
}

export function getStageStars(meta, stageId, diff = "normal") {
  return meta.stageStars?.[stageId]?.[diff] ?? 0;
}

export function getTotalStars(meta) {
  let total = 0;
  for (const entry of Object.values(meta.stageStars ?? {})) {
    total += (entry.normal ?? 0) + (entry.hell ?? 0);
  }
  return total;
}
