// Persistent Soul Jade (魂玉) camp upgrades & player records in localStorage.

const META_KEY = "undead_slayer_meta_v1";

export const CAMP_UPGRADES = [
  {
    id: "atk",
    name: "神威刃锋",
    desc: "基础攻击力 +12% / 级",
    maxLv: 8,
    baseCost: 20,
    costStep: 18,
  },
  {
    id: "hp",
    name: "玄铁重甲",
    desc: "最大气血 +24 / 级",
    maxLv: 8,
    baseCost: 20,
    costStep: 18,
  },
  {
    id: "crit",
    name: "独眼洞察",
    desc: "基础暴击率 +4% / 级",
    maxLv: 6,
    baseCost: 25,
    costStep: 22,
  },
  {
    id: "spd",
    name: "千里奔袭",
    desc: "移速与攻速 +5% / 级",
    maxLv: 6,
    baseCost: 25,
    costStep: 22,
  },
  {
    id: "greed",
    name: "聚魂勾玉",
    desc: "魂玉获取 +15% & 拾取范围扩大",
    maxLv: 6,
    baseCost: 30,
    costStep: 24,
  },
];

const DEFAULT_META = {
  jade: 0,
  bestWave: 0,
  bestKills: 0,
  totalKills: 0,
  controlMode: "desktop", // "desktop" | "classic"
  upgrades: { atk: 0, hp: 0, crit: 0, spd: 0, greed: 0 },
};

export function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return structuredClone(DEFAULT_META);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_META),
      ...parsed,
      upgrades: {
        ...DEFAULT_META.upgrades,
        ...(parsed.upgrades ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_META);
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export function getUpgradeCost(def, level) {
  return def.baseCost + level * def.costStep;
}
