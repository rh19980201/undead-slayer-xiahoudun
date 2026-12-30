// Cached dark ink-wash Three Kingdoms battlefield arena renderer.

export const ARENA_W = 1120;
export const ARENA_H = 720;
export const ARENA_WALL = 54;

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class ArenaRenderer {
  constructor() {
    this.stageIndex = 0;
    this.terrainCache = new Map();
    this.brazierSpots = [
      { x: ARENA_W / 2 - 142, y: ARENA_H / 2 - 58 },
      { x: ARENA_W / 2 + 142, y: ARENA_H / 2 - 58 },
      { x: ARENA_W / 2 - 156, y: ARENA_H / 2 + 78 },
      { x: ARENA_W / 2 + 156, y: ARENA_H / 2 + 78 },
      { x: 180, y: 150 },
      { x: ARENA_W - 180, y: 150 },
      { x: 180, y: ARENA_H - 130 },
      { x: ARENA_W - 180, y: ARENA_H - 130 },
    ];
    this.spiritSpots = [
      { x: ARENA_W / 2 - 102, y: ARENA_H / 2 - 82 },
      { x: ARENA_W / 2 + 102, y: ARENA_H / 2 - 82 },
      { x: ARENA_W / 2 - 200, y: 92 },
      { x: ARENA_W / 2 + 200, y: 92 },
      { x: 112, y: ARENA_H / 2 },
      { x: ARENA_W - 112, y: ARENA_H / 2 },
    ];
  }

  getTerrain(stageIndex = 0) {
    const idx = stageIndex % 3;
    if (this.terrainCache.has(idx)) return this.terrainCache.get(idx);

    const c = document.createElement("canvas");
    c.width = ARENA_W;
    c.height = ARENA_H;
    const ctx = c.getContext("2d");
    const rand = seededRng(1001 + idx * 773);

    // Stage palettes: 长坂鬼蜮 (slate/jade), 虎牢焦土 (char/ember), 赤壁冥渊 (obsidian/crimson)
    const themes = [
      {
        bg: "#16141b",
        tileA: "#211f28",
        tileB: "#1c1a22",
        crack: "#110f15",
        accent: "#32423d",
        wall: "#2f2930",
        wallTop: "#423a42",
        banner: "#962422",
        trim: "#c69c53",
      },
      {
        bg: "#1a1312",
        tileA: "#261d1a",
        tileB: "#201815",
        crack: "#120c0a",
        accent: "#47251b",
        wall: "#332622",
        wallTop: "#4a3731",
        banner: "#b8441e",
        trim: "#d8a856",
      },
      {
        bg: "#141016",
        tileA: "#211821",
        tileB: "#1b131b",
        crack: "#0e090f",
        accent: "#451923",
        wall: "#2e2029",
        wallTop: "#422d3a",
        banner: "#ad1e33",
        trim: "#e09b24",
      },
    ];
    const th = themes[idx];

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Flagstone grid
    const tile = 32;
    for (let y = ARENA_WALL; y < ARENA_H - ARENA_WALL; y += tile) {
      for (let x = ARENA_WALL; x < ARENA_W - ARENA_WALL; x += tile) {
        const checker = ((x / tile + y / tile) & 1) === 0;
        ctx.fillStyle = checker ? th.tileA : th.tileB;
        ctx.fillRect(x, y, tile - 1, tile - 1);

        // Subtle stone grain pixels
        const grain = 2 + Math.floor(rand() * 4);
        for (let g = 0; g < grain; g++) {
          ctx.fillStyle = rand() > 0.5 ? "rgba(255,245,220,0.045)" : "rgba(0,0,0,0.12)";
          ctx.fillRect(
            x + 2 + Math.floor(rand() * (tile - 6)),
            y + 2 + Math.floor(rand() * (tile - 6)),
            2 + Math.floor(rand() * 3),
            1 + Math.floor(rand() * 2)
          );
        }

        // Occasional cracked tile
        if (rand() < 0.16) {
          ctx.fillStyle = th.crack;
          const cx = x + 6 + Math.floor(rand() * 14);
          const cy = y + 6 + Math.floor(rand() * 14);
          ctx.fillRect(cx, cy, 8, 1);
          ctx.fillRect(cx + 3, cy + 1, 1, 6);
          ctx.fillRect(cx + 4, cy + 6, 5, 1);
        }
      }
    }

    // Central carved bronze-ink compass ring (battlefield landmark!)
    const midX = ARENA_W / 2;
    const midY = ARENA_H / 2;
    ctx.strokeStyle = "rgba(198,156,83,0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(midX, midY, 130, 86, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(198,156,83,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(midX, midY, 80, 52, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle battle scars / dried stains / mossy patches
    for (let i = 0; i < 48; i++) {
      const px = ARENA_WALL + 20 + rand() * (ARENA_W - ARENA_WALL * 2 - 40);
      const py = ARENA_WALL + 20 + rand() * (ARENA_H - ARENA_WALL * 2 - 40);
      ctx.fillStyle = rand() < 0.5 ? th.accent : "rgba(105,22,26,0.22)";
      const rw = 8 + rand() * 18;
      const rh = 4 + rand() * 10;
      ctx.globalAlpha = 0.25 + rand() * 0.2;
      ctx.fillRect(Math.floor(px), Math.floor(py), Math.floor(rw), Math.floor(rh));
    }
    ctx.globalAlpha = 1;

    // Border stone walls
    ctx.fillStyle = th.wall;
    ctx.fillRect(0, 0, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, ARENA_H - ARENA_WALL, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, 0, ARENA_WALL, ARENA_H);
    ctx.fillRect(ARENA_W - ARENA_WALL, 0, ARENA_WALL, ARENA_H);

    // Inner stone bevel top trim
    ctx.fillStyle = th.wallTop;
    ctx.fillRect(ARENA_WALL - 8, ARENA_WALL - 10, ARENA_W - ARENA_WALL * 2 + 16, 10);
    ctx.fillRect(ARENA_WALL - 8, ARENA_H - ARENA_WALL, ARENA_W - ARENA_WALL * 2 + 16, 8);
    ctx.fillRect(ARENA_WALL - 8, ARENA_WALL - 10, 8, ARENA_H - ARENA_WALL * 2 + 18);
    ctx.fillRect(ARENA_W - ARENA_WALL, ARENA_WALL - 10, 8, ARENA_H - ARENA_WALL * 2 + 18);

    // Tattered Wei banners along the north wall
    for (let bx = 140; bx < ARENA_W - 120; bx += 168) {
      ctx.fillStyle = "#544029";
      ctx.fillRect(bx - 12, 12, 24, 3);
      ctx.fillStyle = th.banner;
      ctx.fillRect(bx - 9, 15, 18, 28);
      ctx.fillStyle = th.trim;
      ctx.fillRect(bx - 9, 15, 2, 28);
      ctx.fillRect(bx + 7, 15, 2, 28);
      ctx.fillRect(bx - 4, 21, 8, 2);
      ctx.fillRect(bx - 2, 21, 4, 14);
      // Tattered bottom notch
      ctx.fillStyle = th.wall;
      ctx.fillRect(bx - 3, 39, 6, 6);
    }

    // Iron brazier bases
    for (const s of this.brazierSpots) {
      ctx.fillStyle = "#110d0f";
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 3, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3c3336";
      ctx.fillRect(s.x - 9, s.y - 3, 18, 5);
      ctx.fillStyle = "#6e5538";
      ctx.fillRect(s.x - 10, s.y - 5, 20, 2);
    }

    this.terrainCache.set(idx, c);
    return c;
  }

  /** Draw arena terrain + warm/jade brazier ground glows. */
  drawBackground(ctx, camLeft, camTop, viewW, viewH, stageIndex, time) {
    const terrain = this.getTerrain(stageIndex);
    const sx = Math.max(0, Math.floor(camLeft));
    const sy = Math.max(0, Math.floor(camTop));
    const sw = Math.min(viewW, ARENA_W - sx);
    const sh = Math.min(viewH, ARENA_H - sy);
    ctx.fillStyle = "#0e0b10";
    ctx.fillRect(0, 0, viewW, viewH);
    if (sw > 0 && sh > 0) {
      ctx.drawImage(terrain, sx, sy, sw, sh, sx - Math.floor(camLeft), sy - Math.floor(camTop), sw, sh);
    }

    // Soft pulsing ground light pools around braziers & spirit flames
    const flicker = 0.92 + Math.sin(time * 9) * 0.08;
    for (const s of this.brazierSpots) {
      const gx = s.x - camLeft;
      const gy = s.y - camTop;
      if (gx < -90 || gx > viewW + 90 || gy < -90 || gy > viewH + 90) continue;
      const grad = ctx.createRadialGradient(gx, gy, 6, gx, gy, 68 * flicker);
      grad.addColorStop(0, "rgba(255,148,54,0.22)");
      grad.addColorStop(0.5, "rgba(200,72,26,0.09)");
      grad.addColorStop(1, "rgba(200,72,26,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 72, gy - 72, 144, 144);
    }

    for (const s of this.spiritSpots) {
      const gx = s.x - camLeft;
      const gy = s.y - camTop;
      if (gx < -80 || gx > viewW + 80 || gy < -80 || gy > viewH + 80) continue;
      const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 48 * flicker);
      grad.addColorStop(0, "rgba(68,212,166,0.2)");
      grad.addColorStop(1, "rgba(68,212,166,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 52, gy - 52, 104, 104);
    }
  }

  /** Draw subtle ink-wash edge vignette. */
  drawVignette(ctx, viewW, viewH, lowHpRatio = 0) {
    const grad = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      viewH * 0.34,
      viewW / 2,
      viewH / 2,
      viewW * 0.65
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(
      1,
      lowHpRatio > 0
        ? `rgba(140,18,22,${(0.35 + lowHpRatio * 0.35).toFixed(2)})`
        : "rgba(10,7,12,0.48)"
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
