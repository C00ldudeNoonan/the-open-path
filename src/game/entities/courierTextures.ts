import Phaser from "phaser";
import { palette } from "../palette";

export function ensureCourierTextures(scene: Phaser.Scene): void {
  if (
    scene.textures.exists("courier-idle") &&
    scene.textures.exists("courier-step") &&
    scene.textures.exists("companion")
  ) {
    return;
  }

  const graphics = scene.add.graphics().setVisible(false);
  drawCourier(graphics, false);
  graphics.generateTexture("courier-idle", 14, 16);
  graphics.clear();
  drawCourier(graphics, true);
  graphics.generateTexture("courier-step", 14, 16);
  graphics.clear();

  graphics.fillStyle(palette.context);
  graphics.fillRect(2, 2, 6, 6);
  graphics.fillStyle(palette.contextLight);
  graphics.fillRect(3, 3, 2, 2);
  graphics.fillStyle(palette.ink);
  graphics.fillRect(7, 4, 2, 2);
  graphics.fillStyle(palette.pipeLight);
  graphics.fillRect(0, 4, 2, 2);
  graphics.generateTexture("companion", 10, 10);
  graphics.destroy();
}

function drawCourier(
  graphics: Phaser.GameObjects.Graphics,
  stepping: boolean,
): void {
  graphics.fillStyle(palette.courierDark);
  graphics.fillRect(4, 1, 6, 2);
  graphics.fillRect(2, 4, 10, 9);
  graphics.fillRect(4, 2, 6, 13);
  graphics.fillStyle(palette.courier);
  graphics.fillRect(4, 2, 6, 2);
  graphics.fillRect(3, 4, 8, 8);
  graphics.fillRect(5, 12, 4, 2);
  graphics.fillStyle(palette.courierLight);
  graphics.fillRect(4, 4, 3, 3);
  graphics.fillStyle(palette.ink);
  graphics.fillRect(9, 5, 2, 2);
  graphics.fillStyle(palette.courierDark);
  if (stepping) {
    graphics.fillRect(2, 14, 4, 2);
    graphics.fillRect(9, 13, 4, 2);
  } else {
    graphics.fillRect(3, 14, 3, 2);
    graphics.fillRect(8, 14, 3, 2);
  }
}
