// V4.0 Chapter Arenas (6 Distinct Painted Maps backed by ./assets/arena-stone.webp)
// Includes real terrain props: explosive barrels, Bagua buff shrines, cursed rifts!

export const ARENA_W = 1120;
export const ARENA_H = 820;
export const ARENA_WALL = 54;

const THEMES = {
  yellow_turban: { bg: "#292319", tint: "rgba(138, 108, 32, 0.25)", wall: "#473c26", wallTop: "#6b5a3a", banner: "#c99a24", trim: "#7ef7de", ringCol: "rgba(255, 224, 92, 0.42)", glowA: "rgba(255, 210, 82, 0.34)", glowB: "rgba(72, 230, 188, 0.28)", mote: "#ffe875" },
  hulao: { bg: "#2b201c", tint: "rgba(128, 52, 28, 0.28)", wall: "#47332b", wallTop: "#6b4d40", banner: "#b82d20", trim: "#f0c265", ringCol: "rgba(255, 162, 66, 0.4)", glowA: "rgba(255, 138, 42, 0.36)", glowB: "rgba(255, 86, 32, 0.24)", mote: "#ff9b42" },
  chibi: { bg: "#291815", tint: "rgba(148, 36, 20, 0.32)", wall: "#3b2318", wallTop: "#633b28", banner: "#cc2d22", trim: "#f0c265", ringCol: "rgba(255, 132, 58, 0.4)", glowA: "rgba(255, 110, 38, 0.4)", glowB: "rgba(255, 64, 38, 0.28)", mote: "#ff8c3a" },
  changban: { bg: "#1f2733", tint: "rgba(38, 68, 96, 0.28)", wall: "#333a47", wallTop: "#4f596b", banner: "#2878b8", trim: "#9ee3ff", ringCol: "rgba(158, 227, 255, 0.38)", glowA: "rgba(98, 197, 255, 0.3)", glowB: "rgba(158, 227, 255, 0.22)", mote: "#b8eaff" },
  wuzhang: { bg: "#1b2926", tint: "rgba(34, 86, 72, 0.28)", wall: "#2e403b", wallTop: "#48635c", banner: "#25967a", trim: "#ffdc6b", ringCol: "rgba(126, 247, 222, 0.44)", glowA: "rgba(60, 217, 171, 0.32)", glowB: "rgba(255, 224, 92, 0.24)", mote: "#7ef7de" },
  mausoleum: { bg: "#24141e", tint: "rgba(116, 24, 52, 0.34)", wall: "#3d202e", wallTop: "#63364b", banner: "#b81d34", trim: "#ffdc6b", ringCol: "rgba(255, 92, 118, 0.4)", glowA: "rgba(255, 64, 92, 0.34)", glowB: "rgba(255, 200, 92, 0.25)", mote: "#ff6b82" },
};

export class ArenaRenderer {
  constructor() {
    this.terrainCache = new Map();
    this.stoneImg = new Image();
    this.stoneReady = false;
    this.stoneImg.onload = () => {
      this.stoneReady = true;
      this.terrainCache.clear();
    };
    this.stoneImg.src = "./assets/arena-stone.webp";
    this.decals = [];
    this.motes = Array.from({ length: 46 }, () => ({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
      vx: (Math.random() - 0.5) * 18,
      vy: -16 - Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
    }));
    this.brazierSpots = [
      { x: ARENA_W / 2 - 140, y: ARENA_H / 2 - 100 },
      { x: ARENA_W / 2 + 140, y: ARENA_H / 2 - 100 },
      { x: ARENA_W / 2 - 140, y: ARENA_H / 2 + 100 },
      { x: ARENA_W / 2 + 140, y: ARENA_H / 2 + 100 },
      { x: 180, y: 150 },
      { x: ARENA_W - 180, y: 150 },
      { x: 180, y: ARENA_H - 150 },
      { x: ARENA_W - 180, y: ARENA_H - 150 },
    ];
  }

  getTheme(k) { return THEMES[k] ?? THEMES.yellow_turban; }
  clearDecals() { this.decals.length = 0; }
  addDecal(kind, x, y, r = 34) {
    this.decals.push({ kind, x, y, r, life: 7 });
    if (this.decals.length > 28) this.decals.shift();
  }

  getTerrain(themeKey = "yellow_turban") {
    if (this.terrainCache.has(themeKey)) return this.terrainCache.get(themeKey);
    const th = this.getTheme(themeKey);
    const c = document.createElement("canvas");
    c.width = ARENA_W;
    c.height = ARENA_H;
    const ctx = c.getContext("2d");

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    if (this.stoneReady) {
      const pat = ctx.createPattern(this.stoneImg, "repeat");
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(ARENA_WALL, ARENA_WALL, ARENA_W - ARENA_WALL * 2, ARENA_H - ARENA_WALL * 2);
      }
      ctx.fillStyle = th.tint;
      ctx.fillRect(ARENA_WALL, ARENA_WALL, ARENA_W - ARENA_WALL * 2, ARENA_H - ARENA_WALL * 2);
    } else {
      ctx.fillStyle = "#3c383f";
      ctx.fillRect(ARENA_WALL, ARENA_WALL, ARENA_W - ARENA_WALL * 2, ARENA_H - ARENA_WALL * 2);
    }

    if (themeKey === "chibi") {
      ctx.strokeStyle = "rgba(32,14,10,0.55)";
      ctx.lineWidth = 2;
      for (let y = ARENA_WALL; y < ARENA_H - ARENA_WALL; y += 24) {
        ctx.beginPath(); ctx.moveTo(ARENA_WALL, y); ctx.lineTo(ARENA_W - ARENA_WALL, y); ctx.stroke();
      }
    } else if (themeKey === "mausoleum" || themeKey === "changban") {
      const w = themeKey === "mausoleum" ? 112 : 128;
      ctx.fillStyle = themeKey === "mausoleum" ? "rgba(156, 22, 34, 0.58)" : "rgba(116, 130, 148, 0.35)";
      ctx.fillRect(ARENA_W / 2 - w / 2, ARENA_WALL, w, ARENA_H - ARENA_WALL * 2);
      ctx.strokeStyle = th.trim;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ARENA_W / 2 - w / 2 + 3, ARENA_WALL, w - 6, ARENA_H - ARENA_WALL * 2);
    }

    // Central carved Bagua / arena circle
    ctx.strokeStyle = th.ringCol;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(ARENA_W / 2, ARENA_H / 2, 128, 90, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(ARENA_W / 2, ARENA_H / 2, 76, 54, 0, 0, Math.PI * 2); ctx.stroke();

    // Ramparts & silk banners
    ctx.fillStyle = th.wall;
    ctx.fillRect(0, 0, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, ARENA_H - ARENA_WALL, ARENA_W, ARENA_WALL);
    ctx.fillRect(0, 0, ARENA_WALL, ARENA_H);
    ctx.fillRect(ARENA_W - ARENA_WALL, 0, ARENA_WALL, ARENA_H);

    ctx.fillStyle = th.wallTop;
    ctx.fillRect(ARENA_WALL - 8, ARENA_WALL - 9, ARENA_W - ARENA_WALL * 2 + 16, 9);
    ctx.fillRect(ARENA_WALL - 8, ARENA_H - ARENA_WALL, ARENA_W - ARENA_WALL * 2 + 16, 9);

    for (let bx = 140; bx < ARENA_W - 120; bx += 140) {
      ctx.fillStyle = th.banner;
      ctx.beginPath();
      ctx.moveTo(bx - 10, 12); ctx.lineTo(bx + 10, 12); ctx.lineTo(bx + 10, 42);
      ctx.lineTo(bx, 34); ctx.lineTo(bx - 10, 42); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = th.trim; ctx.lineWidth = 1.5; ctx.stroke();
    }

    for (const s of this.brazierSpots) {
      ctx.fillStyle = "rgba(0,0,0,0.48)";
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3b3033";
      ctx.fillRect(s.x - 10, s.y - 4, 20, 7);
      ctx.strokeStyle = th.trim; ctx.lineWidth = 1; ctx.strokeRect(s.x - 10, s.y - 4, 20, 7);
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
      m.x += m.vx * dt; m.y += m.vy * dt; m.phase += dt * 3;
      if (m.y < ARENA_WALL) { m.y = ARENA_H - ARENA_WALL; m.x = ARENA_WALL + Math.random() * (ARENA_W - ARENA_WALL * 2); }
    }
  }

  drawBackground(ctx, camLeft, camTop, viewW, viewH, themeKey, time) {
    const th = this.getTheme(themeKey);
    const t = this.getTerrain(themeKey);
    const sx = Math.max(0, Math.floor(camLeft));
    const sy = Math.max(0, Math.floor(camTop));
    const sw = Math.min(viewW, ARENA_W - sx);
    const sh = Math.min(viewH, ARENA_H - sy);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, viewW, viewH);
    if (sw > 0 && sh > 0) ctx.drawImage(t, sx, sy, sw, sh, sx - Math.floor(camLeft), sy - Math.floor(camTop), sw, sh);

    for (const d of this.decals) {
      ctx.globalAlpha = Math.min(1, d.life / 2) * 0.45;
      if (d.kind === "scorch") {
        ctx.fillStyle = "#120908";
        ctx.beginPath(); ctx.ellipse(d.x - camLeft, d.y - camTop, d.r, d.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === "frost") {
        ctx.fillStyle = "#9ee3ff";
        ctx.beginPath(); ctx.ellipse(d.x - camLeft, d.y - camTop, d.r, d.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = "#10080a"; ctx.lineWidth = 1.6;
        for (let k = 0; k < 5; k++) {
          const a = k * 1.25;
          ctx.beginPath();
          ctx.moveTo(d.x - camLeft, d.y - camTop);
          ctx.lineTo(d.x - camLeft + Math.cos(a) * d.r, d.y - camTop + Math.sin(a) * d.r * 0.65);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    const flick = 0.92 + Math.sin(time * 9) * 0.08;
    for (const s of this.brazierSpots) {
      const gx = s.x - camLeft; const gy = s.y - camTop;
      if (gx < -100 || gx > viewW + 100 || gy < -100 || gy > viewH + 100) continue;
      const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 76 * flick);
      g.addColorStop(0, th.glowA); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(gx - 80, gy - 80, 160, 160);
    }
  }

  drawAmbientMotes(ctx, camLeft, camTop, viewW, viewH, themeKey) {
    const th = this.getTheme(themeKey);
    ctx.fillStyle = th.mote;
    for (const m of this.motes) {
      const mx = m.x - camLeft; const my = m.y - camTop;
      if (mx < 0 || mx > viewW || my < 0 || my > viewH) continue;
      ctx.globalAlpha = 0.22 + (Math.sin(m.phase) + 1) * 0.28;
      ctx.beginPath(); ctx.arc(mx, my, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
