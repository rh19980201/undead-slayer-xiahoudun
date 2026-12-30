// High-craft v2 pixel-art sprites with multi-tone specular armor, bold silhouettes, 6 unique Bosses, and portrait export.

const OUTLINE = "#120c10";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function addOutlineAndBake(srcCanvas, flashColor = "#fff8dc") {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = makeCanvas(w, h);
  const ctx = out.getContext("2d");
  const sCtx = srcCanvas.getContext("2d");
  const src = sCtx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const sd = src.data;
  const dd = dst.data;

  const or = parseInt(OUTLINE.slice(1, 3), 16);
  const og = parseInt(OUTLINE.slice(3, 5), 16);
  const ob = parseInt(OUTLINE.slice(5, 7), 16);

  const hasAlpha = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return sd[(y * w + x) * 4 + 3] > 24;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (sd[idx + 3] > 24) {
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

  const flash = makeCanvas(w, h);
  const fCtx = flash.getContext("2d");
  const fImg = fCtx.createImageData(w, h);
  const fr = parseInt(flashColor.slice(1, 3), 16);
  const fg = parseInt(flashColor.slice(3, 5), 16);
  const fb = parseInt(flashColor.slice(5, 7), 16);
  for (let i = 0; i < dd.length; i += 4) {
    if (dd[i + 3] > 24) {
      fImg.data[i] = fr;
      fImg.data[i + 1] = fg;
      fImg.data[i + 2] = fb;
      fImg.data[i + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);

  return { normal: out, flash, w, h };
}

function r(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawWarBlade(ctx, x, y, angle, len, width, edgeCol, bodyCol, ridgeCol, hiltCol = "#e3b354") {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  // Wrapped grip + pommel
  r(ctx, -6, -1, 7, 3, "#5e221d");
  r(ctx, -7, -2, 2, 5, hiltCol);
  // Guard
  r(ctx, 1, -4, 3, 8, hiltCol);
  r(ctx, 2, -3, 1, 6, "#fff0a8");
  // Heavy curved Three Kingdoms Dadao blade
  for (let i = 0; i < len; i++) {
    const curve = Math.floor((i * i) / (len * 5.2));
    const taper = i > len - 5 ? Math.max(2, width + 1 - Math.floor((i - (len - 5)) * 0.85)) : width;
    const widen = i > len - 10 && i <= len - 5 ? 1 : 0;
    const bw = taper + widen;
    const topY = -Math.floor(bw / 2) - curve;
    r(ctx, 4 + i, topY, 1, bw, bodyCol);
    r(ctx, 4 + i, topY, 1, 1, ridgeCol);
    r(ctx, 4 + i, topY + bw - 1, 1, 1, edgeCol);
  }
  // Glowing tassel from pommel
  r(ctx, -9, 1, 2, 4, "#e63b2e");
  r(ctx, -10, 4, 2, 2, "#ffd95c");
  ctx.restore();
}

// ---------- 夏侯惇 (Xiahou Dun) — Heroic 46x52 Pixel Sprite ----------
function bakeXiahouDun(pose) {
  const c = makeCanvas(48, 52);
  const ctx = c.getContext("2d");
  const ox = 24;
  const oy = 47;

  let bob = 0;
  let lean = 0;
  let legL = 0;
  let legR = 0;
  let bladeAngle = -0.35;
  let bxOff = 6;
  let byOff = -15;
  let glint = false;

  switch (pose) {
    case "idle0": bob = 0; bladeAngle = -0.38; break;
    case "idle1": bob = 1; bladeAngle = -0.28; break;
    case "run0": bob = -2; legL = -4; legR = 4; lean = 2; bladeAngle = -0.82; bxOff = 5; break;
    case "run1": bob = 0; legL = 0; legR = 0; lean = 2; bladeAngle = -0.7; bxOff = 5; break;
    case "run2": bob = -2; legL = 4; legR = -4; lean = 2; bladeAngle = -0.88; bxOff = 5; break;
    case "run3": bob = 0; legL = 1; legR = -1; lean = 2; bladeAngle = -0.65; bxOff = 5; break;
    case "windup": bob = 2; legL = -4; legR = 3; lean = -3; bladeAngle = -2.45; bxOff = -4; byOff = -21; glint = true; break;
    case "slash0": bob = 1; legL = -5; legR = 5; lean = 4; bladeAngle = 0.18; bxOff = 9; byOff = -15; break;
    case "slash1": bob = 1; legL = -4; legR = 5; lean = 3; bladeAngle = -1.05; bxOff = 8; byOff = -18; break;
    case "spin": bob = 0; legL = -4; legR = 4; lean = 2; bladeAngle = 0.05; bxOff = 10; byOff = -13; break;
    case "slam": bob = 3; legL = -5; legR = 5; lean = 4; bladeAngle = 0.65; bxOff = 9; byOff = -11; glint = true; break;
    case "dash": bob = 2; legL = -6; legR = 3; lean = 5; bladeAngle = -2.9; bxOff = -5; byOff = -13; break;
  }

  const bx = ox + lean;
  const by = oy + bob;

  // Greaves & Armored Boots
  r(ctx, ox - 6 + legL, oy - 11, 5, 11, "#2f3547");
  r(ctx, ox - 6 + legL, oy - 10, 2, 8, "#4c5570");
  r(ctx, ox - 6 + legL, oy - 7, 5, 2, "#d8a856");
  r(ctx, ox - 6 + legL, oy - 3, 6, 3, "#1f222e");

  r(ctx, ox + 1 + legR, oy - 11, 5, 11, "#3d4459");
  r(ctx, ox + 2 + legR, oy - 10, 2, 8, "#677294");
  r(ctx, ox + 1 + legR, oy - 7, 5, 2, "#f0c265");
  r(ctx, ox + 1 + legR, oy - 3, 6, 3, "#252936");

  // Flowing Armored Tassets (裙甲)
  r(ctx, bx - 7, by - 14, 14, 5, "#8f1d20");
  r(ctx, bx - 6, by - 13, 4, 4, "#c9332b");
  r(ctx, bx + 2, by - 13, 4, 4, "#c9332b");
  r(ctx, bx - 2, by - 13, 4, 4, "#2e3547");
  r(ctx, bx - 1, by - 12, 2, 3, "#f0c265");

  // Armored Torso (Wei dark-steel + gold breastplate)
  r(ctx, bx - 7, by - 25, 14, 12, "#2f364a");
  r(ctx, bx - 6, by - 24, 12, 10, "#4a5470");
  r(ctx, bx - 5, by - 23, 6, 5, "#6b799e"); // specular chest highlight
  // Bronze rib trims + crimson sash
  r(ctx, bx - 6, by - 16, 12, 3, "#b82925");
  r(ctx, bx - 3, by - 17, 6, 4, "#e3b354");
  r(ctx, bx - 1, by - 16, 2, 2, "#fff0a8");
  r(ctx, bx - 7, by - 24, 14, 1, "#d8a856");

  // Ornate Lion-Head Pauldrons
  r(ctx, bx - 10, by - 26, 6, 7, "#4b5570");
  r(ctx, bx - 10, by - 26, 6, 2, "#f0c265");
  r(ctx, bx - 9, by - 23, 3, 2, "#b82925");
  r(ctx, bx + 4, by - 26, 6, 7, "#5e6a8c");
  r(ctx, bx + 4, by - 26, 6, 2, "#f0c265");
  r(ctx, bx + 6, by - 23, 3, 2, "#b82925");

  // Neck Scarf (Crimson collar)
  r(ctx, bx - 6, by - 27, 12, 3, "#c9332b");
  r(ctx, bx - 5, by - 27, 10, 1, "#f25a41");

  // Head & Face
  r(ctx, bx - 5, by - 36, 10, 10, "#d49c74");
  r(ctx, bx - 4, by - 35, 8, 8, "#ebb892");
  r(ctx, bx - 4, by - 31, 4, 4, "#c98e68"); // jawline shade
  // Iconic black eyepatch strap & patch
  r(ctx, bx - 5, by - 33, 10, 1, "#1c1519");
  r(ctx, bx - 4, by - 33, 4, 4, "#1c1519");
  r(ctx, bx - 3, by - 32, 2, 1, "#4d3e47");
  // Fierce sharp right eye
  r(ctx, bx + 2, by - 32, 3, 2, "#ffffff");
  r(ctx, bx + 3, by - 32, 2, 2, "#1c1519");
  r(ctx, bx + 1, by - 34, 4, 1, "#2a1e24"); // fierce brow
  // Crimson headband + swept tail
  r(ctx, bx - 6, by - 35, 12, 2, "#d9342b");
  r(ctx, bx - 10, by - 34, 5, 2, "#b82925");
  r(ctx, bx - 13, by - 32, 4, 2, "#eb4f42");
  // Sculpted wild hair & gold crown topknot
  r(ctx, bx - 6, by - 40, 12, 5, "#1f1d29");
  r(ctx, bx - 5, by - 41, 10, 3, "#343245");
  r(ctx, bx - 2, by - 44, 5, 4, "#242130");
  r(ctx, bx - 3, by - 42, 6, 2, "#f0c265");
  r(ctx, bx - 1, by - 46, 3, 2, "#d9342b"); // hair plume tuft

  // Broad Three Kingdoms Dadao War-Blade
  drawWarBlade(ctx, bx + bxOff, by + byOff, bladeAngle, 20, 4, "#ffffff", "#7582a1", "#dce6fa", "#f0c265");
  // Armored Gauntlet Hand
  r(ctx, bx + bxOff - 2, by + byOff - 2, 4, 4, "#e3b354");
  r(ctx, bx + bxOff - 1, by + byOff - 1, 2, 2, "#fff0a8");

  if (glint) {
    r(ctx, bx + bxOff + 8, by + byOff - 18, 2, 10, "#ffffff");
    r(ctx, bx + bxOff + 4, by + byOff - 14, 10, 2, "#ffd95c");
  }

  return addOutlineAndBake(c, "#fff5db");
}

// ---------- 7 Undead Enemies (Brighter, High-Contrast Silhouettes) ----------
function bakeEnemy(type, frame) {
  const isBoss = ["huaxiong", "xurong", "yanliang", "zhangjiao", "zhouyu", "lubu"].includes(type);
  const w = isBoss ? 60 : 34;
  const h = isBoss ? 68 : 40;
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const ox = Math.floor(w / 2);
  const oy = h - 4;
  const bob = frame === 1 ? 1 : 0;
  const leg = frame === 1 ? 2 : -2;

  if (type === "footman") {
    r(ctx, ox - 4 + leg, oy - 9, 4, 9, "#484e4c");
    r(ctx, ox + 1 - leg, oy - 9, 4, 9, "#363c3a");
    r(ctx, ox - 5, oy - 19 + bob, 10, 11, "#6b6654");
    r(ctx, ox - 4, oy - 18 + bob, 8, 6, "#8c8469");
    r(ctx, ox - 4, oy - 26 + bob, 8, 8, "#8fb398");
    r(ctx, ox - 5, oy - 29 + bob, 10, 4, "#5d574b");
    r(ctx, ox - 1, oy - 31 + bob, 2, 3, "#b83b32");
    r(ctx, ox + 1, oy - 24 + bob, 3, 2, "#7ef7de");
    drawWarBlade(ctx, ox + 5, oy - 14 + bob, frame ? -0.15 : -0.55, 11, 2, "#d8f0e8", "#6d7873", "#9cb0a8", "#8f754d");
  } else if (type === "archer") {
    r(ctx, ox - 3 + leg, oy - 9, 3, 9, "#dcd6c2");
    r(ctx, ox + 1 - leg, oy - 9, 3, 9, "#c4beaa");
    r(ctx, ox - 4, oy - 19 + bob, 8, 10, "#594b42");
    r(ctx, ox - 4, oy - 18 + bob, 8, 1, "#f2ebd4");
    r(ctx, ox - 4, oy - 15 + bob, 8, 1, "#f2ebd4");
    r(ctx, ox - 4, oy - 12 + bob, 8, 1, "#f2ebd4");
    r(ctx, ox - 4, oy - 27 + bob, 8, 8, "#f2ebd4");
    r(ctx, ox - 5, oy - 28 + bob, 10, 3, "#785a3a");
    r(ctx, ox + 1, oy - 24 + bob, 3, 2, "#ff7840");
    // Bow
    r(ctx, ox + 6, oy - 24 + bob, 2, 17, "#9e6b3b");
    r(ctx, ox + 8, oy - 21 + bob, 1, 11, "#c48a4f");
    r(ctx, ox + 5, oy - 23 + bob, 1, 15, "#f2ebd4");
  } else if (type === "ghoul") {
    r(ctx, ox - 5 + leg, oy - 7, 4, 7, "#633c48");
    r(ctx, ox + 1 - leg, oy - 7, 4, 7, "#4d2c37");
    r(ctx, ox - 4, oy - 15 + bob, 10, 9, "#8f4857");
    r(ctx, ox - 3, oy - 14 + bob, 6, 5, "#b35b6b");
    r(ctx, ox - 1, oy - 22 + bob, 8, 7, "#ba7b88");
    r(ctx, ox + 4, oy - 20 + bob, 2, 2, "#ff4733");
    r(ctx, ox + 7, oy - 13 + bob, 5, 2, "#e8d2d5");
    r(ctx, ox + 8, oy - 9 + bob, 4, 2, "#e63b2e");
  } else if (type === "shield") {
    r(ctx, ox - 5 + leg, oy - 9, 5, 9, "#363c4f");
    r(ctx, ox + 1 - leg, oy - 9, 5, 9, "#2a2f3d");
    r(ctx, ox - 6, oy - 21 + bob, 12, 13, "#4d5670");
    r(ctx, ox - 5, oy - 29 + bob, 10, 8, "#77917d");
    r(ctx, ox - 6, oy - 32 + bob, 12, 5, "#4d5670");
    r(ctx, ox + 1, oy - 26 + bob, 3, 2, "#ffd95c");
    // Big bronze-rimmed tower shield
    r(ctx, ox + 4, oy - 24 + bob, 7, 20, "#d8a856");
    r(ctx, ox + 5, oy - 22 + bob, 5, 16, "#394157");
    r(ctx, ox + 6, oy - 19 + bob, 3, 10, "#f0c265");
  } else if (type === "bomber") {
    r(ctx, ox - 4 + leg, oy - 7, 4, 7, "#543025");
    r(ctx, ox + 1 - leg, oy - 7, 4, 7, "#40231b");
    r(ctx, ox - 6, oy - 19 + bob, 12, 12, "#8c2c1c");
    r(ctx, ox - 5, oy - 17 + bob, 10, 8, frame ? "#ff9238" : "#f2561d");
    r(ctx, ox - 3, oy - 15 + bob, 6, 4, "#fff06e");
    r(ctx, ox - 4, oy - 26 + bob, 8, 7, "#915d4e");
    r(ctx, ox + 1, oy - 24 + bob, 3, 2, "#fff06e");
  } else if (type === "warlock") {
    r(ctx, ox - 6, oy - 19 + bob, 12, 18, "#382c1a");
    r(ctx, ox - 5, oy - 18 + bob, 10, 15, "#dbab32");
    r(ctx, ox - 1, oy - 18 + bob, 3, 16, "#292014");
    r(ctx, ox - 4, oy - 27 + bob, 8, 8, "#a2bd9f");
    r(ctx, ox - 5, oy - 31 + bob, 10, 5, "#f2c84b");
    r(ctx, ox - 7, oy - 28 + bob, 3, 6, "#dbab32");
    r(ctx, ox + 1, oy - 24 + bob, 3, 2, "#7ef7de");
    r(ctx, ox + 6, oy - 31 + bob, 2, 27, "#6e4d29");
    r(ctx, ox + 5, oy - 34 + bob, 5, 5, frame ? "#ffffff" : "#7ef7de");
  } else if (type === "reaper") {
    r(ctx, ox - 6, oy - 21 + bob, 12, 18, "#2d283d");
    r(ctx, ox - 7, oy - 10 + bob, 14, 7, "#1f1b2b");
    r(ctx, ox - 4, oy - 29 + bob, 8, 8, "#181424");
    r(ctx, ox - 5, oy - 30 + bob, 10, 3, "#4f4669");
    r(ctx, ox + 0, oy - 26 + bob, 3, 2, "#ff5e6c");
    r(ctx, ox + 6, oy - 31 + bob, 2, 28, "#7a6452");
    r(ctx, ox + 1, oy - 33 + bob, 11, 3, "#9ef7f0");
    r(ctx, ox - 1, oy - 30 + bob, 5, 2, "#44d4a6");
  }

  // ---- 6 Towering Three Kingdoms Bosses ----
  else if (type === "huaxiong") {
    r(ctx, ox - 11 + leg, oy - 15, 8, 15, "#3a3034");
    r(ctx, ox + 3 - leg, oy - 15, 8, 15, "#2b2326");
    r(ctx, ox - 13, oy - 36 + bob, 26, 22, "#4d383c");
    r(ctx, ox - 11, oy - 34 + bob, 22, 14, "#853830");
    r(ctx, ox - 11, oy - 24 + bob, 22, 4, "#e3b354");
    r(ctx, ox - 18, oy - 38 + bob, 8, 10, "#5e5356");
    r(ctx, ox + 10, oy - 38 + bob, 8, 10, "#5e5356");
    r(ctx, ox - 16, oy - 42 + bob, 3, 5, "#f0c265");
    r(ctx, ox + 13, oy - 42 + bob, 3, 5, "#f0c265");
    r(ctx, ox - 7, oy - 48 + bob, 14, 12, "#809c82");
    r(ctx, ox - 8, oy - 53 + bob, 16, 6, "#5c524f");
    r(ctx, ox - 12, oy - 57 + bob, 5, 6, "#f0c265");
    r(ctx, ox + 7, oy - 57 + bob, 5, 6, "#f0c265");
    r(ctx, ox - 4, oy - 44 + bob, 3, 2, "#ff6838");
    r(ctx, ox + 2, oy - 44 + bob, 3, 2, "#ff6838");
    r(ctx, ox + 13, oy - 42 + bob, 3, 36, "#593b22");
    r(ctx, ox + 8, oy - 48 + bob, 14, 11, "#9aa5b8");
    r(ctx, ox + 9, oy - 46 + bob, 12, 2, "#ffffff");
  } else if (type === "xurong") {
    r(ctx, ox - 10 + leg, oy - 14, 8, 14, "#3b231d");
    r(ctx, ox + 2 - leg, oy - 14, 8, 14, "#2b1914");
    r(ctx, ox - 12, oy - 36 + bob, 24, 22, "#592219");
    r(ctx, ox - 10, oy - 34 + bob, 20, 15, "#b83b1e");
    r(ctx, ox - 5, oy - 30 + bob, 10, 7, frame ? "#fff06e" : "#ff8d33");
    r(ctx, ox - 17, oy - 37 + bob, 7, 10, "#e3b354");
    r(ctx, ox + 10, oy - 37 + bob, 7, 10, "#e3b354");
    r(ctx, ox - 7, oy - 47 + bob, 14, 11, "#8f6556");
    r(ctx, ox - 8, oy - 54 + bob, 16, 7, "#3b2824");
    r(ctx, ox - 3, oy - 59 + bob, 6, 6, "#ff7828");
    r(ctx, ox - 4, oy - 43 + bob, 3, 2, "#fff06e");
    r(ctx, ox + 2, oy - 43 + bob, 3, 2, "#fff06e");
    // Blazing fire glaive
    r(ctx, ox + 13, oy - 48 + bob, 3, 42, "#4a2c1c");
    r(ctx, ox + 10, oy - 56 + bob, 9, 14, "#f2561d");
    r(ctx, ox + 12, oy - 54 + bob, 5, 10, "#ffe26b");
  } else if (type === "yanliang") {
    r(ctx, ox - 11 + leg, oy - 15, 8, 15, "#263345");
    r(ctx, ox + 3 - leg, oy - 15, 8, 15, "#1b2433");
    r(ctx, ox - 13, oy - 37 + bob, 26, 22, "#2f4159");
    r(ctx, ox - 11, oy - 35 + bob, 22, 14, "#4b6991");
    r(ctx, ox - 11, oy - 24 + bob, 22, 4, "#f0c265");
    r(ctx, ox - 18, oy - 39 + bob, 8, 11, "#f0c265");
    r(ctx, ox + 10, oy - 39 + bob, 8, 11, "#f0c265");
    r(ctx, ox - 7, oy - 49 + bob, 14, 12, "#879cb0");
    r(ctx, ox - 8, oy - 54 + bob, 16, 6, "#394d69");
    r(ctx, ox - 2, oy - 60 + bob, 4, 8, "#48b6f7");
    r(ctx, ox - 4, oy - 44 + bob, 3, 2, "#9ee3ff");
    r(ctx, ox + 2, oy - 44 + bob, 3, 2, "#9ee3ff");
    // Great silver blade
    drawWarBlade(ctx, ox + 14, oy - 24 + bob, frame ? -1.1 : -1.3, 26, 5, "#ffffff", "#7592b5", "#e3f7ff", "#f0c265");
  } else if (type === "zhangjiao") {
    r(ctx, ox - 11, oy - 36 + bob, 22, 34, "#302516");
    r(ctx, ox - 9, oy - 34 + bob, 18, 29, "#e0b02f");
    r(ctx, ox - 3, oy - 34 + bob, 6, 31, "#241b11");
    r(ctx, ox - 16, oy - 33 + bob, 7, 19, "#b8891f");
    r(ctx, ox + 9, oy - 33 + bob, 7, 19, "#b8891f");
    r(ctx, ox - 7, oy - 20 + bob, 3, 6, "#7ef7de");
    r(ctx, ox + 4, oy - 20 + bob, 3, 6, "#7ef7de");
    r(ctx, ox - 7, oy - 47 + bob, 14, 12, "#9cb897");
    r(ctx, ox - 5, oy - 39 + bob, 10, 8, "#ebe4d5");
    r(ctx, ox - 9, oy - 53 + bob, 18, 7, "#f0c265");
    r(ctx, ox - 6, oy - 60 + bob, 12, 8, "#d4a428");
    r(ctx, ox - 3, oy - 58 + bob, 6, 5, "#7ef7de");
    r(ctx, ox - 4, oy - 44 + bob, 3, 2, "#fff06e");
    r(ctx, ox + 2, oy - 44 + bob, 3, 2, "#fff06e");
    r(ctx, ox + 14, oy - 54 + bob, 3, 49, "#694222");
    r(ctx, ox + 10, oy - 60 + bob, 11, 9, frame ? "#ffffff" : "#7ef7de");
    r(ctx, ox + 13, oy - 58 + bob, 5, 5, "#fff06e");
  } else if (type === "zhouyu") {
    // Crimson-gold Fleet Admiral
    r(ctx, ox - 15, oy - 36 + bob, 30, 30, "#6e0f1c");
    r(ctx, ox - 12, oy - 34 + bob, 24, 24, "#bd222f");
    r(ctx, ox - 9, oy - 36 + bob, 18, 22, "#ebe0d0");
    r(ctx, ox - 7, oy - 34 + bob, 14, 18, "#2c2433");
    r(ctx, ox - 9, oy - 23 + bob, 18, 4, "#f0c265");
    r(ctx, ox - 15, oy - 37 + bob, 7, 9, "#f0c265");
    r(ctx, ox + 8, oy - 37 + bob, 7, 9, "#f0c265");
    r(ctx, ox - 7, oy - 48 + bob, 14, 11, "#dba88c");
    r(ctx, ox - 8, oy - 53 + bob, 16, 6, "#f0c265");
    r(ctx, ox - 4, oy - 59 + bob, 8, 7, "#d9342b");
    r(ctx, ox - 4, oy - 44 + bob, 3, 2, "#ff9238");
    r(ctx, ox + 2, oy - 44 + bob, 3, 2, "#ff9238");
    // Flame sword
    drawWarBlade(ctx, ox + 13, oy - 24 + bob, frame ? -0.9 : -1.1, 24, 4, "#fff06e", "#f2561d", "#ffd95c", "#f0c265");
  } else if (type === "lubu") {
    // Demon War God Lu Bu!
    r(ctx, ox - 20, oy - 40 + bob, 40, 32, "#590915");
    r(ctx, ox - 16, oy - 38 + bob, 32, 26, "#ab1b2a");
    r(ctx, ox - 10 + leg, oy - 15, 7, 15, "#261f2c");
    r(ctx, ox + 3 - leg, oy - 15, 7, 15, "#1d1721");
    r(ctx, ox - 12, oy - 39 + bob, 24, 25, "#261f2e");
    r(ctx, ox - 10, oy - 37 + bob, 20, 17, "#472c45");
    r(ctx, ox - 10, oy - 26 + bob, 20, 4, "#f0c265");
    r(ctx, ox - 4, oy - 33 + bob, 8, 7, "#ff3b4a");
    r(ctx, ox - 17, oy - 40 + bob, 8, 10, "#f0c265");
    r(ctx, ox + 9, oy - 40 + bob, 8, 10, "#f0c265");
    r(ctx, ox - 7, oy - 50 + bob, 14, 11, "#b89090");
    r(ctx, ox - 8, oy - 55 + bob, 16, 6, "#f0c265");
    r(ctx, ox - 4, oy - 46 + bob, 3, 2, "#ff3b4a");
    r(ctx, ox + 2, oy - 46 + bob, 3, 2, "#ff3b4a");
    // Towering twin pheasant-tail plumes (雉鸡翎)
    r(ctx, ox - 11, oy - 62 + bob, 3, 12, "#ff3b2e");
    r(ctx, ox - 19 - frame, oy - 65 + bob, 9, 4, "#ff8d33");
    r(ctx, ox + 8, oy - 62 + bob, 3, 12, "#ff3b2e");
    r(ctx, ox + 10 + frame, oy - 65 + bob, 9, 4, "#ff8d33");
    // Fangtian Huaji Halberd
    r(ctx, ox + 16, oy - 58 + bob, 3, 53, "#2b2024");
    r(ctx, ox + 16, oy - 65 + bob, 3, 10, "#fff0a8");
    r(ctx, ox + 10, oy - 58 + bob, 6, 8, "#ff4f64");
    r(ctx, ox + 19, oy - 58 + bob, 6, 8, "#ff4f64");
  }

  return addOutlineAndBake(c, "#ffffff");
}

let cachedAtlas = null;
const portraitCache = new Map();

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
    spin: [bakeXiahouDun("spin")],
    slam: [bakeXiahouDun("slam")],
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
    "xurong",
    "yanliang",
    "zhangjiao",
    "zhouyu",
    "lubu",
  ];
  const enemies = {};
  for (const t of types) {
    enemies[t] = [bakeEnemy(t, 0), bakeEnemy(t, 1)];
  }

  cachedAtlas = { hero, enemies };
  return cachedAtlas;
}

/** Export crisp zoomed headshot DataURL for Stage Select & HUD portraits. */
export function getPortraitDataUrl(type) {
  if (portraitCache.has(type)) return portraitCache.get(type);
  const atlas = getSpriteAtlas();
  const src = type === "hero" ? atlas.hero.idle[0].normal : atlas.enemies[type]?.[0]?.normal;
  if (!src) return "";
  const out = makeCanvas(64, 64);
  const ctx = out.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  if (type === "hero") {
    ctx.drawImage(src, 10, 4, 28, 28, 0, 0, 64, 64);
  } else {
    ctx.drawImage(src, 8, 2, src.width - 16, Math.floor(src.height * 0.62), 0, 0, 64, 64);
  }
  const url = out.toDataURL();
  portraitCache.set(type, url);
  return url;
}
