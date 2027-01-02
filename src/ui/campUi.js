// 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Live 3D Camp Home Screen & Progression Modals
import { HERO_CLASSES } from "../data/roster.js";
import { CHAPTERS, CHAPTER_BOSSES } from "../data/chapters.js";
import {
  CITADEL_UPGRADES,
  getHeroRankCost,
  upgradeHeroRank,
  getCitadelCost,
  upgradeCitadel,
  exportSaveCode,
  importSaveCode,
  writeSave,
  createDefaultSave,
} from "../data/progression.js";

export class CampUiManager {
  constructor(root, save, engine, modelBank, callbacks = {}) {
    this.root = root;
    this.save = save;
    this.engine = engine;
    this.bank = modelBank;
    this.cb = callbacks;
    this.el = null;
    this.panelEl = null;
    this.activeTab = null; // null | "heroes" | "workshop" | "chapters" | "guide" | "save"
    this.selectedHeroId = "knight";
  }

  mount() {
    this.unmount();
    this.el = document.createElement("div");
    this.el.className = "camp-root";
    this.root.appendChild(this.el);
    this.render();
  }

  unmount() {
    this.closePanel();
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  isChapterUnlocked(id) {
    return Boolean(this.save.unlockAllChapters || id <= (this.save.unlockedChapter ?? 0));
  }

  render() {
    if (!this.el) return;
    const ch = CHAPTERS[this.save.selectedChapter ?? 0] ?? CHAPTERS[0];
    this.el.innerHTML = `
      <header class="camp-top">
        <div class="crest-pill" title="圣徽（永久升级货币）">
          <span class="crest-sym">⚜</span>
          <span>圣徽</span>
          <b>${this.save.crests}</b>
        </div>
        <div class="camp-top-r">
          <button class="iron-xs ${this.save.unlockAllChapters ? "gold" : ""}" id="c-all">${this.save.unlockAllChapters ? "全章已开" : "全章体验"}</button>
          <button class="iron-xs" id="c-save">存档码</button>
          <button class="iron-sq" id="c-mute" aria-label="音效">${this.save.muted ? "静" : "音"}</button>
        </div>
      </header>

      <div class="camp-title-wrap">
        <h1 class="cw-title">圣堡守望</h1>
        <div class="cw-sub"><span></span>CITADEL WATCH 3D<span></span></div>
      </div>

      <div class="camp-orbit-hint">↔ 左右拖动旋转 3D 营地视角</div>

      <footer class="camp-bottom">
        <button class="chapter-pill" id="c-chap-btn">
          <span class="cp-num">第${ch.code}章</span>
          <span class="cp-name">${ch.name}</span>
          <span class="cp-sub">${ch.sub} · 切换 ›</span>
        </button>

        <div class="camp-cta-row">
          <button class="btn-royal" id="c-play">守卫圣堡 »</button>
          <button class="btn-iron" id="c-endless">无尽试炼</button>
        </div>

        <nav class="camp-nav">
          <button class="cnav-btn" data-tab="heroes">
            <svg viewBox="0 0 24 24"><path fill="#f2c15a" d="M12 2L4 5v6c0 5.5 3.4 10.7 8 12 4.6-1.3 8-6.5 8-12V5l-8-3Z"/></svg>
            <span>英灵殿堂</span>
          </button>
          <button class="cnav-btn" data-tab="workshop">
            <svg viewBox="0 0 24 24"><path fill="#fb923c" d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>
            <span>圣殿工坊</span>
          </button>
          <button class="cnav-btn" data-tab="chapters">
            <svg viewBox="0 0 24 24"><path fill="#60a5fa" d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6 0v12m6-10v12" stroke="#1b1512" stroke-width="1"/></svg>
            <span>战役舆图</span>
          </button>
          <button class="cnav-btn" data-tab="guide">
            <svg viewBox="0 0 24 24"><path fill="#e5d5b7" d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 4v2h8V7H8Zm0 4v2h8v-2H8Z"/></svg>
            <span>玩法指南</span>
          </button>
        </nav>
      </footer>
    `;

    this.el.querySelector("#c-mute").addEventListener("click", () => {
      this.engine.sfx.unlock();
      this.save.muted = this.engine.sfx.toggleMute();
      writeSave(this.save);
      this.render();
    });
    this.el.querySelector("#c-all").addEventListener("click", () => {
      this.save.unlockAllChapters = !this.save.unlockAllChapters;
      writeSave(this.save);
      this.render();
    });
    this.el.querySelector("#c-save").addEventListener("click", () => this.openPanel("save"));
    this.el.querySelector("#c-chap-btn").addEventListener("click", () => this.openPanel("chapters"));
    this.el.querySelector("#c-play").addEventListener("click", () => this.cb.onStart?.(this.save.selectedChapter ?? 0, false));
    this.el.querySelector("#c-endless").addEventListener("click", () => this.cb.onStart?.(this.save.selectedChapter ?? 0, true));
    this.el.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => this.openPanel(btn.dataset.tab));
    });
  }

  openPanel(tab) {
    this.closePanel();
    this.activeTab = tab;
    this.engine.sfx.unlock();
    this.engine.sfx.play("uiClick");
    if (tab === "heroes") {
      this.el?.classList.add("hall-open");
      this.engine.setSceneMode("hall", this.selectedHeroId);
    }
    this.panelEl = document.createElement("div");
    this.panelEl.className = tab === "heroes" ? "hall-dock-wrap" : "modal-wrap";
    if (tab !== "heroes") {
      this.panelEl.addEventListener("pointerdown", (e) => {
        if (e.target === this.panelEl) this.closePanel();
      });
    }
    this.root.appendChild(this.panelEl);
    this.renderPanel();
  }

  closePanel() {
    if (this.panelEl) {
      this.panelEl.remove();
      this.panelEl = null;
    }
    if (this.activeTab === "heroes") {
      this.el?.classList.remove("hall-open");
      this.engine.setSceneMode("camp");
    }
    this.activeTab = null;
  }

  renderPanel() {
    if (!this.panelEl) return;
    if (this.activeTab === "heroes") this.renderHeroHall();
    else if (this.activeTab === "workshop") this.renderWorkshop();
    else if (this.activeTab === "chapters") this.renderChapters();
    else if (this.activeTab === "guide") this.renderGuide();
    else if (this.activeTab === "save") this.renderSave();
  }

  // Hero Hall leaves the top 58% OPEN so player inspects the LIVE zoomed 3D character model!
  renderHeroHall() {
    const hero = HERO_CLASSES.find((h) => h.id === this.selectedHeroId) ?? HERO_CLASSES[0];
    const rank = this.save.heroRanks[hero.id] ?? 1;
    const cost = getHeroRankCost(rank);
    const maxed = rank >= 10;

    this.panelEl.innerHTML = `
      <div class="hall-sheet">
        <div class="hall-hd">
          <div>
            <b>${hero.name}</b>
            <small>${hero.title} · ${hero.role}</small>
          </div>
          <button class="close-btn" id="h-close">✕</button>
        </div>
        <div class="hall-strip">
          ${HERO_CLASSES.map((h) => `
            <button class="hall-chip ${h.id === hero.id ? "active" : ""}" data-hid="${h.id}">
              <img src="${this.bank.getPortraitUrl(h.model, h.portrait)}" alt="${h.name}" />
              <span>${h.name}</span>
              <i>Lv.${this.save.heroRanks[h.id] ?? 1}</i>
            </button>
          `).join("")}
        </div>
        <div class="hall-stars">
          <div><b>★1</b> ${hero.starDesc[0]}</div>
          <div><b>★2</b> ${hero.starDesc[1]}</div>
          <div><b>★3</b> ${hero.starDesc[2]}</div>
        </div>
        <button class="btn-royal full" id="h-up" ${maxed ? "disabled" : ""}>
          ${maxed ? "已达巅峰等阶 (Lv.10)" : `进阶 Lv.${rank} → Lv.${rank + 1}（伤害 +14% · ⚜ ${cost}）`}
        </button>
      </div>
    `;
    this.panelEl.querySelector("#h-close").addEventListener("click", () => this.closePanel());
    this.panelEl.querySelectorAll("[data-hid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedHeroId = btn.dataset.hid;
        this.engine.setSceneMode("hall", this.selectedHeroId);
        this.engine.sfx.play("uiClick");
        this.renderHeroHall();
      });
    });
    this.panelEl.querySelector("#h-up").addEventListener("click", () => {
      if (upgradeHeroRank(this.save, hero.id)) {
        this.engine.sfx.play("merge");
        this.engine.setSceneMode("hall", hero.id);
        this.cb.onToast?.(`${hero.name} 进阶成功!`, `当前等阶 Lv.${this.save.heroRanks[hero.id]}`);
        this.renderHeroHall();
        this.render();
      } else {
        this.cb.onToast?.("圣徽不足", "守护圣堡即可获取更多圣徽");
      }
    });
  }

  sheetShell(title, sub, bodyHtml) {
    this.panelEl.innerHTML = `
      <div class="stone-modal">
        <div class="sm-hd">
          <div>
            <div class="sm-title">${title}</div>
            <div class="sm-sub">${sub}</div>
          </div>
          <button class="close-btn" id="sm-close">✕</button>
        </div>
        <div class="sm-bd" id="sm-body">${bodyHtml}</div>
      </div>
    `;
    this.panelEl.querySelector("#sm-close").addEventListener("click", () => this.closePanel());
    return this.panelEl.querySelector("#sm-body");
  }

  renderWorkshop() {
    const body = this.sheetShell(
      "圣殿工坊",
      `CITADEL FORGE · 可用圣徽 ⚜ ${this.save.crests}`,
      `<div class="ws-list">` + CITADEL_UPGRADES.map((u) => {
        const lv = this.save.citadel[u.id] ?? 0;
        const max = lv >= u.max;
        const cost = getCitadelCost(u.id, lv);
        const can = !max && this.save.crests >= cost;
        return `
          <div class="ws-card">
            <div class="ws-info">
              <b>${u.name} <span>Lv.${lv}/${u.max}</span></b>
              <small>${u.desc(lv * u.per)}${max ? "" : ` → +${(lv + 1) * u.per}`}</small>
            </div>
            <button class="iron-xs ${can ? "gold" : ""}" data-cu="${u.id}" ${max ? "disabled" : ""}>${max ? "MAX" : `⚜ ${cost}`}</button>
          </div>
        `;
      }).join("") + `</div>`
    );
    body.querySelectorAll("[data-cu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (upgradeCitadel(this.save, btn.dataset.cu)) {
          this.engine.sfx.play("merge");
          this.renderWorkshop();
          this.render();
        } else {
          this.cb.onToast?.("圣徽不足", "参与战斗收集更多圣徽");
        }
      });
    });
  }

  renderChapters() {
    const body = this.sheetShell(
      "战役舆图",
      "SELECT 3D CHAPTER",
      `<div class="ch-list">` + CHAPTERS.map((c) => {
        const boss = CHAPTER_BOSSES[c.boss];
        const unlocked = this.isChapterUnlocked(c.id);
        const rec = this.save.records?.[`${c.id}_std`] ?? { clears: 0, bestKills: 0 };
        const active = c.id === (this.save.selectedChapter ?? 0);
        return `
          <div class="ch-card ${active ? "active" : ""} ${unlocked ? "" : "locked"}">
            <img src="${this.bank.getPortraitUrl(boss.model, boss.portrait)}" alt="${boss.name}" />
            <div class="ch-info">
              <b>${c.code} ${c.name} <small>${c.sub}</small></b>
              <div class="ch-boss">首领：${boss.name} · ${c.waves}波</div>
              <div class="ch-rec">通关 ${rec.clears} 次 · 最高击杀 ${rec.bestKills}</div>
            </div>
            <button class="iron-xs ${unlocked ? "gold" : ""}" data-ch="${c.id}" ${unlocked ? "" : "disabled"}>${unlocked ? (active ? "出征" : "选择") : "锁定"}</button>
          </div>
        `;
      }).join("") + `</div>`
    );
    body.querySelectorAll("[data-ch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.ch);
        if (!this.isChapterUnlocked(id)) return;
        const already = id === (this.save.selectedChapter ?? 0);
        this.save.selectedChapter = id;
        writeSave(this.save);
        this.engine.syncSave(this.save);
        this.render();
        if (already) {
          this.closePanel();
          this.cb.onStart?.(id, false);
        } else {
          this.renderChapters();
        }
      });
    });
  }

  renderGuide() {
    this.sheetShell(
      "玩法指南",
      "CITADEL WATCH 3D",
      `
      <div class="guide-list">
        <div class="g-row"><b>1. 3D 城墙拖放 & 二合一升星</b><p>开局与召唤的 3D 英雄驻守在石堡城墙 5 个战位上。直接用手指拖动同名同星英雄到一起，或点击「一键升星」即可合体为 ★★ / ★★★ 强力英雄并进化弹幕！</p></div>
        <div class="g-row"><b>2. 石桥机关 & 火药桶连环爆破</b><p>在石桥主道布设「钢铁地刺阵」减速破甲，或投放「烈焰火药桶」——点按火药桶或敌人碰撞都会触发大范围 3D 爆炸与连锁引爆，炸晕首领！</p></div>
        <div class="g-row"><b>3. 指挥官法术瞄准</b><p>积攒魔力释放「天降陨炎」与「极寒霜域」（点选后再点石桥位置，或双击按钮自动轰击敌群），危急时刻释放「圣盾战吼」全军欢呼回血提速！</p></div>
        <div class="g-row"><b>4. 黄金宝箱与英灵进阶</b><p>击破第 2 / 4 波出现的 3D 黄金宝箱可三选一获得圣印祝福。每局结算获取「圣徽」，在英灵殿堂与圣殿工坊永久强化。</p></div>
      </div>
      `
    );
  }

  renderSave() {
    const body = this.sheetShell(
      "离线存档码",
      "LOCAL STORAGE BACKUP",
      `
      <div class="g-row"><p>完全离线单机运行，所有进度保存在本地设备存储中，零联网验证。</p></div>
      <textarea class="save-box" id="cw-code" placeholder="点击导出生成备份码，或粘贴备份码后点击导入。"></textarea>
      <div class="save-row">
        <button class="iron-xs gold" id="cw-exp">导出存档码</button>
        <button class="iron-xs" id="cw-imp">导入恢复</button>
        <button class="iron-xs red" id="cw-rst">重置</button>
      </div>
      `
    );
    const ta = body.querySelector("#cw-code");
    body.querySelector("#cw-exp").addEventListener("click", () => {
      ta.value = exportSaveCode(this.save);
      ta.select();
      try { navigator.clipboard?.writeText(ta.value); } catch {}
      this.cb.onToast?.("已导出备份码", "可保存文本用于迁移存档");
    });
    body.querySelector("#cw-imp").addEventListener("click", () => {
      try {
        const next = importSaveCode(ta.value);
        writeSave(next);
        this.save = next;
        this.cb.onSaveReplaced?.(next);
        this.closePanel();
        this.render();
        this.cb.onToast?.("恢复成功", "已载入备份进度");
      } catch {
        this.cb.onToast?.("导入失败", "存档码格式无效");
      }
    });
    body.querySelector("#cw-rst").addEventListener("click", () => {
      const fresh = createDefaultSave();
      writeSave(fresh);
      this.save = fresh;
      this.cb.onSaveReplaced?.(fresh);
      this.closePanel();
      this.render();
      this.cb.onToast?.("已重置存档", "进度已恢复初始状态");
    });
  }
}
