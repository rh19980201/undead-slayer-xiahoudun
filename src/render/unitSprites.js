// 《铁壁防线 / IRON BULWARK》V5.0 — Procedural Chibi Tactical Sprite Bakery
// ZERO ctx.filter at runtime: hit-flash, frost-chill, and burn tints are pre-baked once into offscreen canvases.
// ZERO external image URLs: UI portrait data-URLs are generated synchronously from the baked sprites.
import { SOLDIER_MAP, HERO_MAP, SHOP_ITEM_MAP, TURRETS } from "../data/units.js";
import { ENEMIES, BOSSES } from "../data/sectors.js";

const SPRITE_CACHE = new Map();
const ICON_URL_CACHE = new Map();
const GLOW_CACHE = new Map();

function makeCanvas(w, h) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function bakeSolidTint(src, color, mode = "source-in", alpha = 1) {
  const c = makeCanvas(src.width, src.height);
  if (!c) return src;
  const ctx = c.getContext("2d");
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  return c;
}

function wrapVariants(normal, w = normal.width, h = normal.height) {
  return {
    normal,
    flash: bakeSolidTint(normal, "#fff6d6", "source-in", 1),
    chill: bakeSolidTint(normal, "#5cd8ff", "source-atop", 0.5),
    burn: bakeSolidTint(normal, "#ff7828", "source-atop", 0.45),
    w,
    h,
    ready: true,
  };
}

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = "#0a111a", lw = 2.6) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

const GLOW_COLORS = {
  amber: ["rgba(255,212,92,0.58)", "rgba(240,140,36,0.18)"],
  cyan: ["rgba(54,226,196,0.56)", "rgba(38,166,220,0.16)"],
  crimson: ["rgba(234,67,72,0.62)", "rgba(180,26,38,0.18)"],
  emerald: ["rgba(110,231,183,0.52)", "rgba(22,163,116,0.16)"],
  violet: ["rgba(177,132,255,0.56)", "rgba(104,58,200,0.16)"],
};

export function getGlowSprite(kind = "amber") {
  if (GLOW_CACHE.has(kind)) return GLOW_CACHE.get(kind);
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const ctx = c.getContext("2d");
  const [c0, c1] = GLOW_COLORS[kind] ?? GLOW_COLORS.amber;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, c0);
  g.addColorStop(0.55, c1);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  GLOW_CACHE.set(kind, c);
  return c;
}

function drawDefenderBody(ctx, { armor, accent, visor, weaponType, isHero = false, cloakColor = null }) {
  const cx = 32;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Hero shoulder cape / command pennant behind body
  if (isHero && cloakColor) {
    ctx.fillStyle = cloakColor;
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(15, 30);
    ctx.lineTo(49, 30);
    ctx.lineTo(54, 56);
    ctx.lineTo(32, 52);
    ctx.lineTo(10, 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Boots
  drawRoundedRect(ctx, 20, 48, 10, 11, 3, "#1c2836");
  drawRoundedRect(ctx, 34, 48, 10, 11, 3, "#1c2836");

  // Torso plate
  drawRoundedRect(ctx, 16, 30, 32, 22, 7, armor);
  // Chest rig & shoulder pauldrons
  drawRoundedRect(ctx, 11, 29, 10, 13, 4, accent);
  drawRoundedRect(ctx, 43, 29, 10, 13, 4, accent);
  drawRoundedRect(ctx, 24, 34, 16, 10, 3, "#13202c", "#0a111a", 1.8);
  ctx.fillStyle = visor;
  ctx.fillRect(28, 37, 8, 4);

  // Weapon pointing UP toward incoming road
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.5;
  if (weaponType === "shotgun") {
    drawRoundedRect(ctx, 42, 8, 10, 26, 3, "#334155");
    ctx.fillStyle = accent;
    ctx.fillRect(43, 18, 8, 6);
  } else if (weaponType === "sniper") {
    drawRoundedRect(ctx, 43, 3, 6, 34, 2, "#1e293b");
    drawRoundedRect(ctx, 41, 14, 10, 7, 2, visor);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(45, 5, 2, 10);
  } else if (weaponType === "cryo") {
    drawRoundedRect(ctx, 41, 9, 11, 26, 4, "#0ea5e9");
    drawRoundedRect(ctx, 43, 13, 7, 10, 2, "#bae6fd");
  } else if (weaponType === "tesla") {
    drawRoundedRect(ctx, 42, 12, 9, 24, 3, "#1e293b");
    ctx.beginPath();
    ctx.arc(46.5, 10, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#36e2c4";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(46.5, 10, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ecfeff";
    ctx.fill();
  } else if (weaponType === "mortar") {
    drawRoundedRect(ctx, 40, 7, 14, 26, 4, "#7c2d12");
    ctx.fillStyle = "#fb923c";
    ctx.fillRect(41, 10, 12, 5);
    ctx.strokeRect(41, 10, 12, 5);
  } else if (weaponType === "engineer") {
    drawRoundedRect(ctx, 42, 12, 10, 22, 3, "#065f46");
    ctx.fillStyle = "#6ee7b7";
    ctx.fillRect(44, 9, 6, 6);
    ctx.strokeRect(44, 9, 6, 6);
  } else if (weaponType === "twin") {
    drawRoundedRect(ctx, 10, 10, 7, 22, 2, "#334155");
    drawRoundedRect(ctx, 47, 10, 7, 22, 2, "#334155");
    ctx.fillStyle = accent;
    ctx.fillRect(11, 12, 5, 4);
    ctx.fillRect(48, 12, 5, 4);
  } else {
    drawRoundedRect(ctx, 43, 8, 7, 27, 2, "#334155");
    ctx.fillStyle = accent;
    ctx.fillRect(44, 15, 5, 5);
  }

  // Helmet / Head (oversized chibi proportion for clarity at small portrait sizes)
  ctx.beginPath();
  ctx.arc(cx, 22, isHero ? 13.5 : 12, 0, Math.PI * 2);
  ctx.fillStyle = armor;
  ctx.fill();
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Helmet crest & rim highlight
  drawRoundedRect(ctx, cx - 5, isHero ? 6 : 8, 10, 7, 3, accent, "#0a111a", 2);
  // Tactical visor band
  drawRoundedRect(ctx, cx - 9, 17, 18, 7.5, 3, visor, "#0a111a", 2);
  // Crisp highlight dot
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(cx - 6, 18.5, 6, 2);

  // Subtle hero crown chevron
  if (isHero) {
    ctx.fillStyle = "#ffd25a";
    ctx.beginPath();
    ctx.moveTo(cx, 2);
    ctx.lineTo(cx + 5, 8);
    ctx.lineTo(cx, 6.5);
    ctx.lineTo(cx - 5, 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawEnemyBody(ctx, def) {
  const cx = 32;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const bodyCol = def.color || "#76b041";

  // Legs
  drawRoundedRect(ctx, 21, 47, 9, 12, 3, "#1f2937");
  drawRoundedRect(ctx, 34, 47, 9, 12, 3, "#1f2937");

  if (def.id === "hound") {
    // Low sleek quadruped predator
    drawRoundedRect(ctx, 13, 28, 38, 20, 9, "#3b1d2a");
    drawRoundedRect(ctx, 17, 19, 30, 18, 8, bodyCol);
    // Ears
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(18, 21); ctx.lineTo(14, 10); ctx.lineTo(25, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(46, 21); ctx.lineTo(50, 10); ctx.lineTo(39, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.fillRect(23, 26, 5, 4);
    ctx.fillRect(36, 26, 5, 4);
    return;
  }

  if (def.id === "cryodrone") {
    // Hovering bio-drone wings
    ctx.fillStyle = "rgba(125,211,252,0.55)";
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(14, 28, 12, 6, -0.4, 0, Math.PI * 2);
    ctx.ellipse(50, 28, 12, 6, 0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    drawRoundedRect(ctx, 18, 16, 28, 28, 13, "#0c4a6e");
    drawRoundedRect(ctx, 22, 21, 20, 15, 7, bodyCol);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(25, 26, 4, 4);
    ctx.fillRect(35, 26, 4, 4);
    return;
  }

  // Torso width grows for heavy/bomber/brute
  const heavy = def.id === "bomber" || def.id === "siegeram" || def.id === "elite_brute" || def.id === "armored";
  const tw = heavy ? 40 : 30;
  drawRoundedRect(ctx, cx - tw / 2, 29, tw, 23, heavy ? 9 : 6, def.id === "bomber" ? "#b45309" : "#2b3648");

  // Bomber glowing bio-sac
  if (def.id === "bomber") {
    ctx.beginPath();
    ctx.arc(cx, 40, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Riot shield held forward (bottom side facing defenders)
  if (def.id === "riot") {
    drawRoundedRect(ctx, 10, 34, 44, 15, 4, "#334155");
    ctx.fillStyle = "#f0b63a";
    ctx.fillRect(14, 39, 36, 4);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(25, 36, 14, 3);
  }

  // Head
  ctx.beginPath();
  ctx.arc(cx, 22, heavy ? 13 : 11.5, 0, Math.PI * 2);
  ctx.fillStyle = bodyCol;
  ctx.fill();
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Armored helmet / horns
  if (def.id === "armored" || def.id === "elite_brute" || def.id === "siegeram") {
    drawRoundedRect(ctx, cx - 12, 9, 24, 11, 5, def.id === "elite_brute" ? "#991b1b" : "#475569");
  }
  if (def.id === "siegeram" || def.id === "elite_brute") {
    ctx.fillStyle = "#fde68a";
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(19, 15); ctx.lineTo(10, 6); ctx.lineTo(24, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(45, 15); ctx.lineTo(54, 6); ctx.lineTo(40, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Glowing hostile eyes facing downward
  ctx.fillStyle = def.elite ? "#ffea6b" : def.id === "spitter" ? "#eaff7b" : "#ff5a5f";
  ctx.fillRect(cx - 7, 22, 4.5, 4);
  ctx.fillRect(cx + 2.5, 22, 4.5, 4);
  // Grin / jaw
  ctx.fillStyle = "#0a111a";
  ctx.fillRect(cx - 5, 28, 10, 3);
}

function drawBossBody(ctx, def) {
  const cx = 48;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Heavy mech shoulders / silhouette
  drawRoundedRect(ctx, 10, 26, 76, 48, 14, "#1e293b", "#0a111a", 3.5);
  drawRoundedRect(ctx, 4, 24, 22, 34, 8, def.color, "#0a111a", 3);
  drawRoundedRect(ctx, 70, 24, 22, 34, 8, def.color, "#0a111a", 3);

  // Heavy treads / legs
  drawRoundedRect(ctx, 20, 68, 22, 20, 6, "#0f172a", "#0a111a", 3);
  drawRoundedRect(ctx, 54, 68, 22, 20, 6, "#0f172a", "#0a111a", 3);

  // Armor hazard chevrons on chest
  drawRoundedRect(ctx, 26, 42, 44, 24, 6, "#0f172a", def.color, 2.5);
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.arc(cx, 54, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath();
  ctx.arc(cx, 54, 4, 0, Math.PI * 2);
  ctx.fill();

  // Boss Head / Crown
  drawRoundedRect(ctx, 28, 10, 40, 28, 10, "#334155", "#0a111a", 3.2);
  ctx.fillStyle = def.color;
  ctx.fillRect(34, 20, 10, 7);
  ctx.fillRect(52, 20, 10, 7);
  // Horn spikes / saw teeth
  ctx.fillStyle = "#ffd25a";
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.4;
  for (const sx of [22, 48, 74]) {
    ctx.beginPath();
    ctx.moveTo(sx - 6, 14);
    ctx.lineTo(sx, 2);
    ctx.lineTo(sx + 6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawCrateSprite(ctx, kind) {
  const isHero = kind === "hero";
  const isRelic = kind === "relic";
  const frame = isHero ? "#ffd25a" : isRelic ? "#36e2c4" : "#94a3b8";
  const body = isHero ? "#422709" : isRelic ? "#0d2e38" : "#182838";

  drawRoundedRect(ctx, 6, 8, 56, 52, 10, body, "#0a111a", 3.2);
  drawRoundedRect(ctx, 10, 12, 48, 44, 7, body, frame, 2.8);
  // Corner brackets
  ctx.fillStyle = frame;
  ctx.fillRect(10, 12, 10, 4);
  ctx.fillRect(48, 12, 10, 4);
  ctx.fillRect(10, 52, 10, 4);
  ctx.fillRect(48, 52, 10, 4);

  if (isHero) {
    // Golden star emblem
    ctx.fillStyle = "#ffd25a";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 15 : 7;
      const px = 34 + Math.cos(a) * r;
      const py = 34 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (isRelic) {
    // Glowing cyan airdrop cube
    ctx.strokeStyle = "#7ef7de";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, 19); ctx.lineTo(48, 27); ctx.lineTo(48, 41); ctx.lineTo(34, 49); ctx.lineTo(20, 41); ctx.lineTo(20, 27); ctx.closePath();
    ctx.fillStyle = "rgba(54,226,196,0.35)";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(20, 27); ctx.lineTo(34, 35); ctx.lineTo(48, 27);
    ctx.moveTo(34, 35); ctx.lineTo(34, 49);
    ctx.stroke();
  } else {
    // Recruit shield chevron
    ctx.fillStyle = "#36e2c4";
    ctx.fillRect(22, 24, 24, 20);
  }
}

function drawTurretSprite(ctx, id) {
  const isArc = id === "arc";
  const accent = isArc ? "#36e2c4" : "#5cd8ff";
  drawRoundedRect(ctx, 10, 26, 48, 30, 8, "#162636", "#0a111a", 3);
  drawRoundedRect(ctx, 18, 18, 32, 24, 7, "#243b50", accent, 2.5);
  ctx.beginPath();
  ctx.arc(34, 20, 11, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(34, 20, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  if (isArc) {
    // Twin prongs
    drawRoundedRect(ctx, 17, 6, 6, 16, 2, "#f0b63a");
    drawRoundedRect(ctx, 45, 6, 6, 16, 2, "#f0b63a");
  } else {
    // Cryo emitter fins
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath(); ctx.moveTo(34, 3); ctx.lineTo(40, 12); ctx.lineTo(28, 12); ctx.closePath(); ctx.fill();
  }
}

function drawShopItemSprite(ctx, item) {
  const c = makeCanvas(56, 56);
  const cx = 28;
  drawRoundedRect(ctx, 3, 3, 50, 50, 10, "#102030", item.color || "#36e2c4", 3);
  if (item.tier === "mythic") {
    ctx.strokeStyle = "#ffd25a";
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, 42, 42);
  }
  ctx.fillStyle = item.color || "#ffd25a";
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (item.id === "copper" || item.id === "dawn_vault") {
    ctx.moveTo(cx, 12); ctx.lineTo(44, 20); ctx.lineTo(44, 36); ctx.lineTo(cx, 44); ctx.lineTo(12, 36); ctx.lineTo(12, 20); ctx.closePath();
  } else if (item.id === "hummingbird" || item.id === "swift_wing") {
    ctx.moveTo(12, 38); ctx.lineTo(26, 14); ctx.lineTo(44, 18); ctx.lineTo(28, 30); ctx.lineTo(40, 42); ctx.closePath();
  } else if (item.id === "frost_shard" || item.id === "permafrost" || item.id === "frost_flask") {
    ctx.moveTo(cx, 10); ctx.lineTo(39, 28); ctx.lineTo(cx, 46); ctx.lineTo(17, 28); ctx.closePath();
  } else if (item.id === "pulse_core") {
    ctx.moveTo(31, 10); ctx.lineTo(17, 30); ctx.lineTo(29, 30); ctx.lineTo(25, 46); ctx.lineTo(41, 24); ctx.lineTo(29, 24); ctx.closePath();
  } else {
    ctx.arc(cx, 28, 13, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.arc(cx - 4, 22, 3.2, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

const SOLDIER_VISUALS = {
  militia: { armor: "#3b6588", accent: "#6aaed6", visor: "#7ef7de", weaponType: "rifle" },
  rifle: { armor: "#2f5375", accent: "#f0b63a", visor: "#ffe07d", weaponType: "rifle" },
  shotgun: { armor: "#593b2d", accent: "#ff8c42", visor: "#ffd08a", weaponType: "shotgun" },
  sniper: { armor: "#352c52", accent: "#b184ff", visor: "#e9d5ff", weaponType: "sniper" },
  cryo: { armor: "#1e4b66", accent: "#5cd8ff", visor: "#e0f2fe", weaponType: "cryo" },
  tesla: { armor: "#174b4a", accent: "#36e2c4", visor: "#ccfbf1", weaponType: "tesla" },
  mortar: { armor: "#592629", accent: "#ea4348", visor: "#fed7aa", weaponType: "mortar" },
  engineer: { armor: "#244c44", accent: "#6ee7b7", visor: "#fef08a", weaponType: "engineer" },
};

const HERO_VISUALS = {
  baiya: { armor: "#314968", accent: "#ffd25a", visor: "#fff3c4", weaponType: "twin", isHero: true, cloakColor: "#7e22ce" },
  tiezhen: { armor: "#4f3626", accent: "#ff9b42", visor: "#6ee7b7", weaponType: "shotgun", isHero: true, cloakColor: "#1e3a5f" },
  lingdu: { armor: "#1f4763", accent: "#7dd3fc", visor: "#e0f2fe", weaponType: "cryo", isHero: true, cloakColor: "#0e7490" },
  chihu: { armor: "#542327", accent: "#ff665c", visor: "#fde047", weaponType: "mortar", isHero: true, cloakColor: "#991b1b" },
  leisun: { armor: "#1c3d4d", accent: "#36e2c4", visor: "#ccfbf1", weaponType: "tesla", isHero: true, cloakColor: "#0f766e" },
  chiyi: { armor: "#2c4c48", accent: "#6ee7b7", visor: "#fef08a", weaponType: "engineer", isHero: true, cloakColor: "#d97706" },
};

export function getSprite(key) {
  if (SPRITE_CACHE.has(key)) return SPRITE_CACHE.get(key);

  let c;
  if (key.startsWith("soldier_")) {
    const id = key.slice(8);
    c = makeCanvas(64, 64);
    if (c) drawDefenderBody(c.getContext("2d"), SOLDIER_VISUALS[id] ?? SOLDIER_VISUALS.militia);
  } else if (key.startsWith("hero_")) {
    const id = key.slice(5);
    c = makeCanvas(64, 64);
    if (c) drawDefenderBody(c.getContext("2d"), HERO_VISUALS[id] ?? HERO_VISUALS.baiya);
  } else if (key.startsWith("enemy_")) {
    const id = key.slice(6);
    c = makeCanvas(64, 64);
    if (c) drawEnemyBody(c.getContext("2d"), ENEMIES[id] ?? ENEMIES.shambler);
  } else if (key.startsWith("boss_")) {
    const id = key.slice(5);
    c = makeCanvas(96, 96);
    if (c) drawBossBody(c.getContext("2d"), BOSSES[id] ?? BOSSES.saw_miner);
  } else if (key.startsWith("crate_")) {
    c = makeCanvas(68, 68);
    if (c) drawCrateSprite(c.getContext("2d"), key.slice(6));
  } else if (key.startsWith("turret_")) {
    c = makeCanvas(68, 68);
    if (c) drawTurretSprite(c.getContext("2d"), key.slice(7));
  } else {
    c = makeCanvas(64, 64);
    if (c) drawDefenderBody(c.getContext("2d"), SOLDIER_VISUALS.militia);
  }

  const entry = c ? wrapVariants(c) : { normal: null, flash: null, chill: null, burn: null, w: 64, h: 64, ready: false };
  SPRITE_CACHE.set(key, entry);
  return entry;
}

function getDataUrl(cacheKey, canvas) {
  if (ICON_URL_CACHE.has(cacheKey)) return ICON_URL_CACHE.get(cacheKey);
  if (!canvas || typeof canvas.toDataURL !== "function") return "";
  const url = canvas.toDataURL("image/png");
  ICON_URL_CACHE.set(cacheKey, url);
  return url;
}

export function getSoldierIconUrl(id) {
  const s = getSprite(`soldier_${SOLDIER_MAP[id] ? id : "militia"}`);
  return getDataUrl(`soldier_${id}`, s.normal);
}

export function getHeroIconUrl(id) {
  const s = getSprite(`hero_${HERO_MAP[id] ? id : "baiya"}`);
  return getDataUrl(`hero_${id}`, s.normal);
}

export function getEnemyIconUrl(id) {
  const key = BOSSES[id] ? `boss_${id}` : `enemy_${ENEMIES[id] ? id : "shambler"}`;
  return getDataUrl(key, getSprite(key).normal);
}

export function getTurretIconUrl(id) {
  const s = getSprite(`turret_${TURRETS[id] ? id : "arc"}`);
  return getDataUrl(`turret_${id}`, s.normal);
}

export function getItemIconUrl(id) {
  const key = `item_${id}`;
  if (ICON_URL_CACHE.has(key)) return ICON_URL_CACHE.get(key);
  const item = SHOP_ITEM_MAP[id];
  if (!item) return "";
  const c = makeCanvas(56, 56);
  if (!c) return "";
  const ctx = c.getContext("2d");
  // Redraw directly onto c so we don't allocate twice
  drawShopItemIcon(ctx, item);
  return getDataUrl(key, c);
}

function drawShopItemIcon(ctx, item) {
  const cx = 28;
  drawRoundedRect(ctx, 3, 3, 50, 50, 10, "#102030", item.color || "#36e2c4", 3);
  if (item.tier === "mythic") {
    ctx.strokeStyle = "#ffd25a";
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, 42, 42);
  }
  ctx.fillStyle = item.color || "#ffd25a";
  ctx.strokeStyle = "#0a111a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (item.id === "copper" || item.id === "dawn_vault") {
    ctx.moveTo(cx, 12); ctx.lineTo(44, 20); ctx.lineTo(44, 36); ctx.lineTo(cx, 44); ctx.lineTo(12, 36); ctx.lineTo(12, 20); ctx.closePath();
  } else if (item.id === "hummingbird" || item.id === "swift_wing") {
    ctx.moveTo(12, 38); ctx.lineTo(26, 14); ctx.lineTo(44, 18); ctx.lineTo(28, 30); ctx.lineTo(40, 42); ctx.closePath();
  } else if (item.id === "frost_shard" || item.id === "permafrost" || item.id === "frost_flask") {
    ctx.moveTo(cx, 10); ctx.lineTo(39, 28); ctx.lineTo(cx, 46); ctx.lineTo(17, 28); ctx.closePath();
  } else if (item.id === "pulse_core") {
    ctx.moveTo(31, 10); ctx.lineTo(17, 30); ctx.lineTo(29, 30); ctx.lineTo(25, 46); ctx.lineTo(41, 24); ctx.lineTo(29, 24); ctx.closePath();
  } else if (item.id === "hunter_mark" || item.id === "scorch_sun") {
    ctx.moveTo(cx, 10); ctx.lineTo(44, 30); ctx.lineTo(34, 44); ctx.lineTo(22, 44); ctx.lineTo(12, 30); ctx.closePath();
  } else {
    ctx.arc(cx, 28, 13, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.beginPath();
  ctx.arc(cx - 4, 22, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

export function preloadAllSprites() {
  for (const id of Object.keys(SOLDIER_MAP)) getSprite(`soldier_${id}`);
  for (const id of Object.keys(HERO_MAP)) getSprite(`hero_${id}`);
  for (const id of Object.keys(ENEMIES)) getSprite(`enemy_${id}`);
  for (const id of Object.keys(BOSSES)) getSprite(`boss_${id}`);
  getSprite("crate_recruit");
  getSprite("crate_hero");
  getSprite("crate_relic");
  getSprite("turret_arc");
  getSprite("turret_frost");
  getGlowSprite("amber");
  getGlowSprite("cyan");
  getGlowSprite("crimson");
  getGlowSprite("emerald");
  getGlowSprite("violet");
}
