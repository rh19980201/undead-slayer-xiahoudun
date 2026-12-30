// Verified actor-free VFX registry powered by patch-gg/pixelfx (MIT License).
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
import * as meteor from "pixelfx/fx/fire/meteor";
import * as flamePillar from "pixelfx/fx/fire/flame-pillar";
import * as fireball from "pixelfx/fx/fire/fireball";
import * as brazier from "pixelfx/fx/fire/brazier";
import * as spiritFlame from "pixelfx/fx/fire/spirit-flame";

import * as frostNova from "pixelfx/fx/ice/frost-nova";
import * as iceSpikes from "pixelfx/fx/ice/ice-spikes";
import * as iceLance from "pixelfx/fx/ice/ice-lance";

import * as thunderclap from "pixelfx/fx/lightning/thunderclap";
import * as lightningStrike from "pixelfx/fx/lightning/lightning-strike";
import * as chainLightning from "pixelfx/fx/lightning/chain-lightning";

import * as darkExplosion from "pixelfx/fx/shadow/dark-explosion";
import * as graspingHands from "pixelfx/fx/shadow/grasping-hands";
import * as necroSkulls from "pixelfx/fx/shadow/necro-skulls";
import * as blackHole from "pixelfx/fx/shadow/black-hole";

import * as smite from "pixelfx/fx/holy/smite";
import * as healAoe from "pixelfx/fx/holy/heal-aoe";
import * as starFall from "pixelfx/fx/arcane/star-fall";
import * as manaBurst from "pixelfx/fx/arcane/mana-burst";

import * as earthSpike from "pixelfx/fx/nature/earth-spike";
import * as quake from "pixelfx/fx/nature/quake";
import * as tornado from "pixelfx/fx/nature/tornado";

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
  CRIMSON_BLADE: ["#24060c", "#5e0e18", "#a81c24", "#e63b2e", "#ff7a3d", "#ffd085", "#ffffff"],
  SOUL_JADE: ["#051d1a", "#0d4a40", "#178572", "#2ec9a8", "#7cf0d4", "#d6fff3", "#ffffff"],
  ABYSS_GOLD: ["#1e1206", "#54320c", "#9c5e14", "#e09b24", "#ffd25a", "#fff1b5", "#ffffff"],
  FROST_STEEL: ["#081526", "#14345c", "#2464a3", "#4ba3e3", "#9cd8ff", "#dff4ff", "#ffffff"],
  DEMON_VOID: ["#140814", "#3b1024", "#7a1834", "#c42442", "#ff5e6c", "#ffc4c8", "#ffffff"],
};

export const FX_CATALOG = {
  // Melee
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

  // Fire
  "fire/fire-ring": { mod: fireRing, category: "炎狱", label: "烈焰火环" },
  "fire/meteor": { mod: meteor, category: "炎狱", label: "天降陨星" },
  "fire/flame-pillar": { mod: flamePillar, category: "炎狱", label: "焚尸火柱" },
  "fire/fireball": { mod: fireball, category: "炎狱", label: "业火弹" },
  "fire/brazier": { mod: brazier, category: "炎狱", label: "魏军火盆" },
  "fire/spirit-flame": { mod: spiritFlame, category: "炎狱", label: "幽魂鬼火" },

  // Ice
  "ice/frost-nova": { mod: frostNova, category: "寒霜", label: "霜寒新星" },
  "ice/ice-spikes": { mod: iceSpikes, category: "寒霜", label: "极冰地刺" },
  "ice/ice-lance": { mod: iceLance, category: "寒霜", label: "寒冰长枪" },

  // Lightning
  "lightning/thunderclap": { mod: thunderclap, category: "天雷", label: "雷霆万钧", defaults: { actor: EMPTY_ACTOR } },
  "lightning/lightning-strike": { mod: lightningStrike, category: "天雷", label: "九霄落雷" },
  "lightning/chain-lightning": { mod: chainLightning, category: "天雷", label: "奔雷连锁" },

  // Shadow / Holy / Arcane / Nature
  "shadow/dark-explosion": { mod: darkExplosion, category: "幽冥", label: "嗜血冥爆" },
  "shadow/grasping-hands": { mod: graspingHands, category: "幽冥", label: "冥爪拘魂" },
  "shadow/necro-skulls": { mod: necroSkulls, category: "幽冥", label: "亡灵髑髅" },
  "shadow/black-hole": { mod: blackHole, category: "幽冥", label: "破阵黑洞" },
  "holy/smite": { mod: smite, category: "神罚", label: "雷炎天罚" },
  "holy/heal-aoe": { mod: healAoe, category: "神罚", label: "回春圣环" },
  "arcane/star-fall": { mod: starFall, category: "秘法", label: "星陨天阵" },
  "arcane/mana-burst": { mod: manaBurst, category: "秘法", label: "真气爆裂" },
  "nature/earth-spike": { mod: earthSpike, category: "地脉", label: "岩刺突袭" },
  "nature/quake": { mod: quake, category: "地脉", label: "地裂山崩" },
  "nature/tornado": { mod: tornado, category: "地脉", label: "狂风龙卷" },

  // Impacts / Projectiles / Spawn / Explosions / Pickups
  "impacts/hit-spark": { mod: hitSpark, category: "打击", label: "刀锋火花" },
  "impacts/crit-hit": { mod: critHit, category: "打击", label: "暴击闪裂" },
  "impacts/parry": { mod: parry, category: "打击", label: "弹反火星" },
  "impacts/shield-block": { mod: shieldBlock, category: "打击", label: "玄甲格挡" },
  "impacts/ground-slam": { mod: groundSlam, category: "打击", label: "震地冲击" },
  "impacts/impact-frame": { mod: impactFrame, category: "打击", label: "黑白斩帧", screenSpace: true },
  "projectiles/arrow": { mod: arrow, category: "弹道", label: "骸骨冷箭" },
  "projectiles/energy-disc": { mod: energyDisc, category: "弹道", label: "旋刃飞轮" },
  "spawn/spawn-portal": { mod: spawnPortal, category: "异变", label: "幽冥传送阵" },
  "spawn/poof": { mod: poof, category: "异变", label: "消散黑烟" },
  "explosions/small-explosion": { mod: smallExplosion, category: "爆裂", label: "火尸自爆" },
  "explosions/plasma-explosion": { mod: plasmaExplosion, category: "爆裂", label: "冰火融爆" },
  "pickups/collect-burst": { mod: collectBurst, category: "异变", label: "魂玉拾取" },
};

export const FX_IDS = Object.keys(FX_CATALOG);
export const FX_CATEGORIES = [...new Set(Object.values(FX_CATALOG).map((e) => e.category))];
