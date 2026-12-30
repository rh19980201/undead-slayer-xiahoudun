// High-speed dual-pass pixelfx renderer using Uint32Array direct blit + GPU additive glow ('lighter').
import { createFrame, clearFrame, createFx } from "pixelfx";
import { FX_CATALOG } from "./catalog.js";

export const PORTRAIT_W = 270;
export const PORTRAIT_H = 480;
export const LANDSCAPE_W = 480;
export const LANDSCAPE_H = 270;

const MAX_ACTIVE_FX = 30;
const LOW_PRIORITY_IDS = new Set([
  "impacts/hit-spark",
  "spawn/poof",
  "pickups/collect-burst",
]);

export class FxManager {
  constructor(width = PORTRAIT_W, height = PORTRAIT_H) {
    this.active = [];
    this.ambient = [];
    this.nextSeed = 1;
    this.hasBackDraw = false;
    this.hasFrontDraw = false;
    this.resize(width, height);
  }

  resize(width, height) {
    this.w = width;
    this.h = height;
    this.backFrame = createFrame(width, height);
    this.frontFrame = createFrame(width, height);

    this.colorCanvas = document.createElement("canvas");
    this.colorCanvas.width = width;
    this.colorCanvas.height = height;
    this.colorCtx = this.colorCanvas.getContext("2d", { willReadFrequently: false });
    this.colorImg = this.colorCtx.createImageData(width, height);
    this.colorU32 = new Uint32Array(this.colorImg.data.buffer);

    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.width = width;
    this.lightCanvas.height = height;
    this.lightCtx = this.lightCanvas.getContext("2d", { willReadFrequently: false });
    this.lightImg = this.lightCtx.createImageData(width, height);
    this.lightU32 = new Uint32Array(this.lightImg.data.buffer);
  }

  clearActive() {
    this.active.length = 0;
  }

  clearAmbient() {
    this.ambient.length = 0;
  }

  spawn(id, opts = {}) {
    const entry = FX_CATALOG[id];
    if (!entry) return null;

    const isLow = LOW_PRIORITY_IDS.has(id);
    if (this.active.length >= MAX_ACTIVE_FX) {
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
    const fx = createFx(entry.mod, merged);
    const item = {
      id,
      fx,
      low: isLow,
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
    const fx = createFx(entry.mod, merged);
    const item = { id, fx, x: opts.x ?? 0, y: opts.y ?? 0 };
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
        a.x <= camLeft + this.w + margin &&
        a.y >= camTop - margin &&
        a.y <= camTop + this.h + margin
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
        if (pos) {
          item.fx.options.x = Math.round(pos.x);
          item.fx.options.y = Math.round(pos.y);
        }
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
    const ox = Math.floor(camLeft);
    const oy = Math.floor(camTop);
    const margin = 140;

    this.backFrame.ox = ox;
    this.backFrame.oy = oy;
    this.frontFrame.ox = ox;
    this.frontFrame.oy = oy;

    clearFrame(this.backFrame);
    clearFrame(this.frontFrame);

    let drewBack = false;
    let drewFront = false;

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      if (
        a.x < ox - margin ||
        a.x > ox + this.w + margin ||
        a.y < oy - margin ||
        a.y > oy + this.h + margin
      ) {
        continue;
      }
      a.fx.draw(this.backFrame, "back");
      drewBack = true;
      a.fx.draw(this.frontFrame, "front");
      drewFront = true;
    }

    for (let i = 0; i < this.active.length; i++) {
      const item = this.active[i];
      if (item.screenSpace) {
        item.fx.options.x = ox + Math.floor(this.w / 2);
        item.fx.options.y = oy + Math.floor(this.h / 2);
      }
      item.fx.draw(this.backFrame, "back");
      drewBack = true;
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
    targetCtx.drawImage(this.colorCanvas, 0, 0);

    // 2. Hardware-accelerated TRUE additive light glow layer ('lighter')
    this.lightU32.set(frame.light);
    this.lightCtx.putImageData(this.lightImg, 0, 0);
    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";
    targetCtx.globalAlpha = lightAlpha;
    targetCtx.drawImage(this.lightCanvas, 0, 0);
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
