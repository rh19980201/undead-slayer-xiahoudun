// V4.0 HD-2D inked dark-fantasy warrior sprites (2x resolution) for 4 Generals,
// Cavalry, Elites, 8 Bosses, Explosive Barrels, Treasure Chests, and Autonomous Summon Allies.

const HERO_PORTRAIT_CACHE = new Map();

export function getBossPortraitInfo(type) {
  const map = {
    zhangjiao: { src: "./assets/boss-zhangjiao.webp", cls: "" },
    lubu: { src: "./assets/boss-lubu.webp", cls: "" },
    zhouyu: { src: "./assets/boss-zhangjiao.webp", cls: "portrait-tint-crimson" },
    zhangliao: { src: "./assets/boss-huaxiong.webp", cls: "portrait-tint-steel" },
    zhugeliang_boss: { src: "./assets/boss-zhangjiao.webp", cls: "portrait-tint-jade" },
    xieshen: { src: "./assets/boss-lubu.webp", cls: "portrait-tint-void" },
    dongzhuo: { src: "./assets/boss-huaxiong.webp", cls: "" },
    caocao: { src: "./assets/boss-lubu.webp", cls: "portrait-tint-steel" },
    huaxiong: { src: "./assets/boss-huaxiong.webp", cls: "" },
  };
  return map[type] ?? map.huaxiong;
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function bakeWithFlash(src, flashColor = "#fff6dc") {
  const flash = makeCanvas(src.width, src.height);
  const ctx = flash.getContext("2d");
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = flashColor;
  ctx.fillRect(0, 0, src.width, src.height);
  return { normal: src, flash, w: src.width, h: src.height };
}

function drawCurvedBlade(ctx, x, y, angle, len, width, bodyCol, ridgeCol, goldCol = "#e8bc5c", tassel = "#d93426") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = "#10090c";
  ctx.lineWidth = 2;
  ctx.fillStyle = "#4d1d18";
  ctx.fillRect(-14, -3, 15, 6);
  ctx.strokeRect(-14, -3, 15, 6);
  ctx.strokeStyle = tassel;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-15, 2);
  ctx.quadraticCurveTo(-22, 8, -18, 15);
  ctx.stroke();

  ctx.fillStyle = goldCol;
  ctx.strokeStyle = "#10090c";
  ctx.lineWidth = 2;
  ctx.fillRect(0, -8, 6, 16);
  ctx.strokeRect(0, -8, 6, 16);

  ctx.beginPath();
  ctx.moveTo(6, -width * 0.45);
  ctx.quadraticCurveTo(6 + len * 0.55, -width * 0.65, 6 + len, -width * 1.15);
  ctx.lineTo(6 + len + 7, -width * 0.08);
  ctx.quadraticCurveTo(6 + len * 0.6, width * 0.72, 6, width * 0.48);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -width, 0, width);
  g.addColorStop(0, ridgeCol);
  g.addColorStop(0.6, bodyCol);
  g.addColorStop(1, "#ffffff");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHero(heroId, pose) {
  const W = 96;
  const H = 108;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const ox = 48;
  const oy = 96;

  const themes = {
    xiahoudun: { armor: "#32384a", hi: "#5c6680", cloth: "#a81f1a", trim: "#e8bc5c", eye: "#ffd95c", skin: "#dfa880", hair: "#1f1b24", weapon: "blade" },
    zhaoyun: { armor: "#7e95b0", hi: "#d6e9ff", cloth: "#2878b8", trim: "#e6f5ff", eye: "#9ee3ff", skin: "#e6b896", hair: "#1e222e", weapon: "spear" },
    guanyu: { armor: "#1f6148", hi: "#36a87a", cloth: "#1a5c3d", trim: "#f0ca75", eye: "#ffdc6b", skin: "#c97461", hair: "#19191f", weapon: "crescent", beard: true },
    zhugeliang: { armor: "#d4cbb8", hi: "#fff8e8", cloth: "#28405c", trim: "#f0ca75", eye: "#7ef7de", skin: "#e8c5a5", hair: "#21212b", weapon: "fan", crown: true },
  };
  const th = themes[heroId] ?? themes.xiahoudun;

  let bob = 0, lean = 0, legL = 0, legR = 0, wAng = -0.35, bxOff = 12, byOff = -32;
  if (pose === "idle1") { bob = 2; wAng = -0.26; }
  else if (pose === "run0") { bob = -3; legL = -8; legR = 9; lean = 4; wAng = -0.8; }
  else if (pose === "run1") { lean = 4; wAng = -0.65; }
  else if (pose === "run2") { bob = -3; legL = 9; legR = -8; lean = 4; wAng = -0.86; }
  else if (pose === "run3") { legL = 2; legR = -2; lean = 4; wAng = -0.62; }
  else if (pose === "slash") { bob = 2; legL = -10; legR = 10; lean = 7; wAng = 0.2; bxOff = 18; byOff = -28; }
  else if (pose === "dash") { bob = 4; legL = -12; legR = 8; lean = 10; wAng = -2.8; bxOff = -8; byOff = -26; }

  const bx = ox + lean;
  const by = oy + bob;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#10090c";
  ctx.lineWidth = 2.6;

  // Flowing cloak behind torso
  ctx.fillStyle = th.cloth;
  ctx.beginPath();
  ctx.moveTo(bx - 12, by - 50);
  ctx.quadraticCurveTo(bx - 28 - (pose === "dash" ? 10 : 0), by - 26, bx - 22 - (bob * 2), by - 6);
  ctx.lineTo(bx + 2, by - 12);
  ctx.lineTo(bx + 6, by - 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs / Scholar robe
  if (heroId === "zhugeliang") {
    ctx.fillStyle = th.armor;
    ctx.beginPath();
    ctx.moveTo(bx - 14, by - 44);
    ctx.lineTo(bx + 14, by - 44);
    ctx.lineTo(bx + 18, oy - 4);
    ctx.lineTo(bx - 18, oy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = th.cloth;
    ctx.fillRect(bx - 5, by - 44, 10, 42);
  } else {
    for (const [lx, col] of [[ox - 8 + legL, "#242836"], [ox + 7 + legR, "#353a4f"]]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(lx - 5, by - 22);
      ctx.lineTo(lx + 5, by - 22);
      ctx.lineTo(lx + 6, oy - 3);
      ctx.lineTo(lx - 6, oy - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = th.trim;
      ctx.fillRect(lx - 5, oy - 13, 10, 3);
    }
    ctx.fillStyle = th.cloth;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by - 28);
    ctx.lineTo(bx + 13, by - 28);
    ctx.lineTo(bx + 17, by - 11);
    ctx.lineTo(bx, by - 10);
    ctx.lineTo(bx - 17, by - 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Torso
  const g = ctx.createLinearGradient(bx - 14, by - 50, bx + 14, by - 26);
  g.addColorStop(0, th.hi);
  g.addColorStop(0.55, th.armor);
  g.addColorStop(1, "#1c1c24");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(bx - 15, by - 50);
  ctx.lineTo(bx + 15, by - 50);
  ctx.lineTo(bx + 11, by - 26);
  ctx.lineTo(bx - 11, by - 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = th.trim;
  ctx.fillRect(bx - 12, by - 30, 24, 5);
  for (const s of [-1, 1]) {
    ctx.fillStyle = th.armor;
    ctx.beginPath();
    ctx.ellipse(bx + s * 15, by - 47, 9, 7, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = th.skin;
  ctx.beginPath();
  ctx.roundRect(bx - 9, by - 71, 18, 19, 6);
  ctx.fill();
  ctx.stroke();

  if (heroId === "xiahoudun") {
    ctx.fillStyle = "#171115";
    ctx.beginPath();
    ctx.ellipse(bx - 4, by - 63, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.cloth;
    ctx.fillRect(bx - 10, by - 69, 20, 4.5);
  }
  ctx.fillStyle = th.eye;
  ctx.fillRect(bx + 3, by - 64, 4, 2.5);
  if (heroId !== "xiahoudun") ctx.fillRect(bx - 6, by - 64, 4, 2.5);

  if (th.beard) {
    ctx.fillStyle = "#19191f";
    ctx.beginPath();
    ctx.moveTo(bx - 5, by - 56);
    ctx.quadraticCurveTo(bx, by - 32, bx + 5, by - 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Headgear
  ctx.fillStyle = heroId === "guanyu" ? th.cloth : th.hair;
  ctx.beginPath();
  ctx.moveTo(bx - 11, by - 68);
  ctx.quadraticCurveTo(bx, by - (th.crown ? 92 : 84), bx + 11, by - 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = th.trim;
  ctx.fillRect(bx - 5, by - 82, 10, 3.5);

  // Signature Weapon!
  if (th.weapon === "blade") {
    drawCurvedBlade(ctx, bx + bxOff, by + byOff, wAng, 34, 9, "#7482a1", "#e6eefc", th.trim, th.cloth);
  } else if (th.weapon === "spear") {
    ctx.save();
    ctx.translate(bx + bxOff, by + byOff);
    ctx.rotate(wAng - 0.1);
    ctx.fillStyle = "#3a4559";
    ctx.fillRect(-16, -2, 54, 4);
    ctx.fillStyle = "#e3f7ff";
    ctx.beginPath();
    ctx.moveTo(36, -6);
    ctx.lineTo(54, 0);
    ctx.lineTo(36, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (th.weapon === "crescent") {
    ctx.save();
    ctx.translate(bx + bxOff, by + byOff);
    ctx.rotate(wAng);
    ctx.fillStyle = "#5c3b1e";
    ctx.fillRect(-18, -2.5, 48, 5);
    ctx.fillStyle = "#3cd9ab";
    ctx.beginPath();
    ctx.moveTo(24, -4);
    ctx.quadraticCurveTo(44, -18, 54, -2);
    ctx.quadraticCurveTo(40, 12, 24, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (th.weapon === "fan") {
    ctx.save();
    ctx.translate(bx + bxOff, by + byOff);
    ctx.rotate(wAng + 0.15);
    ctx.fillStyle = "#fff8e8";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 22, -0.75, 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f0ca75";
    ctx.fillRect(-6, -2, 10, 4);
    ctx.restore();
  }

  return bakeWithFlash(c);
}

/** Generate high-craft inked hero medallion portrait (uses real WebP for Xiahou Dun!). */
export function getHeroPortraitUrl(heroId) {
  if (heroId === "xiahoudun") return "./assets/hero-portrait.webp";
  if (HERO_PORTRAIT_CACHE.has(heroId)) return HERO_PORTRAIT_CACHE.get(heroId);

  const c = makeCanvas(192, 192);
  const ctx = c.getContext("2d");
  const bgPal = {
    zhaoyun: ["#14283b", "#2a567a", "#7cc8ff"],
    guanyu: ["#122e23", "#1d5c42", "#52e0aa"],
    zhugeliang: ["#242014", "#4a3f22", "#ffdc6b"],
  }[heroId] ?? ["#241818", "#4d2820", "#d9a952"];

  const g = ctx.createRadialGradient(96, 86, 12, 96, 96, 120);
  g.addColorStop(0, bgPal[1]);
  g.addColorStop(1, bgPal[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 192, 192);

  // Subtle ink brush circle halo
  ctx.strokeStyle = bgPal[2];
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(96, 96, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Draw zoomed inked hero bust cleanly from sprite atlas
  const spr = drawHero(heroId, "idle0").normal;
  ctx.drawImage(spr, 16, 4, 64, 64, 16, 20, 160, 160);

  const url = c.toDataURL("image/png");
  HERO_PORTRAIT_CACHE.set(heroId, url);
  return url;
}

function bakeEntity(type, frame) {
  const isBoss = ["zhangjiao", "lubu", "zhouyu", "zhangliao", "zhugeliang_boss", "xieshen", "dongzhuo", "caocao", "huaxiong"].includes(type);
  const isElite = type === "elite_shield" || type === "elite_warlock";
  const W = isBoss ? 128 : isElite ? 88 : 68;
  const H = isBoss ? 140 : isElite ? 100 : 82;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const ox = W / 2;
  const oy = H - 8;
  const bob = frame === 1 ? 2 : 0;
  const leg = frame === 1 ? 4 : -4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#10090c";
  ctx.lineWidth = isBoss ? 3 : 2.2;

  if (type === "barrel") {
    ctx.fillStyle = "#7a2c1c";
    ctx.beginPath();
    ctx.roundRect(ox - 16, oy - 36, 32, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9a952";
    ctx.fillRect(ox - 16, oy - 28, 32, 4);
    ctx.fillRect(ox - 16, oy - 12, 32, 4);
    ctx.fillStyle = frame ? "#fff06e" : "#ff6b24";
    ctx.beginPath();
    ctx.arc(ox, oy - 20, 6, 0, Math.PI * 2);
    ctx.fill();
    return bakeWithFlash(c);
  }
  if (type === "chest") {
    ctx.fillStyle = "#5c3314";
    ctx.beginPath();
    ctx.roundRect(ox - 20, oy - 30, 40, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffdc6b";
    ctx.fillRect(ox - 20, oy - 20, 40, 4);
    ctx.fillRect(ox - 5, oy - 24, 10, 12);
    ctx.strokeRect(ox - 5, oy - 24, 10, 12);
    return bakeWithFlash(c);
  }
  if (type === "ally_spirit" || type === "ally_archer" || type === "ally_wolf") {
    const col = type === "ally_wolf" ? "#7ef7de" : type === "ally_archer" ? "#62c5ff" : "#3cd9ab";
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.88;
    if (type === "ally_wolf") {
      ctx.beginPath();
      ctx.ellipse(ox, oy - 18 + bob, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox + 15, oy - 24 + bob, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(ox - 10, oy - 42 + bob);
      ctx.lineTo(ox + 10, oy - 42 + bob);
      ctx.lineTo(ox + 14, oy - 4);
      ctx.lineTo(ox, oy - 10);
      ctx.lineTo(ox - 14, oy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ox + 1, oy - 34 + bob, 4, 3);
    }
    ctx.globalAlpha = 1;
    return bakeWithFlash(c);
  }

  if (type === "cavalry") {
    // Skeletal undead warhorse + rider!
    ctx.fillStyle = "#3b3538";
    ctx.beginPath();
    ctx.ellipse(ox, oy - 22 + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Legs
    ctx.fillStyle = "#c9c2b2";
    ctx.fillRect(ox - 14 + leg, oy - 14, 4, 14);
    ctx.fillRect(ox + 10 - leg, oy - 14, 4, 14);
    // Rider
    ctx.fillStyle = "#7a2424";
    ctx.fillRect(ox - 8, oy - 48 + bob, 16, 20);
    ctx.strokeRect(ox - 8, oy - 48 + bob, 16, 20);
    ctx.fillStyle = "#8ca692";
    ctx.beginPath();
    ctx.arc(ox, oy - 55 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff4733";
    ctx.fillRect(ox + 2, oy - 57 + bob, 4, 3);
    // Long cavalry spear
    ctx.fillStyle = "#d9e8f5";
    ctx.fillRect(ox + 4, oy - 36 + bob, 28, 3);
    return bakeWithFlash(c);
  }

  if (!isBoss) {
    const scale = isElite ? 1.28 : 1.0;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.translate(-ox, -oy);

    const p = {
      footman: { body: "#595446", skin: "#829e86", eye: "#7ef7de", helm: "#4a4339" },
      archer: { body: "#59463c", skin: "#ebe4cf", eye: "#ff7840", helm: "#6e5236" },
      shield: { body: "#3a4257", skin: "#748f7b", eye: "#ffdc6b", helm: "#3a4257" },
      elite_shield: { body: "#26334d", skin: "#91b098", eye: "#ff9b42", helm: "#d9a952" },
      bomber: { body: "#8c2c1c", skin: "#915c4c", eye: "#fff06e", helm: "#4f2119" },
      elite_warlock: { body: "#b88a1e", skin: "#9cb897", eye: "#7ef7de", helm: "#f0ca75" },
    }[type] ?? { body: "#595446", skin: "#829e86", eye: "#7ef7de", helm: "#4a4339" };

    ctx.fillStyle = "#292528";
    ctx.fillRect(ox - 9 + leg, oy - 18, 7, 16);
    ctx.fillRect(ox + 2 - leg, oy - 18, 7, 16);
    ctx.fillStyle = p.body;
    ctx.beginPath();
    ctx.roundRect(ox - 12, oy - 38 + bob, 24, 22, 4);
    ctx.fill();
    ctx.stroke();
    if (type === "bomber") {
      ctx.fillStyle = frame ? "#fff06e" : "#ff6b24";
      ctx.beginPath();
      ctx.arc(ox, oy - 27 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.roundRect(ox - 8, oy - 54 + bob, 16, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.helm;
    ctx.beginPath();
    ctx.moveTo(ox - 10, oy - 50 + bob);
    ctx.quadraticCurveTo(ox, oy - 65 + bob, ox + 10, oy - 50 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.eye;
    ctx.fillRect(ox + 2, oy - 48 + bob, 4, 3);

    if (type === "shield" || type === "elite_shield") {
      ctx.fillStyle = "#363e52";
      ctx.strokeStyle = "#d9a952";
      ctx.lineWidth = 3;
      ctx.fillRect(ox + 6, oy - 44 + bob, 13, 36);
      ctx.strokeRect(ox + 6, oy - 44 + bob, 13, 36);
    } else if (type === "archer") {
      ctx.strokeStyle = "#a3703f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ox + 10, oy - 32 + bob, 15, -1.3, 1.3);
      ctx.stroke();
    } else if (type === "elite_warlock") {
      ctx.fillStyle = "#7ef7de";
      ctx.beginPath();
      ctx.arc(ox + 14, oy - 56 + bob, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawCurvedBlade(ctx, ox + 10, oy - 28 + bob, frame ? -0.15 : -0.5, 19, 5, "#636e6b", "#9cb0a8", "#8f7045");
    }
    ctx.restore();
    return bakeWithFlash(c);
  }

  // Towering Chapter / Hidden Bosses
  const bp = {
    zhangjiao: { cape: "#3b2c12", armor: "#d9a92b", trim: "#7ef7de", skin: "#9eb897", eye: "#fff06e" },
    lubu: { cape: "#6e0a16", armor: "#261d2e", trim: "#ffdc6b", skin: "#bd9696", eye: "#ff3347", plumes: true },
    zhouyu: { cape: "#8a1422", armor: "#c4242d", trim: "#f5cc73", skin: "#dba88c", eye: "#ff9238" },
    zhangliao: { cape: "#1d314a", armor: "#344c6b", trim: "#7cc8ff", skin: "#879fb0", eye: "#9ee3ff" },
    zhugeliang_boss: { cape: "#17332d", armor: "#2d5c50", trim: "#7ef7de", skin: "#a5c2bd", eye: "#fff06e" },
    xieshen: { cape: "#29071a", armor: "#1f0e24", trim: "#ff4858", skin: "#6e5c78", eye: "#ffdc6b", horns: true },
    dongzhuo: { cape: "#4d1a18", armor: "#4f3a36", trim: "#e3b354", skin: "#8f8578", eye: "#ff6b33", horns: true },
    caocao: { cape: "#1c1f2e", armor: "#343b59", trim: "#f0ca75", skin: "#b0a6bd", eye: "#9ee3ff" },
    huaxiong: { cape: "#4d1a18", armor: "#4d383c", trim: "#e3b354", skin: "#829c82", eye: "#ff6b33", horns: true },
  }[type];

  ctx.fillStyle = bp.cape;
  ctx.beginPath();
  ctx.moveTo(ox - 24, oy - 80 + bob);
  ctx.lineTo(ox + 24, oy - 80 + bob);
  ctx.lineTo(ox + 36, oy - 8);
  ctx.lineTo(ox, oy - 12);
  ctx.lineTo(ox - 36, oy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = bp.armor;
  ctx.beginPath();
  ctx.moveTo(ox - 27, oy - 78 + bob);
  ctx.lineTo(ox + 27, oy - 78 + bob);
  ctx.lineTo(ox + 21, oy - 24);
  ctx.lineTo(ox - 21, oy - 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = bp.trim;
  ctx.fillRect(ox - 21, oy - 48 + bob, 42, 6);

  ctx.fillStyle = bp.skin;
  ctx.beginPath();
  ctx.roundRect(ox - 13, oy - 104 + bob, 26, 26, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = bp.trim;
  ctx.beginPath();
  ctx.moveTo(ox - 16, oy - 96 + bob);
  ctx.lineTo(ox, oy - 118 + bob);
  ctx.lineTo(ox + 16, oy - 96 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (bp.plumes) {
    ctx.strokeStyle = "#e63b2e";
    ctx.lineWidth = 5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ox + s * 10, oy - 110 + bob);
      ctx.quadraticCurveTo(ox + s * 40, oy - 136 + bob, ox + s * (48 + frame * 3), oy - 98 + bob);
      ctx.stroke();
    }
    ctx.strokeStyle = "#10090c";
    ctx.lineWidth = 3;
  } else if (bp.horns) {
    ctx.fillStyle = bp.trim;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ox + s * 12, oy - 98 + bob);
      ctx.lineTo(ox + s * 28, oy - 122 + bob);
      ctx.lineTo(ox + s * 18, oy - 94 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = bp.eye;
  ctx.fillRect(ox - 8, oy - 94 + bob, 6, 3.5);
  ctx.fillRect(ox + 3, oy - 94 + bob, 6, 3.5);
  drawCurvedBlade(ctx, ox + 25, oy - 50 + bob, frame ? -0.9 : -1.2, 46, 12, bp.trim, "#fff6d6", bp.trim);
  return bakeWithFlash(c);
}

let atlasCache = null;

export function getSpriteAtlas() {
  if (atlasCache) return atlasCache;
  const heroes = {};
  for (const id of ["xiahoudun", "zhaoyun", "guanyu", "zhugeliang"]) {
    heroes[id] = {
      idle: [drawHero(id, "idle0"), drawHero(id, "idle1")],
      run: [drawHero(id, "run0"), drawHero(id, "run1"), drawHero(id, "run2"), drawHero(id, "run3")],
      slash: [drawHero(id, "slash")],
      dash: [drawHero(id, "dash")],
    };
  }
  const entities = {};
  const list = [
    "footman", "archer", "shield", "cavalry", "bomber", "elite_shield", "elite_warlock",
    "barrel", "chest", "ally_spirit", "ally_archer", "ally_wolf",
    "zhangjiao", "lubu", "zhouyu", "zhangliao", "zhugeliang_boss", "xieshen", "dongzhuo", "caocao", "huaxiong",
  ];
  for (const t of list) {
    entities[t] = [bakeEntity(t, 0), bakeEntity(t, 1)];
  }
  atlasCache = { heroes, entities };
  return atlasCache;
}
