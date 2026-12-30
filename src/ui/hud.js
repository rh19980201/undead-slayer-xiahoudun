// V4.3 Forced-Landscape Battle HUD — Authentic《亡灵杀手：夏侯惇》Big Directional Wheel
// + Dual-General Tag Swap Card (g_hp) + Dedicated EX/Charge Orb + Optional Gesture Mode.
import { getHeroPortraitUrl, getBossPortraitInfo, getSkillIconUrl, SKILL_ICONS } from "../render/sprites.js";
import { RARITIES } from "../data/equipment.js";
import { writeSave } from "../data/save.js";

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export class HudManager {
  constructor(root, engine, callbacks = {}) {
    this.root = root;
    this.engine = engine;
    this.cb = callbacks;
    this.el = null;
    this.dom = {};
    this._prev = {};
    this.overlayEl = null;
    this.toastEl = null;
    this.toastTimer = null;
    this.joyActiveId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.lastHeroKey = null;
  }

  mount() {
    this.unmount();
    this.el = document.createElement("div");
    this.el.className = "hud-root";
    this.el.innerHTML = `
      <div class="gesture-pad hidden" id="gesture-pad" aria-label="手势操作区"></div>

      <div class="hud-tl">
        <div class="hud-portrait-frame chibi-frame"><img id="hud-hero-img" alt="武将" /></div>
        <div class="hud-bars">
          <div class="hud-name-row">
            <span id="hud-hero-name">夏侯惇</span>
            <span id="hud-hp-num" style="color:#ffd9c9">220/220</span>
          </div>
          <div class="blade-bar">
            <div class="blade-bar-fill" id="hud-hp-fill" style="width:100%"></div>
            <div class="blade-bar-shield" id="hud-sh-fill" style="width:0%"></div>
          </div>
          <div class="rage-mini"><div class="rage-mini-fill" id="hud-rage-fill" style="width:25%"></div></div>
        </div>
        <div class="hud-icon-btns">
          <button class="hud-util-btn" id="btn-pause" title="暂停">II</button>
          <button class="hud-util-btn" id="btn-hud-mute" title="静音">音</button>
        </div>
      </div>

      <button class="hud-swap-btn" id="btn-swap-hero" aria-label="切换副将">
        <div class="swap-avatar chibi-frame">
          <img id="swap-hero-img" alt="副将" />
          <span class="swap-cd-mask hidden" id="cd-swap"></span>
        </div>
        <div class="swap-info">
          <div class="swap-name-row"><span id="swap-hero-name">赵云</span><small>换将</small></div>
          <div class="swap-hp-track"><div class="swap-hp-fill" id="swap-hp-fill" style="width:100%"></div></div>
        </div>
      </button>

      <div class="hud-tc">
        <div class="xp-wrap">
          <span class="lv-seal" id="hud-lv">Lv.1</span>
          <div class="xp-track"><div class="xp-fill" id="hud-xp-fill" style="width:0%"></div></div>
          <span class="wave-seal" id="hud-wave">1波</span>
        </div>
        <div class="boss-bar-wrap hidden" id="hud-boss-wrap">
          <img class="boss-mini-img chibi-frame" id="hud-boss-img" alt="BOSS" />
          <div class="boss-track-col">
            <div class="boss-label"><span id="hud-boss-name">魔化张角</span><span id="hud-boss-hp">1400/1400</span></div>
            <div class="boss-hp-track"><div class="boss-hp-fill" id="hud-boss-fill" style="width:100%"></div></div>
          </div>
        </div>
      </div>

      <div class="hud-tr">
        <div class="hud-stat-row">
          <span id="hud-time">00:00</span>
          <span>斩 <b id="hud-kills">0</b></span>
          <span class="fps-chip" id="hud-fps">60fps</span>
        </div>
        <div class="combo-badge hidden" id="hud-combo">0 连斩</div>
        <div class="super-badge hidden" id="hud-super">无双觉醒 8.0s</div>
        <div class="combo-synergy-strip" id="hud-synergies"></div>
      </div>

      <div class="hud-bl hidden" id="hud-bl">
        <div class="gesture-hint">点地移动 · 双击突进 · 划屏EX · 长按蓄力</div>
      </div>

      <div class="joy-zone" id="joy-zone" aria-label="方向轮盘区">
        <div class="joy-base" id="joy-base">
          <div class="joy-dir-arc" id="joy-dir-arc"></div>
          <div class="joy-ticks" aria-hidden="true"></div>
          <div class="joy-knob" id="joy-knob"></div>
        </div>
      </div>

      <div class="hud-br">
        <div class="ex-mini-bar" id="ex-mini-bar">
          <span class="ex-label">EX</span>
          <div class="ex-pips" id="ex-pips">
            <span class="ex-pip on"></span>
            <span class="ex-pip on"></span>
            <span class="ex-pip on"></span>
          </div>
        </div>
        <button class="action-orb orb-ex" id="orb-ex" aria-label="EX剑气或蓄力重劈">
          <img class="orb-icon-img" src="${SKILL_ICONS.atk}" alt="EX蓄力" />
          <span class="orb-key">E</span>
          <span class="orb-label">EX·蓄力</span>
        </button>
        <button class="action-orb orb-s1" id="orb-s1" aria-label="技能一">
          <img class="orb-icon-img" id="ic-s1" alt="技1" />
          <span class="orb-key">1</span>
          <span class="orb-cd-mask hidden" id="cd-s1"></span>
        </button>
        <button class="action-orb orb-s2" id="orb-s2" aria-label="技能二">
          <img class="orb-icon-img" id="ic-s2" alt="技2" />
          <span class="orb-key">2</span>
          <span class="orb-cd-mask hidden" id="cd-s2"></span>
        </button>
        <button class="action-orb orb-s3" id="orb-s3" aria-label="技能三">
          <img class="orb-icon-img" id="ic-s3" alt="技3" />
          <span class="orb-key">3</span>
          <span class="orb-cd-mask hidden" id="cd-s3"></span>
        </button>
        <button class="action-orb orb-dodge" id="orb-dodge" aria-label="闪避">
          <img class="orb-icon-img" src="${SKILL_ICONS.dodge}" alt="闪" />
          <span class="orb-label">闪</span>
          <span class="orb-cd-mask hidden" id="cd-dodge"></span>
        </button>
        <button class="action-orb orb-ult" id="orb-ult" aria-label="无双大招">
          <img class="orb-icon-img" id="ic-ult" src="${SKILL_ICONS.ult}" alt="无双" />
          <span class="orb-key">4</span>
          <span class="orb-label" id="ult-lbl">25%</span>
        </button>
      </div>
    `;
    this.root.appendChild(this.el);

    const q = (sel) => this.el.querySelector(sel);
    this.dom = {
      gesturePad: q("#gesture-pad"),
      hudBl: q("#hud-bl"),
      exPips: [...this.el.querySelectorAll("#ex-pips .ex-pip")],
      joyZone: q("#joy-zone"),
      joyBase: q("#joy-base"),
      joyDirArc: q("#joy-dir-arc"),
      joyKnob: q("#joy-knob"),
      heroImg: q("#hud-hero-img"),
      heroName: q("#hud-hero-name"),
      hpNum: q("#hud-hp-num"),
      hpFill: q("#hud-hp-fill"),
      shFill: q("#hud-sh-fill"),
      rageFill: q("#hud-rage-fill"),
      muteBtn: q("#btn-hud-mute"),
      swapBtn: q("#btn-swap-hero"),
      swapImg: q("#swap-hero-img"),
      swapName: q("#swap-hero-name"),
      swapHpFill: q("#swap-hp-fill"),
      cdSwap: q("#cd-swap"),
      lv: q("#hud-lv"),
      wave: q("#hud-wave"),
      xpFill: q("#hud-xp-fill"),
      time: q("#hud-time"),
      kills: q("#hud-kills"),
      fps: q("#hud-fps"),
      combo: q("#hud-combo"),
      sup: q("#hud-super"),
      synergies: q("#hud-synergies"),
      orbEx: q("#orb-ex"),
      icS: [q("#ic-s1"), q("#ic-s2"), q("#ic-s3")],
      cdS: [q("#cd-s1"), q("#cd-s2"), q("#cd-s3")],
      cdDodge: q("#cd-dodge"),
      icUlt: q("#ic-ult"),
      ultBtn: q("#orb-ult"),
      ultLbl: q("#ult-lbl"),
      bossWrap: q("#hud-boss-wrap"),
      bossImg: q("#hud-boss-img"),
      bossName: q("#hud-boss-name"),
      bossHp: q("#hud-boss-hp"),
      bossFill: q("#hud-boss-fill"),
    };
    this._prev = {};

    q("#btn-pause").addEventListener("click", () => this.engine.togglePause());
    this.dom.muteBtn.addEventListener("click", () => {
      this.engine.sfx.toggleMute();
      this.engine.save.muted = this.engine.sfx.muted;
      writeSave(this.engine.save);
      this.dom.muteBtn.textContent = this.engine.sfx.muted ? "静" : "音";
    });
    this.dom.swapBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.swapHero();
    });

    // Dedicated EX / Hold-to-Charge Cleave button
    this.dom.orbEx.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { this.dom.orbEx.setPointerCapture(e.pointerId); } catch {}
      this.dom.orbEx.classList.add("holding");
      this.engine.startExCharge();
    });
    const endEx = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.dom.orbEx.classList.remove("holding");
      this.engine.releaseExCharge();
    };
    this.dom.orbEx.addEventListener("pointerup", endEx);
    this.dom.orbEx.addEventListener("pointercancel", endEx);

    q("#orb-s1").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.engine.triggerSkill(0); });
    q("#orb-s2").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.engine.triggerSkill(1); });
    q("#orb-s3").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.engine.triggerSkill(2); });
    q("#orb-dodge").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.engine.triggerDodge(); });
    q("#orb-ult").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.engine.triggerUlt(); });

    this.bindGesturePad();
    this.bindJoystick();
    this.applyControlMode();
    this.lastHeroKey = null;
  }

  unmount() {
    this.clearOverlay();
    if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    if (this.el) { this.el.remove(); this.el = null; }
    this.dom = {};
    this._prev = {};
  }

  applyControlMode() {
    if (!this.el) return;
    const isGesture = this.engine.save.controlMode === "gesture";
    this.dom.joyZone.classList.toggle("hidden", isGesture);
    this.dom.gesturePad.classList.toggle("hidden", !isGesture);
    this.dom.hudBl.classList.toggle("hidden", !isGesture);
    if (isGesture) {
      this.joyActiveId = null;
      this.engine.setJoystick(0, 0);
    } else {
      this.engine.clearGestureState?.();
    }
  }

  bindGesturePad() {
    const pad = this.dom.gesturePad;
    pad.addEventListener("pointerdown", (ev) => {
      if (this.engine.save.controlMode !== "gesture") return;
      ev.preventDefault();
      try { pad.setPointerCapture(ev.pointerId); } catch {}
      this.engine.handleGestureDown(ev.pointerId, ev.clientX, ev.clientY);
    });
    pad.addEventListener("pointermove", (ev) => {
      this.engine.handleGestureMove(ev.pointerId, ev.clientX, ev.clientY);
    });
    const end = (ev) => {
      this.engine.handleGestureUp(ev.pointerId, ev.clientX, ev.clientY);
    };
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);
  }

  bindJoystick() {
    const zone = this.dom.joyZone;
    const base = this.dom.joyBase;
    const dirArc = this.dom.joyDirArc;
    const knob = this.dom.joyKnob;
    const maxR = 54;
    const baseHalf = 73; // 146px / 2

    const updateMove = (ev) => {
      let dx = ev.clientX - this.joyOrigin.x;
      let dy = ev.clientY - this.joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (dist > 6) {
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        dirArc.style.transform = `rotate(${deg.toFixed(1)}deg)`;
        dirArc.style.opacity = "1";
      } else {
        dirArc.style.opacity = "0";
      }
      this.engine.setJoystick(dx / maxR, dy / maxR);
    };

    zone.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.joyActiveId = ev.pointerId;
      try { zone.setPointerCapture(ev.pointerId); } catch {}
      const rect = zone.getBoundingClientRect();
      // If user pressed directly inside the idle big wheel, steer immediately from its center;
      // otherwise snap the floating wheel smoothly under the thumb!
      const bRect = base.getBoundingClientRect();
      const bCx = bRect.left + bRect.width / 2;
      const bCy = bRect.top + bRect.height / 2;
      const dIdle = Math.hypot(ev.clientX - bCx, ev.clientY - bCy);
      if (dIdle <= 78) {
        this.joyOrigin = { x: bCx, y: bCy };
        base.classList.add("active");
        updateMove(ev);
      } else {
        const lx = Math.max(4, Math.min(rect.width - baseHalf * 2 - 4, ev.clientX - rect.left - baseHalf));
        const ty = Math.max(4, Math.min(rect.height - baseHalf * 2 - 4, ev.clientY - rect.top - baseHalf));
        base.style.left = `${lx}px`;
        base.style.top = `${ty}px`;
        base.style.bottom = "auto";
        this.joyOrigin = { x: rect.left + lx + baseHalf, y: rect.top + ty + baseHalf };
        base.classList.add("active");
        knob.style.transform = "translate(0px, 0px)";
        dirArc.style.opacity = "0";
        this.engine.setJoystick(0, 0);
      }
    });
    zone.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== this.joyActiveId) return;
      updateMove(ev);
    });
    const end = (ev) => {
      if (ev.pointerId !== this.joyActiveId) return;
      this.joyActiveId = null;
      base.classList.remove("active");
      base.style.left = "";
      base.style.top = "";
      base.style.bottom = "";
      knob.style.transform = "translate(0px, 0px)";
      dirArc.style.opacity = "0";
      this.engine.setJoystick(0, 0);
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
  }

  _set(key, val, apply) {
    if (this._prev[key] !== val) {
      this._prev[key] = val;
      apply(val);
    }
  }

  update(d) {
    if (!this.el || !this.dom.hpNum) return;
    const dom = this.dom;
    const skinId = this.engine.save.heroSkin || "default";
    const heroKey = `${d.hero.id}_${skinId}`;
    if (this.lastHeroKey !== heroKey) {
      this.lastHeroKey = heroKey;
      dom.heroImg.src = getHeroPortraitUrl(d.hero.id, skinId);
      dom.heroName.textContent = d.hero.name;
      for (let i = 0; i < 3; i++) {
        const sk = d.hero.skills[i];
        dom.icS[i].src = sk?.iconUrl ?? getSkillIconUrl(sk?.id);
        dom.icS[i].alt = sk?.name ?? `技${i + 1}`;
      }
      dom.icUlt.src = d.hero.ultimate?.iconUrl ?? getSkillIconUrl(d.hero.ultimate?.id);
    }

    // Dual-general sub-hero card
    if (d.partner) {
      const pKey = `${d.partner.id}_${skinId}`;
      this._set("swapKey", pKey, () => {
        dom.swapImg.src = getHeroPortraitUrl(d.partner.id, skinId);
        dom.swapName.textContent = d.partner.name;
      });
      const subPct = `${Math.max(0, Math.min(100, (d.partner.hp / Math.max(1, d.partner.maxHp)) * 100)).toFixed(1)}%`;
      this._set("swapHp", subPct, (v) => { dom.swapHpFill.style.width = v; });
      const ko = d.partner.hp <= 0;
      this._set("swapKo", ko, (v) => { dom.swapBtn.classList.toggle("ko", v); });
      const swCd = d.partner.swapCd > 0.05 ? d.partner.swapCd.toFixed(1) : "";
      this._set("swapCd", swCd, (v) => {
        if (v) {
          dom.cdSwap.textContent = v;
          dom.cdSwap.classList.remove("hidden");
        } else {
          dom.cdSwap.classList.add("hidden");
        }
      });
    }

    const hpText = `${d.hp}/${d.maxHp}${d.shield > 0 ? `+${d.shield}` : ""}`;
    this._set("hpText", hpText, (v) => { dom.hpNum.textContent = v; });
    const hpPct = `${Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100)).toFixed(1)}%`;
    this._set("hpPct", hpPct, (v) => { dom.hpFill.style.width = v; });
    const shPct = `${Math.max(0, Math.min(100, (d.shield / d.maxHp) * 100)).toFixed(1)}%`;
    this._set("shPct", shPct, (v) => { dom.shFill.style.width = v; });

    const isSuper = d.superLeft > 0;
    const ragePct = isSuper ? `${((d.superLeft / 8) * 100).toFixed(1)}%` : `${d.rage}%`;
    this._set("ragePct", ragePct, (v) => { dom.rageFill.style.width = v; });
    this._set("isSuper", isSuper, (v) => { dom.rageFill.classList.toggle("super", v); });

    this._set("lv", `Lv.${d.level}`, (v) => { dom.lv.textContent = v; });
    this._set("wave", `${d.waveNum ?? 1}波`, (v) => { dom.wave.textContent = v; });
    this._set("xpPct", `${Math.min(100, (d.xp / d.xpNext) * 100).toFixed(1)}%`, (v) => { dom.xpFill.style.width = v; });
    this._set("time", fmtTime(d.time), (v) => { dom.time.textContent = v; });
    this._set("kills", String(d.kills), (v) => { dom.kills.textContent = v; });
    this._set("fps", `${d.fps ?? 60}fps`, (v) => { dom.fps.textContent = v; });
    this._set("muted", d.muted ? "静" : "音", (v) => { dom.muteBtn.textContent = v; });

    const ex = d.exCharges ?? 3;
    this._set("ex", ex, (v) => {
      for (let i = 0; i < dom.exPips.length; i++) {
        dom.exPips[i].classList.toggle("on", i < v);
      }
    });

    const comboShow = d.combo >= 3;
    this._set("combo", comboShow ? `${d.combo} 连斩` : "", (v) => {
      if (v) {
        dom.combo.textContent = v;
        dom.combo.classList.remove("hidden");
      } else {
        dom.combo.classList.add("hidden");
      }
    });

    this._set("sup", isSuper ? `无双觉醒 ${d.superLeft.toFixed(1)}s` : "", (v) => {
      if (v) {
        dom.sup.textContent = v;
        dom.sup.classList.remove("hidden");
      } else {
        dom.sup.classList.add("hidden");
      }
    });

    const synHtml = (d.combos ?? []).map((n) => `<span class="syn-chip">${n}</span>`).join("");
    this._set("syn", synHtml, (v) => { dom.synergies.innerHTML = v; });

    for (let i = 0; i < 3; i++) {
      const txt = d.cds[i] > 0.05 ? d.cds[i].toFixed(1) : "";
      this._set(`cd${i}`, txt, (v) => {
        if (v) {
          dom.cdS[i].textContent = v;
          dom.cdS[i].classList.remove("hidden");
        } else {
          dom.cdS[i].classList.add("hidden");
        }
      });
    }
    const dodgeTxt = d.dodgeCd > 0.05 ? d.dodgeCd.toFixed(1) : "";
    this._set("cdDodge", dodgeTxt, (v) => {
      if (v) {
        dom.cdDodge.textContent = v;
        dom.cdDodge.classList.remove("hidden");
      } else {
        dom.cdDodge.classList.add("hidden");
      }
    });

    const ready = d.rage >= 100;
    this._set("ultReady", ready, (v) => { dom.ultBtn.classList.toggle("ready", v); });
    this._set("ultLbl", ready ? "无双" : `${d.rage}%`, (v) => { dom.ultLbl.textContent = v; });

    if (d.boss) {
      this._set("bossVis", true, () => { dom.bossWrap.classList.remove("hidden"); });
      this._set("bossType", d.boss.type, (type) => {
        const info = getBossPortraitInfo(type);
        dom.bossImg.src = info.src;
        dom.bossImg.className = `boss-mini-img chibi-frame ${info.cls}`;
      });
      this._set("bossName", `${d.boss.name}${d.boss.enraged ? "·狂暴" : ""}`, (v) => { dom.bossName.textContent = v; });
      this._set("bossHp", `${d.boss.hp}/${d.boss.maxHp}`, (v) => { dom.bossHp.textContent = v; });
      this._set("bossPct", `${Math.max(0, (d.boss.hp / d.boss.maxHp) * 100).toFixed(1)}%`, (v) => { dom.bossFill.style.width = v; });
    } else {
      this._set("bossVis", false, () => { dom.bossWrap.classList.add("hidden"); });
    }
  }

  showToast(title, sub = "") {
    if (this.toastEl) this.toastEl.remove();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl = document.createElement("div");
    this.toastEl.className = "toast-banner";
    this.toastEl.innerHTML = `<strong>${title}</strong>${sub ? `<span>${sub}</span>` : ""}`;
    this.root.appendChild(this.toastEl);
    this.toastTimer = setTimeout(() => {
      if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    }, 2400);
  }

  clearOverlay() {
    if (this.overlayEl) { this.overlayEl.remove(); this.overlayEl = null; }
  }

  showPause(isPaused) {
    this.clearOverlay();
    if (!isPaused) return;
    const isGesture = this.engine.save.controlMode === "gesture";
    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "modal-backdrop";
    this.overlayEl.innerHTML = `
      <div class="settle-box" style="max-width:340px;text-align:center;">
        <div class="modal-title" style="margin-bottom:12px;">战局暂停</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="plaque-btn primary" id="p-resume">继续杀敌</button>
          <button class="plaque-btn jade" id="p-ctrl">操作：${isGesture ? "单指点地手势" : "原版大轮盘(推荐)"}</button>
          <button class="plaque-btn" id="p-restart">重新开始</button>
          <button class="plaque-btn" id="p-city">返回主城</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.overlayEl);
    this.overlayEl.querySelector("#p-resume").addEventListener("click", () => this.engine.togglePause());
    this.overlayEl.querySelector("#p-ctrl").addEventListener("click", () => {
      this.engine.save.controlMode = this.engine.save.controlMode === "gesture" ? "wheel" : "gesture";
      writeSave(this.engine.save);
      this.applyControlMode();
      this.showPause(true);
    });
    this.overlayEl.querySelector("#p-restart").addEventListener("click", () => {
      this.clearOverlay();
      this.cb.onRestart?.();
    });
    this.overlayEl.querySelector("#p-city").addEventListener("click", () => {
      this.clearOverlay();
      this.engine.returnToCity();
    });
  }

  showLevelUp(choices, level) {
    this.clearOverlay();
    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "modal-backdrop";
    this.overlayEl.style.flexDirection = "column";
    this.overlayEl.style.gap = "12px";

    const cardsHtml = choices.map((c, idx) => {
      const isEvo = c.kind === "evo";
      const badge = isEvo ? "★ 技能进化!" : c.kind === "active" ? `主动 · Lv.${(c.lv ?? 0) + 1}` : `被动 · Lv.${(c.lv ?? 0) + 1}`;
      const desc = isEvo ? c.def.desc : c.def.desc((c.lv ?? 0) + 1);
      const iconUrl = isEvo ? SKILL_ICONS.ult : getSkillIconUrl(c.def.id || c.def.school, c.kind === "passive");
      return `
        <button class="scroll-card ${isEvo ? "evo" : ""}" data-pick="${idx}">
          <div style="display:flex;align-items:center;gap:10px;">
            <img class="scroll-icon-img" src="${iconUrl}" alt="${c.def.name}" />
            <div>
              <span class="scroll-badge">${badge}</span>
              <div class="scroll-title">${c.def.name}</div>
            </div>
          </div>
          <div class="scroll-desc">${desc}</div>
          <div style="font-size:10px;color:var(--gold)">按 [${idx + 1}] 或点击选择</div>
        </button>
      `;
    }).join("");

    this.overlayEl.innerHTML = `
      <div style="font-family:var(--font-brush);font-size:clamp(26px,4.5vh,36px);color:var(--gold-hi);letter-spacing:4px;text-shadow:0 3px 12px #000">
        修为晋升 · Lv.${level}
      </div>
      <div class="levelup-cards">${cardsHtml}</div>
    `;
    this.root.appendChild(this.overlayEl);
    this.overlayEl.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.pick);
        this.clearOverlay();
        this.engine.chooseLevelUp(idx);
      });
    });
  }

  showSettle(s) {
    this.clearOverlay();
    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "modal-backdrop";
    const gearHtml = s.gear.length
      ? s.gear.map((g) => `<span style="color:${RARITIES[g.rarity]?.color ?? "#fff"};font-size:11px;font-weight:700;padding:2px 6px;border:1px solid rgba(255,255,255,0.2)">${g.name}</span>`).join(" ")
      : `<span style="color:var(--muted);font-size:11px">暂无新装备掉落</span>`;

    this.overlayEl.innerHTML = `
      <div class="settle-box">
        <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(232,188,92,0.35);padding-bottom:6px;">
          <div style="font-family:var(--font-brush);font-size:clamp(26px,4.8vh,36px);color:${s.victory ? "var(--gold-hi)" : "#ff6b6b"};letter-spacing:4px;">
            ${s.victory ? "大捷归朝" : "壮烈殉国"}
          </div>
          <div style="font-size:12px;color:var(--muted)">${s.mapName} · ${s.modeName}</div>
        </div>
        <div class="settle-grid">
          <div class="settle-stat">生存时间<b>${fmtTime(s.durationSec)}</b></div>
          <div class="settle-stat">斩敌数量<b>${s.kills}</b></div>
          <div class="settle-stat">局内等级<b>Lv.${s.level}</b></div>
          <div class="settle-stat">精英斩杀<b>${s.eliteKills}</b></div>
          <div class="settle-stat">首领斩杀<b>${s.bossKills}</b></div>
          <div class="settle-stat">获得金币<b>+${s.gold}</b></div>
          <div class="settle-stat">获得魂石<b>+${s.soul}</b></div>
          <div class="settle-stat">获得精铁<b>+${s.iron}</b></div>
          <div class="settle-stat">获得将魂<b>+${s.heroSoul}</b></div>
          <div class="settle-stat">宝玉/经验<b>+${s.jade}/${s.runXp}</b></div>
        </div>
        <div class="info-kv" style="margin-bottom:4px;">本局最佳技能：<strong>${s.bestSkill}</strong></div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <span style="font-size:11px;color:var(--gold)">战利品：</span>${gearHtml}
        </div>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button class="plaque-btn primary" id="s-retry" style="min-width:130px;">再次挑战</button>
          <button class="plaque-btn" id="s-city" style="min-width:130px;">返回主城</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.overlayEl);
    this.overlayEl.querySelector("#s-retry").addEventListener("click", () => {
      this.clearOverlay();
      this.cb.onRestart?.();
    });
    this.overlayEl.querySelector("#s-city").addEventListener("click", () => {
      this.clearOverlay();
      this.engine.returnToCity();
    });
  }
}
