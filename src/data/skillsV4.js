// V4.0 Roguelite Skill System: 24 Active Skills + 16 Passives = 40 Core Skills,
// 8 Real Skill Evolutions, and 4 Combo Synergies — every one wired to real mechanics + patch-gg/pixelfx!
import { PALETTES } from "../vfx/catalog.js";

export const SKILL_SCHOOLS = {
  sword: { id: "sword", name: "剑气", color: "#62c5ff" },
  blade: { id: "blade", name: "刀法", color: "#ff9b42" },
  lightning: { id: "lightning", name: "雷电", color: "#ffdc6b" },
  fire: { id: "fire", name: "火焰", color: "#f2561d" },
  ice: { id: "ice", name: "冰霜", color: "#7cc8ff" },
  summon: { id: "summon", name: "召唤", color: "#3cd9ab" },
  poison: { id: "poison", name: "毒术", color: "#8ce043" },
  blood: { id: "blood", name: "血防", color: "#ff5468" },
};

// ---------- 24 Active Roguelite Skills ----------
export const ACTIVE_SKILLS = [
  // 剑气流 (4)
  {
    id: "act_fly_sword", name: "飞剑术", school: "sword", maxLv: 5, cd: 1.6, evoId: "evo_all_swords",
    desc: (lv) => `自动发射 ${1 + Math.floor(lv / 2)} 把追踪飞剑，击中敌军造成 ${26 + lv * 11} 穿透伤害。`,
    trigger(eng, p, lv, evo) {
      const count = evo ? 9 : 1 + Math.floor(lv / 2);
      const dmg = (evo ? 68 : 26 + lv * 11) * (p.stats.skillDmgMult);
      for (let i = 0; i < count; i++) {
        const tgt = eng.findRandomEnemy(p.x, p.y, 260);
        const ang = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) + (i - (count - 1) / 2) * 0.2 : p.aimAngle + (i * Math.PI * 2) / count;
        eng.spawnPlayerProj({
          x: p.x, y: p.y, angle: ang, speed: evo ? 290 : 240, radius: 13, dmg,
          pierce: evo ? 8 : 2 + Math.floor(lv / 2), homing: true, life: 1.9,
          fxId: "projectiles/energy-disc", palette: evo ? PALETTES.ABYSS_GOLD : PALETTES.FROST_STEEL,
          skillName: evo ? "万剑归宗" : "飞剑术",
        });
      }
      eng.sfx.play("slash2");
    },
  },
  {
    id: "act_sword_cross", name: "剑气纵横", school: "sword", maxLv: 5, cd: 3.4,
    desc: (lv) => `向四周爆发 ${4 + (lv >= 3 ? 2 : 0)} 道穿透剑气波，每道 ${30 + lv * 13} 伤害。`,
    trigger(eng, p, lv) {
      const n = lv >= 3 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        eng.spawnPlayerProj({
          x: p.x, y: p.y, angle: p.aimAngle + (i * Math.PI * 2) / n, speed: 230, radius: 16,
          dmg: (30 + lv * 13) * p.stats.skillDmgMult, pierce: 6, life: 1.3,
          fxId: "melee/sword-slash", palette: PALETTES.FROST_STEEL, skillName: "剑气纵横",
        });
      }
      eng.sfx.play("slash3");
    },
  },
  {
    id: "act_blade_orbit", name: "剑刃风暴", school: "sword", maxLv: 5, cd: 4.0,
    desc: (lv) => `召唤 ${2 + lv} 把飞刃高速环绕周身切割敌人，持续伤害并击退。`,
    applyPassive(stats, lv) { stats.orbitBlades = Math.max(stats.orbitBlades, 2 + lv); },
  },
  {
    id: "act_sword_rain", name: "剑雨", school: "sword", maxLv: 5, cd: 4.2,
    desc: (lv) => `天降 ${3 + lv} 道剑光轰击敌群，每击造成 ${32 + lv * 14} 范围伤害。`,
    trigger(eng, p, lv) {
      const n = 3 + lv;
      for (let i = 0; i < n; i++) {
        eng.delayedTasks.push({
          t: i * 0.1,
          fn: () => {
            const tgt = eng.findRandomEnemy(p.x, p.y, 210);
            const tx = tgt ? tgt.x : p.x + (Math.random() - 0.5) * 160;
            const ty = tgt ? tgt.y : p.y + (Math.random() - 0.5) * 110;
            eng.fx.spawn("holy/smite", { x: tx, y: ty, palette: PALETTES.FROST_STEEL });
            eng.applyAoeDamage(tx, ty, 48, (32 + lv * 14) * p.stats.skillDmgMult, { knock: 28, skillName: "剑雨" });
          },
        });
      }
      eng.sfx.play("slash1");
    },
  },

  // 刀法流 (4)
  {
    id: "act_whirl", name: "旋风斩", school: "blade", maxLv: 5, cd: 2.8, evoId: "evo_fire_whirl",
    desc: (lv) => `旋转兵器横扫周围敌人，造成 ${36 + lv * 15} 伤害并击退。`,
    trigger(eng, p, lv, evo) {
      const rad = evo ? 120 : 84 + lv * 6;
      eng.fx.spawn("melee/spin-slash", { x: p.x, y: p.y, palette: evo ? PALETTES.CRIMSON_BLADE : PALETTES.ABYSS_GOLD });
      if (evo) eng.fx.spawn("fire/fire-ring", { x: p.x, y: p.y, palette: PALETTES.CRIMSON_BLADE, reach: 112 });
      eng.applyAoeDamage(p.x, p.y, rad, (evo ? 96 : 36 + lv * 15) * p.stats.skillDmgMult, {
        burn: Boolean(evo), knock: evo ? 80 : 48, breakShield: true, skillName: evo ? "烈焰旋风" : "旋风斩",
      });
      eng.sfx.play(evo ? "fire" : "slash3");
    },
  },
  {
    id: "act_crescent", name: "半月刀气", school: "blade", maxLv: 5, cd: 2.4,
    desc: (lv) => `释放弧形破军刀气穿透敌阵，造成 ${34 + lv * 14} 伤害。`,
    trigger(eng, p, lv) {
      eng.spawnPlayerProj({
        x: p.x, y: p.y, angle: p.aimAngle, speed: 245, radius: 22,
        dmg: (34 + lv * 14) * p.stats.skillDmgMult, pierce: 8, life: 1.2,
        fxId: "melee/double-slash", palette: PALETTES.CRIMSON_BLADE, skillName: "半月刀气",
      });
      eng.sfx.play("slash2");
    },
  },
  {
    id: "act_earth_cut", name: "裂地斩", school: "blade", maxLv: 5, cd: 4.5,
    desc: (lv) => `重斩撕裂大地造成 ${48 + lv * 20} 伤害并短暂定身。`,
    trigger(eng, p, lv) {
      const tx = p.x + Math.cos(p.aimAngle) * 34;
      const ty = p.y + Math.sin(p.aimAngle) * 24;
      eng.fx.spawn("nature/quake", { x: tx, y: ty, flip: p.facing < 0 });
      eng.fx.spawn("impacts/ground-slam", { x: tx, y: ty, palette: PALETTES.ABYSS_GOLD });
      eng.arena.addDecal("crack", tx, ty, 38);
      eng.applyAoeDamage(tx, ty, 82, (48 + lv * 20) * p.stats.skillDmgMult, { root: 0.9, knock: 72, breakShield: true, skillName: "裂地斩" });
      eng.sfx.play("heavyCleave");
    },
  },
  {
    id: "act_mountain_cut", name: "断岳斩", school: "blade", maxLv: 5, cd: 4.8,
    desc: (lv) => `对前方精英/首领造成巨额重击 ${56 + lv * 24} 伤害。`,
    trigger(eng, p, lv) {
      const tx = p.x + Math.cos(p.aimAngle) * 42;
      const ty = p.y + Math.sin(p.aimAngle) * 30;
      eng.fx.spawn("melee/heavy-cleave", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.ABYSS_GOLD });
      eng.applyAoeDamage(tx, ty, 78, (56 + lv * 24) * p.stats.skillDmgMult, { eliteMult: 1.5, knock: 86, breakShield: true, skillName: "断岳斩" });
      eng.sfx.play("heavyCleave");
    },
  },

  // 雷电流 (3)
  {
    id: "act_bolt", name: "落雷", school: "lightning", maxLv: 5, cd: 2.3, evoId: "evo_sky_thunder",
    desc: (lv) => `随机劈落 ${1 + Math.floor(lv / 2)} 道天雷，造成 ${38 + lv * 16} 范围雷伤。`,
    trigger(eng, p, lv, evo) {
      const n = evo ? 6 : 1 + Math.floor(lv / 2);
      for (let i = 0; i < n; i++) {
        eng.delayedTasks.push({
          t: i * 0.08,
          fn: () => {
            const tgt = eng.findRandomEnemy(p.x, p.y, 230);
            const tx = tgt ? tgt.x : p.x + (Math.random() - 0.5) * 160;
            const ty = tgt ? tgt.y : p.y + (Math.random() - 0.5) * 110;
            eng.fx.spawn("lightning/lightning-strike", { x: tx, y: ty, palette: PALETTES.THUNDER_GOLD });
            eng.applyAoeDamage(tx, ty, evo ? 78 : 54, (evo ? 98 : 38 + lv * 16) * p.stats.skillDmgMult, {
              root: 0.4, skillName: evo ? "九天神雷" : "落雷",
            });
          },
        });
      }
      if (evo) eng.fx.spawn("lightning/thunderclap", { x: p.x, y: p.y, palette: PALETTES.THUNDER_GOLD });
      eng.sfx.play("lightning");
    },
  },
  {
    id: "act_thunder_orb", name: "雷球", school: "lightning", maxLv: 5, cd: 3.5,
    desc: (lv) => `释放追踪雷球轰击敌人并引发小型电爆，${32 + lv * 14} 伤害。`,
    trigger(eng, p, lv) {
      eng.spawnPlayerProj({
        x: p.x, y: p.y, angle: p.aimAngle, speed: 165, radius: 18,
        dmg: (32 + lv * 14) * p.stats.skillDmgMult, pierce: 4, homing: true, life: 2.2,
        fxId: "lightning/ball-lightning", palette: PALETTES.THUNDER_GOLD, skillName: "雷球",
      });
      eng.sfx.play("lightning");
    },
  },
  {
    id: "act_chain_bolt", name: "连锁闪电", school: "lightning", maxLv: 5, cd: 2.9,
    desc: (lv) => `激发跳跃电弧，最多弹射 ${3 + lv} 名敌人造成 ${28 + lv * 12} 伤害。`,
    trigger(eng, p, lv) {
      const tgt = eng.findNearestEnemy(p.x, p.y, 200);
      if (tgt) {
        eng.triggerChainLightning(tgt, 3 + lv, (28 + lv * 12) * p.stats.skillDmgMult, p.x, p.y);
        eng.sfx.play("lightning");
      }
    },
  },

  // 火焰流 (3)
  {
    id: "act_fireball", name: "火球术", school: "fire", maxLv: 5, cd: 2.4, evoId: "evo_fire_dragon",
    desc: (lv) => `发射爆裂火球点燃敌人，造成 ${36 + lv * 16} 爆炸伤害与灼烧。`,
    trigger(eng, p, lv, evo) {
      const count = evo ? 5 : 1 + Math.floor(lv / 3);
      for (let i = 0; i < count; i++) {
        eng.spawnPlayerProj({
          x: p.x, y: p.y, angle: p.aimAngle + (i - (count - 1) / 2) * 0.25, speed: 205, radius: evo ? 24 : 18,
          dmg: (evo ? 92 : 36 + lv * 16) * p.stats.skillDmgMult, pierce: evo ? 6 : 2, explode: true, burn: true, life: 1.8,
          fxId: evo ? "fire/flame-pillar" : "fire/fireball", palette: PALETTES.CRIMSON_BLADE,
          skillName: evo ? "炎龙灭世" : "火球术",
        });
      }
      if (evo) {
        eng.fx.spawn("fire/meteor", { x: p.x + Math.cos(p.aimAngle) * 72, y: p.y + Math.sin(p.aimAngle) * 50, palette: PALETTES.CRIMSON_BLADE });
      }
      eng.sfx.play("fire");
    },
  },
  {
    id: "act_fire_tornado", name: "火焰旋风", school: "fire", maxLv: 5, cd: 5.5,
    desc: (lv) => `召唤移动火焰龙卷牵引灼烧敌群，持续造成 ${18 + lv * 10} 伤害。`,
    trigger(eng, p, lv) {
      eng.spawnHazard({
        kind: "tornado", fxId: "fire/fire-tornado", palette: PALETTES.CRIMSON_BLADE,
        x: p.x + Math.cos(p.aimAngle) * 28, y: p.y + Math.sin(p.aimAngle) * 20,
        vx: Math.cos(p.aimAngle) * 50, vy: Math.sin(p.aimAngle) * 38,
        radius: 56 + lv * 4, pull: 52, dmg: (18 + lv * 10) * p.stats.skillDmgMult, burn: true, life: 3.2,
        skillName: "火焰旋风",
      });
      eng.sfx.play("fire");
    },
  },
  {
    id: "act_meteor", name: "流星火雨", school: "fire", maxLv: 5, cd: 6.0,
    desc: (lv) => `召唤 ${2 + Math.floor(lv / 2)} 颗陨石砸落敌阵，造成 ${64 + lv * 26} 轰炸伤害。`,
    trigger(eng, p, lv) {
      const n = 2 + Math.floor(lv / 2);
      for (let i = 0; i < n; i++) {
        eng.delayedTasks.push({
          t: i * 0.2,
          fn: () => {
            const tgt = eng.findRandomEnemy(p.x, p.y, 210);
            const tx = tgt ? tgt.x : p.x + (Math.random() - 0.5) * 140;
            const ty = tgt ? tgt.y : p.y + (Math.random() - 0.5) * 100;
            eng.fx.spawn("fire/meteor", { x: tx, y: ty, palette: PALETTES.CRIMSON_BLADE });
            eng.delayedTasks.push({
              t: 0.26,
              fn: () => {
                eng.sfx.play("explosion");
                eng.addShake(4, 0.18);
                eng.applyAoeDamage(tx, ty, 78, (64 + lv * 26) * p.stats.skillDmgMult, { burn: true, knock: 64, skillName: "流星火雨" });
              },
            });
          },
        });
      }
    },
  },

  // 冰霜流 (3)
  {
    id: "act_ice_cone", name: "冰锥术", school: "ice", maxLv: 5, cd: 2.2, evoId: "evo_ice_world",
    desc: (lv) => `射出 ${1 + Math.floor(lv / 2)} 支穿透冰锥，造成 ${30 + lv * 13} 伤害并冰缓。`,
    trigger(eng, p, lv, evo) {
      const n = evo ? 10 : 1 + Math.floor(lv / 2);
      for (let i = 0; i < n; i++) {
        eng.spawnPlayerProj({
          x: p.x, y: p.y, angle: evo ? (i * Math.PI * 2) / n : p.aimAngle + (i - (n - 1) / 2) * 0.18,
          speed: 255, radius: 14, dmg: (evo ? 74 : 30 + lv * 13) * p.stats.skillDmgMult,
          pierce: evo ? 10 : 4 + lv, chill: 3.5, life: 1.5,
          fxId: "ice/ice-lance", palette: PALETTES.FROST_STEEL,
          skillName: evo ? "万里冰封" : "冰锥术",
        });
      }
      if (evo) {
        eng.fx.spawn("ice/frost-nova", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
        eng.applyAoeDamage(p.x, p.y, 136, 78 * p.stats.skillDmgMult, { chill: 5.0, root: 1.4, skillName: "万里冰封" });
      }
      eng.sfx.play("ice");
    },
  },
  {
    id: "act_blizzard", name: "寒冰风暴", school: "ice", maxLv: 5, cd: 5.8,
    desc: (lv) => `召唤移动冰雪风暴冻结并持续伤害敌军 ${18 + lv * 9}。`,
    trigger(eng, p, lv) {
      eng.spawnHazard({
        kind: "blizzard", fxId: "ice/blizzard-vortex", palette: PALETTES.FROST_STEEL,
        x: p.x + Math.cos(p.aimAngle) * 28, y: p.y + Math.sin(p.aimAngle) * 20,
        vx: Math.cos(p.aimAngle) * 34, vy: Math.sin(p.aimAngle) * 26,
        radius: 66 + lv * 5, pull: 28, dmg: (18 + lv * 9) * p.stats.skillDmgMult, chill: 3.2, life: 3.4,
        skillName: "寒冰风暴",
      });
      eng.sfx.play("ice");
    },
  },
  {
    id: "act_ice_shield", name: "冰霜护盾", school: "ice", maxLv: 5, cd: 9.0,
    desc: (lv) => `生成吸收 ${18 + lv * 5}% 最大生命的寒冰护盾，爆裂冻结周围。`,
    trigger(eng, p, lv) {
      p.shield = Math.max(p.shield, Math.round(p.maxHp * (0.18 + lv * 0.05)));
      eng.fx.spawn("ice/frost-nova", { x: p.x, y: p.y, palette: PALETTES.FROST_STEEL });
      eng.applyAoeDamage(p.x, p.y, 92, (26 + lv * 12) * p.stats.skillDmgMult, { chill: 3.8, root: 0.9, skillName: "冰霜护盾" });
      eng.sfx.play("ice");
    },
  },

  // 召唤流 (3)
  {
    id: "act_summon_spirit", name: "幽魂召唤", school: "summon", maxLv: 5, cd: 7.0, evoId: "evo_hundred_ghosts",
    desc: (lv) => `召唤 ${1 + Math.floor(lv / 2)} 名幽魂武将自动索敌挥斩（持续 10 秒）。`,
    trigger(eng, p, lv, evo) {
      const n = evo ? 5 : 1 + Math.floor(lv / 2);
      for (let i = 0; i < n; i++) {
        eng.spawnAlly({
          kind: "spirit", x: p.x + Math.cos(i * 1.4) * 26, y: p.y + Math.sin(i * 1.4) * 20,
          dmg: (evo ? 52 : 20 + lv * 9) * p.stats.skillDmgMult, life: evo ? 14 : 10, range: 30, speed: 120,
          skillName: evo ? "百鬼夜行" : "幽魂召唤",
        });
      }
      eng.fx.spawn("spawn/spawn-portal", { x: p.x, y: p.y, palette: PALETTES.SOUL_JADE });
    },
  },
  {
    id: "act_summon_archer", name: "亡灵弓箭手", school: "summon", maxLv: 5, cd: 8.5,
    desc: (lv) => `召唤 ${1 + Math.floor(lv / 3)} 名远程弓手助战发射穿透骨箭。`,
    trigger(eng, p, lv) {
      const n = 1 + Math.floor(lv / 3);
      for (let i = 0; i < n; i++) {
        eng.spawnAlly({
          kind: "archer", x: p.x + (i ? -28 : 28), y: p.y + 12,
          dmg: (22 + lv * 10) * p.stats.skillDmgMult, life: 12, range: 170, speed: 60, ranged: true,
          skillName: "亡灵弓箭手",
        });
      }
    },
  },
  {
    id: "act_summon_wolf", name: "幽冥狼", school: "summon", maxLv: 5, cd: 7.5,
    desc: (lv) => `召唤高速幽冥战狼扑击敌群，造成流血撕咬伤害。`,
    trigger(eng, p, lv) {
      eng.spawnAlly({
        kind: "wolf", x: p.x + Math.cos(p.aimAngle) * 24, y: p.y,
        dmg: (26 + lv * 12) * p.stats.skillDmgMult, life: 11, range: 28, speed: 165,
        skillName: "幽冥狼",
      });
    },
  },

  // 毒术流 (2)
  {
    id: "act_poison_mist", name: "毒雾", school: "poison", maxLv: 5, cd: 4.8, evoId: "evo_all_poison",
    desc: (lv) => `释放腐蚀毒雾持续伤害并减速敌人，每秒 ${18 + lv * 10} 毒伤。`,
    trigger(eng, p, lv, evo) {
      const t = eng.findNearestEnemy(p.x, p.y, 190);
      const tx = t ? t.x : p.x + Math.cos(p.aimAngle) * 48;
      const ty = t ? t.y : p.y + Math.sin(p.aimAngle) * 34;
      eng.spawnHazard({
        kind: "poison", fxId: "nature/leaf-storm", palette: ["#10240b", "#215214", "#439c22", "#8ce043", "#d4ff9c", "#ffffff"],
        x: tx, y: ty, vx: 0, vy: 0, radius: evo ? 105 : 64 + lv * 5,
        dmg: (evo ? 44 : 18 + lv * 10) * p.stats.skillDmgMult, poison: true, life: 4.2,
        skillName: evo ? "万毒归宗" : "毒雾",
      });
      if (evo) eng.fx.spawn("shadow/dark-explosion", { x: tx, y: ty, palette: PALETTES.SOUL_JADE });
    },
  },
  {
    id: "act_poison_pop", name: "毒爆术", school: "poison", maxLv: 5, cd: 5.5,
    desc: (lv) => `引爆场上所有中毒敌人，造成 ${42 + lv * 18} 范围腐蚀爆炸。`,
    trigger(eng, p, lv) {
      let count = 0;
      for (const e of eng.enemies) {
        if (!e.dead && e.poisonTimer > 0 && count < 6) {
          count++;
          eng.fx.spawn("explosions/plasma-explosion", { x: e.x, y: e.y, palette: PALETTES.SOUL_JADE });
          eng.applyAoeDamage(e.x, e.y, 68, (42 + lv * 18) * p.stats.skillDmgMult, { poison: true, skillName: "毒爆术" });
        }
      }
      if (count > 0) eng.sfx.play("explosion");
    },
  },

  // 血防流 (2)
  {
    id: "act_blood_slash", name: "嗜血斩", school: "blood", maxLv: 5, cd: 3.4, evoId: "evo_blood_god",
    desc: (lv) => `血刃横扫造成 ${36 + lv * 16} 伤害并吸取 ${6 + lv * 3} 点生命。`,
    trigger(eng, p, lv, evo) {
      eng.fx.spawn("melee/scythe-reap", { x: p.x, y: p.y, flip: p.facing < 0, palette: PALETTES.DEMON_VOID });
      if (evo) eng.fx.spawn("shadow/dark-explosion", { x: p.x, y: p.y, palette: PALETTES.DEMON_VOID });
      const hits = eng.applyAoeDamage(p.x, p.y, evo ? 128 : 84, (evo ? 96 : 36 + lv * 16) * p.stats.skillDmgMult, {
        knock: 56, breakShield: true, skillName: evo ? "血神降临" : "嗜血斩",
      });
      if (hits > 0) {
        const heal = Math.min(p.maxHp - p.hp, (evo ? 26 : 6 + lv * 3) * Math.min(3, hits));
        if (heal > 0) {
          p.hp += heal;
          eng.spawnText(p.x, p.y - 38, `+${heal}`, "#3cd9ab", 1.0);
        }
      }
      eng.sfx.play("slash3");
    },
  },
  {
    id: "act_talisman", name: "镇魂符", school: "blood", maxLv: 5, cd: 2.8,
    desc: (lv) => `释放自动追踪的镇魂符箓，命中爆出 ${34 + lv * 14} 伤害并定身。`,
    trigger(eng, p, lv) {
      eng.spawnPlayerProj({
        x: p.x, y: p.y, angle: p.aimAngle, speed: 210, radius: 14,
        dmg: (34 + lv * 14) * p.stats.skillDmgMult, pierce: 1, homing: true, explode: true, root: 0.7, life: 2.2,
        fxId: "holy/sunburst", palette: PALETTES.ABYSS_GOLD, skillName: "镇魂符",
      });
    },
  },
];

// ---------- 16 Passive Skills ----------
export const PASSIVE_SKILLS = [
  { id: "pas_haste_mind", name: "迅捷心法", school: "sword", maxLv: 5, desc: (lv) => `攻速 +${lv * 10}%（飞剑术进化核心）`, apply: (s, lv) => { s.atkRate += lv * 0.1; } },
  { id: "pas_fire_core", name: "烈焰核心", school: "blade", maxLv: 5, desc: (lv) => `攻击力 +${lv * 10}%，附带灼烧（旋风斩进化核心）`, apply: (s, lv) => { s.atkMult += lv * 0.1; s.burnDps += 6 + lv * 4; } },
  { id: "pas_thunder_eye", name: "雷灵之眼", school: "lightning", maxLv: 5, desc: (lv) => `暴击率 +${lv * 5}%（落雷进化核心）`, apply: (s, lv) => { s.crit += lv * 0.05; } },
  { id: "pas_blast_seed", name: "爆裂火种", school: "fire", maxLv: 5, desc: (lv) => `技能伤害 +${lv * 12}%（火球术进化核心）`, apply: (s, lv) => { s.skillDmg += lv * 0.12; } },
  { id: "pas_frost_heart", name: "极寒之心", school: "ice", maxLv: 5, desc: (lv) => `对冰缓敌人增伤 +${lv * 15}%（冰锥术进化核心）`, apply: (s, lv) => { s.chillBonusDmg += lv * 0.15; } },
  { id: "pas_soul_banner", name: "招魂幡", school: "summon", maxLv: 5, desc: (lv) => `召唤伤害与移速 +${lv * 10}%（幽魂召唤进化核心）`, apply: (s, lv) => { s.skillDmg += lv * 0.1; s.moveSpeedMult += lv * 0.05; } },
  { id: "pas_venom_gland", name: "腐毒腺", school: "poison", maxLv: 5, desc: (lv) => `毒素持续伤害 +${lv * 18}%（毒雾进化核心）`, apply: (s, lv) => { s.poisonDps += lv * 8; } },
  { id: "pas_blood_pact", name: "血魔契约", school: "blood", maxLv: 5, desc: (lv) => `吸血 +${lv * 3}%（嗜血斩进化核心）`, apply: (s, lv) => { s.lifesteal += lv * 0.03; } },
  { id: "pas_overlord", name: "霸王之力", school: "blade", maxLv: 5, desc: (lv) => `基础攻击 +${lv * 12}%`, apply: (s, lv) => { s.atkMult += lv * 0.12; } },
  { id: "pas_iron_body", name: "玄铁体魄", school: "blood", maxLv: 5, desc: (lv) => `最大生命 +${lv * 16}% · 护甲 +${lv * 4}`, apply: (s, lv) => { s.hpPct += lv * 0.16; s.def += lv * 4; } },
  { id: "pas_crit_strike", name: "会心一击", school: "sword", maxLv: 5, desc: (lv) => `暴击伤害 +${lv * 20}%`, apply: (s, lv) => { s.critDmg += lv * 0.2; } },
  { id: "pas_armor_break", name: "破甲锐锋", school: "blade", maxLv: 5, desc: (lv) => `对精英/首领伤害 +${lv * 14}%`, apply: (s, lv) => { s.eliteBonus += lv * 0.14; } },
  { id: "pas_wind_boots", name: "疾风战靴", school: "ice", maxLv: 5, desc: (lv) => `移动速度 +${lv * 9}%`, apply: (s, lv) => { s.moveSpeedMult += lv * 0.09; } },
  { id: "pas_cdr_dao", name: "冷却悟道", school: "lightning", maxLv: 5, desc: (lv) => `全技能冷却 -${lv * 7}%`, apply: (s, lv) => { s.cdr += lv * 0.07; } },
  { id: "pas_magnet_box", name: "聚魂宝匣", school: "summon", maxLv: 5, desc: (lv) => `经验拾取范围 +${lv * 25}% · 金币 +${lv * 12}%`, apply: (s, lv) => { s.pickupRange += lv * 18; s.goldMult += lv * 0.12; } },
  { id: "pas_thorns_mail", name: "荆棘反甲", school: "blood", maxLv: 5, desc: (lv) => `受击反弹 ${lv * 18}% 伤害并减伤`, apply: (s, lv) => { s.thorns += lv * 0.18; s.def += lv * 3; } },
];

// ---------- 8 Real Skill Evolutions ----------
export const EVOLUTIONS = [
  { id: "evo_all_swords", base: "act_fly_sword", reqPassive: "pas_haste_mind", name: "万剑归宗", desc: "飞剑术 Lv.5 + 迅捷心法 → 一次祭出 9 把黄金追魂飞剑！" },
  { id: "evo_fire_whirl", base: "act_whirl", reqPassive: "pas_fire_core", name: "烈焰旋风", desc: "旋风斩 Lv.5 + 烈焰核心 → 超大范围烈焰火环旋风斩！" },
  { id: "evo_sky_thunder", base: "act_bolt", reqPassive: "pas_thunder_eye", name: "九天神雷", desc: "落雷 Lv.5 + 雷灵之眼 → 6 道天雷齐降并激发雷霆万钧！" },
  { id: "evo_fire_dragon", base: "act_fireball", reqPassive: "pas_blast_seed", name: "炎龙灭世", desc: "火球术 Lv.5 + 爆裂火种 → 5 道烈焰火柱并发并坠落陨星！" },
  { id: "evo_ice_world", base: "act_ice_cone", reqPassive: "pas_frost_heart", name: "万里冰封", desc: "冰锥术 Lv.5 + 极寒之心 → 10 向冰枪齐射并冻结全场！" },
  { id: "evo_hundred_ghosts", base: "act_summon_spirit", reqPassive: "pas_soul_banner", name: "百鬼夜行", desc: "幽魂召唤 Lv.5 + 招魂幡 → 一次召出 5 名强力幽魂鬼将！" },
  { id: "evo_all_poison", base: "act_poison_mist", reqPassive: "pas_venom_gland", name: "万毒归宗", desc: "毒雾 Lv.5 + 腐毒腺 → 巨型腐蚀冥域高爆伤害！" },
  { id: "evo_blood_god", base: "act_blood_slash", reqPassive: "pas_blood_pact", name: "血神降临", desc: "嗜血斩 Lv.5 + 血魔契约 → 范围暴涨并引发嗜血冥爆巨量回血！" },
];

// ---------- 4 Real Combo Synergies ----------
export const COMBOS = [
  { id: "cb_thunder_fire", name: "雷火天罚", schools: ["lightning", "fire"], desc: "雷电 + 火焰 ≥ 3 级：暴击额外降下金色天罚！" },
  { id: "cb_ice_sword", name: "寒冰剑狱", schools: ["ice", "sword"], desc: "冰霜 + 剑气 ≥ 3 级：命中冰缓敌军额外提升 35% 伤害！" },
  { id: "cb_venom_ghost", name: "万毒鬼军", schools: ["poison", "summon"], desc: "毒术 + 召唤 ≥ 3 级：召唤物攻击附加剧毒！" },
  { id: "cb_blood_blade", name: "血魔狂舞", schools: ["blood", "blade"], desc: "血防 + 刀法 ≥ 3 级：击杀额外回复生命并提升攻速！" },
];

export const ACTIVE_MAP = Object.fromEntries(ACTIVE_SKILLS.map((s) => [s.id, s]));
export const PASSIVE_MAP = Object.fromEntries(PASSIVE_SKILLS.map((s) => [s.id, s]));
export const EVO_MAP = Object.fromEntries(EVOLUTIONS.map((e) => [e.id, e]));

export function rollLevelUpChoices(ownedActive, ownedPassive, evolvedSet) {
  const candidates = [];
  // Prioritize ready Evolutions!
  for (const evo of EVOLUTIONS) {
    if (!evolvedSet.has(evo.id) && (ownedActive[evo.base] ?? 0) >= 5 && (ownedPassive[evo.reqPassive] ?? 0) >= 1) {
      candidates.push({ kind: "evo", def: evo, weight: 99 });
    }
  }
  for (const a of ACTIVE_SKILLS) {
    const lv = ownedActive[a.id] ?? 0;
    if (lv < a.maxLv) candidates.push({ kind: "active", def: a, lv, weight: lv > 0 ? 1.8 : 1.1 });
  }
  for (const p of PASSIVE_SKILLS) {
    const lv = ownedPassive[p.id] ?? 0;
    if (lv < p.maxLv) candidates.push({ kind: "passive", def: p, lv, weight: lv > 0 ? 1.5 : 1.0 });
  }

  const picks = [];
  const pool = [...candidates];
  while (picks.length < 3 && pool.length > 0) {
    const sum = pool.reduce((acc, c) => acc + c.weight, 0);
    let r = Math.random() * sum;
    let idx = 0;
    for (; idx < pool.length; idx++) {
      r -= pool[idx].weight;
      if (r <= 0) break;
    }
    picks.push(pool.splice(Math.min(idx, pool.length - 1), 1)[0]);
  }
  return picks;
}

export function getActiveCombos(ownedActive, ownedPassive) {
  const counts = {};
  for (const k of Object.keys(SKILL_SCHOOLS)) counts[k] = 0;
  for (const [id, lv] of Object.entries(ownedActive)) {
    const d = ACTIVE_MAP[id];
    if (d) counts[d.school] += lv;
  }
  for (const [id, lv] of Object.entries(ownedPassive)) {
    const d = PASSIVE_MAP[id];
    if (d) counts[d.school] += lv;
  }
  return COMBOS.filter((c) => c.schools.every((s) => counts[s] >= 3));
}
