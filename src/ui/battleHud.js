// 《铁壁防线 / IRON BULWARK》V5.0 — Portrait Battle HUD & All In-Battle Tactical Modals
import {
  SOLDIER_MAP,
  HERO_MAP,
  TURRETS,
  getTurretUpgradeCost,
  SHOP_ITEMS,
  SHOP_ITEM_MAP,
  TAG_LABELS,
} from "../data/units.js";
import { getSoldierIconUrl, getHeroIconUrl, getTurretIconUrl, getItemIconUrl, getEnemyIconUrl } from "../render/unitSprites.js";

const RING_CIRC = 2 * Math.PI * 26; // r=26 inside 60x60 svg

export class BattleHudManager {
  constructor(root, engine, callbacks = {}) {
    this.root = root;
    this.engine = engine;
    this.cb = callbacks;
    this.el = null;
    this.modalEl = null;
    this.toastEl = null;
    this.tutEl = null;
    this.toastTimer = null;
    this.dom = {};
    this._prev = {};
    this.solTab = "squad";
    this.shopTab = "all";
    this.activeModal = null;
  }

  mount() {
    this.unmount();
    this.el = document.createElement("div");
    this.el.className = "battle-hud";
    this.el.innerHTML = `
      <header class="bh-top">
        <button class="bh-res-btn" id="bh-research">科研<br/>中心</button>
        <div class="bh-wall">
          <div class="bh-wall-row">
            <span>城防</span>
            <b id="bh-wall-txt">100 / 100</b>
          </div>
          <div class="bh-seg-bar">
            <div class="bh-seg-fill" id="bh-wall-fill" style="width:100%"></div>
            <div class="bh-sh-fill" id="bh-sh-fill" style="width:0%"></div>
          </div>
        </div>
        <div class="bh-stage">
          <div class="bh-stage-name" id="bh-sec-name">01 旧城高架</div>
          <div class="bh-stage-wave"><span id="bh-wave">1/6波</span> ☠ <b id="bh-rem">0</b> <i class="bh-fps" id="bh-fps">60</i></div>
        </div>
        <button class="bh-spd-btn" id="bh-speed">1×</button>
        <button class="bh-pause-btn" id="bh-pause" aria-label="暂停">II</button>
      </header>

      <div class="bh-banner hidden" id="bh-banner">第 1 波</div>

      <div class="bh-boss hidden" id="bh-boss">
        <img id="bh-boss-img" alt="首领" />
        <div class="bh-boss-col">
          <div class="bh-boss-lbl"><span id="bh-boss-name">锯齿矿工</span><b id="bh-boss-hp">680/680</b></div>
          <div class="bh-boss-track"><div class="bh-boss-fill" id="bh-boss-fill" style="width:100%"></div></div>
        </div>
      </div>

      <div class="bh-arena-spacer"></div>

      <footer class="bh-dock">
        <div class="bh-strip">
          <span class="bh-mem">✦ 记忆 +<b id="bh-mem">0</b></span>
          <button class="bh-syn-pill" id="bh-syn">联动 <b id="bh-syn-n">0</b></button>
          <button class="bh-relic-btn hidden" id="bh-relic">遗物可选 (<b id="bh-relic-n">0</b>)</button>
          <span class="bh-combo hidden" id="bh-combo">0 连杀</span>
        </div>

        <div class="bh-actions">
          <button class="bh-hero-slot" id="bh-h0">
            <span class="bh-hs-empty">待招募</span>
          </button>
          <button class="bh-hero-slot" id="bh-h1">
            <span class="bh-hs-empty">待招募</span>
          </button>
          <button class="bh-act-btn" id="bh-soldiers">
            <svg class="ba-svg" viewBox="0 0 24 24"><path fill="#36e2c4" d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.8 0-7 1.9-7 4.2V20h14v-1.8C19 15.9 15.8 14 12 14Z"/><circle cx="18.5" cy="9" r="2.2" fill="#7dd3fc"/><circle cx="5.5" cy="9" r="2.2" fill="#7dd3fc"/></svg>
            <span class="ba-lbl">士兵</span>
            <b class="ba-sub" id="bh-sol-cnt">3/4</b>
          </button>
          <button class="bh-act-btn" id="bh-shop">
            <svg class="ba-svg" viewBox="0 0 24 24"><path fill="#ffd25a" d="M4 9h16v10H4zM8 5h8v4H8z"/><path fill="#101e2c" d="M10 12h4v3h-4z"/></svg>
            <span class="ba-lbl">战备</span>
            <b class="ba-sub amber" id="bh-cores">45</b>
          </button>
          <button class="bh-act-btn compact" id="bh-dps">
            <svg class="ba-svg" viewBox="0 0 24 24"><path fill="#36e2c4" d="M4 18h3v-6H4zm5 0h3V7H9zm5 0h3v-9h-3zm5 0h2V4h-2z"/></svg>
            <span class="ba-lbl">DPS</span>
            <b class="ba-sub cyan" id="bh-dps-val">0</b>
          </button>
          <button class="bh-shock-btn" id="bh-shock" aria-label="释放震荡波">
            <svg viewBox="0 0 60 60">
              <circle cx="30" cy="30" r="26" class="sw-track" />
              <circle cx="30" cy="30" r="26" class="sw-prog" id="bh-sw-ring" stroke-dasharray="${RING_CIRC.toFixed(1)}" stroke-dashoffset="${RING_CIRC.toFixed(1)}" />
            </svg>
            <div class="sw-txt"><span>震荡波</span><b id="bh-sw-pct">0%</b></div>
          </button>
        </div>

        <div class="bh-toggles">
          <button class="bh-tog" id="bh-auto-aim">
            <span>自动瞄准 <small>攻速-30%</small></span>
            <i class="sw-pill" id="sw-aim"></i>
          </button>
          <button class="bh-tog" id="bh-auto-shock">
            <span>自动震荡波 <small>满能释放</small></span>
            <i class="sw-pill" id="sw-shock"></i>
          </button>
        </div>
      </footer>
    `;
    this.root.appendChild(this.el);

    const q = (s) => this.el.querySelector(s);
    this.dom = {
      wallTxt: q("#bh-wall-txt"),
      wallFill: q("#bh-wall-fill"),
      shFill: q("#bh-sh-fill"),
      secName: q("#bh-sec-name"),
      wave: q("#bh-wave"),
      rem: q("#bh-rem"),
      fps: q("#bh-fps"),
      speed: q("#bh-speed"),
      banner: q("#bh-banner"),
      boss: q("#bh-boss"),
      bossImg: q("#bh-boss-img"),
      bossName: q("#bh-boss-name"),
      bossHp: q("#bh-boss-hp"),
      bossFill: q("#bh-boss-fill"),
      mem: q("#bh-mem"),
      synN: q("#bh-syn-n"),
      relicBtn: q("#bh-relic"),
      relicN: q("#bh-relic-n"),
      combo: q("#bh-combo"),
      hSlots: [q("#bh-h0"), q("#bh-h1")],
      solCnt: q("#bh-sol-cnt"),
      shopBtn: q("#bh-shop"),
      cores: q("#bh-cores"),
      dpsVal: q("#bh-dps-val"),
      shockBtn: q("#bh-shock"),
      swRing: q("#bh-sw-ring"),
      swPct: q("#bh-sw-pct"),
      swAim: q("#sw-aim"),
      swShock: q("#sw-shock"),
    };
    this._prev = {};

    q("#bh-research").addEventListener("click", () => this.openModal("research"));
    q("#bh-pause").addEventListener("click", () => this.engine.togglePause());
    q("#bh-speed").addEventListener("click", () => this.engine.cycleSpeed());
    q("#bh-syn").addEventListener("click", () => { this.solTab = "synergy"; this.openModal("soldiers"); });
    q("#bh-relic").addEventListener("click", () => this.engine.openRelicModal());
    q("#bh-soldiers").addEventListener("click", () => { this.solTab = "squad"; this.openModal("soldiers"); });
    q("#bh-shop").addEventListener("click", () => this.openModal("shop"));
    q("#bh-dps").addEventListener("click", () => this.openModal("dps"));
    q("#bh-shock").addEventListener("click", () => this.engine.triggerShockwave());
    q("#bh-auto-aim").addEventListener("click", () => this.engine.toggleAutoAim());
    q("#bh-auto-shock").addEventListener("click", () => this.engine.toggleAutoShock());
    this.dom.hSlots[0].addEventListener("click", () => {
      if (this.engine.heroes[0]) this.engine.castHeroSkill(0);
      else this.cb.onToast?.("待招募", "第 2 波击破金色英雄箱即可招募");
    });
    this.dom.hSlots[1].addEventListener("click", () => {
      if (this.engine.heroes[1]) this.engine.castHeroSkill(1);
      else this.cb.onToast?.("待招募", "第 4 波击破金色英雄箱即可招募");
    });
  }

  unmount() {
    this.closeModal(false);
    this.showTutorial(null);
    if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    if (this.el) { this.el.remove(); this.el = null; }
    this.dom = {};
    this._prev = {};
  }

  _set(key, val, fn) {
    if (this._prev[key] !== val) {
      this._prev[key] = val;
      fn(val);
    }
  }

  update(d) {
    if (!this.el || !this.dom.wallTxt) return;
    const dom = this.dom;
    this._set("wallTxt", `${d.wallHp} / ${d.wallMaxHp}${d.wallShield > 0 ? ` +${d.wallShield}` : ""}`, (v) => { dom.wallTxt.textContent = v; });
    this._set("wallPct", `${Math.max(0, Math.min(100, (d.wallHp / Math.max(1, d.wallMaxHp)) * 100)).toFixed(1)}%`, (v) => { dom.wallFill.style.width = v; });
    this._set("shPct", `${Math.max(0, Math.min(100, (d.wallShield / Math.max(1, d.wallMaxHp)) * 100)).toFixed(1)}%`, (v) => { dom.shFill.style.width = v; });
    this._set("secName", `${d.sector.code} ${d.sector.name}`, (v) => { dom.secName.textContent = v; });
    this._set("wave", `${d.waveNum}/${d.totalWaves}波`, (v) => { dom.wave.textContent = v; });
    this._set("rem", String(d.waveRemaining), (v) => { dom.rem.textContent = v; });
    this._set("fps", `${d.fps}`, (v) => { dom.fps.textContent = v; });
    this._set("speed", `${d.speed}×`, (v) => { dom.speed.textContent = v; });
    this._set("mem", String(d.runMemory), (v) => { dom.mem.textContent = v; });
    this._set("synN", String(d.activeSynCount), (v) => { dom.synN.textContent = v; });
    this._set("solCnt", `${d.squadCount}/${d.squadCap}`, (v) => { dom.solCnt.textContent = v; });
    this._set("cores", String(d.cores), (v) => { dom.cores.textContent = v; });
    this._set("shopGlow", d.canAffordShop, (v) => { dom.shopBtn.classList.toggle("glow", v); });
    this._set("dpsVal", String(d.dps), (v) => { dom.dpsVal.textContent = v; });
    this._set("autoAim", d.autoAim, (v) => { dom.swAim.classList.toggle("on", v); });
    this._set("autoShock", d.autoShock, (v) => { dom.swShock.classList.toggle("on", v); });

    this._set("relicVis", d.pendingRelics > 0, (v) => { dom.relicBtn.classList.toggle("hidden", !v); });
    this._set("relicN", String(d.pendingRelics), (v) => { dom.relicN.textContent = v; });

    this._set("comboTxt", d.combo >= 3 ? `${d.combo} 连杀` : "", (v) => {
      dom.combo.classList.toggle("hidden", !v);
      if (v) dom.combo.textContent = v;
    });
    this._set("banner", d.banner, (v) => {
      dom.banner.classList.toggle("hidden", !v);
      if (v) dom.banner.textContent = v;
    });

    // Shockwave radial progress ring
    const sw = Math.max(0, Math.min(100, d.shockCharge));
    this._set("swPct", `${sw}%`, (v) => { dom.swPct.textContent = v; });
    this._set("swOff", (RING_CIRC * (1 - sw / 100)).toFixed(1), (v) => { dom.swRing.setAttribute("stroke-dashoffset", v); });
    this._set("swReady", sw >= 100, (v) => { dom.shockBtn.classList.toggle("ready", v); });

    // Hero slots (2)
    for (let i = 0; i < 2; i++) {
      const h = d.heroes[i];
      const sig = h ? `${h.id}_${Math.ceil(h.skillCd)}` : "empty";
      this._set(`hero${i}`, sig, () => {
        if (!h) {
          dom.hSlots[i].innerHTML = `<span class="bh-hs-empty">待招募</span>`;
          dom.hSlots[i].classList.remove("filled", "ready");
        } else {
          const ready = h.skillCd <= 0.05;
          dom.hSlots[i].classList.add("filled");
          dom.hSlots[i].classList.toggle("ready", ready);
          dom.hSlots[i].innerHTML = `
            <img src="${getHeroIconUrl(h.id)}" alt="${h.name}" />
            <span class="bh-hs-name">${h.name}</span>
            ${ready ? `<i class="bh-hs-ok">技</i>` : `<i class="bh-hs-cd">${Math.ceil(h.skillCd)}s</i>`}
          `;
        }
      });
    }

    // Boss top strip
    if (d.boss) {
      this._set("bossVis", true, () => dom.boss.classList.remove("hidden"));
      this._set("bossId", d.boss.id, (id) => { dom.bossImg.src = getEnemyIconUrl(id); });
      this._set("bossName", `${d.boss.name}${d.boss.enraged ? "·狂暴" : d.boss.telegraph ? "·蓄力!" : ""}`, (v) => { dom.bossName.textContent = v; });
      this._set("bossHp", `${d.boss.hp}/${d.boss.maxHp}`, (v) => { dom.bossHp.textContent = v; });
      this._set("bossPct", `${Math.max(0, (d.boss.hp / Math.max(1, d.boss.maxHp)) * 100).toFixed(1)}%`, (v) => { dom.bossFill.style.width = v; });
      this._set("bossTele", d.boss.telegraph, (v) => { dom.boss.classList.toggle("tele", v); });
    } else {
      this._set("bossVis", false, () => dom.boss.classList.add("hidden"));
    }
  }

  showToast(title, sub = "") {
    if (this.toastEl) this.toastEl.remove();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl = document.createElement("div");
    this.toastEl.className = "tac-toast";
    this.toastEl.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ""}`;
    this.root.appendChild(this.toastEl);
    this.toastTimer = setTimeout(() => {
      if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    }, 2200);
  }

  showTutorial(info) {
    if (this.tutEl) { this.tutEl.remove(); this.tutEl = null; }
    if (!info) return;
    this.tutEl = document.createElement("div");
    this.tutEl.className = "tut-card";
    this.tutEl.innerHTML = `
      <div class="tut-hd">
        <img src="${getHeroIconUrl("baiya")}" alt="白鸦" />
        <div>
          <small>白鸦 / 新兵指导 · 已暂停</small>
          <b>${info.title}</b>
        </div>
        <button class="plaque-xs" id="tut-skip">跳过引导</button>
      </div>
      <p>${info.text}</p>
      <button class="cta-amber sm-full" id="tut-ok">知道了，集火!</button>
    `;
    this.root.appendChild(this.tutEl);
    const done = () => this.engine.dismissTutorial();
    this.tutEl.querySelector("#tut-skip").addEventListener("click", done);
    this.tutEl.querySelector("#tut-ok").addEventListener("click", done);
  }

  // ---------- In-Battle Modals (Auto-Pause Simulation) ----------
  openModal(name) {
    this.closeModal(false);
    this.activeModal = name;
    this.engine.setModalPause(true);
    this.engine.sfx.play("uiClick");
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.addEventListener("pointerdown", (e) => {
      if (e.target === this.modalEl) this.closeModal();
    });
    this.root.appendChild(this.modalEl);
    this.renderModal();
  }

  closeModal(unpause = true) {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
    if (this.activeModal && unpause) {
      this.engine.setModalPause(false);
    }
    this.activeModal = null;
  }

  shell(title, sub, bodyHtml) {
    this.modalEl.innerHTML = `
      <div class="tac-modal">
        <div class="tac-modal-hd">
          <div>
            <div class="tac-modal-title">${title}</div>
            <div class="tac-modal-sub">${sub}</div>
          </div>
          <div class="tac-modal-hr">
            <span class="core-chip">⬢ ${Math.floor(this.engine.cores)}</span>
            <button class="close-x" id="bm-close">✕</button>
          </div>
        </div>
        <div class="tac-modal-bd" id="bm-body">${bodyHtml}</div>
      </div>
    `;
    this.modalEl.querySelector("#bm-close").addEventListener("click", () => this.closeModal());
    return this.modalEl.querySelector("#bm-body");
  }

  renderModal() {
    if (!this.modalEl) return;
    switch (this.activeModal) {
      case "research": this.renderResearch(); break;
      case "soldiers": this.renderSoldiers(); break;
      case "shop": this.renderShop(); break;
      case "dps": this.renderDps(); break;
      default: break;
    }
  }

  // 1. 科研中心 (Left Arc Turret & Right Frost Ring Turret)
  renderResearch() {
    const swDmg = Math.round((22 + this.engine.waveNum * 8 + this.engine.turrets.arc.lv * 6) * this.engine.getComputedStats().dmgMult);
    const cards = ["arc", "frost"].map((id) => {
      const def = TURRETS[id];
      const st = this.engine.turrets[id];
      const cur = def.statsAt(Math.max(1, st.lv));
      const nxt = def.statsAt(Math.min(def.maxLv, st.lv + 1));
      const cost = getTurretUpgradeCost(id, st.lv);
      const maxed = st.lv >= def.maxLv;
      const can = !maxed && this.engine.cores >= cost;
      return `
        <div class="turret-card">
          <div class="tc-hd">
            <img src="${getTurretIconUrl(id)}" alt="${def.name}" />
            <div class="tc-meta">
              <small>${def.side} · ${st.lv > 0 ? "自动攻击" : "待建造"}</small>
              <b>${def.name}</b>
            </div>
            <span class="tc-lv">${st.lv > 0 ? `Lv.${st.lv}` : "空位"}</span>
          </div>
          <p class="tc-desc">${def.desc}</p>
          <div class="tc-stats">
            <div><small>伤害</small><b>${cur.dmg}</b> → <em>${nxt.dmg}</em></div>
            <div><small>间隔</small><b>${cur.interval.toFixed(2)}s</b> → <em>${nxt.interval.toFixed(2)}s</em></div>
            <div><small>目标</small><b>${cur.targets}</b> → <em>${nxt.targets}</em></div>
          </div>
          <div class="tc-ms">
            ${def.milestones.map((m) => `<span class="${st.lv >= m.lv ? "on" : ""}">Lv.${m.lv} ${m.label}</span>`).join("")}
          </div>
          <button class="cta-steel full ${can ? "can" : ""}" data-tur="${id}" ${maxed ? "disabled" : ""}>
            ${maxed ? "已达本关满级" : `${st.lv === 0 ? "建造" : "升级"} · ⬢ ${cost}`}
          </button>
        </div>
      `;
    }).join("");

    const body = this.shell(
      "科研中心",
      `RESEARCH / 第 ${this.engine.waveNum} 波`,
      `
      <div class="sec-tip">震荡波伤害：普通 <b>${swDmg}</b> · 近墙 <b>${Math.round(swDmg * 1.5)}</b> · 首领 <b>${Math.round(swDmg * 2.8)}</b></div>
      <div class="turret-list">${cards}</div>
      `
    );
    body.querySelectorAll("[data-tur]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.engine.upgradeTurret(btn.dataset.tur)) {
          this.renderResearch();
        } else {
          this.cb.onToast?.("晶核不足", "击杀敌军获取晶核");
        }
      });
    });
  }

  // 2. 士兵编队 / 战术协同 / 已获强化
  renderSoldiers() {
    const slotCost = 110 + Math.max(0, this.engine.squadCap - 4) * 55;
    let content = "";
    if (this.solTab === "squad") {
      const heroHtml = this.engine.heroes.length
        ? this.engine.heroes.map((h) => {
          const def = HERO_MAP[h.id];
          return `<div class="unit-card hero"><img src="${getHeroIconUrl(h.id)}" /><div><b>${def.name} Lv.${h.lv}</b><small>${def.skillName}：${def.skillDesc}</small></div></div>`;
        }).join("")
        : `<div class="sec-tip">击破第 2 / 4 波金色英雄箱，招募最多两位指挥官。</div>`;

      const solHtml = this.engine.soldiers.map((s) => {
        const def = SOLDIER_MAP[s.id];
        const upCost = 55 + s.lv * 35;
        return `
          <div class="unit-card">
            <img src="${getSoldierIconUrl(s.id)}" alt="${def.name}" />
            <div class="uc-info">
              <b>${def.name} <em class="cyan">Lv.${s.lv}</em></b>
              <small>${def.role} · ${def.tags.map((t) => TAG_LABELS[t].label).join("/")}</small>
            </div>
            <button class="plaque-xs ${this.engine.cores >= upCost ? "jade" : ""}" data-up-sol="${s.uid}">强化 ${upCost}</button>
          </div>
        `;
      }).join("");

      content = `
        <button class="cta-steel full ${this.engine.cores >= slotCost && this.engine.squadCap < 12 ? "can" : ""}" id="btn-add-slot" ${this.engine.squadCap >= 12 ? "disabled" : ""}>
          ${this.engine.squadCap >= 12 ? "已达编制上限 (12)" : `阵地扩编 +1 兵位并增援步枪兵 · ⬢ ${slotCost}`}
        </button>
        <div class="sec-sub-hd">英雄指挥官 (${this.engine.heroes.length} / 2)</div>
        ${heroHtml}
        <div class="sec-sub-hd">在阵士兵 (${this.engine.soldiers.length} / ${this.engine.squadCap})</div>
        <div class="unit-list">${solHtml}</div>
      `;
    } else if (this.solTab === "synergy") {
      content = `<div class="codex-list">` + this.engine.synergies.map((syn) => `
        <div class="codex-row syn ${syn.active ? "active" : ""}">
          <div class="syn-badge-sq" style="border-color:${syn.active ? syn.color : "#475569"};color:${syn.active ? syn.color : "#64748b"}">${syn.count}/${syn.max}</div>
          <div>
            <div class="cx-hd"><b style="color:${syn.active ? syn.color : "#94a3b8"}">${syn.name}</b><small>${syn.active ? `已激活(${syn.tier}阶)` : syn.req}</small></div>
            <div class="cx-desc">${syn.desc}</div>
          </div>
        </div>
      `).join("") + `</div>`;
    } else {
      const itHtml = this.engine.items.map((it) => `<span class="mini-pill" style="border-color:${it.color};color:${it.color}">${it.name}</span>`).join("");
      const relHtml = this.engine.relics.map((r) => `<div class="codex-row"><div class="syn-badge-sq" style="border-color:${r.color};color:${r.color}">${r.tag}</div><div><b>${r.name}</b><div class="cx-desc">${r.desc}</div></div></div>`).join("");
      content = `
        <div class="sec-sub-hd">已装备战备 (${this.engine.items.length}/4)</div>
        <div class="pill-wrap">${itHtml || `<small class="muted">暂未购买装备</small>`}</div>
        <div class="sec-sub-hd">空投遗物 (${this.engine.relics.length})</div>
        <div class="codex-list">${relHtml || `<div class="sec-tip">拦截空投箱获取三选一遗物强化。</div>`}</div>
      `;
    }

    const body = this.shell(
      "士兵编队",
      `FORMATION / ${this.engine.sector.name}`,
      `
      <div class="tac-tabs">
        ${[["squad", "当前编队"], ["synergy", "战术协同"], ["buffs", "已获强化"]].map(([k, l]) => `<button class="tac-tab ${this.solTab === k ? "active" : ""}" data-st="${k}">${l}</button>`).join("")}
      </div>
      ${content}
      `
    );

    body.querySelectorAll("[data-st]").forEach((btn) => {
      btn.addEventListener("click", () => { this.solTab = btn.dataset.st; this.renderSoldiers(); });
    });
    body.querySelector("#btn-add-slot")?.addEventListener("click", () => {
      if (this.engine.buySquadSlot()) this.renderSoldiers();
      else this.cb.onToast?.("无法扩编", "晶核不足或已满编");
    });
    body.querySelectorAll("[data-up-sol]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.engine.upgradeSoldier(Number(btn.dataset.upSol))) this.renderSoldiers();
        else this.cb.onToast?.("晶核不足", "击杀敌军收集晶核");
      });
    });
  }

  // 3. 战备商店 (4 slots + Auto-crafting + Quick Supplies)
  renderShop() {
    const ownedIds = this.engine.items.map((x) => x.id);
    const list = this.shopTab === "all" ? SHOP_ITEMS : SHOP_ITEMS.filter((it) => it.tier === this.shopTab);

    const slotsHtml = [0, 1, 2, 3].map((idx) => {
      const it = this.engine.items[idx];
      if (!it) return `<div class="eq-slot empty">+ 物品栏 ${idx + 1}</div>`;
      return `
        <button class="eq-slot filled" data-sell="${idx}" style="border-color:${it.color}">
          <img src="${getItemIconUrl(it.id)}" alt="${it.name}" />
          <span style="color:${it.color}">${it.name}</span>
          <small>点按出售</small>
        </button>
      `;
    }).join("");

    const gridHtml = list.map((it) => {
      const price = this.engine.getItemPrice(it);
      const canCraftHint = it.recipe && it.recipe.some((r) => ownedIds.includes(r));
      const afford = this.engine.cores >= price;
      return `
        <button class="shop-card ${afford ? "can" : ""} ${it.tier}" data-item="${it.id}" style="border-color:${it.color}">
          <img src="${getItemIconUrl(it.id)}" alt="${it.name}" />
          <div class="sc-name" style="color:${it.color}">${it.name}</div>
          <div class="sc-desc">${it.desc}</div>
          <div class="sc-price">${canCraftHint ? "可合成 · " : ""}⬢ ${price}</div>
        </button>
      `;
    }).join("");

    const body = this.shell(
      "战备商店",
      "FORGE / AUTO-CRAFT",
      `
      <div class="quick-row">
        <button class="plaque-xs ${this.engine.cores >= 55 ? "jade" : ""}" data-q="repair">城防抢修 +32 · 55</button>
        <button class="plaque-xs ${this.engine.cores >= 60 ? "jade" : ""}" data-q="shield">应急护盾 +26 · 60</button>
        <button class="plaque-xs ${this.engine.cores >= 95 ? "amber" : ""}" data-q="train">全军+1级 · 95</button>
      </div>
      <div class="eq-slots">${slotsHtml}</div>
      <div class="tac-tabs">
        ${[["all", "全部"], ["base", "基础"], ["adv", "进阶"], ["mythic", "神话"]].map(([k, l]) => `<button class="tac-tab ${this.shopTab === k ? "active" : ""}" data-sht="${k}">${l}</button>`).join("")}
      </div>
      <div class="shop-tip">购入两件基础组件将自动合成为进阶/神话神装（如：冻雨晶 + 脉冲芯 → 永冻极光）。</div>
      <div class="shop-grid">${gridHtml}</div>
      `
    );

    body.querySelectorAll("[data-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.engine.buyQuickSupply(btn.dataset.q)) this.renderShop();
        else this.cb.onToast?.("晶核不足", "击杀敌军收集晶核");
      });
    });
    body.querySelectorAll("[data-sht]").forEach((btn) => {
      btn.addEventListener("click", () => { this.shopTab = btn.dataset.sht; this.renderShop(); });
    });
    body.querySelectorAll("[data-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const res = this.engine.buyShopItem(btn.dataset.item);
        this.cb.onToast?.(res.ok ? "军需已交付" : "购买失败", res.msg);
        this.renderShop();
      });
    });
    body.querySelectorAll("[data-sell]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.engine.sellShopItem(Number(btn.dataset.sell))) this.renderShop();
      });
    });
  }

  // 4. 火力分析 (Live DPS Meter)
  renderDps() {
    const entries = Object.values(this.engine.damageBySource).sort((a, b) => b.total - a.total);
    const total = Math.max(1, entries.reduce((s, e) => s + e.total, 0));
    const maxVal = Math.max(1, entries[0]?.total ?? 1);
    const rows = entries.map((e) => {
      const pct = ((e.total / total) * 100).toFixed(1);
      const barW = ((e.total / maxVal) * 100).toFixed(1);
      return `
        <div class="dps-row">
          <div class="dps-lbl"><b>${e.name}</b><span>${Math.round(e.total)} (${pct}%)</span></div>
          <div class="dps-track"><div class="dps-fill" style="width:${barW}%"></div></div>
        </div>
      `;
    }).join("");

    this.shell(
      "火力分析",
      `LIVE DPS · 峰值 ${this.engine.peakDps}/s`,
      `
      <div class="sec-tip">当前总伤害：<b>${Math.round(total)}</b> · 近3秒 DPS：<b>${this.engine.getRollingDps()}</b></div>
      <div class="dps-list">${rows || `<div class="sec-tip">尚无战斗伤害记录</div>`}</div>
      `
    );
  }

  // ---------- 3-Choice Modals (Hero / Relic) ----------
  showHeroChoice(choices, onPick) {
    this.closeModal(false);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.innerHTML = `
      <div class="choice-wrap">
        <div class="choice-hd">★ 黄金英雄箱开启 · 选择指挥官入队</div>
        <div class="choice-cards">
          ${choices.map((h) => `
            <button class="choice-card hero" data-pick="${h.id}">
              <img src="${getHeroIconUrl(h.id)}" alt="${h.name}" />
              <div class="cc-info">
                <div class="cc-title"><b>${h.name}</b><small>${h.title}</small>${h.tags.map((t) => `<i class="tag-chip" style="color:${TAG_LABELS[t].color}">${TAG_LABELS[t].label}</i>`).join("")}</div>
                <div class="cc-desc">主动「${h.skillName}」：${h.skillDesc}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pick;
        this.modalEl.remove();
        this.modalEl = null;
        onPick(id);
      });
    });
  }

  showRelicChoice(choices, onPick) {
    this.closeModal(false);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.innerHTML = `
      <div class="choice-wrap">
        <div class="choice-hd cyan">◆ 空投遗物 · 三选一强化</div>
        <div class="choice-cards">
          ${choices.map((r) => `
            <button class="choice-card ${r.cursed ? "cursed" : ""}" data-pick="${r.id}" style="border-color:${r.color}">
              <div class="syn-badge-sq" style="border-color:${r.color};color:${r.color}">${r.tag}</div>
              <div class="cc-info">
                <div class="cc-title"><b style="color:${r.color}">${r.name}</b>${r.cursed ? `<small class="red">诅咒</small>` : ""}</div>
                <div class="cc-desc">${r.desc}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pick;
        this.modalEl.remove();
        this.modalEl = null;
        onPick(id);
      });
    });
  }

  showPause(paused) {
    if (!paused) {
      if (this.modalEl && this.activeModal === "pause") {
        this.modalEl.remove();
        this.modalEl = null;
        this.activeModal = null;
      }
      return;
    }
    this.closeModal(false);
    this.activeModal = "pause";
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.innerHTML = `
      <div class="tac-modal compact">
        <div class="tac-modal-hd"><div class="tac-modal-title">战局暂停</div><div class="tac-modal-sub">${this.engine.sector.code} ${this.engine.sector.name}</div></div>
        <div class="pause-btns">
          <button class="cta-amber full" id="p-res">继续坚守</button>
          <button class="cta-steel full" id="p-rst">重新开始</button>
          <button class="cta-steel full" id="p-snd">音效：${this.engine.save.muted ? "已静音" : "开启中"}</button>
          <button class="cta-steel full" id="p-lob">返回基地</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#p-res").addEventListener("click", () => this.engine.togglePause());
    this.modalEl.querySelector("#p-rst").addEventListener("click", () => {
      this.modalEl.remove();
      this.modalEl = null;
      this.activeModal = null;
      this.cb.onRestart?.();
    });
    this.modalEl.querySelector("#p-snd").addEventListener("click", () => {
      this.engine.save.muted = this.engine.sfx.toggleMute();
      this.showPause(true);
    });
    this.modalEl.querySelector("#p-lob").addEventListener("click", () => {
      this.modalEl.remove();
      this.modalEl = null;
      this.activeModal = null;
      this.engine.returnToLobby();
    });
  }

  showSettle(s) {
    this.closeModal(false);
    this.activeModal = "settle";
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.innerHTML = `
      <div class="tac-modal">
        <div class="tac-modal-hd">
          <div>
            <div class="tac-modal-title" style="color:${s.victory ? "#ffd25a" : "#ea4348"}">${s.victory ? "防线守住!" : "城防失守"}</div>
            <div class="tac-modal-sub">${s.sector.code} ${s.sector.name} · ${s.isEndless ? "围城无尽" : "标准坚守"}</div>
          </div>
          <span class="mem-val">✦ +${s.earnedMemory}</span>
        </div>
        <div class="tac-modal-bd">
          <div class="rec-grid-6">
            <div class="rg-tile"><b>${s.wave}</b><small>坚守波次</small></div>
            <div class="rg-tile"><b>${s.kills}</b><small>击退总数</small></div>
            <div class="rg-tile"><b>${s.peakDps}</b><small>巅峰DPS</small></div>
            <div class="rg-tile"><b>${s.cratesBroken}</b><small>击破补给</small></div>
            <div class="rg-tile"><b>${s.cores}</b><small>剩余晶核</small></div>
            <div class="rg-tile"><b>${s.mvpName}</b><small>MVP (${s.mvpDmg})</small></div>
          </div>
          <div class="sec-tip">本次结算获得 <b>✦ ${s.earnedMemory} 记忆</b>（已含 +20% 结算加成），已自动保存。</div>
          <div class="pause-btns">
            <button class="cta-amber full" id="st-again">再次坚守</button>
            <button class="cta-steel full" id="st-mem">前往记忆升级</button>
            <button class="cta-steel full" id="st-lob">返回基地</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#st-again").addEventListener("click", () => {
      this.closeModal(false);
      this.cb.onRestart?.();
    });
    this.modalEl.querySelector("#st-mem").addEventListener("click", () => {
      this.closeModal(false);
      this.cb.onOpenMemory?.();
    });
    this.modalEl.querySelector("#st-lob").addEventListener("click", () => {
      this.closeModal(false);
      this.engine.returnToLobby();
    });
  }
}
