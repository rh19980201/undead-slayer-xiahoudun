// V4.1 Hand-Painted Chibi Thick-Ink Sprite Registry & Asset Lookup
// Powered by real extracted transparent WebP assets in ./assets/chibi/

export const WEAPON_ICONS = {
  sword: "./assets/chibi/weapons/sword.webp",
  spear: "./assets/chibi/weapons/spear.webp",
  blade: "./assets/chibi/weapons/blade.webp",
  bow: "./assets/chibi/weapons/bow.webp",
  fan: "./assets/chibi/weapons/fan.webp",
  staff: "./assets/chibi/weapons/staff.webp",
};

export const SKILL_ICONS = {
  // Core combat actions
  atk: "./assets/chibi/icons/sweep.webp",
  dodge: "./assets/chibi/icons/dodge.webp",
  ult: "./assets/chibi/icons/ult.webp",

  // Hero skills (4 generals x 3 + 4 ultimates)
  xh_cleave: "./assets/chibi/icons/sweep.webp",
  xh_rush: "./assets/chibi/icons/thrust.webp",
  xh_blood: "./assets/chibi/icons/heal.webp",
  xh_ult: "./assets/chibi/icons/ult.webp",

  zy_sweep: "./assets/chibi/icons/sweep.webp",
  zy_seven: "./assets/chibi/icons/thrust.webp",
  zy_shield: "./assets/chibi/icons/shield.webp",
  zy_ult: "./assets/chibi/icons/swordwave.webp",

  gy_moon: "./assets/chibi/icons/whirl.webp",
  gy_solo: "./assets/chibi/icons/rage.webp",
  gy_aura: "./assets/chibi/icons/heal.webp",
  gy_ult: "./assets/chibi/icons/ult.webp",

  zg_bagua: "./assets/chibi/icons/thunder.webp",
  zg_blink: "./assets/chibi/icons/dodge.webp",
  zg_eastwind: "./assets/chibi/icons/whirl.webp",
  zg_ult: "./assets/chibi/icons/thunder.webp",

  // Roguelite school fallbacks (active & passive)
  sword: "./assets/chibi/icons/swordwave.webp",
  blade: "./assets/chibi/icons/sweep.webp",
  lightning: "./assets/chibi/icons/thunder.webp",
  fire: "./assets/chibi/icons/rage.webp",
  ice: "./assets/chibi/icons/shield.webp",
  summon: "./assets/chibi/icons/ult.webp",
  poison: "./assets/chibi/icons/heal.webp",
  blood: "./assets/chibi/icons/p_blood.webp",

  // Passive stat icons
  pas_haste_mind: "./assets/chibi/icons/p_xp.webp",
  pas_fire_core: "./assets/chibi/icons/p_atk.webp",
  pas_thunder_eye: "./assets/chibi/icons/p_crit.webp",
  pas_blast_seed: "./assets/chibi/icons/rage.webp",
  pas_frost_heart: "./assets/chibi/icons/shield.webp",
  pas_soul_banner: "./assets/chibi/icons/p_xp.webp",
  pas_venom_gland: "./assets/chibi/icons/p_blood.webp",
  pas_blood_pact: "./assets/chibi/icons/p_blood.webp",
  pas_overlord: "./assets/chibi/icons/p_atk.webp",
  pas_iron_body: "./assets/chibi/icons/p_def.webp",
  pas_crit_strike: "./assets/chibi/icons/p_crit.webp",
  pas_armor_break: "./assets/chibi/icons/p_atk.webp",
  pas_wind_boots: "./assets/chibi/icons/dodge.webp",
  pas_cdr_dao: "./assets/chibi/icons/p_xp.webp",
  pas_magnet_box: "./assets/chibi/icons/p_xp.webp",
  pas_thorns_mail: "./assets/chibi/icons/p_def.webp",
};

export function getSkillIconUrl(idOrSchool, isPassive = false) {
  if (SKILL_ICONS[idOrSchool]) return SKILL_ICONS[idOrSchool];
  if (isPassive) return "./assets/chibi/icons/p_atk.webp";
  return "./assets/chibi/icons/sweep.webp";
}

export function getHeroSpriteUrl(heroId, skinId = "default") {
  if (heroId === "xiahoudun" && skinId && skinId !== "default") {
    const valid = ["hero", "dragon", "chitu", "taoist", "youth", "overlord"];
    if (valid.includes(skinId)) return `./assets/chibi/skins/${skinId}.webp`;
  }
  const map = {
    xiahoudun: "./assets/chibi/heroes/xiahoudun.webp",
    zhaoyun: "./assets/chibi/heroes/zhaoyun.webp",
    guanyu: "./assets/chibi/heroes/guanyu.webp",
    zhugeliang: "./assets/chibi/heroes/zhugeliang.webp",
  };
  return map[heroId] ?? map.xiahoudun;
}

export function getHeroPortraitUrl(heroId, skinId = "default") {
  return getHeroSpriteUrl(heroId, skinId);
}

export function getBossPortraitInfo(type) {
  const map = {
    zhangjiao: { src: "./assets/chibi/skins/taoist.webp", cls: "" },
    lubu: { src: "./assets/chibi/bosses/lubu_mount.webp", cls: "" },
    zhouyu: { src: "./assets/chibi/bosses/zhouyu.webp", cls: "" },
    zhangliao: { src: "./assets/chibi/bosses/zhangfei.webp", cls: "" },
    zhugeliang_boss: { src: "./assets/chibi/heroes/zhugeliang.webp", cls: "" },
    xieshen: { src: "./assets/chibi/skins/overlord.webp", cls: "portrait-tint-void" },
    dongzhuo: { src: "./assets/chibi/bosses/dongzhuo.webp", cls: "" },
    caocao: { src: "./assets/chibi/bosses/caocao.webp", cls: "" },
    huaxiong: { src: "./assets/chibi/bosses/dongzhuo.webp", cls: "" },
  };
  return map[type] ?? map.dongzhuo;
}

// Native facing: true when the extracted image faces LEFT (mirror when moving right)
const SPRITE_SOURCES = {
  // 4 Generals
  hero_xiahoudun: { src: "./assets/chibi/heroes/xiahoudun.webp", flipNative: false },
  hero_guanyu: { src: "./assets/chibi/heroes/guanyu.webp", flipNative: true },
  hero_zhaoyun: { src: "./assets/chibi/heroes/zhaoyun.webp", flipNative: true },
  hero_zhugeliang: { src: "./assets/chibi/heroes/zhugeliang.webp", flipNative: true },

  // 7 Xiahou Dun skins
  skin_default: { src: "./assets/chibi/heroes/xiahoudun.webp", flipNative: false },
  skin_hero: { src: "./assets/chibi/skins/hero.webp", flipNative: true },
  skin_dragon: { src: "./assets/chibi/skins/dragon.webp", flipNative: true },
  skin_chitu: { src: "./assets/chibi/skins/chitu.webp", flipNative: true },
  skin_taoist: { src: "./assets/chibi/skins/taoist.webp", flipNative: true },
  skin_youth: { src: "./assets/chibi/skins/youth.webp", flipNative: false },
  skin_overlord: { src: "./assets/chibi/skins/overlord.webp", flipNative: true },

  // 12 Painted Soldiers & Elites
  footman: { src: "./assets/chibi/enemies/footman.webp", flipNative: false },
  archer: { src: "./assets/chibi/enemies/archer.webp", flipNative: false },
  shield: { src: "./assets/chibi/enemies/shield.webp", flipNative: false },
  spearman: { src: "./assets/chibi/enemies/spearman.webp", flipNative: false },
  crossbow: { src: "./assets/chibi/enemies/crossbow.webp", flipNative: false },
  cavalry: { src: "./assets/chibi/enemies/cavalry.webp", flipNative: true },
  bomber: { src: "./assets/chibi/enemies/bomber.webp", flipNative: false },
  brute: { src: "./assets/chibi/enemies/brute.webp", flipNative: false },
  catapult: { src: "./assets/chibi/enemies/catapult.webp", flipNative: false },
  elite_shield: { src: "./assets/chibi/enemies/elite_shield.webp", flipNative: false },
  elite_warlock: { src: "./assets/chibi/enemies/elite_warlock.webp", flipNative: false },
  general: { src: "./assets/chibi/enemies/general.webp", flipNative: true },

  // Bosses
  zhangjiao: { src: "./assets/chibi/skins/taoist.webp", flipNative: true },
  lubu: { src: "./assets/chibi/bosses/lubu_mount.webp", flipNative: true },
  lubu_foot: { src: "./assets/chibi/bosses/lubu.webp", flipNative: true },
  zhouyu: { src: "./assets/chibi/bosses/zhouyu.webp", flipNative: false },
  zhangliao: { src: "./assets/chibi/bosses/zhangfei.webp", flipNative: true },
  zhugeliang_boss: { src: "./assets/chibi/heroes/zhugeliang.webp", flipNative: true },
  xieshen: { src: "./assets/chibi/skins/overlord.webp", flipNative: true },
  dongzhuo: { src: "./assets/chibi/bosses/dongzhuo.webp", flipNative: false },
  caocao: { src: "./assets/chibi/bosses/caocao.webp", flipNative: false },
  huaxiong: { src: "./assets/chibi/bosses/dongzhuo.webp", flipNative: false },

  // Summoned Allies (rendered translucent jade in engine.js)
  ally_spirit: { src: "./assets/chibi/heroes/zhaoyun.webp", flipNative: true },
  ally_archer: { src: "./assets/chibi/enemies/archer.webp", flipNative: false },
};

const SPRITE_CACHE = new Map();

function makeCanvas(w, h) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function bakeWhiteFlash(img) {
  const c = makeCanvas(img.naturalWidth, img.naturalHeight);
  if (!c) return img;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#fff4cf";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function bakeTinted(img, color, alpha = 0.48) {
  const c = makeCanvas(img.naturalWidth, img.naturalHeight);
  if (!c) return img;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalAlpha = 1;
  return c;
}

const GLOW_CACHE = new Map();
const GLOW_COLORS = {
  gold: ["rgba(255,214,96,0.52)", "rgba(255,140,36,0.16)"],
  crimson: ["rgba(255,58,72,0.55)", "rgba(180,22,28,0.18)"],
  jade: ["rgba(72,238,188,0.48)", "rgba(32,168,128,0.15)"],
  void: ["rgba(14,4,18,0.86)", "rgba(156,22,68,0.34)"],
  frost: ["rgba(116,208,255,0.48)", "rgba(48,136,216,0.15)"],
};

export function getGlowSprite(kind = "gold") {
  if (GLOW_CACHE.has(kind)) return GLOW_CACHE.get(kind);
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const ctx = c.getContext("2d");
  const [c0, c1] = GLOW_COLORS[kind] ?? GLOW_COLORS.gold;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, c0);
  g.addColorStop(0.52, c1);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  GLOW_CACHE.set(kind, c);
  return c;
}

function bakePaintedProp(kind) {
  const c = makeCanvas(76, 76);
  if (!c) return { normal: null, flash: null, chill: null, spirit: null, w: 76, h: 76, ready: false, flipNative: false };
  const ctx = c.getContext("2d");
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1c110e";
  ctx.lineWidth = 3.2;

  if (kind === "barrel") {
    const g = ctx.createLinearGradient(16, 16, 60, 60);
    g.addColorStop(0, "#a83823");
    g.addColorStop(1, "#5c1b12");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(18, 18, 40, 46, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e8bc5c";
    ctx.fillRect(17, 27, 42, 6);
    ctx.strokeRect(17, 27, 42, 6);
    ctx.fillRect(17, 49, 42, 6);
    ctx.strokeRect(17, 49, 42, 6);
    ctx.fillStyle = "#ffdd57";
    ctx.beginPath();
    ctx.arc(38, 41, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "chest") {
    const g = ctx.createLinearGradient(12, 22, 64, 64);
    g.addColorStop(0, "#914d1d");
    g.addColorStop(1, "#4a240e");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(12, 24, 52, 38, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffdc6b";
    ctx.fillRect(12, 36, 52, 6);
    ctx.fillRect(31, 32, 14, 18);
    ctx.strokeRect(31, 32, 14, 18);
  } else {
    // Glowing jade spirit wolf
    ctx.fillStyle = "#48e6bc";
    ctx.beginPath();
    ctx.ellipse(34, 48, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(52, 36, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e8fff8";
    ctx.beginPath();
    ctx.arc(55, 34, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const flash = makeCanvas(76, 76);
  const fctx = flash.getContext("2d");
  fctx.drawImage(c, 0, 0);
  fctx.globalCompositeOperation = "source-in";
  fctx.fillStyle = "#fff4cf";
  fctx.fillRect(0, 0, 76, 76);
  return { normal: c, flash, chill: c, spirit: c, w: 76, h: 76, ready: true, flipNative: false };
}

export function getChibiSprite(key) {
  if (SPRITE_CACHE.has(key)) return SPRITE_CACHE.get(key);

  if (key === "barrel" || key === "chest" || key === "ally_wolf") {
    const prop = bakePaintedProp(key);
    SPRITE_CACHE.set(key, prop);
    return prop;
  }

  const def = SPRITE_SOURCES[key] ?? SPRITE_SOURCES.footman;
  const entry = {
    normal: null,
    flash: null,
    chill: null,
    spirit: null,
    w: 96,
    h: 96,
    ready: false,
    flipNative: Boolean(def.flipNative),
    src: def.src,
  };
  SPRITE_CACHE.set(key, entry);

  if (typeof Image !== "undefined") {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      entry.normal = img;
      entry.w = img.naturalWidth;
      entry.h = img.naturalHeight;
      entry.flash = bakeWhiteFlash(img);
      entry.chill = bakeTinted(img, "#5cd6ff", 0.48);
      entry.spirit = bakeTinted(img, "#38e0b0", 0.52);
      entry.ready = true;
    };
    img.src = def.src;
  }
  return entry;
}

const ICON_PRELOAD_CACHE = new Map();

/** Preload all hero, enemy, boss, weapon, and skill icons upfront so combat & modals render instantaneously. */
export function preloadChibiSprites() {
  for (const key of Object.keys(SPRITE_SOURCES)) getChibiSprite(key);
  getChibiSprite("barrel");
  getChibiSprite("chest");
  getChibiSprite("ally_wolf");
  if (typeof Image !== "undefined") {
    const urls = new Set([...Object.values(SKILL_ICONS), ...Object.values(WEAPON_ICONS)]);
    for (const url of urls) {
      if (ICON_PRELOAD_CACHE.has(url)) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      ICON_PRELOAD_CACHE.set(url, img);
    }
  }
}

/** Compatibility shim for callers reading atlas structures. */
export function getSpriteAtlas() {
  preloadChibiSprites();
  return {
    heroes: {
      xiahoudun: getChibiSprite("hero_xiahoudun"),
      zhaoyun: getChibiSprite("hero_zhaoyun"),
      guanyu: getChibiSprite("hero_guanyu"),
      zhugeliang: getChibiSprite("hero_zhugeliang"),
    },
  };
}
