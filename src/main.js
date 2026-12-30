import "./styles/main.css";
import { GameEngine } from "./game/engine.js";
import { LobbyManager } from "./ui/lobby.js";
import { HudManager } from "./ui/hud.js";

const shell = document.getElementById("phone-shell");
const canvas = document.getElementById("game-canvas");
const uiRoot = document.getElementById("ui-layer");

let lobby;
let hud;

const engine = new GameEngine(canvas, {
  onHudUpdate: (data) => hud?.updateHud(data),
  onBanner: (title, sub) => hud?.showBanner(title, sub),
  onLevelUp: (choices, level, owned) => hud?.openLevelUp(choices, level, owned),
  onQuickPick: (idx) => hud?.quickPick(idx),
  onGameOver: (victory, summary) => hud?.openGameOver(victory, summary),
  onOrientationChange: (mode) => {
    shell.className = mode;
  },
  onStateChange: (state) => {
    hud?.onStateChange(state);
    if (state === "lobby") {
      lobby?.show();
    } else if (state === "playing") {
      lobby?.hide();
    }
  },
});

shell.className = engine.orientation;

const returnToLobby = (tab = "home") => {
  engine.setState("lobby");
  lobby.show(tab);
};

lobby = new LobbyManager(uiRoot, engine);
hud = new HudManager(uiRoot, engine, returnToLobby);

engine.start();
