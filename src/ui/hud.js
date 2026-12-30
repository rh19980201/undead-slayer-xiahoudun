// Clean Mobile ARPG In-Battle HUD with radial SVG cooldown rings, Musou Ultimate orb, Level-Up, Pause & 3-Star Settlement modals.
import { SCHOOLS, RARITY_COLORS, RARITY_LABELS } from "../data/blessings.js";
import { SKILL_MAP } from "../data/skills.js";
import { STAGES } from "../data/stages.js";
import { getPortraitDataUrl } from "../render/sprites.js";

const CIRC = 2 * Math.PI * 22; // r=22 for 48px-50px orbs
const CIRC_BIG = 2 * Math.PI * 35; // r=35 for 74px attack orb

export class HudManager {
  constructor(root, engine, onReturnLobby) {
    this.root = root;
    this.engine = engine;
    this.onReturnLobby = onReturnLobby;
    this.currentChoices = [];
    this.activeModal = null;
    this.bannerTimer = null;

    this.hudEl = document.createElement("div");
    this.hudEl.className = "hud-root";
    this.hudEl.style.display = "none";

    this.modalEl = document.createElement("div");
    this.modalEl.style.display = "none";

    this.bannerEl = document.createElement("div");
    this.bannerEl.style.display = "none";

    this.root.appendChild(this.hudEl);
    this.root.appendChild(this.modalEl);
    this.root.appendChild(this.bannerEl);

    this.buildHudShell();
  }

  buildHudShell() {
    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="hud-hero-card">
          <img class="hud-avatar" src="${getPortraitDataUrl("hero")}" alt="夏侯惇" />
          <div class="hud-bars">
            <div class="hud-name-line">
              <span id="h-stage">长坂荒冢</span>
              <span class="lv" id="h-lv">Lv.1</span>
            </div>
            <div class="bar-track">
              <div class="bar-trail" id="h-hp-trail" style="width:100%"></div>
              <div class="bar-fill-hp" id="h-hp-fill" style="width:100%"></div>
              <div class="bar-lbl" id="h-hp-lbl">165/165</div>
            </div>
            <div class="bar-track bar-xp">
              <div class="bar-fill-xp" id="h-xp-fill" style="width:0%"></div>
            </div>
            <div class="hud-sub-line">
              <span>波 <strong id="h-wave">1/3</strong></span>
              <span>斩 <strong id="h-kills">0</strong></span>
              <span style="color:#38e0b0">玉 <strong id="h-jade">0</strong></span>
            </div>
          </div>
        </div>

        <div class="hud-tr">
          <div class="hud-btns">
            <button class="icon-pill" id="h-auto">手操</button>
            <button class="icon-pill" id="h-mute">音</button>
            <button class="icon-pill" id="h-pause">停</button>
          </div>
          <div class="hud-combo" id="h-combo-box" style="display:none">
            <div class="combo-val" id="h-combo">0</div>
            <div class="combo-lbl">连斩</div>
          </div>
        </div>
      </div>

      <div class="boss-bar-wrap" id="h-boss" style="display:none">
        <div class="boss-bar-head">
          <span style="color:#ffb3a3" id="h-boss-name"></span>
          <span style="color:#d9a952;font-size:10px" id="h-boss-title"></span>
        </div>
        <div class="boss-bar-track">
          <div class="boss-bar-fill" id="h-boss-fill" style="width:100%"></div>
        </div>
      </div>

      <div class="hint-left">左屏滑动走位 · 轻划瞬闪</div>

      <div class="touch-controls">
        <button class="orb-btn orb-s0" id="orb-s0" aria-label="技能1">
          <svg class="orb-ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="3"/><circle id="ring-s0" cx="24" cy="24" r="22" fill="none" stroke="#f2561d" stroke-width="3" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>
          <span id="ico-s0" style="display:flex"></span>
          <div class="orb-cd" id="cd-s0" style="display:none"></div>
        </button>

        <button class="orb-btn orb-s1" id="orb-s1" aria-label="技能2">
          <svg class="orb-ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="3"/><circle id="ring-s1" cx="24" cy="24" r="22" fill="none" stroke="#48b6f7" stroke-width="3" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>
          <span id="ico-s1" style="display:flex"></span>
          <div class="orb-cd" id="cd-s1" style="display:none"></div>
        </button>

        <button class="orb-btn orb-s2" id="orb-s2" aria-label="技能3">
          <svg class="orb-ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="3"/><circle id="ring-s2" cx="24" cy="24" r="22" fill="none" stroke="#2be0bd" stroke-width="3" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>
          <span id="ico-s2" style="display:flex"></span>
          <div class="orb-cd" id="cd-s2" style="display:none"></div>
        </button>

        <button class="orb-btn orb-ult" id="orb-ult" aria-label="无双大招">
          <svg class="orb-ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="3"/><circle id="ring-ult" cx="24" cy="24" r="22" fill="none" stroke="#ffe066" stroke-width="3.5" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}"/></svg>
          <span id="lbl-ult">无双</span>
        </button>

        <button class="orb-btn orb-dash" id="orb-dash" aria-label="瞬闪">
          <svg class="orb-ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="3"/><circle id="ring-dash" cx="24" cy="24" r="22" fill="none" stroke="#38e0b0" stroke-width="3" stroke-dasharray="${CIRC}" stroke-dashoffset="0"/></svg>
          <span style="font-size:14px;font-weight:900">闪</span>
        </button>

        <button class="orb-btn orb-attack" id="orb-atk" aria-label="斩击">
          <svg class="orb-ring" viewBox="0 0 74 74"><circle cx="37" cy="37" r="35" fill="none" stroke="rgba(255,224,102,0.22)" stroke-width="3.5"/><circle id="ring-atk" cx="37" cy="37" r="35" fill="none" stroke="#ffe066" stroke-width="3.5" stroke-dasharray="${CIRC_BIG}" stroke-dashoffset="${CIRC_BIG}"/></svg>
          <span>斩</span>
        </button>
      </div>
    `;

    // Bind ergonomic touch orb events (preventDefault stops zoom/scroll during frantic taps!)
    const bindOrb = (sel, onDown, onUp = null) => {
      const el = this.hudEl.querySelector(sel);
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onDown();
      });
      if (onUp) {
        el.addEventListener("pointerup", (e) => {
          e.preventDefault();
          onUp();
        });
        el.addEventListener("pointercancel", () => onUp());
        el.addEventListener("pointerleave", () => onUp());
      }
    };

    bindOrb("#orb-atk", () => this.engine.pressAttack(), () => this.engine.releaseAttack());
    bindOrb("#orb-dash", () => this.engine.pressDash());
    bindOrb("#orb-s0", () => this.engine.castEquippedSkill(0));
    bindOrb("#orb-s1", () => this.engine.castEquippedSkill(1));
    bindOrb("#orb-s2", () => this.engine.castEquippedSkill(2));
    bindOrb("#orb-ult", () => this.engine.castUltimate());

    this.hudEl.querySelector("#h-pause").addEventListener("click", () => this.engine.togglePause());
    this.hudEl.querySelector("#h-mute").addEventListener("click", () => {
      this.engine.sfx.toggleMute();
      this.engine.emitHud();
    });
    this.hudEl.querySelector("#h-auto").addEventListener("click", () => this.engine.toggleAutoAttack());
  }

  onStateChange(state) {
    this.modalEl.style.display = "none";
    this.activeModal = null;
    if (state === "lobby") {
      this.hudEl.style.display = "none";
    } else if (state === "playing") {
      this.hudEl.style.display = "block";
    } else if (state === "paused") {
      this.openPause();
    }
  }

  showBanner(title, sub) {
    this.bannerEl.style.display = "block";
    this.bannerEl.className = "banner";
    this.bannerEl.innerHTML = `<div class="banner-t">${title}</div><div class="banner-s">${sub}</div>`;
    void this.bannerEl.offsetWidth;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => (this.bannerEl.style.display = "none"), 2200);
  }

  updateHud(d) {
    const q = (s) => this.hudEl.querySelector(s);
    q("#h-stage").textContent = d.stageName;
    q("#h-lv").textContent = `Lv.${d.level}`;
    const hpPct = Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100));
    const trPct = Math.max(0, Math.min(100, (d.hpTrail / d.maxHp) * 100));
    q("#h-hp-fill").style.width = `${hpPct}%`;
    q("#h-hp-trail").style.width = `${trPct}%`;
    q("#h-hp-lbl").textContent = `${Math.ceil(d.hp)}/${d.maxHp}`;
    q("#h-xp-fill").style.width = `${Math.min(100, (d.xp / d.xpNext) * 100)}%`;
    q("#h-wave").textContent = `${d.wave}/${d.waveTotal}`;
    q("#h-kills").textContent = `${d.totalKills}`;
    q("#h-jade").textContent = `${d.jade}`;

    q("#h-auto").textContent = d.autoAttack ? "自动" : "手操";
    q("#h-mute").textContent = d.muted ? "静" : "音";

    if (d.combo >= 2) {
      q("#h-combo-box").style.display = "block";
      q("#h-combo").textContent = `${d.combo}`;
    } else {
      q("#h-combo-box").style.display = "none";
    }

    // Charge ring on attack orb
    q("#ring-atk").style.strokeDashoffset = `${CIRC_BIG * (1 - d.chargePct)}`;

    // Dash charges ring
    q("#ring-dash").style.strokeDashoffset = `${CIRC * (1 - d.dashCharges / 2)}`;

    // Equipped 3 skill orbs with radial SVG progress
    for (let i = 0; i < 3; i++) {
      const sk = SKILL_MAP[d.skillIds[i]];
      if (!sk) continue;
      const ico = q(`#ico-s${i}`);
      if (ico.dataset.sid !== sk.id) {
        ico.dataset.sid = sk.id;
        ico.style.color = sk.color;
        ico.innerHTML = `<span class="orb-icon" style="display:flex;width:22px;height:22px">${sk.icon}</span>`;
      }
      const cd = d.skillCd[i];
      const maxCd = d.skillMaxCd[i] || 6;
      const cdEl = q(`#cd-s${i}`);
      const ring = q(`#ring-s${i}`);
      ring.setAttribute("stroke", sk.color);
      if (cd > 0.05) {
        cdEl.style.display = "flex";
        cdEl.textContent = cd.toFixed(1);
        ring.style.strokeDashoffset = `${CIRC * (cd / maxCd)}`;
      } else {
        cdEl.style.display = "none";
        ring.style.strokeDashoffset = "0";
      }
    }

    // Ultimate Rage Orb
    const ultBtn = q("#orb-ult");
    const ultRing = q("#ring-ult");
    ultRing.style.strokeDashoffset = `${CIRC * (1 - d.rage / 100)}`;
    if (d.rage >= 100) {
      ultBtn.classList.add("ready");
      q("#lbl-ult").textContent = "无双!";
    } else {
      ultBtn.classList.remove("ready");
      q("#lbl-ult").textContent = `${Math.floor(d.rage)}%`;
    }

    // Boss bar
    const bossWrap = q("#h-boss");
    if (d.boss) {
      bossWrap.style.display = "block";
      q("#h-boss-name").textContent = `${d.boss.name}${d.boss.phase === 2 ? " · 狂暴" : ""}`;
      q("#h-boss-title").textContent = d.boss.title;
      q("#h-boss-fill").style.width = `${Math.max(0, (d.boss.hp / d.boss.maxHp) * 100)}%`;
    } else {
      bossWrap.style.display = "none";
    }
  }

  openLevelUp(choices, level, owned) {
    this.currentChoices = choices;
    this.activeModal = "levelup";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    this.modalEl.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">战魂晋阶 · Lv.${level}</div>
        <div class="modal-sub">点选一项武魂词条（桌面可按 1/2/3）</div>
        <div class="choice-list" id="c-list"></div>
      </div>
    `;
    const list = this.modalEl.querySelector("#c-list");
    choices.forEach((b, idx) => {
      const curLv = owned[b.id] ?? 0;
      const sc = SCHOOLS[b.school];
      const rc = RARITY_COLORS[b.rarity];
      const btn = document.createElement("button");
      btn.className = "choice-card";
      btn.style.borderColor = rc;
      btn.innerHTML = `
        <div class="choice-top">
          <span class="school-tag" style="background:${sc.color}">${sc.name}</span>
          <span style="color:${rc};font-weight:800">${RARITY_LABELS[b.rarity]} · [${idx + 1}]</span>
        </div>
        <div class="choice-name">${b.name} <small style="color:#bfb095;font-size:11px">Lv.${curLv + 1}</small></div>
        <div class="choice-desc">${b.desc(curLv + 1)}</div>
      `;
      btn.addEventListener("click", () => this.engine.selectBlessing(b.id));
      list.appendChild(btn);
    });
  }

  quickPick(idx) {
    if (this.activeModal !== "levelup") return;
    if (this.currentChoices[idx]) this.engine.selectBlessing(this.currentChoices[idx].id);
  }

  openPause() {
    this.activeModal = "paused";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    this.modalEl.innerHTML = `
      <div class="modal-card" style="max-width:340px;text-align:center">
        <div class="modal-title">暂歇整军</div>
        <div class="modal-sub">${this.engine.currentStage.name}</div>
        <div class="modal-actions">
          <button class="tk-btn tk-btn-cta" id="p-resume">继续征战</button>
          <button class="tk-btn" id="p-restart">重开本关</button>
          <button class="tk-btn" id="p-map">选关舆图</button>
          <button class="tk-btn" id="p-home">返回大厅</button>
        </div>
      </div>
    `;
    this.modalEl.querySelector("#p-resume").addEventListener("click", () => this.engine.togglePause());
    this.modalEl.querySelector("#p-restart").addEventListener("click", () => {
      if (this.engine.isEndless) this.engine.startEndless();
      else this.engine.startStage(this.engine.currentStage.id, this.engine.difficulty);
    });
    this.modalEl.querySelector("#p-map").addEventListener("click", () => this.onReturnLobby?.("map"));
    this.modalEl.querySelector("#p-home").addEventListener("click", () => this.onReturnLobby?.("home"));
  }

  openGameOver(victory, s) {
    this.activeModal = "gameover";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    const starsHtml = victory
      ? `<div class="sum-stars">${[0, 1, 2].map((i) => (i < (s.stars ?? 1) ? "★" : `<span class="off">★</span>`)).join("")}</div>`
      : "";
    const nextStage = s.hasNextStage ? STAGES[s.stageId + 1] : null;

    this.modalEl.innerHTML = `
      <div class="modal-card" style="max-width:380px">
        <div class="modal-title" style="color:${victory ? "#ffe066" : "#f24b38"}">
          ${victory ? "大破敌将 · 凯旋" : "力竭陨落"}
        </div>
        ${starsHtml}
        <div class="modal-sub">${s.stageName}${s.difficulty === "hell" ? "（炼狱）" : ""}${s.bonusJade ? ` · 首通 +${s.bonusJade} 魂玉` : ""}</div>
        <div class="sum-grid">
          <div class="sum-box"><div class="sum-val">${s.kills}</div><div class="sum-k">本局斩敌</div></div>
          <div class="sum-box"><div class="sum-val">${s.maxCombo}</div><div class="sum-k">最高连斩</div></div>
          <div class="sum-box"><div class="sum-val" style="color:#38e0b0">+${s.jadeEarned}</div><div class="sum-k">获得魂玉</div></div>
          <div class="sum-box"><div class="sum-val">+${s.goldEarned}</div><div class="sum-k">获得铜钱</div></div>
        </div>
        <div class="modal-actions">
          ${nextStage ? `<button class="tk-btn tk-btn-cta" id="g-next">下一关 · ${nextStage.name}</button>` : ""}
          <button class="tk-btn ${nextStage ? "" : "tk-btn-cta"}" id="g-retry">再战本关</button>
          <button class="tk-btn" id="g-map">九州舆图</button>
          <button class="tk-btn" id="g-soul">武魂强化</button>
        </div>
      </div>
    `;

    if (nextStage) {
      this.modalEl.querySelector("#g-next").addEventListener("click", () => {
        this.engine.startStage(nextStage.id, this.engine.difficulty);
      });
    }
    this.modalEl.querySelector("#g-retry").addEventListener("click", () => {
      if (this.engine.isEndless) this.engine.startEndless();
      else this.engine.startStage(s.stageId, s.difficulty);
    });
    this.modalEl.querySelector("#g-map").addEventListener("click", () => this.onReturnLobby?.("map"));
    this.modalEl.querySelector("#g-soul").addEventListener("click", () => this.onReturnLobby?.("soul"));
  }
}
