// 《铁壁防线 / IRON BULWARK》V5.0 — 6 Sectors, 10 Enemies, 6 Bosses & Deterministic Wave Planner
import { RECRUIT_POOL } from "./units.js";

export const ENEMIES = {
  shambler: { id: "shambler", name: "感染体", hp: 22, speed: 30, dmg: 5, core: 6, mem: 1, radius: 13, color: "#76b041" },
  runner: { id: "runner", name: "疾行尸", hp: 16, speed: 58, dmg: 6, core: 8, mem: 1, radius: 11, color: "#d95d39" },
  riot: { id: "riot", name: "防暴盾尸", hp: 58, speed: 24, dmg: 8, core: 13, mem: 2, radius: 15, armor: 0.45, color: "#4c6a80" },
  spitter: { id: "spitter", name: "酸液吐息", hp: 32, speed: 26, dmg: 5, core: 11, mem: 2, radius: 13, ranged: true, stopY: 270, shootCd: 2.8, color: "#9ee34f" },
  hound: { id: "hound", name: "猎杀犬", hp: 20, speed: 68, dmg: 7, core: 10, mem: 2, radius: 11, zigZag: true, color: "#e85d75" },
  bomber: { id: "bomber", name: "自爆胖尸", hp: 36, speed: 36, dmg: 18, core: 14, mem: 2, radius: 15, explodeWall: true, color: "#f59e0b" },
  armored: { id: "armored", name: "重甲兵尸", hp: 78, speed: 22, dmg: 11, core: 16, mem: 2, radius: 16, armor: 0.35, color: "#64748b" },
  cryodrone: { id: "cryodrone", name: "寒霜毒蜂", hp: 30, speed: 52, dmg: 7, core: 12, mem: 2, radius: 12, zigZag: true, color: "#38bdf8" },
  siegeram: { id: "siegeram", name: "攻城蛮牛", hp: 130, speed: 20, dmg: 16, core: 24, mem: 4, radius: 19, armor: 0.25, color: "#a16207" },
  elite_brute: { id: "elite_brute", name: "精英铁甲", hp: 185, speed: 21, dmg: 18, core: 32, mem: 5, radius: 20, armor: 0.35, elite: true, color: "#dc2626" },
};

export const BOSSES = {
  saw_miner: {
    id: "saw_miner",
    name: "锯齿矿工",
    tag: "冲阵",
    hp: 680,
    speed: 22,
    dmg: 22,
    core: 120,
    mem: 25,
    radius: 30,
    color: "#ea4348",
    weakpointCd: 9.0,
    chargeDur: 3.0,
    weakpointHp: 110,
    enragePct: 0.45,
    telegraphText: "破绽！集火电锯或放震荡波打断",
    desc: "蓄力后冲阵重击城墙，重伤时移动与攻速加快",
  },
  harbor_crab: {
    id: "harbor_crab",
    name: "重装破城蟹",
    tag: "重甲",
    hp: 940,
    speed: 19,
    dmg: 26,
    core: 145,
    mem: 32,
    radius: 32,
    armor: 0.25,
    color: "#0ea5e9",
    weakpointCd: 9.5,
    chargeDur: 3.2,
    weakpointHp: 145,
    enragePct: 0.45,
    telegraphText: "甲壳开启！点击弱点或用震荡波打断",
    desc: "覆有防浪重甲，电弧与穿甲可有效破防",
  },
  volt_beast: {
    id: "volt_beast",
    name: "高压雷兽",
    tag: "磁暴",
    hp: 1240,
    speed: 24,
    dmg: 28,
    core: 170,
    mem: 40,
    radius: 31,
    color: "#36e2c4",
    weakpointCd: 8.8,
    chargeDur: 3.0,
    weakpointHp: 175,
    enragePct: 0.5,
    summonType: "runner",
    telegraphText: "高压蓄能！点击雷核或震荡波打断",
    desc: "电磁冲撞并周期唤出疾行尸群",
  },
  plague_matron: {
    id: "plague_matron",
    name: "疫病母体",
    tag: "召唤",
    hp: 1580,
    speed: 18,
    dmg: 30,
    core: 200,
    mem: 48,
    radius: 33,
    color: "#84cc16",
    weakpointCd: 9.2,
    chargeDur: 3.2,
    weakpointHp: 215,
    enragePct: 0.5,
    summonType: "hound",
    telegraphText: "孢囊膨胀！集火打断避免尸群涌出",
    desc: "持续孵化猎杀犬并发射腐蚀酸液",
  },
  frost_colossus: {
    id: "frost_colossus",
    name: "霜甲巨像",
    tag: "巨盾",
    hp: 1980,
    speed: 17,
    dmg: 34,
    core: 240,
    mem: 58,
    radius: 35,
    armor: 0.28,
    color: "#38bdf8",
    weakpointCd: 9.4,
    chargeDur: 3.2,
    weakpointHp: 260,
    enragePct: 0.45,
    summonType: "cryodrone",
    telegraphText: "冰核裸露！点击冰核或震荡波碎盾",
    desc: "极寒巨像，需爆发集火或震荡波击碎蓄力",
  },
  zero_titan: {
    id: "zero_titan",
    name: "零号泰坦",
    tag: "终极",
    hp: 2650,
    speed: 21,
    dmg: 40,
    core: 320,
    mem: 80,
    radius: 38,
    armor: 0.22,
    color: "#f97316",
    weakpointCd: 8.5,
    chargeDur: 3.1,
    weakpointHp: 330,
    enragePct: 0.5,
    summonType: "bomber",
    telegraphText: "熔炉过载！立刻打断避免毁灭轰击",
    desc: "零号核心终极体，狂暴后连续释放高能冲撞",
  },
};

export const SECTORS = [
  {
    id: 0,
    code: "01",
    name: "旧城高架",
    subtitle: "黄昏封锁线",
    bgmName: "封锁线",
    boss: "saw_miner",
    hpScale: 1.0,
    waves: 6,
    weather: "ember",
    palette: { skyTop: "#132030", skyBot: "#d97a3a", road: "#3a3f4a", lane: "#9ca3af", rail: "#f0b63a", fog: "rgba(255,154,82,0.16)" },
    forecast: { airdrop: [3], rush: [3], boss: [6] },
    pool: ["shambler", "shambler", "runner", "riot"],
    tip: "集火补给箱扩编。第 2/4 波击破金色英雄箱招募指挥官，首领蓄力时点击破绽或放震荡波打断。",
    lore: "病毒越过封锁区。你接管了最后的高架堡垒，必须从尸潮中回收晶核，守住城市供电。",
  },
  {
    id: 1,
    code: "02",
    name: "货运码头",
    subtitle: "雨夜集装箱",
    bgmName: "铁锚雨幕",
    boss: "harbor_crab",
    hpScale: 1.38,
    waves: 6,
    weather: "rain",
    palette: { skyTop: "#091722", skyBot: "#1f5a78", road: "#2b3844", lane: "#7dd3fc", rail: "#36e2c4", fog: "rgba(56,189,248,0.14)" },
    forecast: { airdrop: [2], rush: [4], boss: [6] },
    pool: ["shambler", "runner", "riot", "spitter", "hound"],
    tip: "注意防暴盾尸与酸液吐息，部署电磁兵或狙击手可快速撕裂正面重甲。",
    lore: "海港闸门被撞破，潮湿的集装箱走廊涌来成群防暴感染体与重装巨蟹。",
  },
  {
    id: 2,
    code: "03",
    name: "冻雨电厂",
    subtitle: "失控变电站",
    bgmName: "高压极夜",
    boss: "volt_beast",
    hpScale: 1.78,
    waves: 6,
    weather: "snow",
    palette: { skyTop: "#0a1728", skyBot: "#2a6988", road: "#324455", lane: "#a5f3fc", rail: "#60a5fa", fog: "rgba(125,211,252,0.16)" },
    forecast: { airdrop: [4], rush: [2], boss: [6] },
    pool: ["shambler", "runner", "hound", "cryodrone", "riot"],
    tip: "第 2 波迎战狂奔潮！优先修建右侧霜环塔并搭配「控场+电弧」触发极寒超导。",
    lore: "冷却塔泄露的寒雾与高压电弧交织，电磁异兽正在逼近主变压器。",
  },
  {
    id: 3,
    code: "04",
    name: "隔离医院",
    subtitle: "生化禁区",
    bgmName: "白色警戒",
    boss: "plague_matron",
    hpScale: 2.25,
    waves: 6,
    weather: "spore",
    palette: { skyTop: "#0e1d1c", skyBot: "#3b6e4c", road: "#333f3b", lane: "#a3e635", rail: "#eab308", fog: "rgba(132,204,22,0.14)" },
    forecast: { airdrop: [2], rush: [3, 5], boss: [6] },
    pool: ["runner", "spitter", "hound", "bomber", "armored"],
    tip: "第 3、5 波双狂奔！务必优先点杀自爆胖尸，避免靠近城墙引爆造成重创。",
    lore: "封存已久的检疫中心失守，疫病母体带领自爆体沿救护通道直扑防线。",
  },
  {
    id: 4,
    code: "05",
    name: "极光哨站",
    subtitle: "冰桥绝境",
    bgmName: "苍穹裂光",
    boss: "frost_colossus",
    hpScale: 2.8,
    waves: 6,
    weather: "snow",
    palette: { skyTop: "#0b192c", skyBot: "#1b8a78", road: "#384b59", lane: "#6ee7b7", rail: "#38bdf8", fog: "rgba(54,226,196,0.16)" },
    forecast: { airdrop: [2, 4], rush: [4], boss: [6] },
    pool: ["cryodrone", "riot", "armored", "siegeram", "spitter"],
    tip: "高护甲编队集结，尽快将商店装备合成高阶神话武器「永冻极光」或「焦日」。",
    lore: "极光下的跨冰大桥是通往核能区的最后通道，霜甲巨像已在风雪中苏醒。",
  },
  {
    id: 5,
    code: "06",
    name: "零号核心",
    subtitle: "熔炉终战",
    bgmName: "余烬终章",
    boss: "zero_titan",
    hpScale: 3.45,
    waves: 6,
    weather: "ember",
    palette: { skyTop: "#1a0d10", skyBot: "#c2410c", road: "#362b2b", lane: "#fb923c", rail: "#ea4348", fog: "rgba(249,115,22,0.18)" },
    forecast: { airdrop: [2, 5], rush: [3, 5], boss: [6] },
    pool: ["runner", "armored", "bomber", "siegeram", "elite_brute", "cryodrone"],
    tip: "最终防线！留足震荡波应对零号泰坦过载轰击，全员羁绊成型后发起总攻。",
    lore: "失控的零号反应堆散发灼热熔辉，阻截泰坦即可重新点亮人类最后的灯塔。",
  },
];

export function buildWavePlan(sector, waveNum, isEndless = false) {
  const isRush = isEndless ? waveNum % 3 === 0 : sector.forecast.rush.includes(waveNum);
  const isAirdrop = isEndless ? waveNum % 2 === 1 : sector.forecast.airdrop.includes(waveNum);
  const isBossWave = isEndless ? waveNum % 6 === 0 : waveNum >= sector.waves;
  const waveScale = isEndless ? Math.pow(1.22, waveNum - 1) : 1 + (waveNum - 1) * 0.24;
  const hpMult = sector.hpScale * waveScale;

  const totalEnemies = isBossWave
    ? 14 + waveNum * 2
    : Math.round((13 + waveNum * 4.5) * (isRush ? 1.38 : 1.0));

  const spawns = [];
  const duration = isRush ? 16 : isBossWave ? 18 : 17;
  for (let i = 0; i < totalEnemies; i++) {
    let type = sector.pool[Math.floor((i * 7 + waveNum * 3) % sector.pool.length)];
    if (waveNum >= 4 && i === totalEnemies - 2 && !isBossWave) {
      type = "elite_brute";
    }
    if (waveNum === 1 && i < 6) {
      type = "shambler";
    }
    const jitter = ((i * 53) % 100) / 100;
    const t = 0.6 + (i / Math.max(1, totalEnemies - 1)) * duration + (jitter - 0.5) * 0.35;
    spawns.push({ time: Math.max(0.4, t), type, hpMult });
  }
  spawns.sort((a, b) => a.time - b.time);

  // Guaranteed Supply Crates (Recruit soldier, Golden Hero Crates W2 & W4, Relic Airdrop Crates)
  const crates = [];
  const pickRecruit = (offset) => RECRUIT_POOL[(sector.id * 2 + waveNum + offset) % RECRUIT_POOL.length];

  if (waveNum === 1) {
    crates.push({ time: 0.7, kind: "recruit", soldierId: "rifle", hp: 16, x: 118, tutorial: true });
    crates.push({ time: 9.5, kind: "recruit", soldierId: pickRecruit(1), hp: Math.round(24 * hpMult * 0.8), x: 256 });
  } else if (waveNum === 2) {
    crates.push({ time: 2.2, kind: "hero", hp: Math.round(34 * sector.hpScale), x: 195 });
    crates.push({ time: 10.5, kind: "recruit", soldierId: pickRecruit(2), hp: Math.round(28 * hpMult * 0.82), x: 132 });
  } else if (waveNum === 4) {
    crates.push({ time: 2.4, kind: "hero", hp: Math.round(52 * sector.hpScale), x: 224 });
    crates.push({ time: 10.5, kind: "recruit", soldierId: pickRecruit(3), hp: Math.round(36 * hpMult * 0.8), x: 145 });
  } else if (!isBossWave) {
    crates.push({ time: 3.0, kind: "recruit", soldierId: pickRecruit(0), hp: Math.round(30 * hpMult * 0.8), x: 120 + (waveNum % 3) * 65 });
    crates.push({ time: 11.2, kind: "recruit", soldierId: pickRecruit(2), hp: Math.round(34 * hpMult * 0.78), x: 255 - (waveNum % 2) * 80 });
  } else {
    crates.push({ time: 4.0, kind: "relic", hp: Math.round(40 * sector.hpScale), x: 130 });
    crates.push({ time: 11.0, kind: "recruit", soldierId: pickRecruit(4), hp: Math.round(42 * sector.hpScale), x: 260 });
  }

  if (isAirdrop && !isBossWave) {
    crates.push({ time: 6.2, kind: "relic", hp: Math.round(26 * hpMult * 0.78), x: 205 });
  }

  return {
    waveNum,
    isRush,
    isAirdrop,
    isBossWave,
    bossId: isBossWave ? sector.boss : null,
    bossHpMult: isEndless ? Math.pow(1.22, waveNum - 6) : 1.0,
    spawns,
    crates,
    totalCount: totalEnemies + (isBossWave ? 1 : 0),
  };
}
