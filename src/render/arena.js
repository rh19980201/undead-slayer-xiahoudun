// 6 rich, well-lit painted Three Kingdoms battlefields (840x840) + persistent battle decals + ambient particles.

export const ARENA_W = 840;
export const ARENA_H = 840;
export const ARENA_WALL = 52;

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const THEMES = {
  crypt: {
    name: "长坂荒冢",
    bg: "#262833",
    tileA: "#3c4152",
    tileB: "#333847",
    grout: "#222530",
    accent: "#4e635f",
    wall: "#47414a",
    wallTop: "#635c69",
    banner: "#b02a27",
    trim: "#e3b354",
    ambientCol: "#99f5df",
    ambientTint: "rgba(92, 130, 148, 0.14)",
    glowA: "rgba(255, 162, 66, 0.28)",
    glowB: "rgba(72, 230, 188, 0.22)",
  },
  siege: {
    name: "汜水焦营",
    bg: "#2e1f1c",
    tileA: "#4a332b",
    tileB: "#3e2922",
    grout: "#241612",
    accent: "#6e3422",
    wall: "#4f342c",
    wallTop: "#6e4b3f",
    banner: "#cc451d",
    trim: "#f0c265",
    ambientCol: "#ff9b42",
    ambientTint: "rgba(220, 86, 32, 0.12)",
    glowA: "rgba(255, 142, 48, 0.34)",
    glowB: "rgba(255, 92, 32, 0.24)",
  },
  fortress: {
    name: "虎牢关隘",
    bg: "#2b292e",
    tileA: "#4c4842",
    tileB: "#423e39",
    grout: "#262320",
    accent: "#5e5344",
    wall: "#524840",
    wallTop: "#75675b",
    banner: "#a8242c",
    trim: "#f0c265",
    ambientCol: "#ffd98c",
    ambientTint: "rgba(186, 152, 92, 0.08)",
    glowA: "rgba(255, 182, 82, 0.28)",
    glowB: "rgba(255, 224, 140, 0.16)",
  },
  thunder: {
    name: "巨鹿雷坛",
    bg: "#262a2e",
    tileA: "#3c454a",
    tileB: "#323a3f",
    grout: "#1e2428",
    accent: "#4d6b66",
    wall: "#47412e",
    wallTop: "#6b6142",
    banner: "#c9a024",
    trim: "#7ef7de",
    ambientCol: "#fff06e",
    ambientTint: "rgba(72, 182, 247, 0.1)",
    glowA: "rgba(255, 224, 92, 0.24)",
    glowB: "rgba(92, 240, 210, 0.24)",
  },
  fleet: {
    name: "赤壁焚舟",
    bg: "#2e1a1a",
    tileA: "#543827",
    tileB: "#472e1f",
    grout: "#26160e",
    accent: "#7a2c1e",
    wall: "#3f271b",
    wallTop: "#69412d",
    banner: "#d9342b",
    trim: "#f0c265",
    ambientCol: "#ff9b42",
    ambientTint: "rgba(235, 76, 38, 0.14)",
    glowA: "rgba(255, 132, 42, 0.34)",
    glowB: "rgba(255, 64, 42, 0.22)",
  },
  throne: {
    name: "下邳魔殿",
    bg: "#291a24",
    tileA: "#472d3a",
    tileB: "#3b2430",
    grout: "#21121a",
    accent: "#6e2130",
    wall: "#422733",
    wallTop: "#6b3e50",
    banner: "#c9202e",
    trim: "#ffd95c",
    ambientCol: "#ff667a",
    ambientTint: "rgba(200, 32, 64, 0.12)",
    glowA: "rgba(255, 120, 68, 0.28)",
    glowB: "rgba(255, 72, 96, 0.22)",
  },
};

export class ArenaRenderer {
  constructor() {
    this.terrainCache = new Map();
    this.decals = [];
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * ARENA_H,
        vy: -14 - Math.random() * 20,
        vx: (Math.random() - 0.5) * 16,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Braziers & spirit flames framed around the central combat ring
    this.brazierSpots = [
      { x: ARENA_W / 2 - 110, y: ARENA_H / 2 - 120 },
      { x: ARENA_W / 2 + 110, y: ARENA_H / 2 - 120 },
      { x: ARENA_W / 2 - 115, y: ARENA_H / 2 + 125 },
      { x: ARENA_W / 2 + 115, y: ARENA_H / 2 + 125 },
      { x: 140, y: 140 },
      { x: ARENA_W - 140, y: 140 },
      { x: 140, y: ARENA_H - 140 },
      { x: ARENA_W - 140, y: ARENA_H - 140 },
    ];
    this.spiritSpots = [
      { x: ARENA_W / 2 - 78, y: ARENA_H / 2 - 150 },
      { x: ARENA_W / 2 + 78, y: ARENA_H / 2 - 150 },
    ];
  }

  getTheme(key) {
    return THEMES[key] ?? THEMES.crypt;
  }

  clearDecals() {
    this.decals.length = 0;
  }

  addDecal(kind, x, y, radius = 34) {
    this.decals.push({ kind, x, y, r: radius, life: 6.5, maxLife: 6.5 });
    if (this.decals.length > 26) this.decals.shift();
  }

  getTerrain(themeKey = "crypt") {
    if (this.terrainCache.has(themeKey)) return this.terrainCache.get(themeKey);

    const th = this.getTheme(themeKey);
    const c = document.createElement("canvas");
    c.width = ARENA_W;
    c.height = ARENA_H;
    const ctx = c.getContext("2d");
    const rand = seededRng(themeKey.charCodeAt(0) * 997 + themeKey.charCodeAt(1) * 313);

    // Outer surround
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Floor pattern
    if (themeKey === "fleet") {
      // Wooden warship deck planks
      const ph = 18;
      for (let y = ARENA_WALL; y < ARENA_H - ARENA_WALL; y += ph) {
        const alt = ((y / ph) & 1) === 0;
        ctx.fillStyle = alt ? th.tileA : th.tileB;
        ctx.fillRect(ARENA_WALL, y, ARENA_W - ARENA_WALL * 2, ph - 2);
        ctx.fillStyle = th.grout;
        ctx.fillRect(ARENA_WALL, y + ph - 2, ARENA_W - ARENA_WALL * 2, 2);
        for (let x = ARENA_WALL + ((y * 7) % 64); x < ARENA_W - ARENA_WALL; x += 64) {
          ctx.fillStyle = th.grout;
          ctx.fillRect(x, y, 2, ph);
          ctx.fillStyle = "#e3b354";
          ctx.fillRect(x + 4, y + 3, 2, 2);
          ctx.fillRect(x + 4, y + ph - 6, 2, 2);
        }
      }
    } else {
      // Flagstone grid
      const tile = 32;
      for (let y = ARENA_WALL; y < ARENA_H - ARENA_WALL; y += tile) {
        for (let x = ARENA_WALL; x < ARENA_W - ARENA_WALL; x += tile) {
          const checker = ((x / tile + y / tile) & 1) === 0;
          ctx.fillStyle = checker ? th.tileA : th.tileB;
          ctx.fillRect(x, y, tile - 1, tile - 1);
          // Bevel top highlight for crisp depth
          ctx.fillStyle = "rgba(255, 245, 224, 0.08)";
          ctx.fillRect(x, y, tile - 1, 2);
          // Stone grain
          for (let g = 0; g < 3; g++) {
            ctx.fillStyle = rand() > 0.5 ? "rgba(255,248,230,0.06)" : "rgba(0,0,0,0.12)";
            ctx.fillRect(
              x + 2 + Math.floor(rand() * (tile - 8)),
              y + 4 + Math.floor(rand() * (tile - 8)),
              3 + Math.floor(rand() * 4),
              2
            );
          }
          // Occasional crack
          if (rand() < 0.14) {
            ctx.fillStyle = th.grout;
            const cx = x + 6 + Math.floor(rand() * 14);
            const cy = y + 6 + Math.floor(rand() * 14);
            ctx.fillRect(cx, cy, 8, 1);
            ctx.fillRect(cx + 3, cy + 1, 1, 6);
          }
        }
      }
    }

    // Throne imperial crimson carpet landmark
    if (themeKey === "throne") {
      ctx.fillStyle = "#8a1c2a";
      ctx.fillRect(ARENA_W / 2 - 42, ARENA_WALL, 84, ARENA_H - ARENA_WALL * 2);
      ctx.fillStyle = "#e3b354";
      ctx.fillRect(ARENA_W / 2 - 42, ARENA_WALL, 4, ARENA_H - ARENA_WALL * 2);
      ctx.fillRect(ARENA_W / 2 + 38, ARENA_WALL, 4, ARENA_H - ARENA_WALL * 2);
    }

    // Central carved landmark ring (Bagua for thunder, brass compass for others)
    const midX = ARENA_W / 2;
    const midY = ARENA_H / 2;
    ctx.strokeStyle = themeKey === "thunder" ? "rgba(126, 247, 222, 0.34)" : "rgba(240, 194, 101, 0.32)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(midX, midY, 106, 76, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = themeKey === "thunder" ? "rgba(255, 240, 110, 0.25)" : "rgba(240, 194, 101, 0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(midX, midY, 64, 46, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Decorative Bagua / cardinal lines
    ctx.strokeStyle = "rgba(240, 194, 101, 0.16)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(midX - Math.cos(a) * 98, midY - Math.sin(a) * 68);
      ctx.lineTo(midX + Math.cos(a) * 98, midY + Math.sin(a) * 68);
      ctx.stroke();
    }

    // Environmental accents (moss, scorches, embers)
    for (let i = 0; i < 36; i++) {
      const px = ARENA_WALL + 20 + rand() * (ARENA_W - ARENA_WALL * 2 - 40);
      const py = ARENA_WALL + 20 + rand() * (ARENA_H - ARENA_WALL * 2 - 40);
      ctx.fillStyle = rand() < 0.55 ? th.accent : "rgba(120,24,28,0.28)";
      ctx.globalAlpha = 0.28;
      ctx.fillRect(Math.floor(px), Math.floor(py), 10 + Math.floor(rand() * 14), 5 + Math.floor(rand() * 8));
    }
    ctx.globalAlpha = 1;

    // Border walls (crisp beveled stone ramparts)
    ctx.fillStyle = th.wall;
    ctx.fillRect(0, 0, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, ARENA_H - ARENA_WALL, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, 0, ARENA_WALL, ARENA_H);
    ctx.fillRect(ARENA_W - ARENA_WALL, 0, ARENA_WALL, ARENA_H);

    ctx.fillStyle = th.wallTop;
    ctx.fillRect(ARENA_WALL - 8, ARENA_WALL - 10, ARENA_W - ARENA_WALL * 2 + 16, 10);
    ctx.fillRect(ARENA_WALL - 8, ARENA_H - ARENA_WALL, ARENA_W - ARENA_WALL * 2 + 16, 9);
    ctx.fillRect(ARENA_WALL - 8, ARENA_WALL - 10, 8, ARENA_H - ARENA_WALL * 2 + 19);
    ctx.fillRect(ARENA_W - ARENA_WALL, ARENA_WALL - 10, 8, ARENA_H - ARENA_WALL * 2 + 19);

    // Tattered war banners along north wall
    for (let bx = 120; bx < ARENA_W - 100; bx += 120) {
      ctx.fillStyle = "#5c4529";
      ctx.fillRect(bx - 12, 10, 24, 3);
      ctx.fillStyle = th.banner;
      ctx.fillRect(bx - 9, 13, 18, 28);
      ctx.fillStyle = th.trim;
      ctx.fillRect(bx - 9, 13, 2, 28);
      ctx.fillRect(bx + 7, 13, 2, 28);
      ctx.fillRect(bx - 4, 20, 8, 2);
      ctx.fillRect(bx - 1, 20, 2, 12);
      ctx.fillStyle = th.wall;
      ctx.fillRect(bx - 3, 37, 6, 5);
    }

    // Iron brazier bases
    for (const s of this.brazierSpots) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 4, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4d4145";
      ctx.fillRect(s.x - 10, s.y - 3, 20, 6);
      ctx.fillStyle = th.trim;
      ctx.fillRect(s.x - 11, s.y - 5, 22, 2);
    }

    this.terrainCache.set(themeKey, c);
    return c;
  }

  update(dt) {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.phase += dt * 3;
      if (m.y < ARENA_WALL) {
        m.y = ARENA_H - ARENA_WALL;
        m.x = ARENA_WALL + Math.random() * (ARENA_W - ARENA_WALL * 2);
      }
      if (m.x < ARENA_WALL) m.x = ARENA_W - ARENA_WALL;
      if (m.x > ARENA_W - ARENA_WALL) m.x = ARENA_WALL;
    }
  }

  drawBackground(ctx, camLeft, camTop, viewW, viewH, themeKey, time) {
    const th = this.getTheme(themeKey);
    const terrain = this.getTerrain(themeKey);
    const sx = Math.max(0, Math.floor(camLeft));
    const sy = Math.max(0, Math.floor(camTop));
    const sw = Math.min(viewW, ARENA_W - sx);
    const sh = Math.min(viewH, ARENA_H - sy);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, viewW, viewH);
    if (sw > 0 && sh > 0) {
      ctx.drawImage(terrain, sx, sy, sw, sh, sx - Math.floor(camLeft), sy - Math.floor(camTop), sw, sh);
    }

    // Persistent battleground decals (scorch / frost / crack)
    for (const d of this.decals) {
      const gx = d.x - camLeft;
      const gy = d.y - camTop;
      const a = Math.min(1, d.life / 2.0) * 0.45;
      ctx.globalAlpha = a;
      if (d.kind === "scorch") {
        ctx.fillStyle = "#120a09";
        ctx.beginPath();
        ctx.ellipse(gx, gy, d.r, d.r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f2561d";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (d.kind === "frost") {
        ctx.fillStyle = "#9ee3ff";
        ctx.beginPath();
        ctx.ellipse(gx, gy, d.r, d.r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = "#120c0e";
        ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const ang = k * 1.25;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + Math.cos(ang) * d.r, gy + Math.sin(ang) * d.r * 0.65);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Warm pulsing brazier light pools
    const flicker = 0.92 + Math.sin(time * 10) * 0.08;
    for (const s of this.brazierSpots) {
      const gx = s.x - camLeft;
      const gy = s.y - camTop;
      if (gx < -90 || gx > viewW + 90 || gy < -90 || gy > viewH + 90) continue;
      const grad = ctx.createRadialGradient(gx, gy, 5, gx, gy, 72 * flicker);
      grad.addColorStop(0, th.glowA);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 76, gy - 76, 152, 152);
    }

    for (const s of this.spiritSpots) {
      const gx = s.x - camLeft;
      const gy = s.y - camTop;
      if (gx < -80 || gx > viewW + 80 || gy < -80 || gy > viewH + 80) continue;
      const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 54 * flicker);
      grad.addColorStop(0, th.glowB);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 58, gy - 58, 116, 116);
    }
  }

  drawAmbientMotes(ctx, camLeft, camTop, viewW, viewH, themeKey) {
    const th = this.getTheme(themeKey);
    ctx.fillStyle = th.ambientCol;
    for (const m of this.motes) {
      const mx = m.x - camLeft;
      const my = m.y - camTop;
      if (mx < 0 || mx > viewW || my < 0 || my > viewH) continue;
      ctx.globalAlpha = 0.25 + (Math.sin(m.phase) + 1) * 0.28;
      ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawVignette(ctx, viewW, viewH, themeKey, lowHpRatio = 0) {
    const th = this.getTheme(themeKey);
    ctx.fillStyle = th.ambientTint;
    ctx.fillRect(0, 0, viewW, viewH);

    const grad = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.35,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.72
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(
      1,
      lowHpRatio > 0
        ? `rgba(175, 22, 28, ${(0.35 + lowHpRatio * 0.35).toFixed(2)})`
        : "rgba(10, 8, 12, 0.32)"
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
