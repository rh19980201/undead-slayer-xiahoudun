// Entrypoint for 《英灵突围 3D / HERO RUSH 3D》V7.0 — One-Thumb 3D Action-Party Roguelite
import "./styles/main.css";
import { loadSave } from "./data/progression.js";
import { ModelBank } from "./three/modelBank.js";
import { RushEngine } from "./game/rushEngine.js";
import { HomeUiManager } from "./ui/homeUi.js";
import { BattleUiManager } from "./ui/battleUi.js";

const glCanvas = document.getElementById("gl-canvas");
const ovCanvas = document.getElementById("overlay-2d");
const uiLayer = document.getElementById("ui-layer");
const loadingScreen = document.getElementById("loading-screen");
const loadingFill = document.getElementById("loading-fill");
const loadingSub = document.getElementById("loading-sub");
const loadingRetry = document.getElementById("loading-retry");

let save = loadSave();
let engine;
let home;
let hud;
const bank = new ModelBank();

const enterHome = () => {
  hud?.unmount();
  home.save = engine.save;
  home.mount();
  engine.resize();
};

const startBattle = (stageId, endless = false) => {
  home.unmount();
  hud.mount();
  engine.resize();
  engine.startBattle(stageId, endless);
};

async function boot() {
  loadingRetry?.classList.add("hidden");
  if (loadingFill) loadingFill.style.width = "6%";
  if (loadingSub) loadingSub.textContent = "正在连接 3D 模型包…";

  try {
    await bank.loadAll((ratio, msg) => {
      const pct = Math.min(96, Math.max(5, Math.round(ratio * 100)));
      if (loadingFill) loadingFill.style.width = `${pct}%`;
      if (loadingSub && msg) loadingSub.textContent = `${msg} (${pct}%)`;
    });

    if (loadingSub) loadingSub.textContent = "正在烘焙 3D 英雄头像…";

    engine = new RushEngine(glCanvas, ovCanvas, bank, save, {
      onHud: (data) => hud.update(data),
      onBanner: (text) => hud.showBanner(text),
      onFirstMove: () => hud.hideHint(),
      onLevelUp: (lv, choices, onPick) => hud.showLevelUp(lv, choices, onPick),
      onPauseChange: (paused) => hud.showPause(paused),
      onSettle: (summary) => hud.showSettle(summary),
      onReturnHome: () => enterHome(),
    });

    bank.bakeStudioPortraits(engine.scene3d.renderer);

    hud = new BattleUiManager(uiLayer, engine, {
      onRestart: () => startBattle(engine.stage.id, engine.endless),
    });

    home = new HomeUiManager(uiLayer, save, engine, bank, {
      onStart: (stageId, endless) => startBattle(stageId, endless),
      onToast: (msg) => hud.showToast(msg),
      onSaveReplaced: (next) => {
        save = next;
        engine.syncSave(next);
      },
    });

    window.addEventListener("resize", () => engine.resize());

    if (loadingFill) loadingFill.style.width = "100%";
    enterHome();
    engine.start();

    if (loadingScreen) {
      loadingScreen.style.transition = "opacity 0.28s ease";
      loadingScreen.style.opacity = "0";
      setTimeout(() => loadingScreen.remove(), 300);
    }

    window.__RUSH__ = { engine, home, hud, bank };
  } catch (err) {
    console.error("Boot failed:", err);
    if (loadingSub) loadingSub.textContent = `加载失败（${err?.message || "网络异常"}），请点击重试`;
    loadingRetry?.classList.remove("hidden");
  }
}

loadingRetry?.addEventListener("click", () => boot());
boot();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
