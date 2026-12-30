// High-speed dual-pass pixelfx renderer using Uint32Array direct blit + GPU additive glow ('lighter').
import { createFrame, clearFrame, createFx } from "pixelfx";
import { FX_CATALOG } from "./catalog.js";

export const PORTRAIT_W = 270;
export const PORTRAIT_H = 480;
export const LANDSCAPE_W = 480;
export const LANDSCAPE_H = 270;

const LOW_PRIORITY_IDS = new Set([
  "impacts/hit-spark",
  "spawn/poof",
  "pickups/collect-burst",
]);

const BACK_LAYER_IDS = new Set([
  "arcane/rune-circle",
  "arcane/magic-circle-cast",
  "fire/fire-ring",
  "shadow/black-hole",
  "spawn/spawn-portal",
  "nature/quake",
  "holy/heal-aoe",
]);

export class FxManager {
  constructor(width = PORTRAIT_W, height = PORTRAIT_H, scale = 1) {
    this.active = [];
    this.ambient = [];
    this.nextSeed = 1;
    this.hasBackDraw = false;
    this.hasFrontDraw = false;
    this.scale = scale;
    this.maxActive = 12;
    this.resize(width, height, scale);
  }

  resize(width, height, scale = this.scale) {
    this.viewW = width;
    this.viewH = height;
    this.scale = scale;
    this.w = Math.max(120, Math.round(width * scale));
    this.h = Math.max(80, Math.round(height * scale));
    this.backFrame = createFrame(this.w, this.h);
    this.frontFrame = createFrame(this.w, this.h);

    this.colorCanvas = document.createElement("canvas");
    this.colorCanvas.width = this.w;
    this.colorCanvas.height = this.h;
    this.colorCtx = this.colorCanvas.getContext("2d", { willReadFrequently: false });
    this.colorImg = this.colorCtx.createImageData(this.w, this.h);
    this.colorU32 = new Uint32Array(this.colorImg.data.buffer);

    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.width = this.w;
    this.lightCanvas.height = this.h;
    this.lightCtx = this.lightCanvas.getContext("2d", { willReadFrequently: false });
    this.lightImg = this.lightCtx.createImageData(this.w, this.h);
    this.lightU32 = new Uint32Array(this.lightImg.data.buffer);
  }

  clearActive() {
    this.active.length = 0;
  }

  clearAmbient() {
    this.ambient.length = 0;
  }

  move(item, wx, wy) {
    if (!item?.fx?.options) return;
    item.fx.options.x = Math.round(wx * this.scale);
    item.fx.options.y = Math.round(wy * this.scale);
  }

  spawn(id, opts = {}) {
    const entry = FX_CATALOG[id];
    if (!entry) return null;

    const isLow = LOW_PRIORITY_IDS.has(id);
    if (this.active.length >= this.maxActive) {
      let evictIdx = this.active.findIndex((item) => item.low);
      if (evictIdx === -1) {
        if (isLow) return null;
        evictIdx = 0;
      }
      this.active.splice(evictIdx, 1);
    }

    const seed = opts.seed ?? ((this.nextSeed++ * 7919) % 100000);
    const merged = {
      ...(entry.defaults ?? {}),
      ...opts,
      seed,
    };
    if (typeof merged.x === "number") merged.x = Math.round(merged.x * this.scale);
    if (typeof merged.y === "number") merged.y = Math.round(merged.y * this.scale);
    if (typeof merged.reach === "number") merged.reach = Math.round(merged.reach * this.scale);

    const fx = createFx(entry.mod, merged);
    const item = {
      id,
      fx,
      low: isLow,
      isBack: BACK_LAYER_IDS.has(id),
      screenSpace: Boolean(entry.screenSpace || opts.screenSpace),
      maxLife: opts.maxLife ?? (entry.mod.meta?.loop ? 4 : Infinity),
      age: 0,
      speed: opts.speed ?? 1,
      follow: opts.follow ?? null,
    };
    this.active.push(item);
    return item;
  }

  addAmbient(id, opts = {}) {
    const entry = FX_CATALOG[id];
    if (!entry) return null;
    const seed = opts.seed ?? ((this.nextSeed++ * 4211) % 100000);
    const merged = {
      ...(entry.defaults ?? {}),
      ...opts,
      seed,
    };
    const wx = merged.x ?? 0;
    const wy = merged.y ?? 0;
    if (typeof merged.x === "number") merged.x = Math.round(merged.x * this.scale);
    if (typeof merged.y === "number") merged.y = Math.round(merged.y * this.scale);
    const fx = createFx(entry.mod, merged);
    const item = { id, fx, x: wx, y: wy, isBack: BACK_LAYER_IDS.has(id) };
    this.ambient.push(item);
    return item;
  }

  update(rawDt, camLeft = 0, camTop = 0) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const margin = 110;

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (
        a.x >= camLeft - margin &&
        a.x <= camLeft + this.viewW + margin &&
        a.y >= camTop - margin &&
        a.y <= camTop + this.viewH + margin
      ) {
        a.fx.update(dt);
      }
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i];
      const step = dt * item.speed;
      item.age += step;
      if (item.follow) {
        const pos = item.follow();
        if (pos) this.move(item, pos.x, pos.y);
      }
      if (item.age >= item.maxLife) {
        item.fx.stop();
      }
      item.fx.update(step);
      if (item.fx.done()) {
        this.active.splice(i, 1);
      }
    }
  }

  renderLayers(camLeft, camTop) {
    if (this.active.length === 0 && this.ambient.length === 0) {
      this.hasBackDraw = false;
      this.hasFrontDraw = false;
      return;
    }

    const ox = Math.floor(camLeft * this.scale);
    const oy = Math.floor(camTop * this.scale);
    const margin = 140;

    let hasBackCandidate = false;
    if (this.active.length < 4) {
      for (let i = 0; i < this.active.length; i++) {
        if (this.active[i].isBack) { hasBackCandidate = true; break; }
      }
      if (!hasBackCandidate) {
        for (let i = 0; i < this.ambient.length; i++) {
          if (this.ambient[i].isBack) { hasBackCandidate = true; break; }
        }
      }
    }

    this.hasBackDraw = false;
    this.hasFrontDraw = false;

    if (hasBackCandidate) {
      this.backFrame.ox = ox;
      this.backFrame.oy = oy;
      clearFrame(this.backFrame);
    }

    this.frontFrame.ox = ox;
    this.frontFrame.oy = oy;
    clearFrame(this.frontFrame);

    let drewFront = false;
    let drewBack = false;

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (
        a.x < camLeft - margin ||
        a.x > camLeft + this.viewW + margin ||
        a.y < camTop - margin ||
        a.y > camTop + this.viewH + margin
      ) {
        continue;
      }
      if (hasBackCandidate) {
        a.fx.draw(this.backFrame, "back");
        drewBack = true;
      }
      a.fx.draw(this.frontFrame, "front");
      drewFront = true;
    }

    for (let i = 0; i < this.active.length; i++) {
      const item = this.active[i];
      if (item.screenSpace) {
        item.fx.options.x = ox + Math.floor(this.w / 2);
        item.fx.options.y = oy + Math.floor(this.h / 2);
      }
      if (hasBackCandidate && item.isBack) {
        item.fx.draw(this.backFrame, "back");
        drewBack = true;
      }
      item.fx.draw(this.frontFrame, "front");
      drewFront = true;
    }

    this.hasBackDraw = drewBack;
    this.hasFrontDraw = drewFront;
  }

  compositeLayer(frame, targetCtx, lightAlpha = 0.92) {
    // 1. Opaque/dithered pixel color layer via zero-loop Uint32Array memcpy
    this.colorU32.set(frame.color);
    this.colorCtx.putImageData(this.colorImg, 0, 0);
    targetCtx.drawImage(this.colorCanvas, 0, 0, this.viewW, this.viewH);

    // 2. Hardware-accelerated TRUE additive light glow layer ('lighter')
    this.lightU32.set(frame.light);
    this.lightCtx.putImageData(this.lightImg, 0, 0);
    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";
    targetCtx.globalAlpha = lightAlpha;
    targetCtx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);
    targetCtx.restore();
  }

  compositeBack(targetCtx, lightAlpha = 0.85) {
    if (!this.hasBackDraw) return;
    this.compositeLayer(this.backFrame, targetCtx, lightAlpha);
  }

  compositeFront(targetCtx, lightAlpha = 0.95) {
    if (!this.hasFrontDraw) return;
    this.compositeLayer(this.frontFrame, targetCtx, lightAlpha);
  }

  get count() {
    return this.active.length;
  }
}
