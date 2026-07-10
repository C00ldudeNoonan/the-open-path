import Phaser from "phaser";
import "./styles.css";
import { GardenScene } from "./game/scenes/GardenScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  width: 240,
  height: 160,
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
  scene: [GardenScene],
};

new Phaser.Game(config);
