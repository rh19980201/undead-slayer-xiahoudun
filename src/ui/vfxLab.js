// Interactive PixelFX Lab playground for inspecting the 47 integrated patch-gg/pixelfx effects live.
import { FxManager, VIEW_W, VIEW_H } from "../vfx/fxManager.js";
import { FX_CATALOG, FX_CATEGORIES, FX_IDS, PALETTES } from "../vfx/catalog.js";
import { getSpriteAtlas } from "../render/sprites.js";

const PALETTE_LIST = [
  { key: "DEFAULT", label: "原版配色", colors: null, dot: "#a0a8bd" },
  { key: "CRIMSON_BLADE", label: "赤血刀光", colors: PALETTES.CRIMSON_BLADE, dot: "#e63b2e" },
  { key: "SOUL_JADE", label: "幽魂青玉", colors: PALETTES.SOUL_JADE, dot: "#2ec9a8" },
  { key: "ABYSS_GOLD", label: "帝王鎏金", colors: PALETTES.ABYSS_GOLD, dot: "#ffd25a" },
  { key: "FROST_STEEL", label: "玄冰寒铁", colors: PALETTES.FROST_STEEL, dot: "#4ba3e3" },
  { key: "DEMON_VOID", label: "魔神幽渊", colors: PALETTES.DEMON_VOID, dot: "#ff5e6c" },
];

export class VfxLab {
  constructor(root, onClose) {
    this.root = root;
    this.onClose = onClose;
    this.el = null;
    this.fx = null;
    this.rafId = null;
    this.lastTime = 0;
    this.selectedId = "melee/double-slash";
    this.selectedCat = "全部";
    this.selectedPal = "CRIMSON_BLADE";
    this.flip = false;
    this.showHero = true;
    this.atlas = getSpriteAtlas();
  }

  open() {
    this.el = document.createElement("div");
    this.el.className = "lab-overlay";
    this.el.innerHTML = `
      <div class="lab-header">
        <div>
          <div class="lab-title">特效工坊 · patch-gg/pixelfx</div>
          <div style="font-size:11px;color:#b3a48d;">已集成 ${FX_IDS.length} 款开源纯代码像素特效（点击画布任意位置实时触发）</div>
        </div>
        <button class="btn btn-sm" id="lab-close-btn">返回主界面</button>
      </div>
      <div class="lab-body">
        <div class="lab-sidebar">
          <div class="lab-cats" id="lab-cats"></div>
          <div class="lab-list" id="lab-list"></div>
        </div>
        <div class="lab-stage">
          <canvas id="lab-canvas" class="lab-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
          <div class="lab-controls" id="lab-palettes"></div>
          <div class="lab-controls">
            <button class="btn btn-primary btn-sm" id="lab-replay">重播当前特效</button>
            <button class="btn btn-sm" id="lab-flip">镜像翻转：关</button>
            <button class="btn btn-sm" id="lab-hero">参考角色：夏侯惇</button>
            <span id="lab-meta" style="color:#b3a48d;font-family:monospace;"></span>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.el);

    this.canvas = this.el.querySelector("#lab-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.fx = new FxManager(VIEW_W, VIEW_H);

    this.el.querySelector("#lab-close-btn").addEventListener("click", () => this.close());
    this.el.querySelector("#lab-replay").addEventListener("click", () => this.trigger(VIEW_W / 2, VIEW_H / 2 + 28));
    this.el.querySelector("#lab-flip").addEventListener("click", (e) => {
      this.flip = !this.flip;
      e.target.textContent = `镜像翻转：${this.flip ? "开" : "关"}`;
      this.trigger(VIEW_W / 2, VIEW_H / 2 + 28);
    });
    this.el.querySelector("#lab-hero").addEventListener("click", (e) => {
      this.showHero = !this.showHero;
      e.target.textContent = `参考角色：${this.showHero ? "夏侯惇" : "隐藏"}`;
    });

    this.canvas.addEventListener("pointerdown", (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * VIEW_W;
      const y = ((ev.clientY - rect.top) / rect.height) * VIEW_H;
      this.trigger(x, y);
    });

    this.renderCategories();
    this.renderList();
    this.renderPalettes();
    this.trigger(VIEW_W / 2, VIEW_H / 2 + 28);

    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.updateAndDraw(dt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  close() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    this.onClose?.();
  }

  renderCategories() {
    const wrap = this.el.querySelector("#lab-cats");
    const cats = ["全部", ...FX_CATEGORIES];
    wrap.innerHTML = "";
    for (const c of cats) {
      const b = document.createElement("button");
      b.className = `btn btn-sm ${this.selectedCat === c ? "btn-primary" : ""}`;
      b.style.padding = "3px 7px";
      b.style.fontSize = "11px";
      b.textContent = c;
      b.addEventListener("click", () => {
        this.selectedCat = c;
        this.renderCategories();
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
      const btn = document.createElement("button");
      btn.className = `lab-item ${this.selectedId === id ? "active" : ""}`;
      btn.innerHTML = `<span>${item.label}</span><span class="id">${id}</span>`;
      btn.addEventListener("click", () => {
        this.selectedId = id;
        this.renderList();
        this.trigger(VIEW_W / 2, VIEW_H / 2 + 28);
      });
      wrap.appendChild(btn);
    }
  }

  renderPalettes() {
    const wrap = this.el.querySelector("#lab-palettes");
    wrap.innerHTML = "";
    for (const p of PALETTE_LIST) {
      const b = document.createElement("button");
      b.className = `pal-swatch ${this.selectedPal === p.key ? "active" : ""}`;
      b.innerHTML = `<span class="pal-dot" style="background:${p.dot}"></span>${p.label}`;
      b.addEventListener("click", () => {
        this.selectedPal = p.key;
        this.renderPalettes();
        this.trigger(VIEW_W / 2, VIEW_H / 2 + 28);
      });
      wrap.appendChild(b);
    }
  }

  trigger(x, y) {
    this.fx.clearActive();
    const pal = PALETTE_LIST.find((p) => p.key === this.selectedPal)?.colors;
    const opts = { x: Math.round(x), y: Math.round(y), flip: this.flip };
    if (pal) opts.palette = pal;
    this.fx.spawn(this.selectedId, opts);
    const meta = FX_CATALOG[this.selectedId]?.mod?.meta;
    this.el.querySelector("#lab-meta").textContent = meta
      ? `${this.selectedId} · ${meta.duration ?? "?"}s · ${meta.loop ? "loop" : "one-shot"}`
      : this.selectedId;
  }

  updateAndDraw(dt) {
    this.fx.update(dt, 0, 0);
    const ctx = this.ctx;
    ctx.fillStyle = "#16131c";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle ground horizon & tiles
    const floorY = VIEW_H / 2 + 28;
    ctx.fillStyle = "#1e1923";
    ctx.fillRect(0, floorY - 26, VIEW_W, VIEW_H - (floorY - 26));
    ctx.strokeStyle = "rgba(198,156,83,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(VIEW_W, floorY);
    ctx.stroke();

    this.fx.renderLayers(0, 0);
    this.fx.compositeBack(ctx, 1.15);

    if (this.showHero) {
      const spr = this.atlas.hero.idle[0];
      ctx.save();
      ctx.translate(VIEW_W / 2, floorY);
      ctx.scale(this.flip ? -1 : 1, 1);
      ctx.drawImage(spr.normal, -Math.floor(spr.w / 2), -spr.h + 4);
      ctx.restore();
    }

    this.fx.compositeFront(ctx, 1.15);
  }
}
