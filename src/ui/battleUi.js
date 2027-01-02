// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Ultra-Clean Portrait Battle HUD & Crowned 3-Choice Popups
const ICONS = {
  dash: `<svg viewBox="0 0 24 24"><path d="M4 12h11M11 6l6 6-6 6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 7h5M3 17h5" stroke="#bae6fd" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  ult: `<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 10-12h-7z" fill="#3b1d02" stroke="#fff7ed" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
};

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export class BattleUiManager {
  constructor(root, engine, callbacks = {}) {
    this.root = root;
    this.engine = engine;
    this.cb = callbacks;
    this.el = null;
    this.modalEl = null;
    this.toastEl = null;
    this.toastTimer = null;
    this.bannerTimer = null;
    this.dom = {};
    this._prev = {};
  }

  mount() {
    this.unmount();
    this._prev = {};
    this.el = document.createElement("div");
    this.el.className = "bhud-root";
    this.el.innerHTML = `
      <header class="bhud-top">
        <div class="xp-bar-wrap">
          <div class="xp-fill" id="b-xp"></div>
          <span class="xp-lv" id="b-lv">Lv.1</span>
        </div>
        <div class="bhud-pills">
          <div class="bpill hp">♥ <b id="b-hp">150/150</b></div>
          <div class="bpill time" id="b-time">02:15</div>
          <div class="bpill-r">
            <div class="bpill">☠ <b id="b-kills">0</b></div>
            <button class="sq-btn" id="b-pause" aria-label="暂停" style="width:30px;height:30px;font-size:12px;">❚❚</button>
          </div>
        </div>
        <div class="boss-bar-wrap hidden" id="b-boss">
          <img id="b-boss-img" alt="首领" />
          <div class="bb-col">
            <div class="bb-lbl"><span id="b-boss-name">首领</span><b id="b-boss-hp">1550</b></div>
            <div class="bb-track"><div class="bb-fill" id="b-boss-fill" style="width:100%"></div></div>
          </div>
        </div>
        <div style="display:flex;justify-content:center;">
          <div class="bhud-banner hidden" id="b-banner"></div>
        </div>
      </header>

      <div class="gesture-hint" id="b-hint">拖动屏幕任意位置移动 · 自动攻击 · 躲避红圈</div>

      <footer class="bhud-bottom">
        <div class="squad-strip" id="b-squad"></div>
        <div class="action-pad">
          <button class="orb-btn orb-dash" id="btn-dash" aria-label="翻滚">
            ${ICONS.dash}
            <span>翻滚</span>
            <div class="orb-cd hidden" id="cd-dash"></div>
          </button>
          <button class="orb-btn orb-ult" id="btn-ult" aria-label="大招">
            ${ICONS.ult}
            <span id="txt-ult">38%</span>
          </button>
        </div>
      </footer>
    `;
    this.root.appendChild(this.el);

    const q = (s) => this.el.querySelector(s);
    this.dom = {
      xp: q("#b-xp"),
      lv: q("#b-lv"),
      hp: q("#b-hp"),
      time: q("#b-time"),
      kills: q("#b-kills"),
      boss: q("#b-boss"),
      bossImg: q("#b-boss-img"),
      bossName: q("#b-boss-name"),
      bossHp: q("#b-boss-hp"),
      bossFill: q("#b-boss-fill"),
      banner: q("#b-banner"),
      hint: q("#b-hint"),
      squad: q("#b-squad"),
      dashCd: q("#cd-dash"),
      ultBtn: q("#btn-ult"),
      ultTxt: q("#txt-ult"),
    };

    q("#b-pause").addEventListener("click", () => this.engine.togglePause());
    q("#btn-dash").addEventListener("click", () => this.engine.triggerDash());
    q("#btn-ult").addEventListener("click", () => this.engine.triggerUltimate());
  }

  unmount() {
    if (this.modalEl) { this.modalEl.remove(); this.modalEl = null; }
    if (this.bannerTimer) { clearTimeout(this.bannerTimer); this.bannerTimer = null; }
    if (this.el) { this.el.remove(); this.el = null; }
  }

  _set(k, v, fn) {
    if (this._prev[k] !== v) { this._prev[k] = v; fn(v); }
  }

  hideHint() {
    this.dom.hint?.classList.add("hide");
  }

  showBanner(text) {
    if (!this.dom.banner) return;
    this.dom.banner.textContent = text;
    this.dom.banner.classList.remove("hidden");
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.dom.banner?.classList.add("hidden"), 2500);
  }

  showToast(msg) {
    if (this.toastEl) this.toastEl.remove();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl = document.createElement("div");
    this.toastEl.className = "rush-toast";
    this.toastEl.textContent = msg;
    this.root.appendChild(this.toastEl);
    this.toastTimer = setTimeout(() => { this.toastEl?.remove(); this.toastEl = null; }, 2100);
  }

  update(d) {
    if (!this.el) return;
    this._set("xp", d.expPct, (v) => this.dom.xp.style.width = `${v}%`);
    this._set("lv", d.level, (v) => this.dom.lv.textContent = `Lv.${v}`);
    const hpStr = d.shield > 0 ? `${d.hp}+${d.shield}` : `${d.hp}/${d.maxHp}`;
    this._set("hp", hpStr, (v) => this.dom.hp.textContent = v);
    this._set("tm", d.timeSec, (v) => this.dom.time.textContent = fmtTime(v));
    this._set("k", d.kills, (v) => this.dom.kills.textContent = `${v}`);

    const dCd = d.dashCd > 0.05 ? d.dashCd.toFixed(1) : "";
    this._set("dcd", dCd, (v) => {
      if (v) { this.dom.dashCd.textContent = v; this.dom.dashCd.classList.remove("hidden"); }
      else this.dom.dashCd.classList.add("hidden");
    });

    const ready = d.ultCharge >= 100;
    this._set("ur", ready, (v) => this.dom.ultBtn.classList.toggle("ready", v));
    this._set("ut", ready ? "大招!" : `${d.ultCharge}%`, (v) => this.dom.ultTxt.textContent = v);

    const sqKey = d.companions.map((c) => `${c.id}:${c.star}`).join(",");
    this._set("sq", sqKey, () => {
      this.dom.squad.innerHTML = d.companions.map((c) => `
        <div class="sq-ally" style="border-color:${c.accent}">
          <img src="${c.portrait}" alt="${c.id}" />
          <i>${"★".repeat(c.star)}</i>
        </div>
      `).join("");
    });

    if (d.boss) {
      this.dom.boss.classList.remove("hidden");
      this._set("bn", d.boss.name, (v) => this.dom.bossName.textContent = v);
      this._set("bp", d.boss.portrait, (v) => this.dom.bossImg.src = v);
      this._set("bh", `${d.boss.hp}/${d.boss.maxHp}`, (v) => this.dom.bossHp.textContent = v);
      this._set("bf", Math.round((d.boss.hp / Math.max(1, d.boss.maxHp)) * 100), (v) => this.dom.bossFill.style.width = `${v}%`);
    } else {
      this.dom.boss.classList.add("hidden");
    }
  }

  showLevelUp(levelNum, choices, onPick) {
    if (this.modalEl) this.modalEl.remove();
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-scrim";
    this.modalEl.innerHTML = `
      <div class="royal-card">
        <div class="rc-head gold">
          <div>
            <div class="rc-title">升至 Lv.${levelNum} !</div>
            <div class="rc-sub">选择 1 项强化 · 召唤 3D 伙伴或技能</div>
          </div>
        </div>
        <div class="rc-body">
          ${choices.map((c, idx) => {
            const media = c.kind === "companion"
              ? `<img src="${this.engine.bank.getPortraitUrl(c.hero.id)}" alt="${c.hero.name}" />`
              : c.skill?.icon ?? c.icon ?? "";
            const bg = c.kind === "companion" ? `#${c.hero.portraitBg.toString(16).padStart(6, "0")}` : (c.skill?.bg ?? "#1e40af");
            const stars = c.kind === "companion" ? `<div class="up-stars">${"★".repeat(c.star)}${"☆".repeat(3 - c.star)}</div>`
              : c.kind === "skill" ? `<div class="up-stars">${"★".repeat(c.nextLv)}${"☆".repeat(5 - c.nextLv)}</div>` : "";
            return `
              <button class="up-card" data-idx="${idx}">
                <div class="up-icon" style="background:${bg}">${media}</div>
                <div class="up-info">
                  <div class="up-top">
                    <span class="up-tag" style="background:${c.tagColor}">${c.tag}</span>
                    <b>${c.title}</b>
                  </div>
                  <small>${c.desc}</small>
                  ${stars}
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelectorAll("[data-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = choices[Number(btn.dataset.idx)];
        this.modalEl.remove();
        this.modalEl = null;
        this.engine.sfx.play("uiClick");
        onPick?.(picked);
      });
    });
  }

  showPause(paused) {
    if (!paused) {
      if (this.modalEl && this.modalEl.dataset.kind === "pause") {
        this.modalEl.remove();
        this.modalEl = null;
      }
      return;
    }
    if (this.modalEl) this.modalEl.remove();
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-scrim";
    this.modalEl.dataset.kind = "pause";
    this.modalEl.innerHTML = `
      <div class="royal-card" style="max-width:310px;">
        <div class="rc-head"><div class="rc-title">游戏暂停</div></div>
        <div class="rc-body">
          <button class="btn-gold full" id="p-go" style="height:48px;font-size:17px;">继续战斗</button>
          <button class="btn-blue full" id="p-re" style="height:44px;font-size:15px;">重新开始</button>
          <button class="btn-red full" id="p-hm" style="height:44px;font-size:15px;">返回主城</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#p-go").addEventListener("click", () => this.engine.togglePause());
    this.modalEl.querySelector("#p-re").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null; this.cb.onRestart?.();
    });
    this.modalEl.querySelector("#p-hm").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null; this.engine.returnHome();
    });
  }

  showSettle(s) {
    if (this.modalEl) this.modalEl.remove();
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-scrim";
    this.modalEl.innerHTML = `
      <div class="royal-card">
        <div class="rc-head ${s.victory ? "gold" : ""}" style="${s.victory ? "" : "background:linear-gradient(180deg,#f87171 0%,#b91c1c 100%);"}">
          <div>
            <div class="rc-title">${s.victory ? "讨伐胜利!" : "勇者陨落"}</div>
            <div class="rc-sub">${s.stage.code} ${s.stage.name} · 存活 ${fmtTime(s.timeSec)}</div>
          </div>
        </div>
        <div class="rc-body">
          <div class="settle-grid">
            <div class="settle-box"><b>${s.kills}</b><small>击杀敌军</small></div>
            <div class="settle-box"><b>Lv.${s.level}</b><small>最高等级</small></div>
            <div class="settle-box"><b>${s.squadSize}</b><small>小队人数</small></div>
          </div>
          <div class="settle-grid" style="grid-template-columns:1fr 1fr;">
            <div class="settle-box"><b style="color:#d97706;">+${s.goldGain}</b><small>获得金币</small></div>
            <div class="settle-box"><b style="color:#0284c7;">+${s.crestGain}</b><small>获得圣徽</small></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="btn-gold" id="s-ag" style="height:46px;font-size:16px;">再来一局</button>
            <button class="btn-blue" id="s-hm" style="height:46px;font-size:16px;">返回主城</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#s-ag").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null; this.cb.onRestart?.();
    });
    this.modalEl.querySelector("#s-hm").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null; this.engine.returnHome();
    });
  }
}
