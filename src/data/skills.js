// 《英灵突围 3D / HERO RUSH 3D》V7.0 — 6 Flashy 3D Auto-Skills + Upgrade Choice Generator
import { HEROES, HERO_MAP } from "./heroes.js";

export const SKILLS = [
  {
    id: "orbit_axes",
    name: "旋风圣斧",
    short: "护体飞斧切割周围敌人",
    color: "#f59e0b",
    bg: "#78350f",
    levels: [
      "召唤2把金色旋斧环绕切敌",
      "增加至3把旋斧 · 伤害+28%",
      "转速加快 · 范围扩大25%",
      "增加至4把旋斧 · 伤害+35%",
      "圣斧风暴：5把巨斧持续击退",
    ],
    icon: `<svg viewBox="0 0 48 48"><defs><linearGradient id="sk-axe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><circle cx="24" cy="24" r="16" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="6 4"/><rect x="22" y="10" width="4" height="28" rx="2" fill="#7c2d12"/><path d="M26 11c9 1 13 6 12 13-3-3-8-4-12-2z" fill="url(#sk-axe)" stroke="#1e293b" stroke-width="2"/><path d="M22 37c-9-1-13-6-12-13 3 3 8 4 12 2z" fill="url(#sk-axe)" stroke="#1e293b" stroke-width="2"/></svg>`,
  },
  {
    id: "sky_bolt",
    name: "九霄落雷",
    short: "苍穹雷柱随机劈杀敌军",
    color: "#38bdf8",
    bg: "#0c4a6e",
    levels: [
      "每2.8秒召唤1道雷柱轰击",
      "同时降下2道雷柱 · 伤害+25%",
      "落雷冷却缩减22% · 麻痹减速",
      "同时降下3道雷柱 · 爆裂范围+30%",
      "天罚雷域：4道苍雷连续劈击",
    ],
    icon: `<svg viewBox="0 0 48 48"><path d="M27 5L11 26h11l-3 17 18-22H25z" fill="#7dd3fc" stroke="#0c4a6e" stroke-width="2.5" stroke-linejoin="round"/><path d="M25 11l-9 13h8l-2 11 10-13h-8z" fill="#ffffff" opacity="0.85"/></svg>`,
  },
  {
    id: "meteor_rain",
    name: "陨炎爆轰",
    short: "火流星坠落引爆烈焰环",
    color: "#f97316",
    bg: "#7c2d12",
    levels: [
      "每隔3.6秒坠落1颗烈焰陨石",
      "爆炸范围+30% · 伤害+30%",
      "每次坠落2颗陨石轰炸敌群",
      "冷却缩减20% · 附带灼烧效果",
      "灭世火雨：3颗巨型陨石连爆",
    ],
    icon: `<svg viewBox="0 0 48 48"><path d="M38 10L20 28" stroke="#fde047" stroke-width="6" stroke-linecap="round"/><path d="M39 9L24 24" stroke="#f97316" stroke-width="10" stroke-linecap="round" opacity="0.65"/><circle cx="19" cy="29" r="11" fill="#ea580c" stroke="#1e293b" stroke-width="2.5"/><circle cx="16" cy="26" r="5" fill="#fde047"/></svg>`,
  },
  {
    id: "frost_nova",
    name: "寒冰新星",
    short: "周期性冻结周围骸骨",
    color: "#22d3ee",
    bg: "#164e63",
    levels: [
      "每4.2秒扩散冰环减速敌军",
      "冻结范围+25% · 伤害+35%",
      "冰环冷却缩减22% · 延长减速",
      "强力寒潮：击退周围敌人并易伤",
      "极寒领域：超大范围瞬间冻杀",
    ],
    icon: `<svg viewBox="0 0 48 48"><g stroke="#67e8f9" stroke-width="3.5" stroke-linecap="round"><line x1="24" y1="6" x2="24" y2="42"/><line x1="6" y1="24" x2="42" y2="24"/><line x1="11" y1="11" x2="37" y2="37"/><line x1="37" y1="11" x2="11" y2="37"/></g><circle cx="24" cy="24" r="6" fill="#ecfeff" stroke="#0891b2" stroke-width="2.5"/></svg>`,
  },
  {
    id: "arrow_fan",
    name: "穿云箭雨",
    short: "齐射扇形穿透箭矢",
    color: "#4ade80",
    bg: "#14532d",
    levels: [
      "每隔2.2秒齐射3支穿透箭",
      "齐射增至5支 · 箭矢伤害+20%",
      "穿透能力提升 · 冷却-18%",
      "齐射增至7支 · 附带寒霜减速",
      "箭如雨下：9支暴击穿云箭",
    ],
    icon: `<svg viewBox="0 0 48 48"><g stroke-linecap="round" stroke-linejoin="round"><path d="M9 36L29 12M22 12h7v7" fill="none" stroke="#86efac" stroke-width="3.5"/><path d="M16 40L37 16M30 16h7v7" fill="none" stroke="#4ade80" stroke-width="3.5"/><path d="M7 26L23 8M16 8h7v7" fill="none" stroke="#bbf7d0" stroke-width="3"/></g></svg>`,
  },
  {
    id: "holy_aegis",
    name: "圣光护盾",
    short: "自动回血与护体光球",
    color: "#fde047",
    bg: "#713f12",
    levels: [
      "每5秒回复生命并环绕1枚光球",
      "增至2枚圣光球 · 回复量+40%",
      "伤害+35% · 触发范围护盾",
      "增至3枚圣光球 · 移速+8%",
      "神圣庇佑：4枚光球高速护体",
    ],
    icon: `<svg viewBox="0 0 48 48"><path d="M24 6l15 5v12c0 10-7 16-15 19-8-3-15-9-15-19V11z" fill="#facc15" stroke="#1e293b" stroke-width="2.5"/><path d="M24 14v18M15 23h18" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/></svg>`,
  },
];

export const SKILL_MAP = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/**
 * Generates 3 varied, high-impact upgrade choices combining 3D Companion Recruits/Star-Ups
 * and flashy 3D Skills. Guarantees early companion recruitment so players build a lively 3D squad!
 */
export function buildUpgradeChoices(playerHeroId, companionStars, skillLevels, levelNum = 2) {
  const candidates = [];

  // 1. Companion recruit or star-up cards (max 4 companions -> 5-hero total squad!)
  const ownedIds = Object.keys(companionStars);
  for (const h of HEROES) {
    if (h.id === playerHeroId) continue;
    const star = companionStars[h.id] ?? 0;
    if (star >= 3) continue;
    if (star === 0 && ownedIds.length >= 4) continue;
    candidates.push({
      kind: "companion",
      id: h.id,
      hero: h,
      star: star + 1,
      isNew: star === 0,
      weight: star === 0 ? (ownedIds.length < 2 ? 3.2 : 2.1) : 1.7,
      tag: star === 0 ? "新伙伴" : `升至 ★${star + 1}`,
      tagColor: star === 0 ? "#22c55e" : "#facc15",
      title: star === 0 ? `招募 · ${h.name}` : `${h.name} · 升星`,
      desc: star === 0
        ? `召唤 3D ${h.name} 并肩作战（${h.skillBadge}）`
        : `${h.name}伤害大幅提升并强化弹道数量`,
    });
  }

  // 2. Skill unlock / level-up cards
  for (const s of SKILLS) {
    const cur = skillLevels[s.id] ?? 0;
    if (cur >= 5) continue;
    candidates.push({
      kind: "skill",
      id: s.id,
      skill: s,
      nextLv: cur + 1,
      isNew: cur === 0,
      weight: cur === 0 ? 1.9 : 1.5,
      tag: cur === 0 ? "新技能" : `Lv.${cur + 1}`,
      tagColor: cur === 0 ? "#38bdf8" : s.color,
      title: s.name,
      desc: s.levels[cur] ?? s.short,
    });
  }

  // Weighted draw without duplicates; force at least 1 companion card early on (Lv.2-4)
  const picked = [];
  const used = new Set();

  if (levelNum <= 4) {
    const comps = candidates.filter((c) => c.kind === "companion");
    if (comps.length > 0) {
      const c = comps[Math.floor(Math.random() * comps.length)];
      picked.push(c);
      used.add(`companion:${c.id}`);
    }
  }

  while (picked.length < 3 && used.size < candidates.length) {
    const avail = candidates.filter((c) => !used.has(`${c.kind}:${c.id}`));
    const totalW = avail.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * totalW;
    let choice = avail[0];
    for (const x of avail) {
      r -= x.weight;
      if (r <= 0) { choice = x; break; }
    }
    picked.push(choice);
    used.add(`${choice.kind}:${choice.id}`);
  }

  // Fallback heal/gold cards if player somehow maxed every single thing
  while (picked.length < 3) {
    picked.push({
      kind: "boon",
      id: "feast",
      tag: "圣泉补给",
      tagColor: "#4ade80",
      title: "圣泉祝福",
      desc: "立即回复 45% 生命并获得 60 金币",
      icon: HERO_MAP[playerHeroId] ? SKILLS[5].icon : SKILLS[0].icon,
    });
  }
  return picked;
}
