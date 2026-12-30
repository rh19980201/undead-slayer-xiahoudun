// Compact landscape PixelFX Lab embedded inside the 百技图鉴 modal — 70 verified pure effects!
import { FxManager } from "../vfx/fxManager.js";
import { FX_CATALOG, FX_CATEGORIES, FX_IDS, PALETTES } from "../vfx/catalog.js";
import { getChibiSprite, preloadChibiSprites } from "../render/sprites.js";

const LAB_W = 280;
const LAB_H = 160;

const PALETTE_LIST = [
  { key: "CRIMSON_BLADE", label: "赤血", colors: PALETTES.CRIMSON_BLADE, dot: "#f24829" },
  { key: "ABYSS_GOLD", label: "鎏金", colors: PALETTES.ABYSS_GOLD, dot: "#ffd95c" },
  { key: "FROST_STEEL", label: "寒冰", colors: PALETTES.FROST_STEEL, dot: "#48b6f7" },
  { key: "THUNDER_GOLD", label: "雷霆", colors: PALETTES.THUNDER_GOLD, dot: "#fff06e" },
  { key: "SOUL_JADE", label: "青玉", colors: PALETTES.SOUL_JADE, dot: "#2be0bd" },
  { key: "DEMON_VOID", label: "魔神", colors: PALETTES.DEMON_VOID, dot: "#ff667a" },
];

export class VfxLab {
  constructor() {
    this.el = null;
    this.fx = null;
    this.rafId = null;
    this.lastTime = 0;
    this.selectedId = "fire/fire-tornado";
    this.selectedCat = "全部";
    this.selectedPal = "CRIMSON_BLADE";
    this.comboIdx = 0;
    this.heroId = "xiahoudun";
    preloadChibiSprites();
  }

  setHero(heroId) {
    this.heroId = heroId || "xiahoudun";
  }

  mount(container, heroId = "xiahoudun") {
    this.unmount();
    this.heroId = heroId;
    this.el = document.createElement("div");
    this.el.className = "lab-landscape";
    this.el.innerHTML = `
      <div class="lab-stage-col">
        <canvas class="lab-canvas" id="lab-canvas" width="${LAB_W}" height="${LAB_H}"></canvas>
        <div class="lab-bar">
          <button class="plaque-btn sm primary" id="lab-combo">组合技</button>
          <button class="plaque-btn sm" id="lab-replay">重播</button>
          <span class="lab-meta" id="lab-meta"></span>
        </div>
        <div class="lab-bar" id="lab-pals"></div>
      </div>
      <div class="lab-side-col">
        <div class="lab-cats" id="lab-cats"></div>
        <div class="lab-list" id="lab-list"></div>
      </div>
    `;
    container.appendChild(this.el);

    this.canvas = this.el.querySelector("#lab-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.fx = new FxManager(LAB_W, LAB_H);

    this.canvas.addEventListener("pointerdown", (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      this.trigger(
        ((ev.clientX - rect.left) / rect.width) * LAB_W,
        ((ev.clientY - rect.top) / rect.height) * LAB_H
      );
    });
    this.el.querySelector("#lab-replay").addEventListener("click", () => this.trigger(LAB_W / 2, LAB_H * 0.72));
    this.el.querySelector("#lab-combo").addEventListener("click", () => this.playCombo());

    this.renderPalettes();
    this.renderCats();
    this.renderList();
    this.trigger(LAB_W / 2, LAB_H * 0.72);

    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.tick(dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  unmount() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  renderPalettes() {
    const wrap = this.el.querySelector("#lab-pals");
    wrap.innerHTML = "";
    for (const p of PALETTE_LIST) {
      const b = document.createElement("button");
      b.className = `tab-blade sm ${this.selectedPal === p.key ? "active" : ""}`;
      b.innerHTML = `<span class="pal-dot" style="background:${p.dot}"></span>${p.label}`;
      b.addEventListener("click", () => {
        this.selectedPal = p.key;
        this.renderPalettes();
        this.trigger(LAB_W / 2, LAB_H * 0.72);
      });
      wrap.appendChild(b);
    }
  }

  renderCats() {
    const wrap = this.el.querySelector("#lab-cats");
    const cats = ["全部", ...FX_CATEGORIES];
    wrap.innerHTML = "";
    for (const c of cats) {
      const b = document.createElement("button");
      b.className = `tab-blade sm ${this.selectedCat === c ? "active" : ""}`;
      b.textContent = c;
      b.addEventListener("click", () => {
        this.selectedCat = c;
        this.renderCats();
        this.renderList();
      });
      wrap.appendChild(b);
    }
  }

  renderList() {
    const wrap = this.el.querySelector("#lab-list");
    wrap.innerHTML = "";
    for (const id of FX_IDS) {
      const item = FX_CATALOG[id];
      if (this.selectedCat !== "全部" && item.category !== this.selectedCat) continue;
      const b = document.createElement("button");
      b.className = `lab-item ${this.selectedId === id ? "active" : ""}`;
      b.innerHTML = `<span>${item.label}</span><small>${id.split("/")[1]}</small>`;
      b.addEventListener("click", () => {
        this.selectedId = id;
        this.renderList();
        this.trigger(LAB_W / 2, LAB_H * 0.72);
      });
      wrap.appendChild(b);
    }
  }

  trigger(x, y) {
    this.fx.clearActive();
    const pal = PALETTE_LIST.find((p) => p.key === this.selectedPal)?.colors;
    this.fx.spawn(this.selectedId, { x: Math.round(x), y: Math.round(y), palette: pal });
    this.el.querySelector("#lab-meta").textContent = FX_CATALOG[this.selectedId]?.label ?? this.selectedId;
  }

  playCombo() {
    this.fx.clearActive();
    const cx = LAB_W / 2;
    const cy = LAB_H * 0.72;
    const mode = this.comboIdx++ % 3;
    if (mode === 0) {
      this.fx.spawn("fire/fire-ring", { x: cx, y: cy, palette: PALETTES.CRIMSON_BLADE });
      this.fx.spawn("melee/spin-slash", { x: cx, y: cy, palette: PALETTES.ABYSS_GOLD });
      this.fx.spawn("fire/fire-tornado", { x: cx + 28, y: cy, palette: PALETTES.CRIMSON_BLADE, maxLife: 2.2 });
      this.el.querySelector("#lab-meta").textContent = "焚天火龙卷";
    } else if (mode === 1) {
      this.fx.spawn("ice/frost-nova", { x: cx, y: cy, palette: PALETTES.FROST_STEEL });
      this.fx.spawn("lightning/thunderclap", { x: cx, y: cy, palette: PALETTES.THUNDER_GOLD });
      this.fx.spawn("lightning/lightning-strike", { x: cx - 32, y: cy, palette: PALETTES.THUNDER_GOLD });
      this.el.querySelector("#lab-meta").textContent = "极冰九霄雷";
    } else {
      this.fx.spawn("arcane/magic-circle-cast", { x: cx, y: cy, palette: PALETTES.ABYSS_GOLD });
      this.fx.spawn("holy/holy-pillar", { x: cx, y: cy, palette: PALETTES.CRIMSON_BLADE });
      this.fx.spawn("explosions/big-explosion", { x: cx, y: cy, palette: PALETTES.ABYSS_GOLD });
      this.el.querySelector("#lab-meta").textContent = "无双灭世";
    }
  }

  tick(dt) {
    this.fx.update(dt, 0, 0);
    const ctx = this.ctx;
    ctx.fillStyle = "#1c1718";
    ctx.fillRect(0, 0, LAB_W, LAB_H);
    const fy = Math.floor(LAB_H * 0.72);
    ctx.fillStyle = "#2d2524";
    ctx.fillRect(0, fy - 24, LAB_W, LAB_H - (fy - 24));
    ctx.strokeStyle = "rgba(232,188,92,0.28)";
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(LAB_W, fy);
    ctx.stroke();

    this.fx.renderLayers(0, 0);
    ctx.imageSmoothingEnabled = false;
    this.fx.compositeBack(ctx, 0.9);
    ctx.imageSmoothingEnabled = true;

    const spr = getChibiSprite(`hero_${this.heroId}`);
    if (spr.ready) {
      const th = 56;
      const tw = th * (spr.w / spr.h);
      ctx.drawImage(spr.normal, Math.floor(LAB_W / 2 - tw / 2), fy - th, tw, th);
    }

    ctx.imageSmoothingEnabled = false;
    this.fx.compositeFront(ctx, 1.0);
  }
}
