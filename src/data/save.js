// 100% Offline Local Save System (youming_sanguo_v4) with 5 currencies, 4 heroes,
// gear bag, 12-node Talent Tree, Daily Sign-In, Achievements, Shop, and JSON backup/restore.
import { HEROES, computeHeroStats } from "./heroes.js";
import { EQUIP_TEMPLATES, createEquipmentInstance, computeGearStats } from "./equipment.js";

const SAVE_KEY = "youming_sanguo_v4";

export const TALENTS = [
  { id: "t_atk", name: "破军剑心", desc: "全武将攻击 +5%/级", max: 10, cost: 80, stat: "atkPct", val: 0.05 },
  { id: "t_hp", name: "铜皮铁骨", desc: "全武将生命 +6%/级", max: 10, cost: 80, stat: "hpPct", val: 0.06 },
  { id: "t_def", name: "不动山岳", desc: "基础防御 +4/级", max: 8, cost: 90, stat: "def", val: 4 },
  { id: "t_crit", name: "鹰视狼顾", desc: "暴击率 +2%/级", max: 6, cost: 110, stat: "crit", val: 0.02 },
  { id: "t_cdmg", name: "斩将夺旗", desc: "暴击伤害 +8%/级", max: 6, cost: 120, stat: "critDmg", val: 0.08 },
  { id: "t_spd", name: "千里追风", desc: "移速 +4%/级", max: 5, cost: 100, stat: "moveSpeed", val: 0.04 },
  { id: "t_as", name: "疾雷连击", desc: "攻速 +4%/级", max: 5, cost: 110, stat: "atkSpeed", val: 0.04 },
  { id: "t_cdr", name: "运筹帷幄", desc: "冷却缩减 +3%/级", max: 5, cost: 130, stat: "cdr", val: 0.03 },
  { id: "t_ls", name: "饮血修罗", desc: "吸血 +1.5%/级", max: 4, cost: 150, stat: "lifesteal", val: 0.015 },
  { id: "t_skl", name: "神通广袤", desc: "技能伤害 +6%/级", max: 8, cost: 120, stat: "skillDmg", val: 0.06 },
  { id: "t_gold", name: "富甲天下", desc: "金币掉落 +10%/级", max: 6, cost: 90, stat: "goldMult", val: 0.1 },
  { id: "t_xp", name: "悟道求真", desc: "经验获取 +8%/级", max: 6, cost: 100, stat: "xpMult", val: 0.08 },
];

export const ACHIEVEMENTS = [
  { id: "ach_kill_50", name: "初露锋芒", desc: "累计斩敌 50 名", req: (s) => s.stats.totalKills >= 50, reward: { jade: 40, gold: 400 } },
  { id: "ach_kill_300", name: "万人敌", desc: "累计斩敌 300 名", req: (s) => s.stats.totalKills >= 300, reward: { jade: 100, heroSoul: 15 } },
  { id: "ach_boss_1", name: "斩将夺魁", desc: "击败任意 1 名魔化 BOSS", req: (s) => s.stats.bossKills >= 1, reward: { jade: 80, iron: 20 } },
  { id: "ach_clear_1", name: "黄巾平定", desc: "通关第一章「黄巾古战场」", req: (s) => (s.records?.["0_normal"]?.clears ?? 0) >= 1, reward: { jade: 100, heroSoul: 12 } },
  { id: "ach_enh_5", name: "千锤百炼", desc: "任意装备强化至 +5", req: (s) => Object.values(s.equipped).some((e) => e && e.enhance >= 5) || s.inventory.some((e) => e.enhance >= 5), reward: { gold: 800, iron: 25 } },
  { id: "ach_evo_1", name: "武魂觉醒", desc: "局内触发 1 次技能进化", req: (s) => s.codex.evos.length >= 1, reward: { jade: 120, heroSoul: 10 } },
];

export const SHOP_ITEMS = [
  { id: "sh_soul", name: "魂石礼匣 ×120", costType: "gold", cost: 400, grant: { soulStone: 120 } },
  { id: "sh_iron", name: "精铁锭 ×20", costType: "gold", cost: 350, grant: { iron: 20 } },
  { id: "sh_hsoul", name: "名将将魂 ×10", costType: "jade", cost: 60, grant: { heroSoul: 10 } },
  { id: "sh_gear_epic", name: "随机史诗装备", costType: "jade", cost: 90, grantGear: "epic" },
  { id: "sh_gear_leg", name: "随机传说装备", costType: "jade", cost: 220, grantGear: "legendary" },
];

export const HERO_SKINS = [
  { id: "default", name: "默认装", desc: "铁血玄甲 · 红披风" },
  { id: "hero", name: "英豪甲", desc: "苍蓝鳞铠 · 虎啸战袍" },
  { id: "dragon", name: "龙胆铠", desc: "青龙战衣 · 翡翠护肩" },
  { id: "chitu", name: "赤兔将军", desc: "银白战甲 · 轻骑锐锋" },
  { id: "taoist", name: "魔道法袍", desc: "紫电道袍 · 幽冥符纹" },
  { id: "youth", name: "少年装", desc: "斗笠行侠 · 疾风劲装" },
  { id: "overlord", name: "霸王甲", desc: "玄铁赤金 · 鬼神重铠" },
];

function createDefaultSave() {
  const wpn = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.name === "赤焰龙魂剑") ?? EQUIP_TEMPLATES[0], 0);
  const helm = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "helm" && t.rarity === "uncommon"), 0);
  const armor = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "armor" && t.rarity === "uncommon"), 0);
  const boots = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "boots" && t.rarity === "common"), 0);
  const spare1 = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "bracer" && t.rarity === "rare"), 0);
  const spare2 = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "accessory" && t.rarity === "uncommon"), 0);
  const spare3 = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "weapon" && t.rarity === "common"), 0);
  const spare4 = createEquipmentInstance(EQUIP_TEMPLATES.find((t) => t.slot === "weapon" && t.rarity === "common"), 0);

  return {
    version: 4,
    controlSchema: 43,
    currencies: { gold: 1200, soulStone: 180, iron: 30, heroSoul: 20, jade: 120 },
    selectedHero: "xiahoudun",
    subHero: "zhaoyun",
    heroSkin: "default",
    selectedMap: 0,
    selectedMode: "normal",
    unlockAllHeroes: false,
    unlockAllMaps: false,
    quality: "high", // high (75 enemies) | eco (48 enemies)
    controlMode: "wheel", // wheel (原版大轮盘走位+脚下方向环) | gesture (单指点地手势)
    muted: false,
    heroes: {
      xiahoudun: { unlocked: true, level: 1, bt: 0 },
      zhaoyun: { unlocked: true, level: 1, bt: 0 },
      guanyu: { unlocked: false, level: 1, bt: 0 },
      zhugeliang: { unlocked: false, level: 1, bt: 0 },
    },
    equipped: { weapon: wpn, helm, armor, bracer: null, boots, accessory: null },
    inventory: [spare1, spare2, spare3, spare4],
    talents: {},
    codex: { skills: ["act_fly_sword", "act_whirl", "act_bolt"], evos: [] },
    records: {}, // `${mapId}_${modeId}`: { bestSec, bestKills, clears }
    stats: { totalKills: 0, bossKills: 0, eliteKills: 0, totalRuns: 0 },
    claimedAch: [],
    lastDailyDate: "",
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const p = JSON.parse(raw);
    const def = createDefaultSave();
    const migratedMode = (p.controlSchema ?? 0) >= 43 ? (p.controlMode || "wheel") : "wheel";
    const selHero = p.selectedHero || def.selectedHero;
    let subHero = p.subHero || (selHero === "zhaoyun" ? "xiahoudun" : "zhaoyun");
    if (subHero === selHero) subHero = selHero === "xiahoudun" ? "zhaoyun" : "xiahoudun";
    return {
      ...def,
      ...p,
      controlSchema: 43,
      controlMode: migratedMode,
      selectedHero: selHero,
      subHero,
      currencies: { ...def.currencies, ...(p.currencies ?? {}) },
      heroes: { ...def.heroes, ...(p.heroes ?? {}) },
      equipped: { ...def.equipped, ...(p.equipped ?? {}) },
      codex: { skills: p.codex?.skills ?? [], evos: p.codex?.evos ?? [] },
      stats: { ...def.stats, ...(p.stats ?? {}) },
      talents: p.talents ?? {},
      records: p.records ?? {},
      claimedAch: p.claimedAch ?? [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

export function exportSaveJson(save) {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== "object" || !parsed.currencies) {
    throw new Error("存档格式无效");
  }
  const merged = { ...createDefaultSave(), ...parsed };
  writeSave(merged);
  return merged;
}

export function getTalentTotals(save) {
  const out = { atkPct: 0, hpPct: 0, def: 0, crit: 0, critDmg: 0, moveSpeed: 0, atkSpeed: 0, cdr: 0, lifesteal: 0, skillDmg: 0, goldMult: 0, xpMult: 0 };
  for (const t of TALENTS) {
    const lv = save.talents[t.id] ?? 0;
    if (lv > 0) out[t.stat] = (out[t.stat] ?? 0) + t.val * lv;
  }
  return out;
}

export function getHeroFinalStats(save, heroId) {
  const def = HEROES.find((h) => h.id === heroId) ?? HEROES[0];
  const prog = save.heroes[def.id] ?? { level: 1, bt: 0 };
  const h = computeHeroStats(def, prog);
  const g = computeGearStats(save.equipped);
  const t = getTalentTotals(save);

  const atk = Math.round((h.atk + g.atk) * (1 + g.atkPct + t.atkPct));
  const maxHp = Math.round((h.maxHp + g.hp) * (1 + g.hpPct + t.hpPct));
  const defVal = Math.round(h.def + g.def + t.def);
  const crit = Math.min(0.85, h.crit + g.crit + t.crit);
  const critDmg = 1.85 + g.critDmg + t.critDmg;
  const moveSpeed = h.spd * (1 + g.moveSpeed + t.moveSpeed);
  const atkRate = h.atkRate * (1 + g.atkSpeed + t.atkSpeed);
  const cdr = Math.min(0.55, g.cdr + t.cdr + (def.id === "zhugeliang" ? 0.18 : 0));
  const skillDmg = 1 + g.skillDmg + t.skillDmg + (def.id === "zhugeliang" ? 0.22 : 0);
  const lifesteal = g.lifesteal + t.lifesteal + (def.id === "xiahoudun" ? 0.05 : 0);
  const thorns = g.thorns;

  return {
    atk, maxHp, def: defVal, crit, critDmg, moveSpeed, atkRate, cdr, skillDmg, lifesteal, thorns,
    goldMult: 1 + t.goldMult, xpMult: 1 + t.xpMult,
    fireDragonProc: g.fireDragonProc,
    activeSets: g.activeSets,
    setCounts: g.setCounts,
    power: Math.round(atk * 4.5 + maxHp * 0.45 + defVal * 3.5 + crit * 400 + skillDmg * 120),
  };
}
