// V4.0 Landscape Main City & 6 Fully Functional Offline Progression Modals
import { HEROES, HERO_MAP } from "../data/heroes.js";
import { MAPS, CHALLENGE_MODES, MODE_MAP, ENEMY_DEFS } from "../data/maps.js";
import { ACTIVE_SKILLS, PASSIVE_SKILLS, EVOLUTIONS, COMBOS, SKILL_SCHOOLS } from "../data/skillsV4.js";
import {
  EQUIP_SLOTS, RARITIES, RARITY_ORDER, EQUIP_SETS,
  getEnhanceCost, getDismantleValue, reforgeItem, mergeNextRarity,
  createEquipmentInstance, EQUIP_TEMPLATES,
} from "../data/equipment.js";
import { TALENTS, ACHIEVEMENTS, SHOP_ITEMS, HERO_SKINS, writeSave, exportSaveJson, importSaveJson, getHeroFinalStats } from "../data/save.js";
import { getHeroSpriteUrl, getHeroPortraitUrl, getBossPortraitInfo, getSkillIconUrl, WEAPON_ICONS, SKILL_ICONS } from "../render/sprites.js";
import { VfxLab } from "./vfxLab.js";

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fmtStatObj(obj) {
  const labels = {
    atk: "攻", hp: "血", def: "防", crit: "暴击", critDmg: "暴伤",
    atkSpeed: "攻速", skillDmg: "技伤", moveSpeed: "移速", lifesteal: "吸血",
    cdr: "冷却", thorns: "反伤",
  };
  return Object.entries(obj ?? {})
    .map(([k, v]) => {
      const lbl = labels[k] ?? k;
      if (["crit", "critDmg", "atkSpeed", "skillDmg", "moveSpeed", "lifesteal", "cdr", "thorns"].includes(k)) {
        return `${lbl}+${Math.round(v * 100)}%`;
      }
      return `${lbl}+${v}`;
    })
    .join(" · ");
}

export class CityManager {
  constructor(root, save, engine, callbacks = {}) {
    this.root = root;
    this.save = save;
    this.engine = engine;
    this.cb = callbacks;
    this.vfxLab = new VfxLab();

    this.el = null;
    this.modalEl = null;
    this.activeModal = null;
    this.selectedGearUid = null;
    this.codexTab = "skills";
    this.vaultTab = "talents";
    this.heroRaf = null;
    this.heroAnimT = 0;
    this.heroFrameCache = new Map();
    this.inspectedMapId = null;
    this.inspectedHeroId = null;

    // Ensure background WebP uses relative ./assets/ path safe for subpath & Android WebView
    const cityBg = document.getElementById("city-bg");
    if (cityBg) {
      cityBg.style.backgroundImage = `linear-gradient(90deg, rgba(10,6,7,0.72) 0%, rgba(10,6,7,0.2) 48%, rgba(10,6,7,0.76) 100%), linear-gradient(180deg, rgba(10,6,7,0.44) 0%, rgba(10,6,7,0.08) 50%, rgba(8,5,6,0.88) 100%), url("./assets/city-bg.webp")`;
    }
  }

  mount() {
    this.unmount();
    if (!this.isMapUnlocked(this.save.selectedMap ?? 0)) {
      this.save.selectedMap = 0;
      writeSave(this.save);
    }
    this.el = document.createElement("div");
    this.el.className = "city-root";
    this.root.appendChild(this.el);
    this.render();
    this.startHeroPreviewLoop();
  }

  unmount() {
    this.closeModal();
    if (this.heroRaf !== null) {
      cancelAnimationFrame(this.heroRaf);
      this.heroRaf = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  isHeroUnlocked(id) {
    return Boolean(this.save.unlockAllHeroes || this.save.heroes[id]?.unlocked);
  }

  isMapUnlocked(id) {
    if (this.save.unlockAllMaps || id === 0) return true;
    return (this.save.records?.[`${id - 1}_normal`]?.clears ?? 0) > 0;
  }

  hasPendingVaultAlert() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.save.lastDailyDate !== today) return true;
    return ACHIEVEMENTS.some((a) => !this.save.claimedAch.includes(a.id) && a.req(this.save));
  }

  render() {
    if (!this.el) return;
    const hero = HERO_MAP[this.save.selectedHero] ?? HEROES[0];
    const subHero = HERO_MAP[this.save.subHero] ?? HEROES.find((h) => h.id !== hero.id) ?? HEROES[1];
    const prog = this.save.heroes[hero.id] ?? { level: 1, bt: 0 };
    const stats = getHeroFinalStats(this.save, hero.id);
    const map = MAPS[this.save.selectedMap ?? 0] ?? MAPS[0];
    const mode = MODE_MAP[this.save.selectedMode ?? "normal"] ?? CHALLENGE_MODES[0];
    const c = this.save.currencies;
    const vaultDot = this.hasPendingVaultAlert() ? `<span class="dot-alert"></span>` : "";

    this.el.innerHTML = `
      <div class="city-top">
        <div class="brand-lockup">
          <div class="vermilion-seal">V4.3</div>
          <div class="brand-title">幽冥三国</div>
          <div class="brand-sub">V4.3 夏侯惇大轮盘 · 双将切阵60帧</div>
        </div>
        <div class="power-badge">
          <span>当前战力</span>
          <strong>${stats.power}</strong>
          <button class="plaque-btn sm" id="city-mute">${this.save.muted ? "静音" : "音效"}</button>
        </div>
      </div>

      <div class="city-stage">
        <section class="hero-pedestal">
          <div class="hero-stage-row">
            <button class="hero-switch-btn" id="hero-prev" aria-label="上一武将">‹</button>
            <div class="hero-preview-box">
              <img class="hero-sprite-img" id="hero-preview-img" src="${getHeroSpriteUrl(hero.id, this.save.heroSkin)}" alt="${hero.name}" />
            </div>
            <button class="hero-switch-btn right" id="hero-next" aria-label="下一武将">›</button>
          </div>
          <div class="hero-name-line">
            <span class="kingdom-chip">${hero.kingdom}</span>
            <span class="hero-name">${hero.name}</span>
            <span style="font-size:11px;color:#e8bc5c;">Lv.${prog.level}</span>
          </div>
          <div class="hero-role">${hero.title} · 副将 ${subHero.name}</div>
          <div class="hero-mini-stats">
            <div><span>攻击</span><b>${stats.atk}</b></div>
            <div><span>气血</span><b>${stats.maxHp}</b></div>
            <div><span>暴击</span><b>${Math.round(stats.crit * 100)}%</b></div>
          </div>
        </section>

        <section class="city-center">
          <div class="map-banner">
            <div class="map-banner-top">${map.chapter} · ${map.name}</div>
            <div class="map-banner-sub">${mode.name} · 首领：${ENEMY_DEFS[map.boss]?.name ?? ""} · ${map.terrainHint}</div>
          </div>
          <button class="cta-war-plaque" id="btn-start-war">出征杀敌</button>
        </section>

        <section class="city-menu-grid">
          <button class="menu-tile" data-modal="map">
            <span class="menu-tile-title">舆图选关</span>
            <span class="menu-tile-sub">六章 · 六种挑战模式</span>
          </button>
          <button class="menu-tile" data-modal="heroes">
            <span class="menu-tile-title">武将培养</span>
            <span class="menu-tile-sub">双将编队 · 升级突破</span>
          </button>
          <button class="menu-tile" data-modal="gear">
            <span class="menu-tile-title">神兵行囊</span>
            <span class="menu-tile-sub">装备 ${this.save.inventory.length} 件 · 套装</span>
          </button>
          <button class="menu-tile" data-modal="codex">
            <span class="menu-tile-title">百技图鉴</span>
            <span class="menu-tile-sub">40技能 · 70特效试放</span>
          </button>
          <button class="menu-tile" data-modal="vault">
            ${vaultDot}
            <span class="menu-tile-title">天赋宝库</span>
            <span class="menu-tile-sub">天赋 · 商店 · 签到成就</span>
          </button>
          <button class="menu-tile" data-modal="settings">
            <span class="menu-tile-title">存档设置</span>
            <span class="menu-tile-sub">轮盘手势 · 离线备份</span>
          </button>
        </section>
      </div>

      <footer class="currency-bar">
        <div class="cur-item"><span class="cur-gem" style="background:#f5c542"></span>金币 <strong>${c.gold}</strong></div>
        <div class="cur-item"><span class="cur-gem" style="background:#4be3b4"></span>魂石 <strong>${c.soulStone}</strong></div>
        <div class="cur-item"><span class="cur-gem" style="background:#7eb9e8"></span>精铁 <strong>${c.iron}</strong></div>
        <div class="cur-item"><span class="cur-gem" style="background:#f26b3a"></span>将魂 <strong>${c.heroSoul}</strong></div>
        <div class="cur-item"><span class="cur-gem" style="background:#d966ff"></span>宝玉 <strong>${c.jade}</strong></div>
      </footer>
    `;

    this.el.querySelector("#city-mute").addEventListener("click", () => {
      this.save.muted = !this.save.muted;
      this.engine.sfx.muted = this.save.muted;
      writeSave(this.save);
      this.render();
    });

    const cycleHero = (dir) => {
      const idx = HEROES.findIndex((h) => h.id === hero.id);
      for (let step = 1; step <= HEROES.length; step++) {
        const next = HEROES[(idx + dir * step + HEROES.length) % HEROES.length];
        if (this.isHeroUnlocked(next.id)) {
          if (this.save.subHero === next.id) this.save.subHero = hero.id;
          this.save.selectedHero = next.id;
          this.engine.setPreviewHero(next.id);
          writeSave(this.save);
          this.render();
          return;
        }
      }
      this.openModal("heroes");
    };
    this.el.querySelector("#hero-prev").addEventListener("click", () => cycleHero(-1));
    this.el.querySelector("#hero-next").addEventListener("click", () => cycleHero(1));
    this.el.querySelector("#btn-start-war").addEventListener("click", () => {
      this.cb.onStartRun?.(this.save.selectedMap ?? 0, this.save.selectedMode ?? "normal");
    });

    this.el.querySelectorAll("[data-modal]").forEach((btn) => {
      btn.addEventListener("click", () => this.openModal(btn.dataset.modal));
    });
  }

  getHeroSpriteFrames(heroId) {
    return [getHeroSpriteUrl(heroId, this.save.heroSkin)];
  }

  startHeroPreviewLoop() {
    if (this.heroRaf !== null) {
      cancelAnimationFrame(this.heroRaf);
      this.heroRaf = null;
    }
  }

  // ---------- Modal Framework ----------
  openModal(name) {
    this.closeModal();
    this.activeModal = name;
    if (name === "map") this.inspectedMapId = this.save.selectedMap ?? 0;
    if (name === "heroes") this.inspectedHeroId = this.save.selectedHero;
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal-backdrop";
    this.modalEl.addEventListener("pointerdown", (e) => {
      if (e.target === this.modalEl) this.closeModal();
    });
    this.root.appendChild(this.modalEl);
    this.renderActiveModal();
  }

  closeModal() {
    this.vfxLab.unmount();
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
    this.activeModal = null;
  }

  buildPanel(title, rightHtml, bodyHtml) {
    this.modalEl.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <div class="modal-title">${title}</div>
          <div class="modal-header-right">
            ${rightHtml || ""}
            <button class="plaque-btn sm" id="modal-close">关闭</button>
          </div>
        </div>
        <div class="modal-body" id="modal-body">${bodyHtml}</div>
      </div>
    `;
    this.modalEl.querySelector("#modal-close").addEventListener("click", () => this.closeModal());
    return this.modalEl.querySelector("#modal-body");
  }

  renderActiveModal() {
    if (!this.modalEl) return;
    if (this.activeModal === "map") this.renderMapModal();
    else if (this.activeModal === "heroes") this.renderHeroesModal();
    else if (this.activeModal === "gear") this.renderGearModal();
    else if (this.activeModal === "codex") this.renderCodexModal();
    else if (this.activeModal === "vault") this.renderVaultModal();
    else if (this.activeModal === "settings") this.renderSettingsModal();
  }

  toast(title, sub = "") {
    this.cb.onToast?.(title, sub);
  }

  // ---------- 1. World Map Modal (6 Chapters x 6 Modes) ----------
  renderMapModal() {
    const inspectMapId = this.inspectedMapId ?? this.save.selectedMap ?? 0;
    const selMap = MAPS[inspectMapId] ?? MAPS[0];
    const selMode = MODE_MAP[this.save.selectedMode ?? "normal"] ?? CHALLENGE_MODES[0];
    const bossDef = ENEMY_DEFS[selMap.boss];
    const pInfo = getBossPortraitInfo(selMap.boss);
    const rec = this.save.records?.[`${selMap.id}_${selMode.id}`] ?? { bestSec: 0, bestKills: 0, clears: 0 };
    const unlocked = this.isMapUnlocked(selMap.id);

    const pinsHtml = MAPS.map((m, idx) => {
      const u = this.isMapUnlocked(m.id);
      return `
        <button class="map-pin ${m.id === selMap.id ? "active" : ""} ${u ? "" : "locked"}" data-map="${m.id}" style="left:${m.pin.x}%;top:${m.pin.y}%">
          <div class="map-pin-diamond"><span>${idx + 1}</span></div>
          <div class="map-pin-label">${m.name}</div>
        </button>
      `;
    }).join("");

    const modesHtml = CHALLENGE_MODES.map((mo) => `
      <button class="tab-blade ${mo.id === selMode.id ? "active" : ""}" data-mode="${mo.id}" style="justify-content:center">${mo.name}</button>
    `).join("");

    const body = this.buildPanel(
      "舆图选关",
      `<button class="tab-blade sm ${this.save.unlockAllMaps ? "active" : ""}" id="toggle-all-maps">${this.save.unlockAllMaps ? "已开全关体验" : "开启全关体验"}</button>`,
      `
      <div class="split-2col">
        <div class="world-map-board" style="background-image:url('./assets/map-bg-wide.webp')">
          ${pinsHtml}
        </div>
        <div class="scroll-pane" style="display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
          <div>
            ${selMap.stageThumb ? `<img class="stage-thumb-card ${selMap.stageTint || ""}" src="${selMap.stageThumb}" alt="${selMap.name}" />` : ""}
            <div class="boss-preview-row">
              <img class="boss-portrait ${pInfo.cls}" src="${pInfo.src}" alt="${bossDef?.name ?? ""}" />
              <div>
                <div style="font-family:var(--font-brush);font-size:22px;color:var(--gold-hi)">${selMap.chapter} · ${selMap.name}</div>
                <div class="info-kv">首领：<strong>${bossDef?.name ?? ""}</strong>（${bossDef?.title ?? ""}）</div>
                <div class="info-kv">推荐战力：<strong>${selMap.power}</strong></div>
              </div>
            </div>
            <div class="info-kv" style="padding:5px 8px;background:rgba(0,0,0,0.4);border-left:2px solid var(--gold-dim);margin-bottom:6px;">
              机制：${selMap.terrainHint}
            </div>
            <div style="font-size:11px;color:var(--gold);margin-bottom:3px;">选择挑战模式</div>
            <div class="mode-grid">${modesHtml}</div>
            <div class="info-kv">${selMode.desc}</div>
            <div class="info-kv" style="margin-top:6px;">
              历史最高：<strong>${fmtTime(rec.bestSec)}</strong> · 击杀 <strong>${rec.bestKills}</strong> · 通关 <strong>${rec.clears}</strong> 次
            </div>
          </div>
          <button class="plaque-btn primary" id="map-go" ${unlocked ? "" : "disabled"} style="width:100%;padding:10px;font-size:16px;">
            ${unlocked ? `出征 · ${selMap.name}（${selMode.name}）` : "通关上一章普通模式解锁"}
          </button>
        </div>
      </div>
      `
    );

    this.modalEl.querySelector("#toggle-all-maps").addEventListener("click", () => {
      this.save.unlockAllMaps = !this.save.unlockAllMaps;
      if (this.save.unlockAllMaps && this.isMapUnlocked(selMap.id)) {
        this.save.selectedMap = selMap.id;
      } else if (!this.save.unlockAllMaps && !this.isMapUnlocked(this.save.selectedMap ?? 0)) {
        this.save.selectedMap = 0;
        this.inspectedMapId = 0;
      }
      writeSave(this.save);
      this.renderMapModal();
      this.render();
    });
    body.querySelectorAll("[data-map]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.map);
        this.inspectedMapId = id;
        if (this.isMapUnlocked(id)) {
          this.save.selectedMap = id;
          writeSave(this.save);
          this.render();
        }
        this.renderMapModal();
      });
    });
    body.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.save.selectedMode = btn.dataset.mode;
        writeSave(this.save);
        this.renderMapModal();
        this.render();
      });
    });
    body.querySelector("#map-go").addEventListener("click", () => {
      if (!this.isMapUnlocked(selMap.id)) return;
      this.save.selectedMap = selMap.id;
      writeSave(this.save);
      this.closeModal();
      this.cb.onStartRun?.(selMap.id, selMode.id);
    });
  }

  // ---------- 2. Hero Upgrade Modal (4 Generals, Lv 1-60, BT 0-6) ----------
  renderHeroesModal() {
    const inspectId = this.inspectedHeroId ?? this.save.selectedHero;
    const sel = HERO_MAP[inspectId] ?? HEROES[0];
    const prog = this.save.heroes[sel.id] ?? { unlocked: false, level: 1, bt: 0 };
    const unlocked = this.isHeroUnlocked(sel.id);
    const stats = getHeroFinalStats(this.save, sel.id);
    const lvCost = 30 + prog.level * 18;
    const btCost = 10 + prog.bt * 8;

    const rosterHtml = HEROES.map((h) => {
      const p = this.save.heroes[h.id] ?? { level: 1, bt: 0 };
      const u = this.isHeroUnlocked(h.id);
      const roleTag = h.id === this.save.selectedHero
        ? `<span class="hero-role-chip main">主将</span>`
        : h.id === this.save.subHero
          ? `<span class="hero-role-chip sub">副将</span>`
          : "";
      return `
        <button class="hero-card ${h.id === sel.id ? "active" : ""}" data-hero="${h.id}">
          <img src="${getHeroPortraitUrl(h.id)}" alt="${h.name}" />
          <div>
            <div style="font-weight:900;color:${u ? "var(--gold-hi)" : "#9c9082"}">${h.name}${roleTag} <span style="font-size:10px;color:#e8bc5c">${u ? `Lv.${p.level}` : "未解锁"}</span></div>
            <div style="font-size:10px;color:var(--muted)">${h.kingdom} · ${u ? `${p.bt}阶突破` : "点击查看"}</div>
          </div>
        </button>
      `;
    }).join("");

    const isMain = this.save.selectedHero === sel.id;
    const isSub = this.save.subHero === sel.id;
    const actionHtml = !unlocked
      ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="plaque-btn primary" id="hero-unlock">解锁武将（${sel.unlockCost.heroSoul} 将魂 / ${sel.unlockCost.jade} 宝玉）</button>
          ${isSub ? `<span style="font-size:11px;color:var(--jade)">当前援护副将</span>` : ""}
        </div>
      `
      : `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="plaque-btn primary sm" id="hero-lvup" ${prog.level >= 60 ? "disabled" : ""}>升级 (${lvCost} 魂石)</button>
          <button class="plaque-btn jade sm" id="hero-bt" ${prog.bt >= 6 ? "disabled" : ""}>突破 (${btCost} 将魂)</button>
          ${isMain ? `<span style="font-size:11px;color:var(--gold-hi)">当前主将</span>` : `<button class="plaque-btn sm" id="hero-deploy">设为主将</button>`}
          ${isSub ? `<span style="font-size:11px;color:var(--jade)">当前副将</span>` : (!isMain ? `<button class="plaque-btn jade sm" id="hero-set-sub">设为副将</button>` : "")}
        </div>
      `;

    const skinStripHtml = sel.id === "xiahoudun" ? `
      <div style="font-size:11px;color:var(--gold);margin-top:8px;">装扮外观（点击换装 · 局内同步）</div>
      <div class="skin-strip">
        ${HERO_SKINS.map((sk) => `
          <button class="skin-chip ${(this.save.heroSkin || "default") === sk.id ? "active" : ""}" data-skin="${sk.id}" title="${sk.desc}">
            <img src="${getHeroSpriteUrl("xiahoudun", sk.id)}" alt="${sk.name}" />
            <span>${sk.name}</span>
          </button>
        `).join("")}
      </div>
    ` : "";

    const body = this.buildPanel(
      "武将培养",
      `<button class="tab-blade sm ${this.save.unlockAllHeroes ? "active" : ""}" id="toggle-all-heroes">${this.save.unlockAllHeroes ? "已开全将体验" : "开启全将体验"}</button>`,
      `
      <div class="split-2col">
        <div class="scroll-pane">
          <div class="hero-roster">${rosterHtml}</div>
          <div class="info-kv" style="margin-top:8px;display:flex;align-items:center;gap:6px;">
            ${sel.weapon.iconUrl ? `<img class="weapon-icon-sm" src="${sel.weapon.iconUrl}" alt="${sel.weapon.name}" />` : ""}
            <span>专武：<strong>${sel.weapon.name}</strong> — ${sel.weapon.bonus}</span>
          </div>
          <div class="info-kv">专属被动：<strong>${sel.passive.name}</strong> — ${sel.passive.desc}</div>
          ${skinStripHtml}
        </div>
        <div class="scroll-pane" style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-family:var(--font-brush);font-size:24px;color:var(--gold-hi)">${sel.name} · ${sel.kingdom}</span>
            <span style="font-size:11px;color:var(--gold)">Lv.${prog.level}/60 · ${prog.bt}/6阶</span>
          </div>
          <div class="stat-grid">
            <div><span>攻击</span><b>${stats.atk}</b></div>
            <div><span>气血</span><b>${stats.maxHp}</b></div>
            <div><span>护甲</span><b>${stats.def}</b></div>
            <div><span>暴击</span><b>${Math.round(stats.crit * 100)}%</b></div>
            <div><span>攻速</span><b>${stats.atkRate.toFixed(2)}</b></div>
            <div><span>冷却</span><b>-${Math.round(stats.cdr * 100)}%</b></div>
          </div>
          ${actionHtml}
          <div class="skill-list-mini">
            <div class="skill-row-mini" style="display:flex;align-items:center;gap:7px;"><img class="skill-icon-sm" src="${SKILL_ICONS.atk}" alt="普攻" /><span><b>普攻·${sel.basicName}</b></span></div>
            ${sel.skills.map((s) => `<div class="skill-row-mini" style="display:flex;align-items:center;gap:7px;"><img class="skill-icon-sm" src="${s.iconUrl ?? getSkillIconUrl(s.id)}" alt="${s.name}" /><span><b>${s.name}</b>（${s.cd}s）— ${s.desc}</span></div>`).join("")}
            <div class="skill-row-mini" style="display:flex;align-items:center;gap:7px;border-color:#ff9d3b"><img class="skill-icon-sm" src="${sel.ultimate.iconUrl ?? getSkillIconUrl(sel.ultimate.id)}" alt="无双" /><span><b style="color:#ffdc6b">无双·${sel.ultimate.name}</b> — ${sel.ultimate.desc}</span></div>
          </div>
        </div>
      </div>
      `
    );

    body.querySelectorAll("[data-skin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.save.heroSkin = btn.dataset.skin;
        writeSave(this.save);
        this.renderHeroesModal();
        this.render();
      });
    });

    this.modalEl.querySelector("#toggle-all-heroes").addEventListener("click", () => {
      this.save.unlockAllHeroes = !this.save.unlockAllHeroes;
      writeSave(this.save);
      this.renderHeroesModal();
      this.render();
    });
    body.querySelectorAll("[data-hero]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.inspectedHeroId = btn.dataset.hero;
        this.renderHeroesModal();
      });
    });

    body.querySelector("#hero-deploy")?.addEventListener("click", () => {
      const prevMain = this.save.selectedHero;
      if (this.save.subHero === sel.id) this.save.subHero = prevMain;
      this.save.selectedHero = sel.id;
      this.engine.setPreviewHero(sel.id);
      writeSave(this.save);
      this.renderHeroesModal();
      this.render();
    });

    body.querySelector("#hero-set-sub")?.addEventListener("click", () => {
      if (sel.id === this.save.selectedHero) return;
      this.save.subHero = sel.id;
      writeSave(this.save);
      this.toast("副将就位!", `${sel.name} 已编入双将切阵副将`);
      this.renderHeroesModal();
      this.render();
    });

    const unlockBtn = body.querySelector("#hero-unlock");
    if (unlockBtn) {
      unlockBtn.addEventListener("click", () => {
        const cost = sel.unlockCost;
        if (this.save.currencies.heroSoul >= cost.heroSoul && this.save.currencies.jade >= cost.jade) {
          this.save.currencies.heroSoul -= cost.heroSoul;
          this.save.currencies.jade -= cost.jade;
          this.save.heroes[sel.id] = { unlocked: true, level: 1, bt: 0 };
          this.save.selectedHero = sel.id;
          this.engine.setPreviewHero(sel.id);
          writeSave(this.save);
          this.toast("名将归心!", `${sel.name} 加入麾下!`);
          this.renderHeroesModal();
          this.render();
        } else {
          this.toast("资源不足", "将魂或宝玉不足，可先开启「全将体验」");
        }
      });
    }
    const lvBtn = body.querySelector("#hero-lvup");
    if (lvBtn) {
      lvBtn.addEventListener("click", () => {
        if (this.save.currencies.soulStone < lvCost) return this.toast("魂石不足", "击杀敌军获取魂石");
        this.save.currencies.soulStone -= lvCost;
        this.save.heroes[sel.id].level = Math.min(60, (this.save.heroes[sel.id].level ?? 1) + 1);
        writeSave(this.save);
        this.renderHeroesModal();
        this.render();
      });
    }
    const btBtn = body.querySelector("#hero-bt");
    if (btBtn) {
      btBtn.addEventListener("click", () => {
        if (this.save.currencies.heroSoul < btCost) return this.toast("将魂不足", "击败魔化首领获取将魂");
        this.save.currencies.heroSoul -= btCost;
        this.save.heroes[sel.id].bt = Math.min(6, (this.save.heroes[sel.id].bt ?? 0) + 1);
        writeSave(this.save);
        this.toast("武将突破!", `${sel.name} 升至 ${this.save.heroes[sel.id].bt} 阶!`);
        this.renderHeroesModal();
        this.render();
      });
    }
  }

  // ---------- 3. Equipment Bag & Crafting Modal ----------
  findGearByUid(uid) {
    for (const it of Object.values(this.save.equipped)) {
      if (it && it.uid === uid) return { item: it, equipped: true };
    }
    const idx = this.save.inventory.findIndex((x) => x.uid === uid);
    if (idx >= 0) return { item: this.save.inventory[idx], equipped: false, idx };
    return null;
  }

  renderGearModal() {
    const heroStats = getHeroFinalStats(this.save, this.save.selectedHero);
    const getGearIcon = (item) => {
      if (!item || item.slot !== "weapon") return "";
      const n = item.name || "";
      if (n.includes("枪")) return WEAPON_ICONS.spear;
      if (n.includes("戟") || n.includes("刀")) return WEAPON_ICONS.blade;
      if (n.includes("扇")) return WEAPON_ICONS.fan;
      if (n.includes("弓")) return WEAPON_ICONS.bow;
      return WEAPON_ICONS.sword;
    };
    const activeSetHtml = heroStats.activeSets.length
      ? heroStats.activeSets.map((s) => `<span class="set-tag" style="color:${s.color}">${s.name}(${s.req}件) ${s.desc}</span>`).join("")
      : `<span class="gear-meta">暂未激活套装效果（穿戴同系列 2/4/6 件激活）</span>`;

    const slotsHtml = EQUIP_SLOTS.map((sl) => {
      const it = this.save.equipped[sl.id];
      if (!it) {
        return `<div class="gear-card" style="opacity:0.5"><div class="gear-name"><span>${sl.name}</span><span>空</span></div></div>`;
      }
      const r = RARITIES[it.rarity];
      const ic = getGearIcon(it);
      return `
        <button class="gear-card ${this.selectedGearUid === it.uid ? "selected" : ""}" data-uid="${it.uid}" style="border-left-color:${r.color};display:flex;align-items:center;gap:6px;">
          ${ic ? `<img class="weapon-icon-sm" src="${ic}" alt="" />` : ""}
          <div style="flex:1;min-width:0;">
            <div class="gear-name"><span style="color:${r.color}">${it.name}${it.enhance ? ` +${it.enhance}` : ""}</span><small>${sl.name}</small></div>
            <div class="gear-meta">${fmtStatObj(it.baseStats)}</div>
          </div>
        </button>
      `;
    }).join("");

    const bagHtml = this.save.inventory.length
      ? this.save.inventory.map((it) => {
          const r = RARITIES[it.rarity];
          const ic = getGearIcon(it);
          return `
            <button class="gear-card ${this.selectedGearUid === it.uid ? "selected" : ""}" data-uid="${it.uid}" style="border-left-color:${r.color};display:flex;align-items:center;gap:6px;">
              ${ic ? `<img class="weapon-icon-sm" src="${ic}" alt="" />` : ""}
              <div style="flex:1;min-width:0;">
                <div class="gear-name"><span style="color:${r.color}">${it.name}${it.enhance ? ` +${it.enhance}` : ""}</span><small>${r.name}</small></div>
                <div class="gear-meta">${fmtStatObj(it.baseStats)}</div>
              </div>
            </button>
          `;
        }).join("")
      : `<div class="gear-meta" style="grid-column:1/-1;padding:8px">行囊为空，征战掉落或商店购买。</div>`;

    const found = this.selectedGearUid ? this.findGearByUid(this.selectedGearUid) : null;
    let detailHtml = `<div class="gear-meta" style="padding:10px">点击左侧装备查看属性、穿戴、强化(+20)、洗练、合成或分解。</div>`;
    if (found) {
      const it = found.item;
      const r = RARITIES[it.rarity];
      const enhCost = getEnhanceCost(it);
      const dis = getDismantleValue(it);
      const sameRarCount = this.save.inventory.filter((x) => x.rarity === it.rarity).length;
      const canMerge = !found.equipped && sameRarCount >= 3 && RARITY_ORDER.indexOf(it.rarity) < RARITY_ORDER.length - 1;
      const ic = getGearIcon(it);
      detailHtml = `
        <div style="border-left:3px solid ${r.color};padding-left:8px;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
            ${ic ? `<img class="weapon-icon-sm" style="width:36px;height:36px;" src="${ic}" alt="" />` : ""}
            <div>
              <div style="font-size:15px;font-weight:900;color:${r.color}">${it.name} ${it.enhance ? `+${it.enhance}` : ""}</div>
              <div class="gear-meta">${r.name} · ${EQUIP_SLOTS.find((s) => s.id === it.slot)?.name ?? ""}${it.setId ? ` · ${EQUIP_SETS[it.setId]?.name}` : ""}</div>
            </div>
          </div>
          <div class="info-kv" style="margin-top:4px;">${fmtStatObj(it.baseStats)}</div>
          <div class="info-kv">附加词缀：<strong>${it.affix?.label}+${it.affix?.pct ? Math.round(it.affix.val * 100) + "%" : it.affix?.val}</strong></div>
          ${it.uniqueEffect === "fire_dragon" ? `<div class="info-kv" style="color:#ff9d3b">★ 专属：释放技能概率召唤赤焰火龙轰炸</div>` : ""}
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${!found.equipped ? `<button class="plaque-btn primary sm" id="g-equip">穿戴</button>` : ""}
          <button class="plaque-btn jade sm" id="g-enh" ${it.enhance >= 20 ? "disabled" : ""}>强化 (${enhCost}金)</button>
          <button class="plaque-btn sm" id="g-reforge">洗练 (5精铁)</button>
          ${!found.equipped ? `<button class="plaque-btn sm" id="g-merge" ${canMerge ? "" : "disabled"}>三合一合成</button>` : ""}
          ${!found.equipped ? `<button class="plaque-btn sm" id="g-dis">分解(+${dis.gold}金/${dis.iron}铁)</button>` : ""}
        </div>
      `;
    }

    const body = this.buildPanel(
      "神兵行囊",
      `<span class="gear-meta">金币 ${this.save.currencies.gold} · 精铁 ${this.save.currencies.iron}</span>`,
      `
      <div class="split-2col">
        <div class="scroll-pane">
          <div style="font-size:11px;color:var(--gold);margin-bottom:4px;">已穿戴（6 部位）</div>
          <div class="equip-slots">${slotsHtml}</div>
          <div class="set-strip">${activeSetHtml}</div>
          <div style="font-size:11px;color:var(--gold);margin-top:8px;">行囊物品（${this.save.inventory.length}）</div>
          <div class="bag-grid">${bagHtml}</div>
        </div>
        <div class="scroll-pane" style="background:rgba(10,7,8,0.65);border:1px solid rgba(232,188,92,0.25);padding:10px;">
          ${detailHtml}
        </div>
      </div>
      `
    );

    body.querySelectorAll("[data-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedGearUid = btn.dataset.uid;
        this.renderGearModal();
      });
    });

    if (found) {
      const it = found.item;
      body.querySelector("#g-equip")?.addEventListener("click", () => {
        const prev = this.save.equipped[it.slot];
        this.save.inventory.splice(found.idx, 1);
        if (prev) this.save.inventory.push(prev);
        this.save.equipped[it.slot] = it;
        writeSave(this.save);
        this.renderGearModal();
        this.render();
      });
      body.querySelector("#g-enh")?.addEventListener("click", () => {
        const cost = getEnhanceCost(it);
        if (this.save.currencies.gold < cost) return this.toast("金币不足");
        this.save.currencies.gold -= cost;
        it.enhance++;
        writeSave(this.save);
        this.toast("强化成功!", `${it.name} +${it.enhance}`);
        this.renderGearModal();
        this.render();
      });
      body.querySelector("#g-reforge")?.addEventListener("click", () => {
        if (this.save.currencies.iron < 5) return this.toast("精铁不足", "精英与分解获得精铁");
        this.save.currencies.iron -= 5;
        reforgeItem(it);
        writeSave(this.save);
        this.toast("洗练完成", `${it.affix.label} 已重铸`);
        this.renderGearModal();
      });
      body.querySelector("#g-merge")?.addEventListener("click", () => {
        const same = this.save.inventory.filter((x) => x.rarity === it.rarity);
        if (same.length < 3) return;
        const removeIds = new Set(same.slice(0, 3).map((x) => x.uid));
        this.save.inventory = this.save.inventory.filter((x) => !removeIds.has(x.uid));
        const forged = mergeNextRarity(it.rarity);
        if (forged) {
          this.save.inventory.push(forged);
          this.selectedGearUid = forged.uid;
          this.toast("合成神兵!", `获得 ${RARITIES[forged.rarity].name} · ${forged.name}`);
        }
        writeSave(this.save);
        this.renderGearModal();
      });
      body.querySelector("#g-dis")?.addEventListener("click", () => {
        const d = getDismantleValue(it);
        this.save.inventory.splice(found.idx, 1);
        this.save.currencies.gold += d.gold;
        this.save.currencies.iron += d.iron;
        this.selectedGearUid = null;
        writeSave(this.save);
        this.renderGearModal();
        this.render();
      });
    }
  }

  // ---------- 4. Skill Codex & 70-VFX Lab Modal ----------
  renderCodexModal() {
    this.vfxLab.unmount();
    const tabs = `
      <button class="tab-blade sm ${this.codexTab === "skills" ? "active" : ""}" data-ct="skills">技能(${ACTIVE_SKILLS.length + PASSIVE_SKILLS.length})</button>
      <button class="tab-blade sm ${this.codexTab === "evos" ? "active" : ""}" data-ct="evos">进化/组合</button>
      <button class="tab-blade sm ${this.codexTab === "vfx" ? "active" : ""}" data-ct="vfx">特效试放(70)</button>
    `;

    let inner = "";
    if (this.codexTab === "skills") {
      inner = `<div class="codex-grid">` +
        ACTIVE_SKILLS.map((s) => `<div class="codex-card" style="border-left:2px solid ${SKILL_SCHOOLS[s.school]?.color ?? "#e8bc5c"};display:flex;gap:7px;align-items:flex-start;"><img class="skill-icon-sm" src="${getSkillIconUrl(s.school, false)}" alt="${s.name}" /><div><strong>[主动] ${s.name}</strong><small>${s.desc(1)}</small></div></div>`).join("") +
        PASSIVE_SKILLS.map((p) => `<div class="codex-card" style="border-left:2px solid ${SKILL_SCHOOLS[p.school]?.color ?? "#888"};display:flex;gap:7px;align-items:flex-start;"><img class="skill-icon-sm" src="${getSkillIconUrl(p.id, true)}" alt="${p.name}" /><div><strong>[被动] ${p.name}</strong><small>${p.desc(1)}</small></div></div>`).join("") +
        `</div>`;
    } else if (this.codexTab === "evos") {
      inner = `
        <div style="font-size:11px;color:var(--gold);margin-bottom:5px;">8 大真实技能进化</div>
        <div class="codex-grid">${EVOLUTIONS.map((e) => `<div class="codex-card" style="border-color:#ffdc6b"><strong>★ ${e.name}</strong><small>${e.desc}</small></div>`).join("")}</div>
        <div style="font-size:11px;color:var(--jade);margin:10px 0 5px;">4 大流派组合羁绊</div>
        <div class="codex-grid">${COMBOS.map((c) => `<div class="codex-card" style="border-color:#3cd9ab"><strong>◆ ${c.name}</strong><small>${c.desc}</small></div>`).join("")}</div>
      `;
    }

    const body = this.buildPanel("百技图鉴", tabs, inner);
    this.modalEl.querySelectorAll("[data-ct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.codexTab = btn.dataset.ct;
        this.renderCodexModal();
      });
    });
    if (this.codexTab === "vfx") {
      body.style.overflow = "hidden";
      this.vfxLab.mount(body, this.save.selectedHero);
    }
  }

  // ---------- 5. Talent Tree / Shop / Daily & Achievements Modal ----------
  renderVaultModal() {
    const today = new Date().toISOString().slice(0, 10);
    const canDaily = this.save.lastDailyDate !== today;
    const tabs = `
      <button class="tab-blade sm ${this.vaultTab === "talents" ? "active" : ""}" data-vt="talents">天赋树</button>
      <button class="tab-blade sm ${this.vaultTab === "shop" ? "active" : ""}" data-vt="shop">军需商店</button>
      <button class="tab-blade sm ${this.vaultTab === "ach" ? "active" : ""}" data-vt="ach">签到/成就</button>
    `;

    let inner = "";
    if (this.vaultTab === "talents") {
      inner = `<div class="tile-grid-3">` + TALENTS.map((t) => {
        const lv = this.save.talents[t.id] ?? 0;
        const cost = t.cost + lv * 60;
        return `
          <div class="node-card">
            <div><strong>${t.name} (${lv}/${t.max})</strong><small style="display:block;margin-top:2px">${t.desc}</small></div>
            <button class="plaque-btn sm primary" data-tal="${t.id}" ${lv >= t.max ? "disabled" : ""}>${lv >= t.max ? "已满级" : `升级 (${cost}金)`}</button>
          </div>
        `;
      }).join("") + `</div>`;
    } else if (this.vaultTab === "shop") {
      inner = `<div class="tile-grid-3">` + SHOP_ITEMS.map((sh) => `
        <div class="node-card">
          <div><strong>${sh.name}</strong><small style="display:block;margin-top:2px">离线军需直购</small></div>
          <button class="plaque-btn sm jade" data-shop="${sh.id}">${sh.cost} ${sh.costType === "gold" ? "金币" : "宝玉"}</button>
        </div>
      `).join("") + `</div>`;
    } else {
      inner = `
        <div class="node-card" style="flex-direction:row;align-items:center;margin-bottom:8px;border-color:#ffdc6b;">
          <div><strong>每日签到军饷</strong><small style="display:block">领取 300 金币 · 60 魂石 · 10 精铁 · 40 宝玉</small></div>
          <button class="plaque-btn sm primary" id="btn-daily" ${canDaily ? "" : "disabled"}>${canDaily ? "立即领取" : "今日已领"}</button>
        </div>
        <div class="tile-grid-3">
          ${ACHIEVEMENTS.map((a) => {
            const done = a.req(this.save);
            const claimed = this.save.claimedAch.includes(a.id);
            return `
              <div class="node-card">
                <div><strong>${a.name}</strong><small style="display:block">${a.desc}</small></div>
                <button class="plaque-btn sm ${done && !claimed ? "primary" : ""}" data-ach="${a.id}" ${done && !claimed ? "" : "disabled"}>
                  ${claimed ? "已领取" : done ? "领取奖励" : "未达成"}
                </button>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    const body = this.buildPanel("天赋宝库", tabs, inner);
    this.modalEl.querySelectorAll("[data-vt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.vaultTab = btn.dataset.vt;
        this.renderVaultModal();
      });
    });
    body.querySelectorAll("[data-tal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = TALENTS.find((x) => x.id === btn.dataset.tal);
        const lv = this.save.talents[t.id] ?? 0;
        const cost = t.cost + lv * 60;
        if (this.save.currencies.gold < cost) return this.toast("金币不足");
        this.save.currencies.gold -= cost;
        this.save.talents[t.id] = lv + 1;
        writeSave(this.save);
        this.renderVaultModal();
        this.render();
      });
    });
    body.querySelectorAll("[data-shop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sh = SHOP_ITEMS.find((x) => x.id === btn.dataset.shop);
        if (this.save.currencies[sh.costType] < sh.cost) return this.toast("货币不足");
        this.save.currencies[sh.costType] -= sh.cost;
        if (sh.grant) {
          for (const [k, v] of Object.entries(sh.grant)) this.save.currencies[k] += v;
          this.toast("购买成功", sh.name);
        } else if (sh.grantGear) {
          const pool = EQUIP_TEMPLATES.filter((t) => t.rarity === sh.grantGear);
          const item = createEquipmentInstance(pool[Math.floor(Math.random() * pool.length)], 0);
          this.save.inventory.push(item);
          this.toast("获得神兵!", item.name);
        }
        writeSave(this.save);
        this.renderVaultModal();
        this.render();
      });
    });
    body.querySelector("#btn-daily")?.addEventListener("click", () => {
      this.save.lastDailyDate = today;
      this.save.currencies.gold += 300;
      this.save.currencies.soulStone += 60;
      this.save.currencies.iron += 10;
      this.save.currencies.jade += 40;
      writeSave(this.save);
      this.toast("签到成功!", "已发放今日军饷");
      this.renderVaultModal();
      this.render();
    });
    body.querySelectorAll("[data-ach]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = ACHIEVEMENTS.find((x) => x.id === btn.dataset.ach);
        if (!a || this.save.claimedAch.includes(a.id) || !a.req(this.save)) return;
        this.save.claimedAch.push(a.id);
        for (const [k, v] of Object.entries(a.reward)) this.save.currencies[k] += v;
        writeSave(this.save);
        this.toast("成就达成!", a.name);
        this.renderVaultModal();
        this.render();
      });
    });
  }

  // ---------- 6. Settings & Offline Backup/Restore Modal ----------
  renderSettingsModal() {
    const isGesture = this.save.controlMode === "gesture";
    const body = this.buildPanel(
      "存档设置",
      "",
      `
      <div class="split-2col">
        <div class="scroll-pane" style="display:flex;flex-direction:column;gap:8px;">
          <div class="node-card" style="flex-direction:row;align-items:center;">
            <div><strong>操作模式</strong><small style="display:block">${isGesture ? "单指点地手势（点地/双击/划屏EX/长按蓄力）" : "原版大轮盘走位（推荐·左侧随触大轮盘+脚下方向环）"}</small></div>
            <button class="plaque-btn sm jade" id="set-ctrl">${isGesture ? "切原版大轮盘" : "切单指手势"}</button>
          </div>
          <div class="node-card" style="flex-direction:row;align-items:center;">
            <div><strong>战场音效</strong><small style="display:block">Web Audio 零依赖合成打击与五声配乐</small></div>
            <button class="plaque-btn sm ${this.save.muted ? "" : "jade"}" id="set-mute">${this.save.muted ? "已静音" : "开启中"}</button>
          </div>
          <div class="node-card" style="flex-direction:row;align-items:center;">
            <div><strong>画质与敌军上限</strong><small style="display:block">${this.save.quality === "eco" ? "流畅模式（48 敌军 · 极致省电60帧）" : "高画质（75 敌军 · 高清粒子）"}</small></div>
            <button class="plaque-btn sm primary" id="set-qual">${this.save.quality === "eco" ? "切高画质" : "切流畅"}</button>
          </div>
          <div class="node-card">
            <div><strong>离线统计</strong><small style="display:block">总出征 ${this.save.stats.totalRuns} 次 · 累计斩敌 ${this.save.stats.totalKills} · 斩杀首领 ${this.save.stats.bossKills}</small></div>
          </div>
          <div class="info-kv">游戏完全离线运行，所有进度实时保存于本地存储，无需登录或联网验证。</div>
        </div>
        <div class="scroll-pane" style="display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:11px;color:var(--gold)">手动导出 / 导入 JSON 存档备份</div>
          <textarea class="save-textarea" id="save-json" placeholder="点击「导出存档」生成备份文本，或粘贴备份后点击「导入恢复」。"></textarea>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="plaque-btn sm jade" id="btn-export">导出离线存档</button>
            <button class="plaque-btn sm primary" id="btn-import">导入恢复存档</button>
            <button class="plaque-btn sm" id="btn-reset">重置存档</button>
          </div>
        </div>
      </div>
      `
    );

    body.querySelector("#set-ctrl").addEventListener("click", () => {
      this.save.controlMode = this.save.controlMode === "gesture" ? "wheel" : "gesture";
      writeSave(this.save);
      this.renderSettingsModal();
    });
    body.querySelector("#set-mute").addEventListener("click", () => {
      this.save.muted = !this.save.muted;
      this.engine.sfx.muted = this.save.muted;
      writeSave(this.save);
      this.renderSettingsModal();
      this.render();
    });
    body.querySelector("#set-qual").addEventListener("click", () => {
      this.save.quality = this.save.quality === "eco" ? "high" : "eco";
      writeSave(this.save);
      this.engine.resize();
      this.renderSettingsModal();
    });
    const ta = body.querySelector("#save-json");
    body.querySelector("#btn-export").addEventListener("click", () => {
      const json = exportSaveJson(this.save);
      ta.value = json;
      ta.select();
      try { navigator.clipboard?.writeText(json); } catch {}
      this.toast("导出成功", "备份 JSON 已生成并尝试复制到剪贴板");
    });
    body.querySelector("#btn-import").addEventListener("click", () => {
      try {
        const loaded = importSaveJson(ta.value);
        this.save = loaded;
        this.cb.onSaveReplaced?.(loaded);
        this.toast("恢复成功!", "已载入离线备份进度");
        this.renderSettingsModal();
        this.render();
      } catch {
        this.toast("导入失败", "请确认 JSON 格式完整无误");
      }
    });
    body.querySelector("#btn-reset").addEventListener("click", () => {
      localStorage.removeItem("youming_sanguo_v4");
      location.reload();
    });
  }
}
