// 《铁壁防线 / IRON BULWARK》V5.0 — Portrait Base Lobby & Meta-Progression Modals
import { SOLDIERS, HEROES, SYNERGIES, TAG_LABELS } from "../data/units.js";
import { SECTORS, ENEMIES, BOSSES } from "../data/sectors.js";
import {
  MEMORY_TABS,
  MEMORY_NODES,
  getNodeLevel,
  getNodeCost,
  getTotalTechPoints,
  getMaxTechPoints,
  buyMemoryNode,
  autoUpgradeMemory,
  resetMemory,
  exportSaveCode,
  importSaveCode,
  writeSave,
  createDefaultSave,
} from "../data/memory.js";
import { getSoldierIconUrl, getHeroIconUrl, getEnemyIconUrl } from "../render/unitSprites.js";

export class LobbyManager {
  constructor(root, save, engine, callbacks = {}) {
    this.root = root;
    this.save = save;
    this.engine = engine;
    this.cb = callbacks;
    this.el = null;
    this.modalEl = null;
    this.activeModal = null;
    this.memTab = "wall";
    this.codexTab = "soldiers";
    this.inspectSectorId = save.selectedSector ?? 0;
  }

  isSectorUnlocked(id) {
    return Boolean(this.save.unlockAllSectors || id <= (this.save.unlockedSector ?? 0));
  }

  mount() {
    this.unmount();
    if (!this.isSectorUnlocked(this.save.selectedSector ?? 0)) {
      this.save.selectedSector = 0;
      writeSave(this.save);
    }
    this.el = document.createElement("div");
    this.el.className = "lobby-root";
    this.root.appendChild(this.el);
    this.render();
  }

  unmount() {
    this.closeModal();
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  render() {
    if (!this.el) return;
    const sec = SECTORS[this.save.selectedSector ?? 0] ?? SECTORS[0];
    const mode = this.save.mode === "siege" ? "siege" : "standard";
    const boss = BOSSES[sec.boss];
    const bossRec = this.save.records?.[`${sec.id}_standard`];
    const siegeUnlocked = Boolean(this.save.unlockAllSectors || (bossRec?.clears ?? 0) > 0);

    this.el.innerHTML = `
      <header class="lobby-top">
        <div class="lobby-brand-chip">
          <span class="chip-dot"></span>
          <span>离线单机 · V5.0</span>
        </div>
        <div class="lobby-top-actions">
          <button class="sq-btn" id="btn-lob-mute" title="音效">${this.save.muted ? "🔇" : "🔊"}</button>
          <button class="plaque-xs" id="btn-lob-save">存档码</button>
          <button class="mem-top-btn" id="btn-lob-mem">
            <span class="mem-gem">✦</span>
            <span>记忆升级</span>
            <b>${this.save.memory}</b>
          </button>
        </div>
      </header>

      <section class="lobby-hero-area">
        <div class="hero-emblem-row">
          <img class="lobby-hero-badge" src="${getHeroIconUrl("baiya")}" alt="白鸦" />
          <img class="lobby-hero-badge main" src="${getHeroIconUrl("tiezhen")}" alt="铁砧" />
          <img class="lobby-hero-badge" src="${getHeroIconUrl("lingdu")}" alt="零度" />
        </div>
        <div class="title-lockup">
          <h1 class="game-title">铁壁防线</h1>
          <div class="game-subtitle">
            <span class="haz-stripe"></span>
            <span>IRON BULWARK</span>
            <span class="haz-stripe"></span>
          </div>
        </div>
        <div class="lobby-quick-pills">
          <button class="pill-btn" id="btn-lob-codex-jump">图鉴 · 14 兵种/英雄</button>
          <button class="pill-btn" id="btn-lob-all-sec">${this.save.unlockAllSectors ? "已开全战区" : "开启全战区"}</button>
        </div>
        <div class="lobby-boss-card">
          <img src="${getEnemyIconUrl(boss.id)}" alt="${boss.name}" />
          <div class="lbc-info">
            <div class="lbc-title"><span>${sec.code}</span> ${sec.name} <small>${sec.subtitle}</small></div>
            <div class="lbc-sub">守关首领：<b>${boss.name}</b> · ${boss.tag}</div>
          </div>
        </div>
      </section>

      <section class="lobby-bottom">
        <button class="sector-strip" id="btn-lob-sector">
          <span class="sec-code">${sec.code}</span>
          <span class="sec-name">${sec.name}</span>
          <span class="sec-mode-pill ${mode === "standard" ? "on" : ""}">标准</span>
          <span class="sec-mode-pill ${mode === "siege" ? "on" : ""}">${siegeUnlocked ? "围城" : "🔒围城"}</span>
        </button>

        <div class="lobby-cta-row">
          <button class="cta-amber" id="btn-lob-start">开始坚守 <span>»</span></button>
          <button class="cta-steel" id="btn-lob-siege"><span>⚡</span> 挑战模式</button>
        </div>

        <nav class="lobby-nav">
          <button class="nav-tile" data-nav="stats">
            <svg class="nav-svg" viewBox="0 0 24 24"><path fill="#ffd25a" d="M7 4h10v4a5 5 0 0 1-10 0zm-3 1h3v3H5a1 1 0 0 1-1-1zm13 0h3v2a1 1 0 0 1-1 1h-2zm-6 10h2v4h3v2H8v-2h3z"/></svg>
            <span>战绩记录</span>
          </button>
          <button class="nav-tile" data-nav="codex">
            <svg class="nav-svg" viewBox="0 0 24 24"><path fill="#36e2c4" d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.8 0-7 1.9-7 4.2V20h14v-1.8C19 15.9 15.8 14 12 14Z"/></svg>
            <span>部队图鉴</span>
          </button>
          <button class="nav-tile" data-nav="sectors">
            <svg class="nav-svg" viewBox="0 0 24 24"><path fill="#7dd3fc" d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zm6 0v12m6-10v12" stroke="#09121b" stroke-width="1"/></svg>
            <span>战区档案</span>
          </button>
          <button class="nav-tile" data-nav="manual">
            <svg class="nav-svg" viewBox="0 0 24 24"><path fill="#b184ff" d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zm3 4h8v2H8zm0 4h8v2H8z"/></svg>
            <span>指挥手册</span>
          </button>
        </nav>
      </section>
    `;

    this.el.querySelector("#btn-lob-mute").addEventListener("click", () => {
      this.engine.sfx.unlock();
      this.save.muted = this.engine.sfx.toggleMute();
      writeSave(this.save);
      this.render();
    });
    this.el.querySelector("#btn-lob-save").addEventListener("click", () => this.openModal("save"));
    this.el.querySelector("#btn-lob-mem").addEventListener("click", () => this.openModal("memory"));
    this.el.querySelector("#btn-lob-codex-jump").addEventListener("click", () => this.openModal("codex"));
    this.el.querySelector("#btn-lob-all-sec").addEventListener("click", () => {
      this.save.unlockAllSectors = !this.save.unlockAllSectors;
      writeSave(this.save);
      this.render();
    });
    this.el.querySelector("#btn-lob-sector").addEventListener("click", () => this.openModal("sectors"));
    this.el.querySelector("#btn-lob-start").addEventListener("click", () => {
      this.cb.onStartBattle?.(this.save.selectedSector ?? 0, "standard");
    });
    this.el.querySelector("#btn-lob-siege").addEventListener("click", () => {
      this.cb.onStartBattle?.(this.save.selectedSector ?? 0, "siege");
    });
    this.el.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => this.openModal(btn.dataset.nav));
    });
  }

  openModal(name) {
    this.closeModal();
    this.activeModal = name;
    this.engine.sfx.unlock();
    this.engine.sfx.play("uiClick");
    if (name === "sectors") this.inspectSectorId = this.save.selectedSector ?? 0;
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.addEventListener("pointerdown", (e) => {
      if (e.target === this.modalEl) this.closeModal();
    });
    this.root.appendChild(this.modalEl);
    this.renderModal();
  }

  closeModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
    this.activeModal = null;
  }

  shell(title, sub, bodyHtml, headerExtra = "") {
    this.modalEl.innerHTML = `
      <div class="tac-modal">
        <div class="tac-modal-hd">
          <div>
            <div class="tac-modal-title">${title}</div>
            <div class="tac-modal-sub">${sub}</div>
          </div>
          <div class="tac-modal-hr">
            ${headerExtra}
            <button class="close-x" id="m-close" aria-label="关闭">✕</button>
          </div>
        </div>
        <div class="tac-modal-bd" id="m-body">${bodyHtml}</div>
      </div>
    `;
    this.modalEl.querySelector("#m-close").addEventListener("click", () => this.closeModal());
    return this.modalEl.querySelector("#m-body");
  }

  renderModal() {
    if (!this.modalEl) return;
    switch (this.activeModal) {
      case "memory": this.renderMemory(); break;
      case "sectors": this.renderSectors(); break;
      case "codex": this.renderCodex(); break;
      case "stats": this.renderStats(); break;
      case "manual": this.renderManual(); break;
      case "save": this.renderSaveModal(); break;
      default: break;
    }
  }

  // ---------- 记忆升级 (24 Permanent Nodes across 4 Tabs) ----------
  renderMemory() {
    const nodes = MEMORY_NODES.filter((n) => n.tab === this.memTab);
    const body = this.shell(
      "记忆升级",
      "ECHOES / MEMORY",
      `
      <div class="mem-summary-bar">
        <div><small>可用记忆</small><strong class="mem-val">✦ ${this.save.memory}</strong></div>
        <div><small>已点亮</small><strong>${getTotalTechPoints(this.save)} / ${getMaxTechPoints()}</strong></div>
        <div class="mem-sum-btns">
          <button class="plaque-xs jade" id="mem-auto">自动升级</button>
          <button class="plaque-xs" id="mem-reset">重置</button>
        </div>
      </div>
      <div class="tac-tabs">
        ${MEMORY_TABS.map((t) => `<button class="tac-tab ${t.id === this.memTab ? "active" : ""}" data-tab="${t.id}">${t.label}</button>`).join("")}
      </div>
      <div class="mem-hint">守住或失守都能获得记忆，结算额外 +20%。下次出征自动生效。</div>
      <div class="mem-list">
        ${nodes.map((n) => {
          const lv = getNodeLevel(this.save, n.id);
          const maxed = lv >= n.max;
          const cost = getNodeCost(n, lv);
          const curVal = lv * n.perLv;
          const nxtVal = Math.min(n.max, lv + 1) * n.perLv;
          const canBuy = !maxed && this.save.memory >= cost;
          return `
            <div class="mem-card">
              <div class="mem-card-info">
                <div class="mem-card-hd"><b>${n.name}</b><span>${lv} / ${n.max}</span></div>
                <div class="mem-card-desc">${n.desc(curVal, lv)}${maxed ? "（已满）" : ` → <em class="cyan">+${nxtVal}${n.unit}</em>`}</div>
                <div class="seg-mini">${Array.from({ length: n.max }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("")}</div>
              </div>
              <button class="mem-buy-btn ${canBuy ? "ready" : ""}" data-buy="${n.id}" ${maxed ? "disabled" : ""}>
                ${maxed ? "MAX" : `✦ ${cost}`}
              </button>
            </div>
          `;
        }).join("")}
      </div>
      `
    );

    body.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.memTab = btn.dataset.tab;
        this.renderMemory();
      });
    });
    body.querySelectorAll("[data-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (buyMemoryNode(this.save, btn.dataset.buy)) {
          this.engine.sfx.play("buy");
          this.renderMemory();
          this.render();
        } else {
          this.cb.onToast?.("记忆不足", "出征战斗可快速积累记忆");
        }
      });
    });
    body.querySelector("#mem-auto").addEventListener("click", () => {
      const n = autoUpgradeMemory(this.save);
      if (n > 0) {
        this.engine.sfx.play("recruit");
        this.cb.onToast?.("自动升级完成", `已强化 ${n} 项永久节点`);
        this.renderMemory();
        this.render();
      } else {
        this.cb.onToast?.("暂无可升节点", "记忆不足或已全部点满");
      }
    });
    body.querySelector("#mem-reset").addEventListener("click", () => {
      const refund = resetMemory(this.save);
      this.cb.onToast?.("已全额重置", `返还记忆 ✦ ${refund}`);
      this.renderMemory();
      this.render();
    });
  }

  // ---------- 战区档案 (6 Sectors + Wave Forecast Matrix) ----------
  renderSectors() {
    const sec = SECTORS[this.inspectSectorId] ?? SECTORS[0];
    const boss = BOSSES[sec.boss];
    const unlocked = this.isSectorUnlocked(sec.id);
    const rec = this.save.records?.[`${sec.id}_standard`] ?? { runs: 0, clears: 0, bestKills: 0, bestWave: 0 };

    const gridHtml = SECTORS.map((s) => {
      const u = this.isSectorUnlocked(s.id);
      return `<button class="sec-grid-btn ${s.id === sec.id ? "active" : ""} ${u ? "" : "locked"}" data-sec="${s.id}">${u ? s.code : "🔒"} ${s.name}</button>`;
    }).join("");

    const makeRow = (label, icon, cls, arr) => `
      <div class="wf-row">
        <span class="wf-lbl ${cls}">${icon} ${label}</span>
        ${[1, 2, 3, 4, 5, 6].map((w) => `<span class="wf-cell ${arr.includes(w) ? cls : ""}">${arr.includes(w) ? icon : ""}</span>`).join("")}
      </div>
    `;

    const body = this.shell(
      "战区档案",
      "SECTORS / OPERATIONS",
      `
      <div class="sec-grid">${gridHtml}</div>
      <div class="sec-banner" style="background:linear-gradient(135deg, ${sec.palette.skyTop}, ${sec.palette.skyBot})">
        <div class="sec-banner-tag">标准 / ${sec.waves}波</div>
        <div class="sec-banner-title">${sec.name}</div>
        <div class="sec-banner-sub">${sec.subtitle} · 配乐《${sec.bgmName}》</div>
      </div>

      <div class="wf-card">
        <div class="wf-hd"><b>波次预报</b><span>末波击退首领与残敌</span></div>
        <div class="wf-row head"><span class="wf-lbl">波次</span>${[1, 2, 3, 4, 5, 6].map((w) => `<span class="wf-cell">${w}</span>`).join("")}</div>
        ${makeRow("空投", "◆", "cyan", sec.forecast.airdrop)}
        ${makeRow("狂奔", "⚡", "amber", sec.forecast.rush)}
        ${makeRow("首领", "☠", "red", sec.forecast.boss)}
      </div>

      <div class="sec-tip">${sec.tip}</div>
      <div class="boss-intel">
        <img src="${getEnemyIconUrl(boss.id)}" alt="${boss.name}" />
        <div>
          <div class="bi-title">${boss.name} <span class="bi-tag">${boss.tag}</span></div>
          <div class="bi-desc">${boss.desc}</div>
        </div>
      </div>

      <div class="rec-strip">
        <div><b>${rec.runs}</b><small>出征次数</small></div>
        <div><b>${rec.bestKills}</b><small>最高击退</small></div>
        <div><b>${rec.clears}</b><small>全线守住</small></div>
      </div>
      <button class="cta-amber full" id="sec-go" ${unlocked ? "" : "disabled"}>
        ${unlocked ? `出征 · ${sec.name} »` : "通关上一战区解锁"}
      </button>
      `,
      `<button class="plaque-xs ${this.save.unlockAllSectors ? "jade" : ""}" id="sec-unlock-all">${this.save.unlockAllSectors ? "全战区已开" : "体验全关"}</button>`
    );

    this.modalEl.querySelector("#sec-unlock-all").addEventListener("click", () => {
      this.save.unlockAllSectors = !this.save.unlockAllSectors;
      writeSave(this.save);
      this.renderSectors();
      this.render();
    });
    body.querySelectorAll("[data-sec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.sec);
        this.inspectSectorId = id;
        if (this.isSectorUnlocked(id)) {
          this.save.selectedSector = id;
          writeSave(this.save);
          this.render();
        }
        this.renderSectors();
      });
    });
    body.querySelector("#sec-go").addEventListener("click", () => {
      if (!unlocked) return;
      this.save.selectedSector = sec.id;
      writeSave(this.save);
      this.closeModal();
      this.cb.onStartBattle?.(sec.id, "standard");
    });
  }

  // ---------- 部队图鉴 (Soldiers / Heroes / Synergies / Enemies) ----------
  renderCodex() {
    let listHtml = "";
    if (this.codexTab === "soldiers") {
      listHtml = SOLDIERS.map((s) => `
        <div class="codex-row">
          <img src="${getSoldierIconUrl(s.id)}" alt="${s.name}" />
          <div>
            <div class="cx-hd"><b>${s.name}</b><small>${s.role}</small>${s.tags.map((t) => `<i class="tag-chip" style="color:${TAG_LABELS[t].color}">${TAG_LABELS[t].label}</i>`).join("")}</div>
            <div class="cx-desc">${s.desc}</div>
          </div>
        </div>
      `).join("");
    } else if (this.codexTab === "heroes") {
      listHtml = HEROES.map((h) => `
        <div class="codex-row hero">
          <img src="${getHeroIconUrl(h.id)}" alt="${h.name}" />
          <div>
            <div class="cx-hd"><b>${h.name}</b><small>${h.title}</small>${h.tags.map((t) => `<i class="tag-chip" style="color:${TAG_LABELS[t].color}">${TAG_LABELS[t].label}</i>`).join("")}</div>
            <div class="cx-desc"><b>主动「${h.skillName}」</b>：${h.skillDesc}</div>
          </div>
        </div>
      `).join("");
    } else if (this.codexTab === "synergies") {
      listHtml = SYNERGIES.map((syn) => `
        <div class="codex-row syn">
          <div class="syn-badge-sq" style="border-color:${syn.color};color:${syn.color}">${syn.req}</div>
          <div>
            <div class="cx-hd"><b style="color:${syn.color}">${syn.name}</b></div>
            <div class="cx-desc">${syn.desc}</div>
          </div>
        </div>
      `).join("");
    } else {
      listHtml = Object.values(ENEMIES).map((e) => `
        <div class="codex-row">
          <img src="${getEnemyIconUrl(e.id)}" alt="${e.name}" />
          <div>
            <div class="cx-hd"><b>${e.name}</b><small>HP ${e.hp} · 晶核 +${e.core}</small></div>
            <div class="cx-desc">${e.armor ? `正面护甲 ${Math.round(e.armor * 100)}%` : e.ranged ? "中距酸液远程" : e.explodeWall ? "逼近城墙自爆" : e.zigZag ? "高速蛇行突进" : "近战推进尸潮"}</div>
          </div>
        </div>
      `).join("");
    }

    const body = this.shell(
      "部队图鉴",
      "UNITS / CODEX",
      `
      <div class="tac-tabs">
        ${[["soldiers", "兵种"], ["heroes", "英雄"], ["synergies", "联动"], ["enemies", "敌军"]].map(([id, l]) => `<button class="tac-tab ${this.codexTab === id ? "active" : ""}" data-ct="${id}">${l}</button>`).join("")}
      </div>
      <div class="codex-list">${listHtml}</div>
      `
    );
    body.querySelectorAll("[data-ct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.codexTab = btn.dataset.ct;
        this.renderCodex();
      });
    });
  }

  renderStats() {
    const st = this.save.stats;
    this.shell(
      "战绩记录",
      "SERVICE RECORD",
      `
      <div class="rec-grid-6">
        <div class="rg-tile"><b>${st.runs}</b><small>总出征</small></div>
        <div class="rg-tile"><b>${st.clears}</b><small>全线守住</small></div>
        <div class="rg-tile"><b>${st.kills}</b><small>累计击退</small></div>
        <div class="rg-tile"><b>${st.bossKills}</b><small>首领歼灭</small></div>
        <div class="rg-tile"><b>${st.cratesBroken}</b><small>击破补给</small></div>
        <div class="rg-tile"><b>${st.bestDps}</b><small>巅峰DPS</small></div>
      </div>
      <div class="sec-tip">累计获得记忆：<b>✦ ${this.save.totalMemoryEarned}</b> · 已解锁战区：<b>${this.save.unlockedSector + 1} / ${SECTORS.length}</b></div>
      `
    );
  }

  renderManual() {
    this.shell(
      "指挥手册",
      "FIELD MANUAL",
      `
      <div class="manual-list">
        <div class="man-item"><b>1. 集火与瞄准</b><p>点按或拖拽战场可集火目标（满攻速 +10% 暴击加成）；开启左下角「自动瞄准」省心托管（攻速 -30%）。</p></div>
        <div class="man-item"><b>2. 补给箱扩编</b><p>击破普通补给箱招募士兵或升星；第 2/4 波击破金色<b>英雄箱</b>，三选一招募最多 2 名指挥官并触发联动羁绊！</p></div>
        <div class="man-item"><b>3. 首领破绽打断</b><p>首领蓄力时头顶出现红色破绽环，点击集火打空蓄力条或直接释放<b>震荡波</b>即可打断并使其眩晕易伤。</p></div>
        <div class="man-item"><b>4. 战备合成 & 科研塔</b><p>击杀掉落<b>晶核</b>，可在「科研中心」升级电弧塔/建造霜环塔，在「战备」购买基础装备自动合成为神话神装。</p></div>
        <div class="man-item"><b>5. 离线记忆成长</b><p>无论守住或失守均可带出<b>记忆</b>（结算 +20%），在基地永久强化 24 项科技，随时支持免费全额重置。</p></div>
      </div>
      `
    );
  }

  renderSaveModal() {
    const body = this.shell(
      "离线存档码",
      "LOCAL BACKUP",
      `
      <div class="sec-tip">游戏完全离线单机运行，所有进度实时保存在本地浏览器/设备存储，零联网、零账号。</div>
      <textarea class="save-area" id="save-code" placeholder="点击「导出存档码」生成备份文本，或粘贴备份码后点击「导入恢复」。"></textarea>
      <div class="save-btns">
        <button class="plaque-xs jade" id="s-exp">导出存档码</button>
        <button class="plaque-xs amber" id="s-imp">导入恢复</button>
        <button class="plaque-xs red" id="s-rst">重置存档</button>
      </div>
      `
    );
    const ta = body.querySelector("#save-code");
    body.querySelector("#s-exp").addEventListener("click", () => {
      ta.value = exportSaveCode(this.save);
      ta.select();
      try { navigator.clipboard?.writeText(ta.value); } catch {}
      this.cb.onToast?.("导出成功", "存档码已生成并尝试复制");
    });
    body.querySelector("#s-imp").addEventListener("click", () => {
      try {
        const next = importSaveCode(ta.value);
        writeSave(next);
        this.save = next;
        this.cb.onSaveReplaced?.(next);
        this.cb.onToast?.("恢复成功", "已载入备份进度");
        this.closeModal();
        this.render();
      } catch {
        this.cb.onToast?.("导入失败", "存档码格式无效");
      }
    });
    body.querySelector("#s-rst").addEventListener("click", () => {
      const fresh = createDefaultSave();
      writeSave(fresh);
      this.save = fresh;
      this.cb.onSaveReplaced?.(fresh);
      this.cb.onToast?.("已重置存档", "所有进度已恢复初始状态");
      this.closeModal();
      this.render();
    });
  }
}
