import "./styles/main.css";
import { GameEngine } from "./game/engine.js";
import { HudManager } from "./ui/hud.js";
import { VfxLab } from "./ui/vfxLab.js";

const canvas = document.getElementById("game-canvas");
const uiRoot = document.getElementById("ui-layer");

let hud;
let lab;

const engine = new GameEngine(canvas, {
  onHudUpdate: (data) => hud?.updateHud(data),
  onStateChange: (state) => hud?.onStateChange(state),
  onBanner: (title, sub) => hud?.showBanner(title, sub),
  onLevelUp: (choices, level, owned) => hud?.openLevelUp(choices, level, owned),
  onQuickPick: (idx) => hud?.quickPick(idx),
  onGameOver: (victory, summary) => hud?.openGameOver(victory, summary),
});

lab = new VfxLab(uiRoot, () => {
  engine.setState("title");
});

hud = new HudManager(uiRoot, engine, () => {
  engine.setState("lab");
  lab.open();
});

engine.start();
