// V4.1 Forced-Landscape Battle HUD featuring real hand-painted circular skill orbs,
// chibi hero & boss portraits, touch joystick, Level-Up war-scroll cards with painted icons,
// Pause overlay, and 10-metric Settlement.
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
    this.overlayEl = null;
    this.toastEl = null;
    this.toastTimer = null;
    this.joyActiveId = null;
    this.lastHeroKey = null;
  }

  mount() {
    this.unmount();
    this.el = document.createElement("div");
    this.el.className = "hud-root";
    this.el.innerHTML = `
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

      <div class="hud-tc">
        <div class="xp-wrap">
          <span class="lv-seal" id="hud-lv">Lv.1</span>
          <div class="xp-track"><div class="xp-fill" id="hud-xp-fill" style="width:0%"></div></div>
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
        </div>
        <div class="combo-badge hidden" id="hud-combo">0 连斩</div>
        <div class="super-badge hidden" id="hud-super">无双觉醒 8.0s</div>
        <div class="combo-synergy-strip" id="hud-synergies"></div>
      </div>

      <div class="joy-zone" id="joy-zone">
        <div class="joy-base" id="joy-base"><div class="joy-knob" id="joy-knob"></div></div>
      </div>

      <div class="hud-br">
        <button class="action-orb orb-atk" id="orb-atk" aria-label="普攻">
          <img class="orb-icon-img" src="${SKILL_ICONS.atk}" alt="斩" />
          <span class="orb-label">斩</span>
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

    this.el.querySelector("#btn-pause").addEventListener("click", () => this.engine.togglePause());
    this.el.querySelector("#btn-hud-mute").addEventListener("click", () => {
      this.engine.sfx.toggleMute();
      this.engine.save.muted = this.engine.sfx.muted;
      writeSave(this.engine.save);
      this.el.querySelector("#btn-hud-mute").textContent = this.engine.sfx.muted ? "静" : "音";
    });
    this.el.querySelector("#orb-atk").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerAttack(); });
    this.el.querySelector("#orb-s1").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerSkill(0); });
    this.el.querySelector("#orb-s2").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerSkill(1); });
    this.el.querySelector("#orb-s3").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerSkill(2); });
    this.el.querySelector("#orb-dodge").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerDodge(); });
    this.el.querySelector("#orb-ult").addEventListener("pointerdown", (e) => { e.preventDefault(); this.engine.triggerUlt(); });

    this.bindJoystick();
    this.lastHeroKey = null;
  }

  unmount() {
    this.clearOverlay();
    if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    if (this.el) { this.el.remove(); this.el = null; }
  }

  bindJoystick() {
    const zone = this.el.querySelector("#joy-zone");
    const knob = this.el.querySelector("#joy-knob");
    const updateFromEvent = (ev) => {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = ev.clientX - cx;
      let dy = ev.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.engine.setJoystick(dx / maxR, dy / maxR);
    };

    zone.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      this.joyActiveId = ev.pointerId;
      zone.setPointerCapture(ev.pointerId);
      updateFromEvent(ev);
    });
    zone.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== this.joyActiveId) return;
      updateFromEvent(ev);
    });
    const end = (ev) => {
      if (ev.pointerId !== this.joyActiveId) return;
      this.joyActiveId = null;
      knob.style.transform = "translate(0px, 0px)";
      this.engine.setJoystick(0, 0);
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
  }

  update(d) {
    if (!this.el) return;
    const skinId = this.engine.save.heroSkin || "default";
    const heroKey = `${d.hero.id}_${skinId}`;
    if (this.lastHeroKey !== heroKey) {
      this.lastHeroKey = heroKey;
      this.el.querySelector("#hud-hero-img").src = getHeroPortraitUrl(d.hero.id, skinId);
      this.el.querySelector("#hud-hero-name").textContent = d.hero.name;
      for (let i = 0; i < 3; i++) {
        const sk = d.hero.skills[i];
        const img = this.el.querySelector(`#ic-s${i + 1}`);
        img.src = sk?.iconUrl ?? getSkillIconUrl(sk?.id);
        img.alt = sk?.name ?? `技${i + 1}`;
      }
      const ultImg = this.el.querySelector("#ic-ult");
      ultImg.src = d.hero.ultimate?.iconUrl ?? getSkillIconUrl(d.hero.ultimate?.id);
    }

    this.el.querySelector("#hud-hp-num").textContent = `${d.hp}/${d.maxHp}${d.shield > 0 ? `+${d.shield}` : ""}`;
    this.el.querySelector("#hud-hp-fill").style.width = `${Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100))}%`;
    this.el.querySelector("#hud-sh-fill").style.width = `${Math.max(0, Math.min(100, (d.shield / d.maxHp) * 100))}%`;

    const rageFill = this.el.querySelector("#hud-rage-fill");
    rageFill.style.width = d.superLeft > 0 ? `${(d.superLeft / 8) * 100}%` : `${d.rage}%`;
    rageFill.classList.toggle("super", d.superLeft > 0);

    this.el.querySelector("#hud-lv").textContent = `Lv.${d.level}`;
    this.el.querySelector("#hud-xp-fill").style.width = `${Math.min(100, (d.xp / d.xpNext) * 100)}%`;
    this.el.querySelector("#hud-time").textContent = fmtTime(d.time);
    this.el.querySelector("#hud-kills").textContent = d.kills;
    this.el.querySelector("#btn-hud-mute").textContent = d.muted ? "静" : "音";

    const comboEl = this.el.querySelector("#hud-combo");
    if (d.combo >= 3) {
      comboEl.textContent = `${d.combo} 连斩`;
      comboEl.classList.remove("hidden");
    } else comboEl.classList.add("hidden");

    const supEl = this.el.querySelector("#hud-super");
    if (d.superLeft > 0) {
      supEl.textContent = `无双觉醒 ${d.superLeft.toFixed(1)}s`;
      supEl.classList.remove("hidden");
    } else supEl.classList.add("hidden");

    this.el.querySelector("#hud-synergies").innerHTML = (d.combos ?? []).map((n) => `<span class="syn-chip">${n}</span>`).join("");

    // Cooldowns
    for (let i = 0; i < 3; i++) {
      const m = this.el.querySelector(`#cd-s${i + 1}`);
      if (d.cds[i] > 0.05) {
        m.textContent = d.cds[i].toFixed(1);
        m.classList.remove("hidden");
      } else m.classList.add("hidden");
    }
    const cdDodge = this.el.querySelector("#cd-dodge");
    if (d.dodgeCd > 0.05) {
      cdDodge.textContent = d.dodgeCd.toFixed(1);
      cdDodge.classList.remove("hidden");
    } else cdDodge.classList.add("hidden");

    const ultBtn = this.el.querySelector("#orb-ult");
    const ultLbl = this.el.querySelector("#ult-lbl");
    const ready = d.rage >= 100;
    ultBtn.classList.toggle("ready", ready);
    ultLbl.textContent = ready ? "无双" : `${d.rage}%`;

    // Boss bar
    const bw = this.el.querySelector("#hud-boss-wrap");
    if (d.boss) {
      bw.classList.remove("hidden");
      const info = getBossPortraitInfo(d.boss.type);
      const bi = this.el.querySelector("#hud-boss-img");
      bi.src = info.src;
      bi.className = `boss-mini-img chibi-frame ${info.cls}`;
      this.el.querySelector("#hud-boss-name").textContent = `${d.boss.name}${d.boss.enraged ? "·狂暴" : ""}`;
      this.el.querySelector("#hud-boss-hp").textContent = `${d.boss.hp}/${d.boss.maxHp}`;
      this.el.querySelector("#hud-boss-fill").style.width = `${Math.max(0, (d.boss.hp / d.boss.maxHp) * 100)}%`;
    } else {
      bw.classList.add("hidden");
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
    }, 2600);
  }

  clearOverlay() {
    if (this.overlayEl) { this.overlayEl.remove(); this.overlayEl = null; }
  }

  showPause(isPaused) {
    this.clearOverlay();
    if (!isPaused) return;
    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "modal-backdrop";
    this.overlayEl.innerHTML = `
      <div class="settle-box" style="max-width:340px;text-align:center;">
        <div class="modal-title" style="margin-bottom:12px;">战局暂停</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="plaque-btn primary" id="p-resume">继续杀敌</button>
          <button class="plaque-btn" id="p-restart">重新开始</button>
          <button class="plaque-btn" id="p-city">返回主城</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.overlayEl);
    this.overlayEl.querySelector("#p-resume").addEventListener("click", () => this.engine.togglePause());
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
