// Entrypoint for 《幽冥三国》V4.0 Mandatory-Landscape Offline Action Roguelite
import "./styles/main.css";
import { loadSave } from "./data/save.js";
import { GameEngine } from "./game/engine.js";
import { CityManager } from "./ui/city.js";
import { HudManager } from "./ui/hud.js";

const canvas = document.getElementById("game-canvas");
const uiLayer = document.getElementById("ui-layer");
const rotateGuard = document.getElementById("rotate-guard");
const btnLockLand = document.getElementById("btn-lock-land");
const btnBypassRotate = document.getElementById("btn-bypass-rotate");

let save = loadSave();
let bypassRotate = false;

const checkOrientation = () => {
  const isPortrait = window.innerHeight > window.innerWidth && window.innerWidth < 760;
  rotateGuard.classList.toggle("hidden", !isPortrait || bypassRotate);
};
window.addEventListener("resize", checkOrientation);
window.addEventListener("orientationchange", checkOrientation);
checkOrientation();

btnLockLand?.addEventListener("click", async () => {
  try {
    await document.documentElement.requestFullscreen?.();
    await screen.orientation?.lock?.("landscape");
  } catch {
    // Some browsers require user gesture or native shell lock (handled by Android sensorLandscape)
  }
  checkOrientation();
});
btnBypassRotate?.addEventListener("click", () => {
  bypassRotate = true;
  rotateGuard.classList.add("hidden");
  engine.resize();
});

let hud;
let city;
let engine;

const enterCity = () => {
  document.body.classList.remove("in-battle");
  hud.unmount();
  city.save = engine.save;
  city.mount();
  engine.resize();
};

const startBattle = (mapId, modeId) => {
  document.body.classList.add("in-battle");
  city.unmount();
  hud.mount();
  engine.resize();
  engine.startRun(mapId, modeId);
};

engine = new GameEngine(canvas, save, {
  onHud: (data) => hud.update(data),
  onLevelUp: (choices, level) => hud.showLevelUp(choices, level),
  onSettle: (summary) => hud.showSettle(summary),
  onToast: (title, sub) => hud.showToast(title, sub),
  onPauseChange: (isPaused) => hud.showPause(isPaused),
  onCityRefresh: () => enterCity(),
});

hud = new HudManager(uiLayer, engine, {
  onRestart: () => startBattle(engine.map.id, engine.mode.id),
});

city = new CityManager(uiLayer, save, engine, {
  onStartRun: (mapId, modeId) => startBattle(mapId, modeId),
  onToast: (title, sub) => hud.showToast(title, sub),
  onSaveReplaced: (newSave) => {
    save = newSave;
    engine.syncSave(newSave);
  },
});

enterCity();
engine.start();

// Expose read-only reference for troubleshooting & automated checks
window.__YOUMING__ = { engine, city, hud };

// Register offline-first Service Worker (safe on HTTPS / localhost / GitHub Pages)
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
