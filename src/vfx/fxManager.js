import { createFrame, clearFrame, createFx, composite } from "pixelfx";
import { FX_CATALOG } from "./catalog.js";

export const VIEW_W = 480;
export const VIEW_H = 270;
const MAX_ACTIVE_FX = 24;
const LOW_PRIORITY_IDS = new Set([
  "impacts/hit-spark",
  "spawn/poof",
  "pickups/collect-burst",
]);

export class FxManager {
  constructor(width = VIEW_W, height = VIEW_H) {
    this.w = width;
    this.h = height;
    this.backFrame = createFrame(width, height);
    this.frontFrame = createFrame(width, height);

    this.scratchCanvas = document.createElement("canvas");
    this.scratchCanvas.width = width;
    this.scratchCanvas.height = height;
    this.scratchCtx = this.scratchCanvas.getContext("2d", { willReadFrequently: false });
    this.scratchImg = this.scratchCtx.createImageData(width, height);

    this.active = [];
    this.ambient = [];
    this.nextSeed = 1;
    this.hasBackDraw = false;
    this.hasFrontDraw = false;
  }

  /** Clear non-ambient runtime effects (on stage reset or restart). */
  clearActive() {
    this.active.length = 0;
  }

  /** Clear ambient arena effects. */
  clearAmbient() {
    this.ambient.length = 0;
  }

  /** Spawn a one-shot or dynamic gameplay effect at world foot coordinates (x, y). */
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
      follow: opts.follow ?? null, // optional () => ({x, y})
    };
    this.active.push(item);
    return item;
  }

  /** Register a persistent ambient loop effect (arena braziers, spirit flames). */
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

  /** Advance active effects and visible ambient effects (dt already clamped <= 0.05s). */
  update(rawDt, camLeft = 0, camTop = 0) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const margin = 96;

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

  /** Render all back-layer effects into backFrame and front-layer effects into frontFrame. */
  renderLayers(camLeft, camTop) {
    const ox = Math.floor(camLeft);
    const oy = Math.floor(camTop);
    const margin = 120;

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
      if (a.fx.meta?.loop !== undefined) {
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
      item.fx.draw(this.backFrame, "back");
      drewBack = true;
      item.fx.draw(this.frontFrame, "front");
      drewFront = true;
    }

    this.hasBackDraw = drewBack;
    this.hasFrontDraw = drewFront;
  }

  /** Composite back-layer VFX onto targetCtx (before drawing characters). */
  compositeBack(targetCtx, lightK = 1.15) {
    if (!this.hasBackDraw) return;
    composite(this.backFrame, this.scratchImg.data, null, lightK);
    this.scratchCtx.putImageData(this.scratchImg, 0, 0);
    targetCtx.drawImage(this.scratchCanvas, 0, 0);
  }

  /** Composite front-layer VFX onto targetCtx (after drawing characters). */
  compositeFront(targetCtx, lightK = 1.15) {
    if (!this.hasFrontDraw) return;
    composite(this.frontFrame, this.scratchImg.data, null, lightK);
    this.scratchCtx.putImageData(this.scratchImg, 0, 0);
    targetCtx.drawImage(this.scratchCanvas, 0, 0);
  }

  get count() {
    return this.active.length;
  }
}
