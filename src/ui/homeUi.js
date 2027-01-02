// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Sunlit 3D Home Showcase & Chunky Mobile Modals
import { HEROES, HERO_MAP } from "../data/heroes.js";
import { STAGES, BOSSES } from "../data/stages.js";
import {
  TALENTS,
  getTalentCost,
  upgradeTalent,
  getHeroUpgradeCost,
  unlockOrUpgradeHero,
  exportSaveCode,
  importSaveCode,
  writeSave,
  createDefaultSave,
} from "../data/progression.js";

const ICONS = {
  gold: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#facc15" stroke="#13203b" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="#fde047" stroke="#b45309" stroke-width="1.5"/></svg>`,
  crest: `<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5.5-3.5 9.5-8 11-4.5-1.5-8-5.5-8-11V5z" fill="#38bdf8" stroke="#13203b" stroke-width="2"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#13203b"/><path d="M16 8c2 2 2 6 0 8M18.5 5.5c3.5 3.5 3.5 9.5 0 13" fill="none" stroke="#13203b" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#64748b"/><path d="M16 9l5 6M21 9l-5 6" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  sword: `<svg viewBox="0 0 24 24"><path d="M19 4l1 1-9 9-2-2z" fill="currentColor"/><path d="M7 13l4 4-2 2-2-2-2 2-1-1 2-2-2-2z" fill="currentColor"/></svg>`,
  hero: `<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z" fill="currentColor"/></svg>`,
  talent: `<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3L22 9.2l-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3L7 14.1l-5-4.9 7.1-.9z" fill="currentColor"/></svg>`,
  map: `<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2"/></svg>`,
  save: `<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z" fill="none" stroke="#13203b" stroke-width="2.2"/><rect x="8" y="4" width="6" height="5" fill="#13203b"/><rect x="8" y="13" width="8" height="7" fill="#13203b"/></svg>`,
};

export class HomeUiManager {
  constructor(root, save, engine, bank, callbacks = {}) {
    this.root = root;
    this.save = save;
    this.engine = engine;
    this.bank = bank;
    this.cb = callbacks;
    this.el = null;
    this.modalEl = null;
    this.activeTab = "home";
    this.previewHeroId = save.selectedHero || "knight";
  }

  mount() {
    this.unmount();
    this.previewHeroId = this.save.selectedHero || "knight";
    this.engine.setHomeHero(this.previewHeroId);
    this.el = document.createElement("div");
    this.el.className = "home-root";
    this.root.appendChild(this.el);
    this.render();
  }

  unmount() {
    this.closeSheet();
    if (this.el) { this.el.remove(); this.el = null; }
  }

  isStageUnlocked(id) {
    return Boolean(this.save.unlockAll || id <= (this.save.unlockedStage ?? 0));
  }

  render() {
    if (!this.el) return;
    const h = HERO_MAP[this.save.selectedHero] ?? HEROES[0];
    const hLv = this.save.heroLevels[h.id] ?? 1;
    const st = STAGES[this.save.selectedStage ?? 0] ?? STAGES[0];

    this.el.innerHTML = `
      <header class="home-top">
        <div class="home-top-l">
          <div class="res-pill">${ICONS.gold}<b>${this.save.gold}</b></div>
          <div class="res-pill">${ICONS.crest}<b>${this.save.crests}</b></div>
        </div>
        <div class="home-top-r">
          <button class="sq-btn" id="h-save" aria-label="存档码">${ICONS.save}</button>
          <button class="sq-btn" id="h-mute" aria-label="音效">${this.save.muted ? ICONS.soundOff : ICONS.soundOn}</button>
        </div>
      </header>

      <div class="home-title">
        <h1 class="game-stroke">英灵突围 3D</h1>
        <span>HERO RUSH 3D</span>
      </div>

      <div class="home-mid-arrows">
        <button class="hero-arrow" id="h-prev" aria-label="上一名英雄">‹</button>
        <button class="hero-arrow" id="h-next" aria-label="下一名英雄">›</button>
      </div>

      <footer class="home-bottom">
        <div class="hero-badge-pill">
          <b>${h.name}</b>
          <span>Lv.${hLv} · ${h.role}</span>
        </div>

        <button class="stage-pill" id="h-stage-btn">
          <span class="sp-l">
            <span class="sp-tag">第${st.code}章</span>
            <span class="sp-nm">${st.name}</span>
          </span>
          <span class="sp-sub">${st.sub} ▾</span>
        </button>

        <div class="cta-row">
          <button class="btn-gold" id="h-play">开始冒险</button>
          <button class="btn-blue" id="h-endless">无尽</button>
        </div>

        <nav class="home-nav">
          <button class="hnav-btn ${this.activeTab === "home" ? "active" : ""}" data-tab="home">${ICONS.sword}<span>冒险</span></button>
          <button class="hnav-btn ${this.activeTab === "heroes" ? "active" : ""}" data-tab="heroes">${ICONS.hero}<span>英雄</span></button>
          <button class="hnav-btn ${this.activeTab === "talents" ? "active" : ""}" data-tab="talents">${ICONS.talent}<span>天赋</span></button>
          <button class="hnav-btn ${this.activeTab === "stages" ? "active" : ""}" data-tab="stages">${ICONS.map}<span>章节</span></button>
        </nav>
      </footer>
    `;

    this.el.querySelector("#h-mute").addEventListener("click", () => {
      this.save.muted = !this.save.muted;
      this.engine.sfx.setMuted(this.save.muted);
      writeSave(this.save);
      this.render();
    });
    this.el.querySelector("#h-save").addEventListener("click", () => this.openTab("save"));
    this.el.querySelector("#h-prev").addEventListener("click", () => this.cycleHero(-1));
    this.el.querySelector("#h-next").addEventListener("click", () => this.cycleHero(1));
    this.el.querySelector("#h-stage-btn").addEventListener("click", () => this.openTab("stages"));
    this.el.querySelector("#h-play").addEventListener("click", () => this.cb.onStart?.(st.id, false));
    this.el.querySelector("#h-endless").addEventListener("click", () => this.cb.onStart?.(st.id, true));
    this.el.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.tab;
        if (t === "home") this.closeSheet();
        else this.openTab(t);
      });
    });
  }

  cycleHero(dir) {
    this.engine.sfx.unlock();
    this.engine.sfx.play("uiClick");
    const unlocked = HEROES.filter((h) => this.save.unlockedHeroes.includes(h.id));
    const curIdx = Math.max(0, unlocked.findIndex((h) => h.id === this.save.selectedHero));
    const next = unlocked[(curIdx + dir + unlocked.length) % unlocked.length] ?? HEROES[0];
    this.save.selectedHero = next.id;
    writeSave(this.save);
    this.engine.setHomeHero(next.id);
    this.render();
  }

  openTab(tab) {
    this.closeSheet();
    this.activeTab = tab;
    this.engine.sfx.unlock();
    this.engine.sfx.play("uiClick");
    if (tab === "heroes") {
      this.previewHeroId = this.save.selectedHero || "knight";
      this.engine.setHomeHero(this.previewHeroId);
      this.el?.classList.add("sheet-open");
      this.modalEl = document.createElement("div");
      this.modalEl.className = "sheet-wrap";
      this.root.appendChild(this.modalEl);
      this.renderHeroSheet();
    } else {
      this.modalEl = document.createElement("div");
      this.modalEl.className = "modal-scrim";
      this.modalEl.addEventListener("pointerdown", (e) => { if (e.target === this.modalEl) this.closeSheet(); });
      this.root.appendChild(this.modalEl);
      if (tab === "talents") this.renderTalentsModal();
      else if (tab === "stages") this.renderStagesModal();
      else if (tab === "save") this.renderSaveModal();
    }
  }

  closeSheet() {
    if (this.modalEl) { this.modalEl.remove(); this.modalEl = null; }
    if (this.activeTab === "heroes") {
      this.el?.classList.remove("sheet-open");
      this.engine.setHomeHero(this.save.selectedHero || "knight");
    }
    this.activeTab = "home";
  }

  renderHeroSheet() {
    const h = HERO_MAP[this.previewHeroId] ?? HEROES[0];
    const unlocked = this.save.unlockedHeroes.includes(h.id);
    const lv = this.save.heroLevels[h.id] ?? 1;
    const isSelected = this.save.selectedHero === h.id;
    const cost = unlocked ? getHeroUpgradeCost(lv) : h.unlockCost;
    const hp = Math.round(h.hp * (1 + (lv - 1) * 0.12));
    const dmg = Math.round(h.dmg * (1 + (lv - 1) * 0.12));

    this.modalEl.innerHTML = `
      <div class="roster-sheet">
        <div class="rs-hd">
          <div>
            <b>${h.name}</b>
            <small>${h.title} · ${h.role}</small>
          </div>
          <button class="sq-btn" id="rs-x">✕</button>
        </div>

        <div class="rs-strip">
          ${HEROES.map((item) => {
            const ok = this.save.unlockedHeroes.includes(item.id);
            return `
              <button class="rs-chip ${item.id === h.id ? "sel" : ""} ${ok ? "" : "locked"}" data-hid="${item.id}">
                <img src="${this.bank.getPortraitUrl(item.id)}" alt="${item.name}" />
                <span>${item.name.slice(0, 2)}</span>
                <i>${ok ? `Lv.${this.save.heroLevels[item.id] ?? 1}` : "未解锁"}</i>
              </button>
            `;
          }).join("")}
        </div>

        <div class="rs-stats">
          <div class="rs-stat"><b>${hp}</b>生命</div>
          <div class="rs-stat"><b>${dmg}</b>攻击</div>
          <div class="rs-stat"><b>${Math.round(h.crit * 100)}%</b>暴击</div>
        </div>

        <div class="rs-ult"><b>大招 · ${h.ultName}：</b>${h.ultDesc}</div>

        <div class="cta-row" style="grid-template-columns: ${unlocked ? "1fr 1fr" : "1fr"};">
          ${unlocked ? `<button class="btn-blue" id="rs-pick" ${isSelected ? "disabled" : ""} style="height:46px;font-size:15px;">${isSelected ? "当前出战" : "设为出战"}</button>` : ""}
          <button class="btn-gold" id="rs-act" style="height:46px;font-size:15px;" ${unlocked && lv >= 10 ? "disabled" : ""}>
            ${!unlocked ? `解锁 (${cost} 金币)` : lv >= 10 ? "已满级" : `升级 Lv.${lv + 1} (${cost})`}
          </button>
        </div>
      </div>
    `;

    this.modalEl.querySelector("#rs-x").addEventListener("click", () => this.closeSheet());
    this.modalEl.querySelectorAll("[data-hid]").forEach((b) => {
      b.addEventListener("click", () => {
        this.previewHeroId = b.dataset.hid;
        this.engine.setHomeHero(this.previewHeroId);
        this.engine.sfx.play("uiClick");
        this.renderHeroSheet();
      });
    });
    this.modalEl.querySelector("#rs-pick")?.addEventListener("click", () => {
      this.save.selectedHero = h.id;
      writeSave(this.save);
      this.engine.sfx.play("uiClick");
      this.cb.onToast?.(`已切换出战：${h.name}`);
      this.renderHeroSheet();
      this.render();
    });
    this.modalEl.querySelector("#rs-act").addEventListener("click", () => {
      const res = unlockOrUpgradeHero(this.save, h.id);
      if (res.ok) {
        if (res.action === "unlock") this.save.selectedHero = h.id;
        writeSave(this.save);
        this.engine.sfx.play("levelUp");
        this.cb.onToast?.(res.action === "unlock" ? `解锁成功：${h.name}!` : `${h.name} 升至 Lv.${this.save.heroLevels[h.id]}!`);
        this.renderHeroSheet();
        this.render();
      } else {
        this.cb.onToast?.("金币不足，先去战斗获取金币！");
      }
    });
  }

  renderTalentsModal() {
    this.modalEl.innerHTML = `
      <div class="royal-card">
        <div class="rc-head">
          <div><div class="rc-title">永久天赋</div><div class="rc-sub">金币 ${this.save.gold} · 全局生效</div></div>
          <button class="sq-btn" id="m-x">✕</button>
        </div>
        <div class="rc-body">
          <div class="tal-grid">
            ${TALENTS.map((t) => {
              const lv = this.save.talents[t.id] ?? 0;
              const cost = getTalentCost(t, lv);
              const maxed = lv >= t.max;
              return `
                <div class="tal-card">
                  <div class="tal-top">
                    <div class="tal-ico">${t.icon}</div>
                    <div><b>${t.name}</b><small>Lv.${lv}/${t.max} · ${t.desc}</small></div>
                  </div>
                  <button class="btn-gold full" data-tid="${t.id}" ${maxed ? "disabled" : ""}>${maxed ? "已满级" : `升级 ${cost}`}</button>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
    this.modalEl.querySelector("#m-x").addEventListener("click", () => this.closeSheet());
    this.modalEl.querySelectorAll("[data-tid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (upgradeTalent(this.save, btn.dataset.tid)) {
          this.engine.sfx.play("levelUp");
          this.renderTalentsModal();
          this.render();
        } else {
          this.cb.onToast?.("金币不足！");
        }
      });
    });
  }

  renderStagesModal() {
    this.modalEl.innerHTML = `
      <div class="royal-card">
        <div class="rc-head gold">
          <div><div class="rc-title">章节地图</div><div class="rc-sub">5 大明亮 3D 战场 · 点击出击</div></div>
          <button class="sq-btn" id="m-x">✕</button>
        </div>
        <div class="rc-body">
          <button class="btn-blue full" id="st-all" style="height:36px;font-size:13px;">${this.save.unlockAll ? "全章体验：已开启" : "开启全章自由体验"}</button>
          ${STAGES.map((st) => {
            const boss = BOSSES[st.boss];
            const ok = this.isStageUnlocked(st.id);
            const rec = this.save.records[`${st.id}_s`];
            return `
              <div class="st-card">
                <img src="${this.bank.getPortraitUrl(boss.model)}" alt="${boss.name}" />
                <div class="st-info">
                  <b>${st.code} ${st.name}</b>
                  <small>${st.sub} · 首领 ${boss.name}${rec?.clears ? " · 已通关" : ""}</small>
                </div>
                <button class="btn-gold" data-sid="${st.id}" style="height:36px;padding:0 12px;font-size:13px;" ${ok ? "" : "disabled"}>${ok ? "出击" : "未解锁"}</button>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
    this.modalEl.querySelector("#m-x").addEventListener("click", () => this.closeSheet());
    this.modalEl.querySelector("#st-all").addEventListener("click", () => {
      this.save.unlockAll = !this.save.unlockAll;
      writeSave(this.save);
      this.renderStagesModal();
    });
    this.modalEl.querySelectorAll("[data-sid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.sid);
        this.save.selectedStage = id;
        writeSave(this.save);
        this.closeSheet();
        this.cb.onStart?.(id, false);
      });
    });
  }

  renderSaveModal() {
    this.modalEl.innerHTML = `
      <div class="royal-card">
        <div class="rc-head">
          <div><div class="rc-title">本地存档码</div><div class="rc-sub">100% 离线存档 · 可跨设备备份</div></div>
          <button class="sq-btn" id="m-x">✕</button>
        </div>
        <div class="rc-body">
          <textarea class="code-area" id="sv-txt" placeholder="点击下方「导出」生成 HR7: 存档码，或粘贴存档码恢复…"></textarea>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="btn-blue" id="sv-exp" style="height:40px;font-size:14px;">导出备份</button>
            <button class="btn-green" id="sv-imp" style="height:40px;font-size:14px;">导入恢复</button>
          </div>
          <button class="btn-red full" id="sv-rst" style="height:36px;font-size:13px;">重置进度</button>
        </div>
      </div>
    `;
    const txt = this.modalEl.querySelector("#sv-txt");
    this.modalEl.querySelector("#m-x").addEventListener("click", () => this.closeSheet());
    this.modalEl.querySelector("#sv-exp").addEventListener("click", () => {
      txt.value = exportSaveCode(this.save);
      txt.select();
      this.cb.onToast?.("已生成 HR7: 存档码");
    });
    this.modalEl.querySelector("#sv-imp").addEventListener("click", () => {
      try {
        const next = importSaveCode(txt.value);
        this.save = next;
        this.cb.onSaveReplaced?.(next);
        this.closeSheet();
        this.render();
        this.cb.onToast?.("存档恢复成功！");
      } catch {
        this.cb.onToast?.("存档码格式无效");
      }
    });
    this.modalEl.querySelector("#sv-rst").addEventListener("click", () => {
      const fresh = createDefaultSave();
      writeSave(fresh);
      this.save = fresh;
      this.cb.onSaveReplaced?.(fresh);
      this.closeSheet();
      this.render();
      this.cb.onToast?.("进度已重置");
    });
  }
}
