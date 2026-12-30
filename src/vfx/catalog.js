// 70 verified actor-free VFX modules powered by patch-gg/pixelfx (MIT License).
import * as swordSlash from "pixelfx/fx/melee/sword-slash";
import * as doubleSlash from "pixelfx/fx/melee/double-slash";
import * as spinSlash from "pixelfx/fx/melee/spin-slash";
import * as heavyCleave from "pixelfx/fx/melee/heavy-cleave";
import * as thrust from "pixelfx/fx/melee/thrust";
import * as daggerFlurry from "pixelfx/fx/melee/dagger-flurry";
import * as spearSweep from "pixelfx/fx/melee/spear-sweep";
import * as uppercut from "pixelfx/fx/melee/uppercut";
import * as clawSwipe from "pixelfx/fx/melee/claw-swipe";
import * as scytheReap from "pixelfx/fx/melee/scythe-reap";
import * as hammerSmash from "pixelfx/fx/melee/hammer-smash";

import * as fireRing from "pixelfx/fx/fire/fire-ring";
import * as fireTornado from "pixelfx/fx/fire/fire-tornado";
import * as fireBreath from "pixelfx/fx/fire/fire-breath";
import * as meteor from "pixelfx/fx/fire/meteor";
import * as flamePillar from "pixelfx/fx/fire/flame-pillar";
import * as fireball from "pixelfx/fx/fire/fireball";
import * as brazier from "pixelfx/fx/fire/brazier";
import * as spiritFlame from "pixelfx/fx/fire/spirit-flame";

import * as frostNova from "pixelfx/fx/ice/frost-nova";
import * as blizzardVortex from "pixelfx/fx/ice/blizzard-vortex";
import * as iceShatter from "pixelfx/fx/ice/ice-shatter";
import * as snowflakeBurst from "pixelfx/fx/ice/snowflake-burst";
import * as iceSpikes from "pixelfx/fx/ice/ice-spikes";
import * as iceLance from "pixelfx/fx/ice/ice-lance";

import * as thunderclap from "pixelfx/fx/lightning/thunderclap";
import * as lightningStrike from "pixelfx/fx/lightning/lightning-strike";
import * as chainLightning from "pixelfx/fx/lightning/chain-lightning";
import * as ballLightning from "pixelfx/fx/lightning/ball-lightning";
import * as zapHit from "pixelfx/fx/lightning/zap-hit";
import * as stormCloud from "pixelfx/fx/lightning/storm-cloud";

import * as darkExplosion from "pixelfx/fx/shadow/dark-explosion";
import * as graspingHands from "pixelfx/fx/shadow/grasping-hands";
import * as necroSkulls from "pixelfx/fx/shadow/necro-skulls";
import * as blackHole from "pixelfx/fx/shadow/black-hole";
import * as voidOrb from "pixelfx/fx/shadow/void-orb";
import * as shadowTendrils from "pixelfx/fx/shadow/shadow-tendrils";
import * as eclipse from "pixelfx/fx/shadow/eclipse";
import * as shadowFlames from "pixelfx/fx/shadow/shadow-flames";

import * as smite from "pixelfx/fx/holy/smite";
import * as healAoe from "pixelfx/fx/holy/heal-aoe";
import * as holyPillar from "pixelfx/fx/holy/holy-pillar";
import * as sunburst from "pixelfx/fx/holy/sunburst";

import * as starFall from "pixelfx/fx/arcane/star-fall";
import * as manaBurst from "pixelfx/fx/arcane/mana-burst";
import * as arcaneBeam from "pixelfx/fx/arcane/arcane-beam";
import * as magicCircleCast from "pixelfx/fx/arcane/magic-circle-cast";
import * as runeCircle from "pixelfx/fx/arcane/rune-circle";

import * as earthSpike from "pixelfx/fx/nature/earth-spike";
import * as quake from "pixelfx/fx/nature/quake";
import * as tornado from "pixelfx/fx/nature/tornado";
import * as boulder from "pixelfx/fx/nature/boulder";
import * as thorns from "pixelfx/fx/nature/thorns";
import * as leafStorm from "pixelfx/fx/nature/leaf-storm";

import * as hitSpark from "pixelfx/fx/impacts/hit-spark";
import * as critHit from "pixelfx/fx/impacts/crit-hit";
import * as parry from "pixelfx/fx/impacts/parry";
import * as shieldBlock from "pixelfx/fx/impacts/shield-block";
import * as groundSlam from "pixelfx/fx/impacts/ground-slam";
import * as impactFrame from "pixelfx/fx/impacts/impact-frame";

import * as arrow from "pixelfx/fx/projectiles/arrow";
import * as energyDisc from "pixelfx/fx/projectiles/energy-disc";

import * as spawnPortal from "pixelfx/fx/spawn/spawn-portal";
import * as poof from "pixelfx/fx/spawn/poof";

import * as smallExplosion from "pixelfx/fx/explosions/small-explosion";
import * as bigExplosion from "pixelfx/fx/explosions/big-explosion";
import * as implosion from "pixelfx/fx/explosions/implosion";
import * as dirtExplosion from "pixelfx/fx/explosions/dirt-explosion";
import * as plasmaExplosion from "pixelfx/fx/explosions/plasma-explosion";

import * as collectBurst from "pixelfx/fx/pickups/collect-burst";

export const EMPTY_ACTOR = {
  mask: { w: 0, h: 0, data: [] },
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  colors: {},
};

export const PALETTES = {
  CRIMSON_BLADE: ["#2a060b", "#7a1019", "#c92026", "#f24829", "#ff8d33", "#ffe08a", "#ffffff"],
  SOUL_JADE: ["#04211c", "#0c594b", "#159c84", "#2be0bd", "#7ef7de", "#dcfff6", "#ffffff"],
  ABYSS_GOLD: ["#2b1604", "#6e3d0b", "#bd7214", "#f0a922", "#ffd95c", "#fff4c2", "#ffffff"],
  FROST_STEEL: ["#07182b", "#123d6e", "#2277c7", "#48b6f7", "#9ee3ff", "#e3f7ff", "#ffffff"],
  DEMON_VOID: ["#1c0612", "#4f0f2c", "#96173c", "#e02b52", "#ff667a", "#ffcbd2", "#ffffff"],
  THUNDER_GOLD: ["#1a1806", "#544910", "#a6921c", "#e8cb30", "#fff06e", "#ffffc7", "#ffffff"],
};

export const FX_CATALOG = {
  // Melee (斩击)
  "melee/sword-slash": { mod: swordSlash, category: "斩击", label: "玄铁斩" },
  "melee/double-slash": { mod: doubleSlash, category: "斩击", label: "十字连斩" },
  "melee/spin-slash": { mod: spinSlash, category: "斩击", label: "旋风大刀" },
  "melee/heavy-cleave": { mod: heavyCleave, category: "斩击", label: "霸王裂地斩" },
  "melee/thrust": { mod: thrust, category: "斩击", label: "破阵突刺" },
  "melee/dagger-flurry": { mod: daggerFlurry, category: "斩击", label: "疾风乱舞" },
  "melee/spear-sweep": { mod: spearSweep, category: "斩击", label: "横扫千军" },
  "melee/uppercut": { mod: uppercut, category: "斩击", label: "升龙挑斩" },
  "melee/claw-swipe": { mod: clawSwipe, category: "斩击", label: "尸鬼血爪" },
  "melee/scythe-reap": { mod: scytheReap, category: "斩击", label: "幽镰收割" },
  "melee/hammer-smash": { mod: hammerSmash, category: "斩击", label: "华雄重锤" },

  // Fire (炎狱)
  "fire/fire-ring": { mod: fireRing, category: "炎狱", label: "烈焰火环" },
  "fire/fire-tornado": { mod: fireTornado, category: "炎狱", label: "焚天火龙卷" },
  "fire/fire-breath": { mod: fireBreath, category: "炎狱", label: "赤炎吐息" },
  "fire/meteor": { mod: meteor, category: "炎狱", label: "天降陨星" },
  "fire/flame-pillar": { mod: flamePillar, category: "炎狱", label: "焚尸火柱" },
  "fire/fireball": { mod: fireball, category: "炎狱", label: "业火弹" },
  "fire/brazier": { mod: brazier, category: "炎狱", label: "魏军火盆" },
  "fire/spirit-flame": { mod: spiritFlame, category: "炎狱", label: "幽魂鬼火" },

  // Ice (寒霜)
  "ice/frost-nova": { mod: frostNova, category: "寒霜", label: "霜寒新星" },
  "ice/blizzard-vortex": { mod: blizzardVortex, category: "寒霜", label: "暴风冰涡" },
  "ice/ice-shatter": { mod: iceShatter, category: "寒霜", label: "寒冰碎裂" },
  "ice/snowflake-burst": { mod: snowflakeBurst, category: "寒霜", label: "冰花绽放" },
  "ice/ice-spikes": { mod: iceSpikes, category: "寒霜", label: "极冰地刺" },
  "ice/ice-lance": { mod: iceLance, category: "寒霜", label: "寒冰长枪" },

  // Lightning (天雷)
  "lightning/thunderclap": { mod: thunderclap, category: "天雷", label: "雷霆万钧", defaults: { actor: EMPTY_ACTOR } },
  "lightning/lightning-strike": { mod: lightningStrike, category: "天雷", label: "九霄落雷" },
  "lightning/chain-lightning": { mod: chainLightning, category: "天雷", label: "奔雷连锁" },
  "lightning/ball-lightning": { mod: ballLightning, category: "天雷", label: "球状雷霆" },
  "lightning/zap-hit": { mod: zapHit, category: "天雷", label: "雷弧击打" },
  "lightning/storm-cloud": { mod: stormCloud, category: "天雷", label: "雷云压城" },

  // Shadow (幽冥)
  "shadow/dark-explosion": { mod: darkExplosion, category: "幽冥", label: "嗜血冥爆" },
  "shadow/grasping-hands": { mod: graspingHands, category: "幽冥", label: "冥爪拘魂" },
  "shadow/necro-skulls": { mod: necroSkulls, category: "幽冥", label: "亡灵髑髅" },
  "shadow/black-hole": { mod: blackHole, category: "幽冥", label: "破阵黑洞" },
  "shadow/void-orb": { mod: voidOrb, category: "幽冥", label: "虚空魔球" },
  "shadow/shadow-tendrils": { mod: shadowTendrils, category: "幽冥", label: "暗影触手" },
  "shadow/eclipse": { mod: eclipse, category: "幽冥", label: "黑日蚀天" },
  "shadow/shadow-flames": { mod: shadowFlames, category: "幽冥", label: "幽冥暗火" },

  // Holy & Arcane (神罚 / 秘法)
  "holy/smite": { mod: smite, category: "神罚", label: "雷炎天罚" },
  "holy/heal-aoe": { mod: healAoe, category: "神罚", label: "回春圣环" },
  "holy/holy-pillar": { mod: holyPillar, category: "神罚", label: "九天圣柱" },
  "holy/sunburst": { mod: sunburst, category: "神罚", label: "耀阳神辉" },
  "arcane/star-fall": { mod: starFall, category: "秘法", label: "星陨天阵" },
  "arcane/mana-burst": { mod: manaBurst, category: "秘法", label: "真气爆裂" },
  "arcane/arcane-beam": { mod: arcaneBeam, category: "秘法", label: "真气贯日" },
  "arcane/magic-circle-cast": { mod: magicCircleCast, category: "秘法", label: "阵法启封" },
  "arcane/rune-circle": { mod: runeCircle, category: "秘法", label: "八卦符阵" },

  // Nature (地脉)
  "nature/earth-spike": { mod: earthSpike, category: "地脉", label: "岩刺突袭" },
  "nature/quake": { mod: quake, category: "地脉", label: "地裂山崩" },
  "nature/tornado": { mod: tornado, category: "地脉", label: "狂风龙卷" },
  "nature/boulder": { mod: boulder, category: "地脉", label: "崩山巨石" },
  "nature/thorns": { mod: thorns, category: "地脉", label: "地刺荆棘" },
  "nature/leaf-storm": { mod: leafStorm, category: "地脉", label: "落叶飓风" },

  // Impacts (打击)
  "impacts/hit-spark": { mod: hitSpark, category: "打击", label: "刀锋火花" },
  "impacts/crit-hit": { mod: critHit, category: "打击", label: "暴击闪裂" },
  "impacts/parry": { mod: parry, category: "打击", label: "弹反火星" },
  "impacts/shield-block": { mod: shieldBlock, category: "打击", label: "玄甲格挡" },
  "impacts/ground-slam": { mod: groundSlam, category: "打击", label: "震地冲击" },
  "impacts/impact-frame": { mod: impactFrame, category: "打击", label: "黑白斩帧", screenSpace: true },

  // Projectiles / Spawn / Explosions / Pickups
  "projectiles/arrow": { mod: arrow, category: "弹道", label: "骸骨冷箭" },
  "projectiles/energy-disc": { mod: energyDisc, category: "弹道", label: "旋刃飞轮" },
  "spawn/spawn-portal": { mod: spawnPortal, category: "异变", label: "幽冥传送阵" },
  "spawn/poof": { mod: poof, category: "异变", label: "消散黑烟" },
  "explosions/small-explosion": { mod: smallExplosion, category: "爆裂", label: "火尸自爆" },
  "explosions/big-explosion": { mod: bigExplosion, category: "爆裂", label: "灭世大爆" },
  "explosions/implosion": { mod: implosion, category: "爆裂", label: "坍缩聚爆" },
  "explosions/dirt-explosion": { mod: dirtExplosion, category: "爆裂", label: "震土爆破" },
  "explosions/plasma-explosion": { mod: plasmaExplosion, category: "爆裂", label: "冰火融爆" },
  "pickups/collect-burst": { mod: collectBurst, category: "异变", label: "魂玉拾取" },
};

export const FX_IDS = Object.keys(FX_CATALOG);
export const FX_CATEGORIES = [...new Set(Object.values(FX_CATALOG).map((e) => e.category))];
