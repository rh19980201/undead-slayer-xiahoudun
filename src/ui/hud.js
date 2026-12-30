// Game UI manager: title screen, live HUD, level-up 3-choice cards, camp upgrades, pause & settlement modals.
import { SCHOOLS, RARITY_COLORS, RARITY_LABELS } from "../data/blessings.js";
import { CAMP_UPGRADES, getUpgradeCost } from "../data/meta.js";
import { FX_IDS } from "../vfx/catalog.js";

export class HudManager {
  constructor(root, engine, onOpenLab) {
    this.root = root;
    this.engine = engine;
    this.onOpenLab = onOpenLab;
    this.currentChoices = [];
    this.activeModal = null;
    this.hudRefs = null;
    this.bannerTimer = null;

    this.buildContainers();
  }

  buildContainers() {
    this.titleEl = document.createElement("div");
    this.hudEl = document.createElement("div");
    this.hudEl.className = "hud-root";
    this.hudEl.style.display = "none";
    this.modalEl = document.createElement("div");
    this.modalEl.style.display = "none";
    this.bannerEl = document.createElement("div");
    this.bannerEl.style.display = "none";

    this.root.appendChild(this.hudEl);
    this.root.appendChild(this.titleEl);
    this.root.appendChild(this.modalEl);
    this.root.appendChild(this.bannerEl);

    this.renderTitle();
    this.buildHudShell();
  }

  renderTitle() {
    const m = this.engine.meta;
    this.titleEl.className = "title-screen";
    this.titleEl.innerHTML = `
      <div class="title-header">
        <div class="title-sub">无双肉鸽 · 像素动作</div>
        <h1 class="title-main">亡灵杀手：<span>夏侯惇</span></h1>
        <div class="title-meta">
          魂玉 <strong style="color:#44d4a6">${m.jade}</strong> · 最高波次 ${m.bestWave || 0} · 累计斩敌 ${m.totalKills || 0}
        </div>
      </div>

      <div>
        <div class="title-actions">
          <button class="btn btn-primary" id="btn-start">开始征战</button>
          <button class="btn" id="btn-camp">魂玉营地</button>
          <button class="btn" id="btn-lab">特效工坊 (${FX_IDS.length})</button>
        </div>
        <div class="title-footer">
          <div>
            键鼠：<span class="key-chip">WASD</span> 移动
            <span class="key-chip">左键/J</span> 连斩（长按蓄力重劈）
            <span class="key-chip">空格/右键</span> 闪避弹反
            <span class="key-chip">Q</span><span class="key-chip">E</span><span class="key-chip">R</span> 绝技
          </div>
          <div>
            特效引擎由开源 <strong style="color:#c69c53">patch-gg/pixelfx</strong>（244 种纯代码像素特效）实时驱动 · MIT License
          </div>
        </div>
      </div>
    `;

    this.titleEl.querySelector("#btn-start").addEventListener("click", () => {
      this.engine.startNewRun(false);
    });
    this.titleEl.querySelector("#btn-camp").addEventListener("click", () => {
      this.openCamp();
    });
    this.titleEl.querySelector("#btn-lab").addEventListener("click", () => {
      this.titleEl.style.display = "none";
      this.onOpenLab?.();
    });
  }

  buildHudShell() {
    this.hudEl.innerHTML = `
      <div class="hud-tl">
        <div class="hud-hero-row">
          <span class="hud-hero-name">夏侯惇 · 曹魏独眼</span>
          <span class="hud-lv" id="hud-lv">Lv.1</span>
        </div>
        <div class="bar-track">
          <div class="bar-trail" id="hud-hp-trail" style="width:100%"></div>
          <div class="bar-fill-hp" id="hud-hp-fill" style="width:100%"></div>
          <div class="bar-label" id="hud-hp-text">140 / 140</div>
        </div>
        <div class="bar-track bar-xp">
          <div class="bar-fill-xp" id="hud-xp-fill" style="width:0%"></div>
        </div>
        <div class="hud-stats">
          <span id="hud-stage">长坂鬼蜮</span>
          <span>波次 <strong id="hud-wave">1/3</strong></span>
          <span>斩敌 <strong id="hud-kills">0</strong></span>
          <span>魂玉 <strong class="jade" id="hud-jade">0</strong></span>
        </div>
        <div class="school-pips" id="hud-schools"></div>
        <div class="synergy-row" id="hud-synergies"></div>
      </div>

      <div class="hud-tc" id="hud-boss-area" style="display:none">
        <div class="boss-wrap">
          <div class="boss-head">
            <span class="boss-name" id="boss-name"></span>
            <span class="boss-title" id="boss-title"></span>
          </div>
          <div class="boss-track">
            <div class="boss-fill" id="boss-fill" style="width:100%"></div>
          </div>
        </div>
      </div>

      <div class="hud-tr">
        <div class="hud-tools">
          <button class="btn btn-sm" id="hud-mode" title="切换操控模式">键鼠</button>
          <button class="btn btn-sm" id="hud-auto" title="自动攻击 (F)">手操</button>
          <button class="btn btn-sm" id="hud-mute" title="静音 (M)">音效</button>
          <button class="btn btn-sm" id="hud-pause" title="暂停 (Esc)">暂停</button>
        </div>
        <div class="combo-box" id="hud-combo-box" style="display:none">
          <div class="combo-num" id="hud-combo">0</div>
          <div class="combo-label">连斩</div>
        </div>
      </div>

      <div class="hud-bottom">
        <button class="skill-btn ready" id="skill-Q">
          <span class="skill-key">Q</span>
          <span class="skill-name">烈焰斩</span>
          <span class="skill-tag">火环</span>
          <div class="skill-cd-mask" id="cd-Q" style="display:none"></div>
        </button>
        <button class="skill-btn ready" id="skill-E">
          <span class="skill-key">E</span>
          <span class="skill-name">雷霜爆</span>
          <span class="skill-tag">冰雷</span>
          <div class="skill-cd-mask" id="cd-E" style="display:none"></div>
        </button>
        <button class="skill-btn ready" id="skill-R">
          <span class="skill-key">R</span>
          <span class="skill-name">破军无双</span>
          <span class="skill-tag">绝技</span>
          <div class="skill-cd-mask" id="cd-R" style="display:none"></div>
        </button>
        <div class="dash-pips">
          <span>瞬闪 (空格)</span>
          <div class="pip-row">
            <div class="dash-pip full" id="dash-0"></div>
            <div class="dash-pip full" id="dash-1"></div>
          </div>
        </div>
      </div>
    `;

    this.hudEl.querySelector("#skill-Q").addEventListener("click", () => this.engine.triggerSkill("Q"));
    this.hudEl.querySelector("#skill-E").addEventListener("click", () => this.engine.triggerSkill("E"));
    this.hudEl.querySelector("#skill-R").addEventListener("click", () => this.engine.triggerSkill("R"));
    this.hudEl.querySelector("#hud-pause").addEventListener("click", () => this.engine.togglePause());
    this.hudEl.querySelector("#hud-mute").addEventListener("click", () => {
      this.engine.sfx.toggleMute();
      this.engine.emitHud();
    });
    this.hudEl.querySelector("#hud-auto").addEventListener("click", () => this.engine.toggleAutoAttack());
    this.hudEl.querySelector("#hud-mode").addEventListener("click", () => {
      const next = this.engine.controlMode === "desktop" ? "classic" : "desktop";
      this.engine.setControlMode(next);
    });

    this.hudRefs = {
      lv: this.hudEl.querySelector("#hud-lv"),
      hpFill: this.hudEl.querySelector("#hud-hp-fill"),
      hpTrail: this.hudEl.querySelector("#hud-hp-trail"),
      hpText: this.hudEl.querySelector("#hud-hp-text"),
      xpFill: this.hudEl.querySelector("#hud-xp-fill"),
      stage: this.hudEl.querySelector("#hud-stage"),
      wave: this.hudEl.querySelector("#hud-wave"),
      kills: this.hudEl.querySelector("#hud-kills"),
      jade: this.hudEl.querySelector("#hud-jade"),
      schools: this.hudEl.querySelector("#hud-schools"),
      synergies: this.hudEl.querySelector("#hud-synergies"),
      bossArea: this.hudEl.querySelector("#hud-boss-area"),
      bossName: this.hudEl.querySelector("#boss-name"),
      bossTitle: this.hudEl.querySelector("#boss-title"),
      bossFill: this.hudEl.querySelector("#boss-fill"),
      comboBox: this.hudEl.querySelector("#hud-combo-box"),
      combo: this.hudEl.querySelector("#hud-combo"),
      mode: this.hudEl.querySelector("#hud-mode"),
      auto: this.hudEl.querySelector("#hud-auto"),
      mute: this.hudEl.querySelector("#hud-mute"),
      dash0: this.hudEl.querySelector("#dash-0"),
      dash1: this.hudEl.querySelector("#dash-1"),
    };
  }

  onStateChange(state) {
    this.modalEl.style.display = "none";
    this.activeModal = null;

    if (state === "title") {
      this.hudEl.style.display = "none";
      this.renderTitle();
      this.titleEl.style.display = "flex";
    } else if (state === "playing") {
      this.titleEl.style.display = "none";
      this.hudEl.style.display = "block";
    } else if (state === "paused") {
      this.openPause();
    }
  }

  showBanner(title, sub) {
    this.bannerEl.style.display = "block";
    this.bannerEl.className = "banner";
    this.bannerEl.innerHTML = `<div class="banner-title">${title}</div><div class="banner-sub">${sub}</div>`;
    // Force animation restart
    void this.bannerEl.offsetWidth;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.style.display = "none";
    }, 2500);
  }

  updateHud(d) {
    if (!this.hudRefs) return;
    const r = this.hudRefs;
    r.lv.textContent = `Lv.${d.level}`;
    const hpPct = Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100));
    const trPct = Math.max(0, Math.min(100, (d.hpTrail / d.maxHp) * 100));
    r.hpFill.style.width = `${hpPct}%`;
    r.hpTrail.style.width = `${trPct}%`;
    r.hpText.textContent = `${Math.ceil(d.hp)} / ${d.maxHp}`;
    r.xpFill.style.width = `${Math.min(100, (d.xp / d.xpNext) * 100)}%`;

    r.stage.textContent = d.stageName;
    r.wave.textContent = `${d.wave}/${d.waveTotal}`;
    r.kills.textContent = `${d.totalKills}`;
    r.jade.textContent = `${d.jade}`;

    if (d.combo >= 2) {
      r.comboBox.style.display = "block";
      r.combo.textContent = `${d.combo}`;
    } else {
      r.comboBox.style.display = "none";
    }

    r.mode.textContent = d.controlMode === "desktop" ? "键鼠" : "单指";
    r.auto.textContent = d.autoAttack ? "自动" : "手操";
    r.mute.textContent = d.muted ? "静音" : "音效";

    r.dash0.className = `dash-pip ${d.dashCharges >= 1 ? "full" : ""}`;
    r.dash1.className = `dash-pip ${d.dashCharges >= 2 ? "full" : ""}`;

    for (const k of ["Q", "E", "R"]) {
      const mask = this.hudEl.querySelector(`#cd-${k}`);
      const btn = this.hudEl.querySelector(`#skill-${k}`);
      const cd = d.skillCd[k];
      if (cd > 0.05) {
        mask.style.display = "flex";
        mask.textContent = cd.toFixed(1);
        btn.classList.remove("ready");
      } else {
        mask.style.display = "none";
        btn.classList.add("ready");
      }
    }

    if (d.boss) {
      r.bossArea.style.display = "block";
      r.bossName.textContent = `${d.boss.name}${d.boss.phase === 2 ? " · 狂暴" : ""}`;
      r.bossTitle.textContent = d.boss.title;
      r.bossFill.style.width = `${Math.max(0, (d.boss.hp / d.boss.maxHp) * 100)}%`;
    } else {
      r.bossArea.style.display = "none";
    }

    r.schools.innerHTML = Object.entries(d.schoolCounts)
      .filter(([, n]) => n > 0)
      .map(
        ([k, n]) =>
          `<span class="school-pip" style="color:${SCHOOLS[k].color}">${SCHOOLS[k].badge}×${n}</span>`
      )
      .join("");

    r.synergies.innerHTML = d.synergies
      .map((s) => `<span class="syn-badge" title="${s.desc}">羁绊 · ${s.name}</span>`)
      .join("");
  }

  openLevelUp(choices, level, owned) {
    this.currentChoices = choices;
    this.activeModal = "levelup";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    this.modalEl.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">战魂晋阶 · Lv.${level}</div>
        <div class="modal-sub">择一武魂词条（可按数字键 1 / 2 / 3 快速选取）</div>
        <div class="choice-grid" id="choice-grid"></div>
      </div>
    `;
    const grid = this.modalEl.querySelector("#choice-grid");
    choices.forEach((b, idx) => {
      const curLv = owned[b.id] ?? 0;
      const nextLv = curLv + 1;
      const sc = SCHOOLS[b.school];
      const rarCol = RARITY_COLORS[b.rarity];
      const card = document.createElement("button");
      card.className = "choice-card";
      card.style.borderColor = rarCol;
      card.innerHTML = `
        <div class="choice-top">
          <span class="choice-school" style="background:${sc.color}">${sc.name}</span>
          <span style="color:${rarCol};font-weight:700">${RARITY_LABELS[b.rarity]}</span>
        </div>
        <div class="choice-name">${b.name}</div>
        <div class="choice-desc">${b.desc(nextLv)}</div>
        <div class="choice-foot">
          <span>${curLv > 0 ? `Lv.${curLv} → Lv.${nextLv}` : "新获 · Lv.1"} / ${b.maxLv}</span>
          <span style="color:#ffd25a">[${idx + 1}]</span>
        </div>
      `;
      card.addEventListener("click", () => {
        this.engine.selectBlessing(b.id);
      });
      grid.appendChild(card);
    });
  }

  quickPick(index) {
    if (this.activeModal !== "levelup") return;
    const ch = this.currentChoices[index];
    if (ch) this.engine.selectBlessing(ch.id);
  }

  openPause() {
    this.activeModal = "paused";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    this.modalEl.innerHTML = `
      <div class="modal-card" style="max-width:420px;text-align:center">
        <div class="modal-title">暂歇整军</div>
        <div class="modal-sub">随时可切换「键鼠」或「单指」操作模式</div>
        <div class="modal-actions">
          <button class="btn btn-primary" id="p-resume">继续征战</button>
          <button class="btn" id="p-restart">重新开局</button>
          <button class="btn" id="p-title">返回主界面</button>
        </div>
      </div>
    `;
    this.modalEl.querySelector("#p-resume").addEventListener("click", () => this.engine.togglePause());
    this.modalEl.querySelector("#p-restart").addEventListener("click", () => this.engine.startNewRun(false));
    this.modalEl.querySelector("#p-title").addEventListener("click", () => this.engine.setState("title"));
  }

  openCamp() {
    const m = this.engine.meta;
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    this.modalEl.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">魂玉营地</div>
        <div class="modal-sub">当前魂玉：<strong style="color:#44d4a6;font-size:16px">${m.jade}</strong>（永久强化，跨局保留）</div>
        <div class="camp-list" id="camp-list"></div>
        <div class="modal-actions">
          <button class="btn btn-primary" id="camp-start">即刻出征</button>
          <button class="btn" id="camp-close">关闭</button>
        </div>
      </div>
    `;
    const list = this.modalEl.querySelector("#camp-list");
    for (const def of CAMP_UPGRADES) {
      const lv = m.upgrades[def.id] ?? 0;
      const maxed = lv >= def.maxLv;
      const cost = getUpgradeCost(def, lv);
      const item = document.createElement("div");
      item.className = "camp-item";
      item.innerHTML = `
        <div class="camp-head">
          <span>${def.name}</span>
          <span style="color:#ffd25a">Lv.${lv}/${def.maxLv}</span>
        </div>
        <div class="camp-desc">${def.desc}</div>
        <button class="btn btn-sm ${!maxed && m.jade >= cost ? "btn-primary" : ""}" ${maxed || m.jade < cost ? "disabled" : ""}>
          ${maxed ? "已满级" : `强化 · ${cost} 魂玉`}
        </button>
      `;
      item.querySelector("button").addEventListener("click", () => {
        if (maxed || m.jade < cost) return;
        this.engine.purchaseUpgrade(def.id);
        setTimeout(() => this.openCamp(), 60);
      });
      list.appendChild(item);
    }
    this.modalEl.querySelector("#camp-close").addEventListener("click", () => {
      this.modalEl.style.display = "none";
      this.renderTitle();
    });
    this.modalEl.querySelector("#camp-start").addEventListener("click", () => {
      this.engine.startNewRun(false);
    });
  }

  openGameOver(victory, s) {
    this.activeModal = "gameover";
    this.modalEl.className = "modal-backdrop";
    this.modalEl.style.display = "flex";
    const synTags = s.synergies.length
      ? s.synergies.map((x) => `<span class="syn-badge">${x.name}</span>`).join(" ")
      : `<span style="color:#b3a48d;font-size:12px">未成型</span>`;
    const blessList = s.blessings
      .map((b) => `<span class="school-pip" style="color:${SCHOOLS[b.def.school].color}">${b.def.name} Lv.${b.lv}</span>`)
      .join(" ");

    this.modalEl.innerHTML = `
      <div class="modal-card">
        <div class="modal-title" style="color:${victory ? "#ffd25a" : "#eb4f42"}">
          ${victory ? "大破鬼神 · 凯旋归营" : "力竭陨落 · 魂归长坂"}
        </div>
        <div class="modal-sub">抵达：${s.stageName}（第 ${s.stage} 幕 · 第 ${s.wave} 波） · Lv.${s.level}</div>
        <div class="summary-grid">
          <div class="stat-box"><div class="stat-val">${s.kills}</div><div class="stat-key">本局斩敌</div></div>
          <div class="stat-box"><div class="stat-val">${s.maxCombo}</div><div class="stat-key">最高连斩</div></div>
          <div class="stat-box"><div class="stat-val">${s.crits}</div><div class="stat-key">暴击次数</div></div>
          <div class="stat-box"><div class="stat-val" style="color:#44d4a6">+${s.jadeEarned}</div><div class="stat-key">获得魂玉</div></div>
        </div>
        <div style="font-size:12px;margin-bottom:8px;color:#b3a48d;">羁绊：${synTags}</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:14px;">${blessList || ""}</div>
        <div class="modal-actions">
          ${victory ? `<button class="btn btn-primary" id="go-endless">继续无尽炼狱</button>` : ""}
          <button class="btn ${victory ? "" : "btn-primary"}" id="go-retry">再战一局</button>
          <button class="btn" id="go-camp">魂玉营地</button>
          <button class="btn" id="go-title">返回主界面</button>
        </div>
      </div>
    `;

    if (victory) {
      this.modalEl.querySelector("#go-endless").addEventListener("click", () => this.engine.continueEndless());
    }
    this.modalEl.querySelector("#go-retry").addEventListener("click", () => this.engine.startNewRun(false));
    this.modalEl.querySelector("#go-camp").addEventListener("click", () => this.openCamp());
    this.modalEl.querySelector("#go-title").addEventListener("click", () => this.engine.setState("title"));
  }
}
