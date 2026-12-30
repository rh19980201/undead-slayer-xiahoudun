// Hand-crafted procedural pixel-art sprites baked to offscreen canvases with 1px dark outlines & hit-flash caches.

const OUTLINE = "#0e090c";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function addOutlineAndBake(srcCanvas, flashColor = "#ffffff") {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = makeCanvas(w, h);
  const ctx = out.getContext("2d");
  const sCtx = srcCanvas.getContext("2d");
  const src = sCtx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);

  const sd = src.data;
  const dd = dst.data;

  // Outline color RGBA
  const or = parseInt(OUTLINE.slice(1, 3), 16);
  const og = parseInt(OUTLINE.slice(3, 5), 16);
  const ob = parseInt(OUTLINE.slice(5, 7), 16);

  const hasAlpha = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return sd[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (sd[idx + 3] > 20) {
        dd[idx] = sd[idx];
        dd[idx + 1] = sd[idx + 1];
        dd[idx + 2] = sd[idx + 2];
        dd[idx + 3] = 255;
      } else if (
        hasAlpha(x - 1, y) ||
        hasAlpha(x + 1, y) ||
        hasAlpha(x, y - 1) ||
        hasAlpha(x, y + 1)
      ) {
        dd[idx] = or;
        dd[idx + 1] = og;
        dd[idx + 2] = ob;
        dd[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(dst, 0, 0);

  // Hit-flash white silhouette
  const flash = makeCanvas(w, h);
  const fCtx = flash.getContext("2d");
  const fImg = fCtx.createImageData(w, h);
  const fr = parseInt(flashColor.slice(1, 3), 16);
  const fg = parseInt(flashColor.slice(3, 5), 16);
  const fb = parseInt(flashColor.slice(5, 7), 16);
  for (let i = 0; i < dd.length; i += 4) {
    if (dd[i + 3] > 20) {
      fImg.data[i] = fr;
      fImg.data[i + 1] = fg;
      fImg.data[i + 2] = fb;
      fImg.data[i + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);

  return { normal: out, flash, w, h };
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawBlade(ctx, x, y, angle, len, width, edgeCol, bodyCol, hiltCol = "#c69c53") {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  // Hilt
  rect(ctx, -4, -1, 5, 2, "#4a2c1c");
  rect(ctx, 1, -2, 2, 4, hiltCol);
  // Curved war blade (朴刀 / 大刀)
  for (let i = 0; i < len; i++) {
    const curve = Math.floor((i * i) / (len * 6));
    const bw = i > len - 4 ? Math.max(1, width - (i - (len - 4))) : width;
    rect(ctx, 3 + i, -Math.floor(bw / 2) - curve, 1, bw, bodyCol);
    rect(ctx, 3 + i, Math.floor(bw / 2) - curve, 1, 1, edgeCol);
  }
  ctx.restore();
}

// ---------- 夏侯惇 (Xiahou Dun) ----------
function bakeXiahouDun(pose) {
  const c = makeCanvas(38, 42);
  const ctx = c.getContext("2d");
  // Foot origin around (19, 38)
  const ox = 19;
  const oy = 38;

  let bob = 0;
  let lean = 0;
  let legL = 0;
  let legR = 0;
  let capeShift = 0;
  let bladeAngle = -0.35;
  let bladeOffX = 4;
  let bladeOffY = -12;

  switch (pose) {
    case "idle0": bob = 0; capeShift = 0; bladeAngle = -0.4; break;
    case "idle1": bob = 1; capeShift = 1; bladeAngle = -0.32; break;
    case "run0": bob = -1; legL = -3; legR = 3; lean = 1; capeShift = 2; bladeAngle = -0.75; break;
    case "run1": bob = 0; legL = 0; legR = 0; lean = 1; capeShift = 3; bladeAngle = -0.65; break;
    case "run2": bob = -1; legL = 3; legR = -3; lean = 1; capeShift = 1; bladeAngle = -0.8; break;
    case "run3": bob = 0; legL = 1; legR = -1; lean = 1; capeShift = 2; bladeAngle = -0.6; break;
    case "windup": bob = 2; legL = -3; legR = 2; lean = -2; capeShift = -2; bladeAngle = -2.35; bladeOffX = -3; bladeOffY = -17; break;
    case "slash0": bob = 1; legL = -4; legR = 4; lean = 3; capeShift = 4; bladeAngle = 0.2; bladeOffX = 7; bladeOffY = -13; break;
    case "slash1": bob = 1; legL = -3; legR = 3; lean = 2; capeShift = 3; bladeAngle = -0.95; bladeOffX = 6; bladeOffY = -15; break;
    case "dash": bob = 2; legL = -5; legR = 2; lean = 4; capeShift = 6; bladeAngle = -2.8; bladeOffX = -3; bladeOffY = -10; break;
  }

  const bx = ox + lean;
  const by = oy + bob;

  // Flowing crimson cape (behind body)
  rect(ctx, bx - 10 - Math.max(0, capeShift), by - 18, 9 + Math.max(0, capeShift), 11, "#7d171a");
  rect(ctx, bx - 9 - Math.max(0, capeShift), by - 17, 7 + Math.max(0, capeShift), 8, "#b82925");
  rect(ctx, bx - 12 - Math.max(0, capeShift), by - 10, 8, 5, "#8e1c1e");
  rect(ctx, bx - 11 - Math.max(0, capeShift), by - 9, 5, 3, "#d63b30");

  // Legs / dark greaves
  rect(ctx, ox - 4 + legL, oy - 8, 4, 8, "#2a2b36");
  rect(ctx, ox - 4 + legL, oy - 5, 4, 2, "#8f6e3c");
  rect(ctx, ox + 1 + legR, oy - 8, 4, 8, "#383a47");
  rect(ctx, ox + 1 + legR, oy - 5, 4, 2, "#c69c53");

  // Armored torso / Wei slate-iron plate + bronze trim
  rect(ctx, bx - 5, by - 19, 10, 12, "#2f3342");
  rect(ctx, bx - 4, by - 18, 8, 9, "#464d61");
  rect(ctx, bx - 4, by - 12, 8, 2, "#8c2320"); // crimson sash
  rect(ctx, bx - 2, by - 12, 4, 2, "#d8a856"); // belt buckle
  // Shoulder pauldrons
  rect(ctx, bx - 7, by - 20, 4, 5, "#596278");
  rect(ctx, bx - 7, by - 20, 4, 1, "#d8a856");
  rect(ctx, bx + 3, by - 20, 4, 5, "#596278");
  rect(ctx, bx + 3, by - 20, 4, 1, "#d8a856");

  // Head
  rect(ctx, bx - 4, by - 28, 8, 9, "#d6a481");
  rect(ctx, bx - 4, by - 25, 8, 6, "#e3b594");
  // Iconic black eyepatch strap & patch on Xiahou Dun's left eye
  rect(ctx, bx - 4, by - 25, 8, 1, "#1e1a1f");
  rect(ctx, bx - 3, by - 25, 3, 3, "#1a151b");
  // Fierce visible right eye
  rect(ctx, bx + 2, by - 24, 2, 1, "#ffffff");
  rect(ctx, bx + 3, by - 24, 1, 1, "#1b141a");
  // Crimson headband + trailing ribbons
  rect(ctx, bx - 5, by - 27, 10, 2, "#c9332b");
  rect(ctx, bx - 9 - Math.floor(capeShift / 2), by - 27, 5, 2, "#a8221e");
  rect(ctx, bx - 11 - Math.floor(capeShift / 2), by - 25, 4, 2, "#d63b30");
  // Swept wild dark hair + topknot
  rect(ctx, bx - 5, by - 31, 10, 4, "#1e1e26");
  rect(ctx, bx - 3, by - 33, 6, 3, "#2d2e3a");
  rect(ctx, bx - 1, by - 35, 3, 3, "#23232e");
  rect(ctx, bx - 2, by - 33, 4, 1, "#d8a856");

  // Heavy Three Kingdoms war blade
  drawBlade(ctx, bx + bladeOffX, by + bladeOffY, bladeAngle, 16, 3, "#e8edf5", "#6a748a", "#d8a856");

  // Gauntlet hand
  rect(ctx, bx + bladeOffX - 1, by + bladeOffY - 1, 3, 3, "#c69c53");

  return addOutlineAndBake(c, "#fff3db");
}

// ---------- Undead Enemy Bakers ----------
function bakeEnemy(type, frame) {
  const isBoss = type === "huaxiong" || type === "zhangjiao" || type === "lubu";
  const w = isBoss ? 52 : 30;
  const h = isBoss ? 60 : 36;
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const ox = Math.floor(w / 2);
  const oy = h - 4;
  const bob = frame === 1 ? 1 : 0;
  const leg = frame === 1 ? 2 : -2;

  if (type === "footman") {
    rect(ctx, ox - 3 + leg, oy - 7, 3, 7, "#3a3d3b");
    rect(ctx, ox + 1 - leg, oy - 7, 3, 7, "#2d302e");
    // Tattered bronze chest
    rect(ctx, ox - 4, oy - 16 + bob, 8, 9, "#4d4c43");
    rect(ctx, ox - 3, oy - 15 + bob, 6, 5, "#6b6652");
    // Zombie head + helmet
    rect(ctx, ox - 3, oy - 23 + bob, 6, 7, "#7d917e");
    rect(ctx, ox - 4, oy - 25 + bob, 8, 3, "#544c40");
    rect(ctx, ox - 1, oy - 26 + bob, 2, 2, "#8f322a");
    // Glowing pale jade eyes
    rect(ctx, ox + 1, oy - 21 + bob, 2, 1, "#7cf0d4");
    // Rusted dao blade
    drawBlade(ctx, ox + 4, oy - 12 + bob, frame ? -0.2 : -0.5, 9, 2, "#9cb0a8", "#585f5b", "#634d36");
  } else if (type === "archer") {
    rect(ctx, ox - 3 + leg, oy - 7, 2, 7, "#c9c4b0");
    rect(ctx, ox + 1 - leg, oy - 7, 2, 7, "#b5afa0");
    // Ribcage
    rect(ctx, ox - 3, oy - 16 + bob, 6, 9, "#4a4340");
    rect(ctx, ox - 3, oy - 15 + bob, 6, 1, "#ded8c5");
    rect(ctx, ox - 3, oy - 13 + bob, 6, 1, "#ded8c5");
    rect(ctx, ox - 3, oy - 11 + bob, 6, 1, "#ded8c5");
    // Skull
    rect(ctx, ox - 3, oy - 23 + bob, 6, 6, "#e3ddc8");
    rect(ctx, ox - 4, oy - 24 + bob, 8, 2, "#594b3e");
    rect(ctx, ox + 1, oy - 21 + bob, 2, 1, "#ff6840");
    // Recurve bow
    rect(ctx, ox + 5, oy - 20 + bob, 1, 14, "#6e4b2c");
    rect(ctx, ox + 6, oy - 18 + bob, 1, 10, "#91653c");
    rect(ctx, ox + 4, oy - 19 + bob, 1, 12, "#d9d2bc");
  } else if (type === "ghoul") {
    const hunch = 2;
    rect(ctx, ox - 4 + leg, oy - 6, 3, 6, "#4d3840");
    rect(ctx, ox + 1 - leg, oy - 6, 3, 6, "#3b2930");
    rect(ctx, ox - 5 + hunch, oy - 13 + bob, 9, 7, "#69414a");
    rect(ctx, ox - 3 + hunch, oy - 12 + bob, 5, 4, "#854a52");
    rect(ctx, ox - 1 + hunch, oy - 19 + bob, 7, 6, "#8c616a");
    rect(ctx, ox + 3 + hunch, oy - 17 + bob, 2, 2, "#ff4a38");
    // Long claws
    rect(ctx, ox + 6, oy - 11 + bob, 4, 2, "#c7b2b5");
    rect(ctx, ox + 7, oy - 8 + bob, 3, 1, "#d93b32");
  } else if (type === "shield") {
    rect(ctx, ox - 4 + leg, oy - 8, 4, 8, "#292d38");
    rect(ctx, ox + 1 - leg, oy - 8, 4, 8, "#1f222b");
    rect(ctx, ox - 5, oy - 18 + bob, 10, 11, "#3b4152");
    rect(ctx, ox - 4, oy - 26 + bob, 8, 8, "#5e6e61");
    rect(ctx, ox - 5, oy - 28 + bob, 10, 4, "#3b4152");
    rect(ctx, ox + 1, oy - 23 + bob, 2, 1, "#ffd25a");
    // Heavy Tower Shield facing right
    rect(ctx, ox + 3, oy - 21 + bob, 6, 17, "#4d556b");
    rect(ctx, ox + 4, oy - 20 + bob, 4, 15, "#2b303d");
    rect(ctx, ox + 5, oy - 18 + bob, 2, 11, "#a67e42");
    rect(ctx, ox + 3, oy - 21 + bob, 6, 2, "#b89151");
  } else if (type === "bomber") {
    rect(ctx, ox - 3 + leg, oy - 6, 3, 6, "#402b24");
    rect(ctx, ox + 1 - leg, oy - 6, 3, 6, "#301f1a");
    // Bloated glowing ember belly
    rect(ctx, ox - 5, oy - 17 + bob, 10, 11, "#66281c");
    rect(ctx, ox - 4, oy - 15 + bob, 8, 7, frame ? "#ff7a3d" : "#d94125");
    rect(ctx, ox - 2, oy - 13 + bob, 4, 3, "#ffe26b");
    // Head
    rect(ctx, ox - 3, oy - 23 + bob, 6, 6, "#754c40");
    rect(ctx, ox + 1, oy - 21 + bob, 2, 1, "#ffe26b");
  } else if (type === "warlock") {
    // Yellow-black tattered Taoist robe
    rect(ctx, ox - 5, oy - 17 + bob, 10, 16, "#2c2419");
    rect(ctx, ox - 4, oy - 16 + bob, 8, 13, "#b58b28");
    rect(ctx, ox - 1, oy - 16 + bob, 2, 14, "#1e1a14");
    // Head + yellow turban
    rect(ctx, ox - 3, oy - 24 + bob, 6, 7, "#8e9682");
    rect(ctx, ox - 4, oy - 27 + bob, 8, 4, "#d6ab35");
    rect(ctx, ox - 5, oy - 25 + bob, 2, 5, "#b58b28");
    rect(ctx, ox + 1, oy - 21 + bob, 2, 1, "#7cf0d4");
    // Talisman staff
    rect(ctx, ox + 5, oy - 27 + bob, 2, 24, "#543b24");
    rect(ctx, ox + 4, oy - 29 + bob, 4, 4, frame ? "#7cf0d4" : "#ffe26b");
  } else if (type === "reaper") {
    // Floating dark cloak
    rect(ctx, ox - 5, oy - 19 + bob, 10, 16, "#1f1d29");
    rect(ctx, ox - 6, oy - 9 + bob, 12, 6, "#171421");
    rect(ctx, ox - 3, oy - 26 + bob, 6, 7, "#110e17");
    rect(ctx, ox - 4, oy - 27 + bob, 8, 3, "#2f2a40");
    rect(ctx, ox + 0, oy - 23 + bob, 2, 1, "#ff4a5e");
    // Curved scythe
    rect(ctx, ox + 5, oy - 27 + bob, 1, 25, "#59483b");
    rect(ctx, ox + 1, oy - 29 + bob, 9, 2, "#8ee0db");
    rect(ctx, ox + 0, oy - 27 + bob, 4, 2, "#5ba8a4");
  } else if (type === "huaxiong") {
    // Towering Stage 1 Boss: 亡灵华雄
    rect(ctx, ox - 9 + leg, oy - 13, 7, 13, "#2e2729");
    rect(ctx, ox + 3 - leg, oy - 13, 7, 13, "#241d1f");
    rect(ctx, ox - 11, oy - 31 + bob, 22, 19, "#3d2f33");
    rect(ctx, ox - 9, oy - 29 + bob, 18, 12, "#5e322e");
    rect(ctx, ox - 9, oy - 21 + bob, 18, 3, "#b8823c");
    // Massive spiked pauldrons
    rect(ctx, ox - 15, oy - 33 + bob, 7, 8, "#4f4648");
    rect(ctx, ox + 8, oy - 33 + bob, 7, 8, "#4f4648");
    rect(ctx, ox - 14, oy - 36 + bob, 2, 4, "#c69c53");
    rect(ctx, ox + 12, oy - 36 + bob, 2, 4, "#c69c53");
    // Horned undead general head
    rect(ctx, ox - 6, oy - 42 + bob, 12, 11, "#708270");
    rect(ctx, ox - 7, oy - 46 + bob, 14, 5, "#4a4340");
    rect(ctx, ox - 10, oy - 49 + bob, 4, 5, "#c69c53");
    rect(ctx, ox + 6, oy - 49 + bob, 4, 5, "#c69c53");
    rect(ctx, ox + 1, oy - 38 + bob, 3, 2, "#ff5e3a");
    rect(ctx, ox - 4, oy - 38 + bob, 3, 2, "#ff5e3a");
    // Heavy war hammer / axe
    rect(ctx, ox + 11, oy - 37 + bob, 3, 30, "#4a321e");
    rect(ctx, ox + 7, oy - 41 + bob, 12, 9, "#7d8796");
    rect(ctx, ox + 8, oy - 40 + bob, 10, 2, "#e8edf5");
  } else if (type === "zhangjiao") {
    // Stage 2 Boss: 妖道张角 (Yellow Turban Necromancer)
    rect(ctx, ox - 9, oy - 30 + bob, 18, 28, "#292116");
    rect(ctx, ox - 7, oy - 28 + bob, 14, 24, "#bf9124");
    rect(ctx, ox - 3, oy - 28 + bob, 6, 26, "#1f1912");
    rect(ctx, ox - 13, oy - 28 + bob, 6, 16, "#8a681c");
    rect(ctx, ox + 7, oy - 28 + bob, 6, 16, "#8a681c");
    // Glowing runes on robe
    rect(ctx, ox - 6, oy - 16 + bob, 2, 5, "#7cf0d4");
    rect(ctx, ox + 4, oy - 16 + bob, 2, 5, "#7cf0d4");
    // Head + tall crown hat
    rect(ctx, ox - 6, oy - 41 + bob, 12, 11, "#8fa18a");
    rect(ctx, ox - 4, oy - 34 + bob, 8, 6, "#d9d2c5"); // ghostly beard
    rect(ctx, ox - 8, oy - 46 + bob, 16, 6, "#d6ab35");
    rect(ctx, ox - 5, oy - 52 + bob, 10, 7, "#bf9124");
    rect(ctx, ox - 2, oy - 50 + bob, 4, 4, "#7cf0d4");
    rect(ctx, ox - 4, oy - 38 + bob, 3, 2, "#ffe26b");
    rect(ctx, ox + 1, oy - 38 + bob, 3, 2, "#ffe26b");
    // Nine-section thunder staff
    rect(ctx, ox + 12, oy - 47 + bob, 3, 42, "#5c3b1e");
    rect(ctx, ox + 9, oy - 52 + bob, 9, 7, frame ? "#ffffff" : "#7cf0d4");
    rect(ctx, ox + 11, oy - 50 + bob, 5, 3, "#ffe26b");
  } else if (type === "lubu") {
    // Stage 3 Final Boss: 魔神吕布 (Demon Lu Bu)
    // Flowing dark-crimson war cape
    rect(ctx, ox - 16, oy - 34 + bob, 32, 26, "#4d0b14");
    rect(ctx, ox - 13, oy - 32 + bob, 26, 20, "#8f1924");
    // Legs
    rect(ctx, ox - 8 + leg, oy - 13, 6, 13, "#211c24");
    rect(ctx, ox + 2 - leg, oy - 13, 6, 13, "#1a151c");
    // Heavy demonic dark-gold armor
    rect(ctx, ox - 10, oy - 33 + bob, 20, 21, "#1e1a24");
    rect(ctx, ox - 8, oy - 31 + bob, 16, 14, "#362736");
    rect(ctx, ox - 8, oy - 22 + bob, 16, 3, "#c69c53");
    rect(ctx, ox - 3, oy - 28 + bob, 6, 6, "#d9342b");
    rect(ctx, ox - 14, oy - 34 + bob, 6, 8, "#d8a856");
    rect(ctx, ox + 8, oy - 34 + bob, 6, 8, "#d8a856");
    // Head + Golden crown
    rect(ctx, ox - 6, oy - 43 + bob, 12, 10, "#997d7d");
    rect(ctx, ox - 7, oy - 47 + bob, 14, 5, "#d8a856");
    rect(ctx, ox - 4, oy - 40 + bob, 3, 2, "#ff3b4a");
    rect(ctx, ox + 1, oy - 40 + bob, 3, 2, "#ff3b4a");
    // Iconic twin pheasant-tail plumes (雉鸡翎)!
    rect(ctx, ox - 10, oy - 54 + bob, 2, 10, "#ff4b3a");
    rect(ctx, ox - 15 - frame, oy - 58 + bob, 6, 3, "#ff7a3d");
    rect(ctx, ox + 8, oy - 54 + bob, 2, 10, "#ff4b3a");
    rect(ctx, ox + 9 + frame, oy - 58 + bob, 6, 3, "#ff7a3d");
    // Fangtian Huaji Halberd (方天画戟)
    rect(ctx, ox + 13, oy - 52 + bob, 2, 48, "#2c2224");
    rect(ctx, ox + 13, oy - 57 + bob, 2, 8, "#ffe26b");
    rect(ctx, ox + 8, oy - 51 + bob, 5, 6, "#ff5e6c");
    rect(ctx, ox + 15, oy - 51 + bob, 5, 6, "#ff5e6c");
  }

  return addOutlineAndBake(c, "#ffffff");
}

let cachedAtlas = null;

export function getSpriteAtlas() {
  if (cachedAtlas) return cachedAtlas;

  const hero = {
    idle: [bakeXiahouDun("idle0"), bakeXiahouDun("idle1")],
    run: [
      bakeXiahouDun("run0"),
      bakeXiahouDun("run1"),
      bakeXiahouDun("run2"),
      bakeXiahouDun("run3"),
    ],
    windup: [bakeXiahouDun("windup")],
    slash: [bakeXiahouDun("slash0"), bakeXiahouDun("slash1")],
    dash: [bakeXiahouDun("dash")],
  };

  const types = [
    "footman",
    "archer",
    "ghoul",
    "shield",
    "bomber",
    "warlock",
    "reaper",
    "huaxiong",
    "zhangjiao",
    "lubu",
  ];
  const enemies = {};
  for (const t of types) {
    enemies[t] = [bakeEnemy(t, 0), bakeEnemy(t, 1)];
  }

  cachedAtlas = { hero, enemies };
  return cachedAtlas;
}
