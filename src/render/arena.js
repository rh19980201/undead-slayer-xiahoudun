// 《铁壁防线 / IRON BULWARK》V5.0 — Pre-baked 2.5D Perspective Sector Arena & Lobby Backdrop
// Static geometry is baked once per sector to an offscreen canvas for effortless 60 FPS on mobile.
import { SECTORS } from "../data/sectors.js";
import { getGlowSprite } from "./unitSprites.js";

export const ARENA_W = 390;
export const ARENA_H = 620;
export const NEAR_WALL_Y = 432;
export const WALL_Y = 498;
export const ROAD_TOP_Y = 92;
export const ROAD_TOP_L = 70;
export const ROAD_TOP_R = 320;
export const ROAD_BOT_L = 26;
export const ROAD_BOT_R = 364;

export function getRoadBoundsAtY(y) {
  const t = Math.max(0, Math.min(1, (y - ROAD_TOP_Y) / (WALL_Y - ROAD_TOP_Y)));
  const left = ROAD_TOP_L + (ROAD_BOT_L - ROAD_TOP_L) * t;
  const right = ROAD_TOP_R + (ROAD_BOT_R - ROAD_TOP_R) * t;
  return { left, right, width: right - left, t };
}

export class ArenaRenderer {
  constructor() {
    this.cache = new Map();
    this.particles = [];
    for (let i = 0; i < 36; i++) {
      this.particles.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * WALL_Y,
        v: 28 + Math.random() * 55,
        s: 1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  getSectorCanvas(sectorId) {
    const key = sectorId;
    if (this.cache.has(key)) return this.cache.get(key);

    const sector = SECTORS[sectorId] ?? SECTORS[0];
    const p = sector.palette;
    const c = document.createElement("canvas");
    c.width = ARENA_W;
    c.height = ARENA_H;
    const ctx = c.getContext("2d");

    // 1. Sky / Horizon linear gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 140);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(0.75, p.skyBot);
    sky.addColorStop(1, "#18212b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, ARENA_W, 145);

    // Horizon sun/core glow sprite (baked once)
    const glow = getGlowSprite(sector.id === 1 || sector.id === 2 || sector.id === 4 ? "cyan" : "amber");
    if (glow) {
      ctx.globalAlpha = 0.55;
      ctx.drawImage(glow, ARENA_W / 2 - 140, 12, 280, 140);
      ctx.globalAlpha = 1;
    }

    // 2. Skyline silhouettes (distinct per sector theme)
    ctx.fillStyle = "#101822";
    const buildings = [
      [0, 32, 38, 70], [34, 48, 28, 54], [58, 22, 34, 80], [92, 52, 26, 50],
      [272, 46, 30, 56], [298, 20, 36, 82], [332, 38, 32, 64], [360, 26, 32, 76],
    ];
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx, by, bw, bh);
      // Warm distant window specks
      ctx.fillStyle = sector.id === 2 || sector.id === 4 ? "rgba(125,211,252,0.35)" : "rgba(255,196,96,0.32)";
      for (let wy = by + 8; wy < by + bh - 10; wy += 12) {
        for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) {
          if (((wx * 7 + wy * 3) % 5) === 0) ctx.fillRect(wx, wy, 3, 4);
        }
      }
      ctx.fillStyle = "#101822";
    }
    // Distant bridge cables / industrial cranes
    ctx.strokeStyle = "rgba(14, 24, 34, 0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(118, 98); ctx.lineTo(148, 34); ctx.lineTo(162, 98);
    ctx.moveTo(228, 98); ctx.lineTo(242, 38); ctx.lineTo(272, 98);
    ctx.stroke();

    // 3. Flanking ruins / dark ground outside road
    ctx.fillStyle = "#17202b";
    ctx.fillRect(0, ROAD_TOP_Y, ARENA_W, WALL_Y - ROAD_TOP_Y);

    // 4. 2.5D Trapezoidal Roadway
    const roadGrad = ctx.createLinearGradient(0, ROAD_TOP_Y, 0, WALL_Y);
    roadGrad.addColorStop(0, "#1f2630");
    roadGrad.addColorStop(0.28, p.road);
    roadGrad.addColorStop(1, "#232a34");
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(ROAD_TOP_L, ROAD_TOP_Y);
    ctx.lineTo(ROAD_TOP_R, ROAD_TOP_Y);
    ctx.lineTo(ROAD_BOT_R, WALL_Y);
    ctx.lineTo(ROAD_BOT_L, WALL_Y);
    ctx.closePath();
    ctx.fill();

    // Crosswalk near top spawn
    ctx.fillStyle = "rgba(226, 232, 240, 0.22)";
    for (let i = 0; i < 6; i++) {
      const lx = ROAD_TOP_L + 22 + i * 36;
      ctx.fillRect(lx, ROAD_TOP_Y + 34, 22, 10);
    }

    // Road center dashed lane stripes & perspective side lanes
    ctx.strokeStyle = p.lane;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(ARENA_W / 2, ROAD_TOP_Y + 12);
    ctx.lineTo(ARENA_W / 2, WALL_Y - 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ROAD_TOP_L + 84, ROAD_TOP_Y);
    ctx.lineTo(ROAD_BOT_L + 112, WALL_Y);
    ctx.moveTo(ROAD_TOP_R - 84, ROAD_TOP_Y);
    ctx.lineTo(ROAD_BOT_R - 112, WALL_Y);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtle directional chevrons pointing toward bastion wall
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 4;
    for (const cy of [205, 310, 392]) {
      ctx.beginPath();
      ctx.moveTo(ARENA_W / 2 - 22, cy - 10);
      ctx.lineTo(ARENA_W / 2, cy + 5);
      ctx.lineTo(ARENA_W / 2 + 22, cy - 10);
      ctx.stroke();
    }

    // Weather cracks in asphalt
    ctx.strokeStyle = "rgba(10, 14, 20, 0.45)";
    ctx.lineWidth = 1.6;
    const cracks = [
      [[155, 220], [174, 236], [168, 256]],
      [[242, 330], [262, 344], [258, 360]],
      [[120, 365], [140, 380], [132, 398]],
    ];
    for (const path of cracks) {
      ctx.beginPath();
      ctx.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
      ctx.stroke();
    }

    // Subtle asphalt speckle grain for richer tactile surface (baked once!)
    for (let i = 0; i < 160; i++) {
      const gx = 32 + ((i * 73) % (ARENA_W - 64));
      const gy = ROAD_TOP_Y + 8 + ((i * 137) % (WALL_Y - ROAD_TOP_Y - 16));
      const rb = getRoadBoundsAtY(gy);
      if (gx > rb.left + 8 && gx < rb.right - 8) {
        ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.16)";
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    // 5. Steel Side Guardrails with Hazard Blocks
    const drawRail = (xTop, xBot, sign) => {
      ctx.fillStyle = "#162432";
      ctx.beginPath();
      ctx.moveTo(xTop, ROAD_TOP_Y);
      ctx.lineTo(xTop + sign * 12, ROAD_TOP_Y);
      ctx.lineTo(xBot + sign * 18, WALL_Y);
      ctx.lineTo(xBot, WALL_Y);
      ctx.closePath();
      ctx.fill();

      // Alternating hazard dashes along guardrail
      const segs = 16;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 0.65) / segs;
        const y0 = ROAD_TOP_Y + (WALL_Y - ROAD_TOP_Y) * t0;
        const y1 = ROAD_TOP_Y + (WALL_Y - ROAD_TOP_Y) * t1;
        const xa0 = xTop + (xBot - xTop) * t0;
        const xa1 = xTop + (xBot - xTop) * t1;
        ctx.fillStyle = i % 2 === 0 ? p.rail : "#111924";
        ctx.beginPath();
        ctx.moveTo(xa0, y0);
        ctx.lineTo(xa0 + sign * (4 + t0 * 4), y0);
        ctx.lineTo(xa1 + sign * (4 + t1 * 4), y1);
        ctx.lineTo(xa1, y1);
        ctx.closePath();
        ctx.fill();
      }
    };
    drawRail(ROAD_TOP_L, ROAD_BOT_L, -1);
    drawRail(ROAD_TOP_R, ROAD_BOT_R, 1);

    // 6. Flanking Environmental Props (ribbed shipping container, highway arrow sign, wrecked sedan)
    // Left ribbed cargo container
    ctx.fillStyle = "#4b3525";
    ctx.fillRect(0, 260, 30, 82);
    ctx.fillStyle = "#362519";
    for (let cy = 268; cy < 338; cy += 10) ctx.fillRect(2, cy, 26, 4);
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 260, 30, 82);

    // Left overhead highway directional sign (clear ↑ ↑ arrows, no II bars!)
    ctx.fillStyle = "#475569";
    ctx.fillRect(22, 198, 4, 24);
    ctx.save();
    ctx.translate(24, 182);
    ctx.rotate(-0.08);
    ctx.fillStyle = "#164e63";
    ctx.fillRect(-18, -13, 36, 26);
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-18, -13, 36, 26);
    ctx.strokeStyle = "#f0f9ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Left upward arrow
    ctx.moveTo(-8, 7); ctx.lineTo(-8, -7);
    ctx.moveTo(-12, -3); ctx.lineTo(-8, -7); ctx.lineTo(-4, -3);
    // Right upward arrow
    ctx.moveTo(8, 7); ctx.lineTo(8, -7);
    ctx.moveTo(4, -3); ctx.lineTo(8, -7); ctx.lineTo(12, -3);
    ctx.stroke();
    ctx.restore();

    // Right wrecked sedan with hood, roof, windshield & burning glow
    ctx.fillStyle = "#7c3219";
    ctx.beginPath();
    ctx.roundRect(354, 228, 32, 62, 7);
    ctx.fill();
    ctx.strokeStyle = "#0a111a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#9a4424";
    ctx.fillRect(359, 246, 22, 24);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(358, 240, 24, 9);
    ctx.fillRect(358, 269, 24, 7);
    // Tail brake lamps
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(357, 286, 7, 3);
    ctx.fillRect(376, 286, 7, 3);

    // Small streetlamp heads along both sides
    for (const ly of [165, 295, 415]) {
      const b = getRoadBoundsAtY(ly);
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(b.left - 14, ly, 6, 4);
      ctx.fillRect(b.right + 8, ly, 6, 4);
    }

    // 7. Near-Wall Warning Zone (`近墙` dashed line)
    ctx.fillStyle = "rgba(54, 226, 196, 0.08)";
    ctx.beginPath();
    const nw = getRoadBoundsAtY(NEAR_WALL_Y);
    ctx.moveTo(nw.left, NEAR_WALL_Y);
    ctx.lineTo(nw.right, NEAR_WALL_Y);
    ctx.lineTo(ROAD_BOT_R, WALL_Y);
    ctx.lineTo(ROAD_BOT_L, WALL_Y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(54, 226, 196, 0.7)";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(nw.left, NEAR_WALL_Y);
    ctx.lineTo(nw.right, NEAR_WALL_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(198, 248, 240, 0.85)";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("近墙", nw.left + 8, NEAR_WALL_Y - 5);

    // 8. Fortified Steel Bastion Wall + Hazard Stripe Lip
    ctx.fillStyle = "#1a2938";
    ctx.fillRect(0, WALL_Y - 4, ARENA_W, 24);
    ctx.save();
    ctx.beginPath();
    ctx.rect(12, WALL_Y + 2, ARENA_W - 24, 12);
    ctx.clip();
    ctx.fillStyle = "#111924";
    ctx.fillRect(12, WALL_Y + 2, ARENA_W - 24, 12);
    ctx.fillStyle = "#f0b63a";
    for (let x = -16; x < ARENA_W + 24; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, WALL_Y + 14);
      ctx.lineTo(x + 11, WALL_Y + 14);
      ctx.lineTo(x + 19, WALL_Y + 2);
      ctx.lineTo(x + 8, WALL_Y + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = "#5a7c96";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(0, WALL_Y - 4, ARENA_W, 24);

    // 9. Firing Platform Deck (where Soldiers & Heroes stand)
    const deck = ctx.createLinearGradient(0, WALL_Y + 20, 0, ARENA_H);
    deck.addColorStop(0, "#1c2d3e");
    deck.addColorStop(1, "#0f1c29");
    ctx.fillStyle = deck;
    ctx.fillRect(0, WALL_Y + 20, ARENA_W, ARENA_H - (WALL_Y + 20));

    // Deck bay dividers
    ctx.strokeStyle = "rgba(86, 132, 166, 0.35)";
    ctx.lineWidth = 1.5;
    for (let x = 65; x < ARENA_W; x += 65) {
      ctx.beginPath();
      ctx.moveTo(x, WALL_Y + 22);
      ctx.lineTo(x, ARENA_H);
      ctx.stroke();
    }
    // Center tactical chevron emblem on deck floor
    ctx.fillStyle = "rgba(54, 226, 196, 0.14)";
    ctx.beginPath();
    ctx.moveTo(ARENA_W / 2 - 36, 540);
    ctx.lineTo(ARENA_W / 2, 558);
    ctx.lineTo(ARENA_W / 2 + 36, 540);
    ctx.lineTo(ARENA_W / 2 + 24, 540);
    ctx.lineTo(ARENA_W / 2, 550);
    ctx.lineTo(ARENA_W / 2 - 24, 540);
    ctx.closePath();
    ctx.fill();

    // Left & Right Turret Mounting Pads
    for (const px of [34, ARENA_W - 34]) {
      ctx.beginPath();
      ctx.arc(px, WALL_Y - 4, 22, 0, Math.PI * 2);
      ctx.fillStyle = "#102030";
      ctx.fill();
      ctx.strokeStyle = "#4b6f8c";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    this.cache.set(key, c);
    return c;
  }

  drawArena(ctx, sectorId, t, dt, wallPct) {
    const bg = this.getSectorCanvas(sectorId);
    ctx.drawImage(bg, 0, 0);

    const sector = SECTORS[sectorId] ?? SECTORS[0];

    // Subtle atmospheric fog glow near horizon
    const glow = getGlowSprite(sector.id === 1 || sector.id === 2 || sector.id === 4 ? "cyan" : "amber");
    if (glow) {
      ctx.globalAlpha = 0.22 + Math.sin(t * 2.2) * 0.05;
      ctx.drawImage(glow, ARENA_W / 2 - 110, 56, 220, 96);
      ctx.globalAlpha = 1;
    }

    // Flickering roadside firelight on right wreck
    if (sector.weather === "ember") {
      const fGlow = getGlowSprite("amber");
      if (fGlow) {
        ctx.globalAlpha = 0.4 + Math.sin(t * 9.3) * 0.14;
        ctx.drawImage(fGlow, 336, 214, 58, 58);
        ctx.globalAlpha = 1;
      }
    }

    // Lightweight weather particles (snow, rain, spores, embers)
    const w = sector.weather;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (dt > 0) {
        pt.y += (w === "rain" ? pt.v * 3.1 : w === "ember" ? -pt.v * 0.55 : pt.v * 0.72) * dt;
        pt.x += (w === "rain" ? -16 : Math.sin(t * 1.6 + pt.phase) * 14) * dt;
        if (pt.y > WALL_Y) { pt.y = ROAD_TOP_Y - 12; pt.x = Math.random() * ARENA_W; }
        if (pt.y < 10) { pt.y = WALL_Y - 10; pt.x = Math.random() * ARENA_W; }
        if (pt.x < 0) pt.x += ARENA_W;
        if (pt.x > ARENA_W) pt.x -= ARENA_W;
      }
      if (w === "rain") {
        ctx.fillStyle = "rgba(186,230,253,0.34)";
        ctx.fillRect(pt.x, pt.y, 1.4, 11);
      } else if (w === "snow") {
        ctx.fillStyle = "rgba(224,242,254,0.48)";
        ctx.fillRect(pt.x, pt.y, pt.s, pt.s);
      } else if (w === "spore") {
        ctx.fillStyle = "rgba(163,230,53,0.4)";
        ctx.fillRect(pt.x, pt.y, pt.s + 0.5, pt.s + 0.5);
      } else {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,196,92,0.55)" : "rgba(249,115,22,0.45)";
        ctx.fillRect(pt.x, pt.y, pt.s, pt.s);
      }
    }

    // Wall damage crack overlay when wall HP < 60%
    if (wallPct < 0.6) {
      ctx.strokeStyle = wallPct < 0.3 ? "rgba(234,67,72,0.8)" : "rgba(255,210,90,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(92, WALL_Y); ctx.lineTo(108, WALL_Y + 11); ctx.lineTo(98, WALL_Y + 20);
      ctx.moveTo(268, WALL_Y); ctx.lineTo(254, WALL_Y + 9); ctx.lineTo(274, WALL_Y + 20);
      ctx.stroke();
    }
  }

  drawLobbyScene(canvas, t, sectorId) {
    if (!canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext("2d");
    const bg = this.getSectorCanvas(sectorId);
    // Stretch cover cleanly with darker tactical overlay so foreground UI pops
    ctx.drawImage(bg, 0, 0, ARENA_W, ARENA_H, 0, 0, w, h);

    // Animated searchlight beams sweeping from the bastion wall
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = getGlowSprite(sectorId === 1 || sectorId === 2 || sectorId === 4 ? "cyan" : "amber");
    if (glow) {
      ctx.globalAlpha = 0.25 + Math.sin(t * 1.4) * 0.08;
      ctx.drawImage(glow, w * 0.5 - w * 0.45, h * 0.14, w * 0.9, h * 0.42);
    }
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#36e2c4";
    const sweep1 = Math.sin(t * 0.55) * w * 0.28;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.85);
    ctx.lineTo(w * 0.35 + sweep1, 0);
    ctx.lineTo(w * 0.55 + sweep1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle dark gradient scrim for crisp readability of lobby buttons
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, "rgba(7, 15, 24, 0.72)");
    scrim.addColorStop(0.36, "rgba(7, 15, 24, 0.26)");
    scrim.addColorStop(0.72, "rgba(7, 15, 24, 0.62)");
    scrim.addColorStop(1, "rgba(5, 11, 18, 0.94)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  }
}
