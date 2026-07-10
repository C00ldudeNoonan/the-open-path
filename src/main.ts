import Phaser from "phaser";
import "./styles.css";
import { CampaignScene } from "./game/scenes/CampaignScene";
import { BattleScene } from "./game/scenes/BattleScene";
import { FoundryScene } from "./game/scenes/FoundryScene";
import { GardenScene } from "./game/scenes/GardenScene";

const GAME_WIDTH = 240;
const GAME_HEIGHT = 160;

function applyIntegerScale(): void {
  const compact = window.innerWidth <= 560;
  const horizontalChrome = compact ? 18 : 34;
  const verticalChrome = compact ? 92 : 82;
  const availableWidth = Math.max(GAME_WIDTH, window.innerWidth - horizontalChrome);
  const availableHeight = Math.max(
    GAME_HEIGHT,
    window.innerHeight - verticalChrome,
  );
  const scale = Phaser.Math.Clamp(
    Math.floor(
      Math.min(availableWidth / GAME_WIDTH, availableHeight / GAME_HEIGHT),
    ),
    1,
    5,
  );

  document.documentElement.style.setProperty(
    "--game-width",
    `${GAME_WIDTH * scale}px`,
  );
  document.documentElement.style.setProperty(
    "--game-height",
    `${GAME_HEIGHT * scale}px`,
  );
}

applyIntegerScale();
window.addEventListener("resize", applyIntegerScale);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#b8b48a",
  pixelArt: true,
  roundPixels: true,
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 620 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [CampaignScene, GardenScene, FoundryScene, BattleScene],
};

new Phaser.Game(config);
