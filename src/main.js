// Entrypoint for 《圣堡守望 3D / CITADEL WATCH 3D》V6.0 — Real 3D Rigged Portrait Tower-Merge Defense
import "./styles/main.css";
import { SPELLS } from "./data/roster.js";
import { loadSave } from "./data/progression.js";
import { ModelBank } from "./three/modelBank.js";
import { CitadelEngine } from "./game/citadelEngine.js";
import { CampUiManager } from "./ui/campUi.js";
import { CitadelHudManager } from "./ui/citadelHud.js";

const glCanvas = document.getElementById("gl-canvas");
const ovCanvas = document.getElementById("overlay-2d");
const uiLayer = document.getElementById("ui-layer");
const loadingScreen = document.getElementById("loading-screen");
const loadingFill = document.getElementById("loading-fill");
const loadingSub = document.getElementById("loading-sub");

let save = loadSave();
let engine;
let camp;
let hud;
const bank = new ModelBank();

const enterCamp = (openTab = null) => {
  document.body.classList.remove("in-battle");
  hud.unmount();
  camp.save = engine.save;
  camp.mount();
  engine.setSceneMode(openTab === "heroes" ? "hall" : "camp", openTab === "heroes" ? camp.selectedHeroId : null);
  engine.resize();
  if (openTab) camp.openPanel(openTab);
};

const startBattle = (chapterId, endless = false) => {
  document.body.classList.add("in-battle");
  camp.unmount();
  hud.mount();
  engine.resize();
  engine.startBattle(chapterId, endless);
};

async function boot() {
  try {
    await bank.loadAll((ratio, key) => {
      const pct = Math.min(92, Math.round(ratio * 92));
      if (loadingFill) loadingFill.style.width = `${pct}%`;
      if (loadingSub) loadingSub.textContent = `正在载入 3D 模型 (${pct}%) · ${key}`;
    });

    if (loadingFill) loadingFill.style.width = "95%";
    if (loadingSub) loadingSub.textContent = "正在构建圣堡 WebGL 场景与 3D 头像…";

    engine = new CitadelEngine(glCanvas, ovCanvas, bank, save, {
      onHud: (data) => hud.update(data),
      onToast: (title, sub) => hud.showToast(title, sub),
      onBlessing: (choices, onPick) => hud.showBlessingDraft(choices, onPick),
      onPauseChange: (paused) => hud.showPause(paused),
      onSettle: (summary) => hud.showSettle(summary),
      onReturnCamp: () => enterCamp(null),
    });

    // Render studio-lit 3D bust portraits directly from the loaded CC0 GLB models (zero promo text)
    bank.bakeStudioPortraits(engine.scene3d.renderer);

    hud = new CitadelHudManager(uiLayer, engine, {
      onRestart: () => startBattle(engine.chapter.id, engine.endless),
      onOpenHall: () => enterCamp("heroes"),
    });

    camp = new CampUiManager(uiLayer, save, engine, bank, {
      onStart: (chapterId, endless) => startBattle(chapterId, endless),
      onToast: (title, sub) => hud.showToast(title, sub),
      onSaveReplaced: (newSave) => {
        save = newSave;
        engine.syncSave(newSave);
      },
    });

    window.addEventListener("resize", () => engine.resize());
    window.addEventListener("keydown", (e) => {
      if (engine.phase !== "battle") return;
      if (e.code === "Escape" || e.code === "KeyP") {
        engine.togglePause();
      } else if (e.code === "Space") {
        e.preventDefault();
        engine.quickMerge();
      } else if (e.code === "Digit1" && SPELLS[0]) {
        engine.selectSpell(SPELLS[0].id);
      } else if (e.code === "Digit2" && SPELLS[1]) {
        engine.selectSpell(SPELLS[1].id);
      } else if (e.code === "Digit3" && SPELLS[2]) {
        engine.selectSpell(SPELLS[2].id);
      }
    });

    if (loadingFill) loadingFill.style.width = "100%";
    enterCamp(null);
    engine.start();

    if (loadingScreen) {
      loadingScreen.style.transition = "opacity 0.25s ease";
      loadingScreen.style.opacity = "0";
      setTimeout(() => loadingScreen.remove(), 260);
    }

    // Read-only debug/QA handle
    window.__CITADEL__ = { engine, camp, hud, bank };
  } catch (err) {
    console.error("Boot failed:", err);
    if (loadingSub) loadingSub.textContent = `加载失败：${err?.message || err}`;
  }
}

boot();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
