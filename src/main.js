// Entrypoint for 《铁壁防线 / IRON BULWARK》V5.0 — Offline Portrait Wall-Defense Shooter Roguelite
import "./styles/main.css";
import { loadSave } from "./data/memory.js";
import { BattleEngine } from "./game/battleEngine.js";
import { LobbyManager } from "./ui/lobby.js";
import { BattleHudManager } from "./ui/battleHud.js";

const lobbyBgCanvas = document.getElementById("lobby-bg-canvas");
const gameCanvas = document.getElementById("game-canvas");
const uiLayer = document.getElementById("ui-layer");

let save = loadSave();
let engine;
let lobby;
let hud;

const enterLobby = (openMem = false) => {
  document.body.classList.remove("in-battle");
  hud.unmount();
  lobby.save = engine.save;
  lobby.mount();
  engine.resize();
  if (openMem) lobby.openModal("memory");
};

const startBattle = (sectorId, mode = "standard") => {
  document.body.classList.add("in-battle");
  lobby.unmount();
  hud.mount();
  engine.resize();
  engine.startRun(sectorId, mode);
};

engine = new BattleEngine(gameCanvas, lobbyBgCanvas, save, {
  onHud: (data) => hud.update(data),
  onToast: (title, sub) => hud.showToast(title, sub),
  onTutorial: (info) => hud.showTutorial(info),
  onHeroChoice: (choices, onPick) => hud.showHeroChoice(choices, onPick),
  onRelicChoice: (choices, onPick) => hud.showRelicChoice(choices, onPick),
  onPauseChange: (paused) => hud.showPause(paused),
  onSettle: (summary) => hud.showSettle(summary),
  onReturnLobby: () => enterLobby(false),
});

hud = new BattleHudManager(uiLayer, engine, {
  onRestart: () => startBattle(engine.sector.id, engine.isEndless ? "siege" : "standard"),
  onOpenMemory: () => enterLobby(true),
  onToast: (title, sub) => hud.showToast(title, sub),
});

lobby = new LobbyManager(uiLayer, save, engine, {
  onStartBattle: (sectorId, mode) => startBattle(sectorId, mode),
  onToast: (title, sub) => hud.showToast(title, sub),
  onSaveReplaced: (newSave) => {
    save = newSave;
    engine.syncSave(newSave);
  },
});

window.addEventListener("resize", () => engine.resize());
window.addEventListener("keydown", (e) => {
  if (engine.phase !== "battle") return;
  if (e.code === "Space") {
    e.preventDefault();
    engine.triggerShockwave();
  } else if (e.code === "Escape" || e.code === "KeyP") {
    engine.togglePause();
  } else if (e.code === "Digit1") {
    engine.castHeroSkill(0);
  } else if (e.code === "Digit2") {
    engine.castHeroSkill(1);
  }
});

enterLobby(false);
engine.start();

// Read-only debug/QA handle
window.__BULWARK__ = { engine, lobby, hud };

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
