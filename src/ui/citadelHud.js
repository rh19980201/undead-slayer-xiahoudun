// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Clean Portrait 2x3 Tactical Command Deck over Live 3D Bridge
import { SPELLS, BRIDGE_TRAPS } from "../data/roster.js";

export class CitadelHudManager {
  constructor(root, engine, callbacks = {}) {
    this.root = root;
    this.engine = engine;
    this.cb = callbacks;
    this.el = null;
    this.modalEl = null;
    this.toastEl = null;
    this.toastTimer = null;
    this.dom = {};
    this._prev = {};
  }

  mount() {
    this.unmount();
    this.el = document.createElement("div");
    this.el.className = "chud-root";
    this.el.innerHTML = `
      <header class="chud-top">
        <div class="gate-col">
          <div class="gate-lbl"><span>圣堡城门</span><b id="ch-gate-txt">120/120</b></div>
          <div class="gate-bar">
            <div class="gate-fill" id="ch-gate-fill" style="width:100%"></div>
            <div class="gate-sh" id="ch-gate-sh" style="width:0%"></div>
          </div>
        </div>
        <div class="stage-col">
          <div class="sc-name" id="ch-name">01 暮火石桥</div>
          <div class="sc-wave"><span id="ch-wave">1/5波</span> · ☠ <b id="ch-rem">0</b> <i id="ch-fps">60</i></div>
        </div>
        <button class="iron-sq" id="ch-spd">1×</button>
        <button class="iron-sq" id="ch-pause" aria-label="暂停">II</button>
      </header>

      <div class="chud-banner hidden" id="ch-banner">第 1 波</div>

      <div class="chud-boss hidden" id="ch-boss">
        <img id="ch-boss-img" alt="首领" />
        <div class="cb-col">
          <div class="cb-lbl"><span id="ch-boss-name">铁甲骨王</span><b id="ch-boss-hp">760/760</b></div>
          <div class="cb-bar"><div class="cb-fill" id="ch-boss-fill" style="width:100%"></div></div>
        </div>
      </div>

      <div class="chud-spacer"></div>

      <footer class="chud-deck">
        <div class="cd-status">
          <span class="soul-pill">◆ 魂晶 <b id="ch-souls">85</b></span>
          <div class="mana-wrap">
            <span>魔力</span>
            <div class="mana-bar"><div class="mana-fill" id="ch-mana-fill" style="width:45%"></div></div>
            <b id="ch-mana">45</b>
          </div>
          <button class="bond-pill" id="ch-bonds">羁绊 <b id="ch-bond-n">0</b></button>
          <button class="merge-pill hidden" id="ch-merge">★ 一键升星</button>
        </div>

        <div class="cd-row-build">
          <button class="tac-card summon" id="btn-summon">
            <span class="tc-k">召唤英雄</span>
            <b class="tc-c">◆ 55</b>
            <small id="ch-hcnt">2 / 5 战位</small>
          </button>
          <button class="tac-card keg" id="btn-keg">
            <span class="tc-k">火药桶</span>
            <b class="tc-c">◆ ${BRIDGE_TRAPS.keg.cost}</b>
            <small>点按引爆</small>
          </button>
          <button class="tac-card spike" id="btn-spike">
            <span class="tc-k">地刺阵</span>
            <b class="tc-c">◆ ${BRIDGE_TRAPS.spikes.cost}</b>
            <small id="ch-spcnt">0 / 3 道</small>
          </button>
        </div>

        <div class="cd-row-spell">
          ${SPELLS.map((s) => `
            <button class="spell-card" data-spell="${s.id}" id="btn-sp-${s.id}" style="--sc:${s.color}">
              <span class="sp-nm">${s.name}</span>
              <b class="sp-mp">${s.cost} 魔力</b>
            </button>
          `).join("")}
        </div>
      </footer>
    `;
    this.root.appendChild(this.el);

    const q = (s) => this.el.querySelector(s);
    this.dom = {
      gateTxt: q("#ch-gate-txt"),
      gateFill: q("#ch-gate-fill"),
      gateSh: q("#ch-gate-sh"),
      name: q("#ch-name"),
      wave: q("#ch-wave"),
      rem: q("#ch-rem"),
      fps: q("#ch-fps"),
      spd: q("#ch-spd"),
      banner: q("#ch-banner"),
      boss: q("#ch-boss"),
      bossImg: q("#ch-boss-img"),
      bossName: q("#ch-boss-name"),
      bossHp: q("#ch-boss-hp"),
      bossFill: q("#ch-boss-fill"),
      souls: q("#ch-souls"),
      manaFill: q("#ch-mana-fill"),
      mana: q("#ch-mana"),
      bondN: q("#ch-bond-n"),
      mergeBtn: q("#ch-merge"),
      hCnt: q("#ch-hcnt"),
      spCnt: q("#ch-spcnt"),
      summonBtn: q("#btn-summon"),
      kegBtn: q("#btn-keg"),
      spikeBtn: q("#btn-spike"),
      spellBtns: Object.fromEntries(SPELLS.map((s) => [s.id, q(`#btn-sp-${s.id}`)])),
    };
    this._prev = {};

    q("#ch-spd").addEventListener("click", () => this.engine.cycleSpeed());
    q("#ch-pause").addEventListener("click", () => this.engine.togglePause());
    q("#ch-bonds").addEventListener("click", () => this.showBondsModal());
    q("#ch-merge").addEventListener("click", () => this.engine.quickMerge());
    q("#btn-summon").addEventListener("click", () => this.engine.summonHero());
    q("#btn-keg").addEventListener("click", () => this.engine.deployKeg());
    q("#btn-spike").addEventListener("click", () => this.engine.deploySpikes());
    this.el.querySelectorAll("[data-spell]").forEach((btn) => {
      btn.addEventListener("click", () => this.engine.selectSpell(btn.dataset.spell));
    });
  }

  unmount() {
    this.closeModal(false);
    if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    if (this.el) { this.el.remove(); this.el = null; }
    this.dom = {};
    this._prev = {};
  }

  _set(k, v, fn) {
    if (this._prev[k] !== v) { this._prev[k] = v; fn(v); }
  }

  update(d) {
    if (!this.el || !this.dom.gateTxt) return;
    const dom = this.dom;
    this._set("gTxt", `${d.gateHp}/${d.gateMaxHp}${d.gateShield > 0 ? `+${d.gateShield}` : ""}`, (v) => dom.gateTxt.textContent = v);
    this._set("gPct", `${Math.max(0, Math.min(100, (d.gateHp / Math.max(1, d.gateMaxHp)) * 100)).toFixed(1)}%`, (v) => dom.gateFill.style.width = v);
    this._set("gSh", `${Math.max(0, Math.min(100, (d.gateShield / Math.max(1, d.gateMaxHp)) * 100)).toFixed(1)}%`, (v) => dom.gateSh.style.width = v);
    this._set("name", `${d.chapter.code} ${d.chapter.name}`, (v) => dom.name.textContent = v);
    this._set("wave", `${d.waveNum}/${d.totalWaves}波`, (v) => dom.wave.textContent = v);
    this._set("rem", String(d.remaining), (v) => dom.rem.textContent = v);
    this._set("fps", `${d.fps}`, (v) => dom.fps.textContent = v);
    this._set("spd", `${d.speed}×`, (v) => dom.spd.textContent = v);
    this._set("souls", String(d.souls), (v) => dom.souls.textContent = v);
    this._set("mana", String(d.mana), (v) => dom.mana.textContent = v);
    this._set("manaPct", `${d.mana}%`, (v) => dom.manaFill.style.width = v);
    this._set("bondN", String(d.activeBonds), (v) => dom.bondN.textContent = v);
    this._set("merge", d.canMerge, (v) => dom.mergeBtn.classList.toggle("hidden", !v));
    this._set("hcnt", `${d.heroCount} / 5 战位`, (v) => dom.hCnt.textContent = v);
    this._set("spcnt", `${d.spikeCount} / 3 道`, (v) => dom.spCnt.textContent = v);
    this._set("canSum", d.souls >= 55, (v) => dom.summonBtn.classList.toggle("ready", v));
    this._set("canKeg", d.souls >= BRIDGE_TRAPS.keg.cost, (v) => dom.kegBtn.classList.toggle("ready", v));
    this._set("canSpk", d.souls >= BRIDGE_TRAPS.spikes.cost, (v) => dom.spikeBtn.classList.toggle("ready", v));

    for (const s of SPELLS) {
      const btn = dom.spellBtns[s.id];
      this._set(`spR_${s.id}`, d.mana >= s.cost, (v) => btn.classList.toggle("ready", v));
      this._set(`spA_${s.id}`, d.pendingSpell === s.id, (v) => btn.classList.toggle("aiming", v));
    }

    this._set("banner", d.banner, (v) => {
      dom.banner.classList.toggle("hidden", !v);
      if (v) dom.banner.textContent = v;
    });

    if (d.boss) {
      this._set("bossV", true, () => dom.boss.classList.remove("hidden"));
      this._set("bossP", d.boss.portrait, (v) => dom.bossImg.src = v);
      this._set("bossN", `${d.boss.name}${d.boss.telegraph ? " · 蓄力!" : ""}`, (v) => dom.bossName.textContent = v);
      this._set("bossH", `${d.boss.hp}/${d.boss.maxHp}`, (v) => dom.bossHp.textContent = v);
      this._set("bossW", `${Math.max(0, (d.boss.hp / Math.max(1, d.boss.maxHp)) * 100).toFixed(1)}%`, (v) => dom.bossFill.style.width = v);
    } else {
      this._set("bossV", false, () => dom.boss.classList.add("hidden"));
    }
  }

  showToast(title, sub = "") {
    if (this.toastEl) this.toastEl.remove();
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl = document.createElement("div");
    this.toastEl.className = "cw-toast";
    this.toastEl.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ""}`;
    this.root.appendChild(this.toastEl);
    this.toastTimer = setTimeout(() => {
      if (this.toastEl) { this.toastEl.remove(); this.toastEl = null; }
    }, 2200);
  }

  closeModal(unpause = true) {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
      if (unpause) this.engine.setModalPause(false);
    }
  }

  showBondsModal() {
    this.closeModal(false);
    this.engine.setModalPause(true);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-wrap";
    this.modalEl.addEventListener("pointerdown", (e) => { if (e.target === this.modalEl) this.closeModal(true); });
    const bondsHtml = this.engine.bonds.map((b) => `
      <div class="ws-card ${b.active ? "lit" : ""}">
        <div class="ws-info">
          <b style="color:${b.active ? b.color : "#9ca3af"}">${b.name} <span>${b.active ? "已激活" : b.req}</span></b>
          <small>${b.desc}</small>
        </div>
      </div>
    `).join("");
    const blessHtml = this.engine.collectedBlessings.map((r) => `<span class="bl-chip" style="border-color:${r.color};color:${r.color}">${r.name}</span>`).join("");

    this.modalEl.innerHTML = `
      <div class="stone-modal">
        <div class="sm-hd">
          <div><div class="sm-title">羁绊与圣印</div><div class="sm-sub">BONDS & BLESSINGS</div></div>
          <button class="close-btn" id="bm-x">✕</button>
        </div>
        <div class="sm-bd">
          <div class="ws-list">${bondsHtml}</div>
          <div class="sm-sec">已获圣印 (${this.engine.collectedBlessings.length})</div>
          <div class="bl-wrap">${blessHtml || `<small class="muted">击破第 2 / 4 波黄金宝箱获得三选一圣印</small>`}</div>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#bm-x").addEventListener("click", () => this.closeModal(true));
  }

  showBlessingDraft(choices, onPick) {
    this.closeModal(false);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-wrap";
    this.modalEl.innerHTML = `
      <div class="stone-modal">
        <div class="sm-hd"><div><div class="sm-title">圣印祝福</div><div class="sm-sub">GOLDEN CHEST · 三选一</div></div></div>
        <div class="sm-bd">
          <div class="ws-list">
            ${choices.map((b) => `
              <button class="draft-card" data-b="${b.id}" style="border-color:${b.color}">
                <span class="dc-tag" style="color:${b.color}">${b.tag}</span>
                <div><b>${b.name}</b><small>${b.desc}</small></div>
              </button>
            `).join("")}
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelectorAll("[data-b]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.b;
        this.modalEl.remove();
        this.modalEl = null;
        onPick(id);
      });
    });
  }

  showPause(paused) {
    if (!paused) {
      if (this.modalEl?.dataset.kind === "pause") { this.modalEl.remove(); this.modalEl = null; }
      return;
    }
    this.closeModal(false);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-wrap";
    this.modalEl.dataset.kind = "pause";
    this.modalEl.innerHTML = `
      <div class="stone-modal compact">
        <div class="sm-hd"><div class="sm-title">战局暂停</div></div>
        <div class="sm-bd col">
          <button class="btn-royal full" id="p-go">继续守望</button>
          <button class="btn-iron full" id="p-re">重新开始</button>
          <button class="btn-iron full" id="p-snd">音效：${this.engine.save.muted ? "已静音" : "开启中"}</button>
          <button class="btn-iron full" id="p-home">返回营地</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#p-go").addEventListener("click", () => this.engine.togglePause());
    this.modalEl.querySelector("#p-re").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null;
      this.cb.onRestart?.();
    });
    this.modalEl.querySelector("#p-snd").addEventListener("click", () => {
      this.engine.save.muted = this.engine.sfx.toggleMute();
      this.showPause(true);
    });
    this.modalEl.querySelector("#p-home").addEventListener("click", () => {
      this.modalEl.remove(); this.modalEl = null;
      this.engine.returnToCamp();
    });
  }

  showSettle(s) {
    this.closeModal(false);
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-wrap";
    this.modalEl.innerHTML = `
      <div class="stone-modal">
        <div class="sm-hd">
          <div>
            <div class="sm-title" style="color:${s.victory ? "#f2c15a" : "#f87171"}">${s.victory ? "圣堡守住!" : "城门失守"}</div>
            <div class="sm-sub">${s.chapter.code} ${s.chapter.name} · ${s.endless ? "无尽试炼" : "战役模式"}</div>
          </div>
          <span class="crest-sym-big">⚜ +${s.earnedCrests}</span>
        </div>
        <div class="sm-bd col">
          <div class="set-grid">
            <div><b>${s.wave}</b><small>坚守波次</small></div>
            <div><b>${s.kills}</b><small>击溃骸骨</small></div>
            <div><b>${s.merges}</b><small>升星合成</small></div>
            <div><b>+${s.earnedCrests}</b><small>获得圣徽</small></div>
          </div>
          <button class="btn-royal full" id="s-ag">再战一局</button>
          <button class="btn-iron full" id="s-hall">前往英灵殿堂</button>
          <button class="btn-iron full" id="s-camp">返回营地</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.modalEl);
    this.modalEl.querySelector("#s-ag").addEventListener("click", () => { this.modalEl.remove(); this.modalEl = null; this.cb.onRestart?.(); });
    this.modalEl.querySelector("#s-hall").addEventListener("click", () => { this.modalEl.remove(); this.modalEl = null; this.cb.onOpenHall?.(); });
    this.modalEl.querySelector("#s-camp").addEventListener("click", () => { this.modalEl.remove(); this.modalEl = null; this.engine.returnToCamp(); });
  }
}
