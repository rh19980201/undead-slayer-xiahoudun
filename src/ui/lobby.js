// 4-tab Mobile Game Lobby: 征战 (Home) / 舆图 (6-Stage World Map) / 武魂 (Camp & Skill Loadout) / 工坊 (VFX Lab).
import { STAGES, ENDLESS_STAGE, ENEMY_DEFS } from "../data/stages.js";
import { SKILL_LIST, SKILL_MAP } from "../data/skills.js";
import {
  CAMP_UPGRADES,
  getUpgradeCost,
  getCombatPower,
  getStageStars,
  getTotalStars,
  saveMeta,
} from "../data/meta.js";
import { getPortraitDataUrl } from "../render/sprites.js";
import { VfxLab } from "./vfxLab.js";
import { FX_IDS } from "../vfx/catalog.js";

const DOCK_ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/></svg>`,
  map: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15M15 6v15"/></svg>`,
  soul: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6z"/></svg>`,
  lab: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/></svg>`,
};

function renderStars(count) {
  let s = "";
  for (let i = 0; i < 3; i++) {
    s += i < count ? "★" : `<span class="off">★</span>`;
  }
  return `<span class="stars">${s}</span>`;
}

export class LobbyManager {
  constructor(root, engine) {
    this.root = root;
    this.engine = engine;
    this.tab = "home"; // home | map | soul | lab
    this.soulSub = "camp"; // camp | skills
    this.activeSkillSlot = 0;
    this.lab = new VfxLab();

    this.el = document.createElement("div");
    this.el.className = "lobby-root";
    this.root.appendChild(this.el);

    this.render();
  }

  show(tab = null) {
    if (tab) this.tab = tab;
    this.el.style.display = "flex";
    this.render();
  }

  hide() {
    this.lab.unmount();
    this.el.style.display = "none";
  }

  setTab(tab) {
    if (this.tab === "lab" && tab !== "lab") this.lab.unmount();
    this.tab = tab;
    this.render();
  }

  render() {
    const m = this.engine.meta;
    const power = getCombatPower(m);
    const totalStars = getTotalStars(m);

    this.el.innerHTML = `
      <div class="lobby-topbar">
        <div class="res-pills">
          <div class="res-pill" title="魂玉">
            <span class="dot" style="background:#38e0b0"></span>${m.jade}
          </div>
          <div class="res-pill" title="铜钱">
            <span class="dot" style="background:#ffd95c"></span>${m.gold}
          </div>
          <div class="res-pill" title="总星数" style="color:#ffe066">
            ★ ${totalStars}
          </div>
          <div class="res-pill" title="战力" style="color:#ff9d6e">
            战 ${power}
          </div>
        </div>
        <div class="top-actions">
          <button class="icon-pill" id="lb-orient">${this.engine.orientation === "portrait" ? "竖屏" : "横屏"}</button>
          <button class="icon-pill" id="lb-mute">${this.engine.sfx.muted ? "静音" : "音效"}</button>
        </div>
      </div>

      <div class="lobby-body" id="lobby-body"></div>

      <nav class="bottom-dock" aria-label="主导航">
        ${["home", "map", "soul", "lab"]
          .map(
            (t) => `
          <button class="dock-btn ${this.tab === t ? "active" : ""}" data-tab="${t}">
            ${DOCK_ICONS[t]}
            <span>${{ home: "征战", map: "舆图", soul: "武魂", lab: "工坊" }[t]}</span>
          </button>`
          )
          .join("")}
      </nav>
    `;

    this.el.querySelector("#lb-orient").addEventListener("click", () => {
      const next = this.engine.orientation === "portrait" ? "landscape" : "portrait";
      this.engine.setOrientation(next);
      this.render();
    });
    this.el.querySelector("#lb-mute").addEventListener("click", () => {
      this.engine.sfx.toggleMute();
      this.render();
    });
    this.el.querySelectorAll(".dock-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.setTab(btn.dataset.tab));
    });

    const body = this.el.querySelector("#lobby-body");
    if (this.tab === "home") this.renderHome(body);
    else if (this.tab === "map") this.renderMap(body);
    else if (this.tab === "soul") this.renderSoul(body);
    else this.renderLab(body);
  }

  renderHome(body) {
    const m = this.engine.meta;
    const st = STAGES[Math.min(m.selectedStage ?? 0, STAGES.length - 1)] ?? STAGES[0];
    this.engine.previewTheme(st.theme);
    const bossDef = ENEMY_DEFS[st.boss];
    const stars = getStageStars(m, st.id, m.difficulty);

    body.innerHTML = `
      <div class="home-view">
        <div class="home-title-block">
          <div class="seal-tag">三国无双 · 像素动作肉鸽</div>
          <h1 class="hero-title">亡灵杀手：<span>夏侯惇</span></h1>
        </div>

        <div class="home-bottom-card">
          <div class="home-stage-row" id="home-stage-pick">
            <img class="boss-thumb" src="${getPortraitDataUrl(st.boss)}" alt="${bossDef.name}" />
            <div class="home-stage-info">
              <div class="home-stage-name">
                <span>${st.num} · ${st.name}</span>
                ${renderStars(stars)}
              </div>
              <div class="home-stage-sub">
                ${m.difficulty === "hell" ? "炼狱难度 · " : "普通难度 · "}Boss：${bossDef.name}（点击选关）
              </div>
            </div>
            <span style="color:#f5cc73;font-size:16px;">›</span>
          </div>

          <div class="home-skills-preview">
            ${m.equippedSkills
              .map((id) => {
                const sk = SKILL_MAP[id];
                return `
                  <div class="skill-chip" data-open-skills="1" style="color:${sk.color}">
                    ${sk.icon}
                    <span style="color:#f5ead6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sk.shortName}</span>
                  </div>`;
              })
              .join("")}
          </div>

          <button class="tk-btn tk-btn-cta home-cta-btn" id="home-fight-btn">出 征 杀 敌</button>
        </div>
      </div>
    `;

    body.querySelector("#home-stage-pick").addEventListener("click", () => this.setTab("map"));
    body.querySelectorAll("[data-open-skills]").forEach((el) => {
      el.addEventListener("click", () => {
        this.soulSub = "skills";
        this.setTab("soul");
      });
    });
    body.querySelector("#home-fight-btn").addEventListener("click", () => {
      this.engine.startStage(st.id, m.difficulty);
    });
  }

  renderMap(body) {
    const m = this.engine.meta;
    const selId = m.selectedStage ?? 0;
    const isEndless = selId === ENDLESS_STAGE.id;
    const selStage = isEndless ? ENDLESS_STAGE : STAGES[selId] ?? STAGES[0];
    this.engine.previewTheme(selStage.theme);
    const bossDef = ENEMY_DEFS[selStage.boss];

    const isUnlocked = (stage) => {
      if (m.unlockAllPreview) return true;
      if (stage.id === ENDLESS_STAGE.id) return m.unlockedStage >= 4;
      return stage.id < m.unlockedStage;
    };

    const panel = document.createElement("div");
    panel.className = "lobby-panel";
    panel.innerHTML = `
      <div class="panel-head">
        <div class="panel-title">九州舆图</div>
        <button class="map-toggle ${m.unlockAllPreview ? "on" : ""}" id="map-unlock-all">
          ${m.unlockAllPreview ? "✓ 全关体验中" : "全关体验"}
        </button>
      </div>
      <div class="lobby-scroll">
        <div class="map-grid" id="map-grid"></div>
      </div>
      <div class="briefing-bar">
        <div class="brief-top">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            <img class="boss-thumb" style="width:38px;height:38px" src="${getPortraitDataUrl(selStage.boss)}" alt="${bossDef.name}" />
            <div style="min-width:0">
              <div style="font-size:13px;font-weight:800;color:#ffe066">${selStage.name} · ${bossDef.name}</div>
              <div style="font-size:10px;color:#bfb095">推荐战力 ${selStage.power} · 首通 +${selStage.firstClearJade * (m.difficulty === "hell" ? 2 : 1)} 魂玉</div>
            </div>
          </div>
          ${
            !isEndless
              ? `<div class="diff-pills">
                  <button class="diff-pill ${m.difficulty === "normal" ? "active" : ""}" data-diff="normal">普通</button>
                  <button class="diff-pill ${m.difficulty === "hell" ? "active" : ""}" data-diff="hell">炼狱</button>
                </div>`
              : `<span style="font-size:10px;color:#ff667a;font-weight:700">无尽试炼</span>`
          }
        </div>
        <button class="tk-btn tk-btn-cta" id="map-launch-btn" style="width:100%">
          ${isEndless ? "踏入无尽炼狱" : `出征 · ${selStage.name}`}
        </button>
      </div>
    `;
    body.appendChild(panel);

    const grid = panel.querySelector("#map-grid");
    const allStages = [...STAGES, ENDLESS_STAGE];
    for (const st of allStages) {
      const unlocked = isUnlocked(st);
      const selected = st.id === selId;
      const bDef = ENEMY_DEFS[st.boss];
      const stars = st.id === ENDLESS_STAGE.id ? 0 : getStageStars(m, st.id, m.difficulty);

      const node = document.createElement("div");
      node.className = `stage-node ${selected ? "selected" : ""} ${unlocked ? "" : "locked"}`;
      node.innerHTML = `
        <div class="stage-num-badge">${st.num}</div>
        <img class="boss-thumb" style="width:40px;height:40px" src="${getPortraitDataUrl(st.boss)}" alt="${bDef.name}" />
        <div class="stage-node-info">
          <div class="stage-node-title">
            <span>${st.name}</span>
            ${st.id === ENDLESS_STAGE.id ? `<span style="font-size:10px;color:#ff667a">∞</span>` : renderStars(stars)}
          </div>
          <div class="stage-node-sub">${st.sub} · ${unlocked ? bDef.name : "通关前关解锁"}</div>
        </div>
      `;
      node.addEventListener("click", () => {
        if (!unlocked) return;
        m.selectedStage = st.id;
        saveMeta(m);
        this.render();
      });
      grid.appendChild(node);
    }

    panel.querySelector("#map-unlock-all").addEventListener("click", () => {
      m.unlockAllPreview = !m.unlockAllPreview;
      saveMeta(m);
      this.render();
    });

    panel.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        m.difficulty = btn.dataset.diff;
        saveMeta(m);
        this.render();
      });
    });

    panel.querySelector("#map-launch-btn").addEventListener("click", () => {
      if (isEndless) this.engine.startEndless();
      else this.engine.startStage(selStage.id, m.difficulty);
    });
  }

  renderSoul(body) {
    const m = this.engine.meta;
    const panel = document.createElement("div");
    panel.className = "lobby-panel";
    panel.innerHTML = `
      <div class="panel-head">
        <div class="panel-title">武魂祭坛</div>
        <div style="font-size:11px;color:#38e0b0;font-weight:700">魂玉 ${m.jade}</div>
      </div>
      <div class="sub-tabs">
        <button class="sub-tab ${this.soulSub === "camp" ? "active" : ""}" data-sub="camp">永久强化</button>
        <button class="sub-tab ${this.soulSub === "skills" ? "active" : ""}" data-sub="skills">绝技装配 (6选3)</button>
      </div>
      <div class="lobby-scroll" id="soul-scroll"></div>
    `;
    body.appendChild(panel);

    panel.querySelectorAll(".sub-tab").forEach((b) => {
      b.addEventListener("click", () => {
        this.soulSub = b.dataset.sub;
        this.render();
      });
    });

    const scroll = panel.querySelector("#soul-scroll");
    if (this.soulSub === "camp") {
      const grid = document.createElement("div");
      grid.className = "camp-grid";
      for (const def of CAMP_UPGRADES) {
        const lv = m.upgrades[def.id] ?? 0;
        const maxed = lv >= def.maxLv;
        const cost = getUpgradeCost(def, lv);
        const card = document.createElement("div");
        card.className = "camp-card";
        card.innerHTML = `
          <div class="camp-card-head">
            <span>${def.name}</span>
            <span style="color:#ffe066">Lv.${lv}/${def.maxLv}</span>
          </div>
          <div class="camp-card-desc">${def.desc}</div>
          <button class="tk-btn tk-btn-sm ${!maxed && m.jade >= cost ? "tk-btn-gold" : ""}" ${maxed || m.jade < cost ? "disabled" : ""}>
            ${maxed ? "已满级" : `强化 ${cost}`}
          </button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.engine.purchaseUpgrade(def.id)) this.render();
        });
        grid.appendChild(card);
      }
      scroll.appendChild(grid);
    } else {
      const slots = document.createElement("div");
      slots.className = "equipped-slots";
      m.equippedSkills.forEach((id, idx) => {
        const sk = SKILL_MAP[id];
        const b = document.createElement("div");
        b.className = `slot-box ${this.activeSkillSlot === idx ? "active" : ""}`;
        b.innerHTML = `
          <div style="color:${sk.color}">${sk.icon}</div>
          <span>槽${idx + 1} · ${sk.shortName}</span>
        `;
        b.addEventListener("click", () => {
          this.activeSkillSlot = idx;
          this.render();
        });
        slots.appendChild(b);
      });
      scroll.appendChild(slots);

      const tip = document.createElement("div");
      tip.style.cssText = "font-size:10px;color:#bfb095;margin-bottom:8px;text-align:center;";
      tip.textContent = `点击下方绝技，装配至「槽位 ${this.activeSkillSlot + 1}」`;
      scroll.appendChild(tip);

      const pool = document.createElement("div");
      pool.className = "skill-pool-list";
      for (const sk of SKILL_LIST) {
        const eqIdx = m.equippedSkills.indexOf(sk.id);
        const row = document.createElement("div");
        row.className = `skill-row ${eqIdx !== -1 ? "equipped" : ""}`;
        row.innerHTML = `
          <div class="skill-row-icon" style="color:${sk.color}">${sk.icon}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:800;display:flex;justify-content:space-between">
              <span>${sk.name} <small style="color:${sk.color}">[${sk.tag}]</small></span>
              <span style="font-size:10px;color:${eqIdx !== -1 ? "#38e0b0" : "#bfb095"}">${eqIdx !== -1 ? `已装·槽${eqIdx + 1}` : `CD ${sk.cd}s`}</span>
            </div>
            <div style="font-size:10px;color:#cfc2ad;line-height:1.4;margin-top:2px">${sk.desc}</div>
          </div>
        `;
        row.addEventListener("click", () => {
          this.engine.equipSkill(this.activeSkillSlot, sk.id);
          this.render();
        });
        pool.appendChild(row);
      }
      scroll.appendChild(pool);
    }
  }

  renderLab(body) {
    const panel = document.createElement("div");
    panel.className = "lobby-panel";
    panel.innerHTML = `
      <div class="panel-head">
        <div class="panel-title">特效工坊</div>
        <div style="font-size:10px;color:#bfb095">${FX_IDS.length} 款 pixelfx</div>
      </div>
    `;
    body.appendChild(panel);
    this.lab.mount(panel);
  }
}
