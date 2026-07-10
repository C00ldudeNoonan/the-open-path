import Phaser from "phaser";
import { palette } from "../palette";
import type { EnemyId } from "./combatData";

export const ENEMY_TEXTURES: Record<EnemyId, string> = {
  "null-sprout": "enemy-null-sprout",
  "toll-hound": "enemy-toll-hound",
  "compute-gremlin": "enemy-compute-gremlin",
  "schema-wisp": "enemy-schema-wisp",
};

export function ensureEnemyTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(ENEMY_TEXTURES["null-sprout"])) {
    createNullSprout(scene);
  }
  if (!scene.textures.exists(ENEMY_TEXTURES["toll-hound"])) {
    createTollHound(scene);
  }
  if (!scene.textures.exists(ENEMY_TEXTURES["compute-gremlin"])) {
    createComputeGremlin(scene);
  }
  if (!scene.textures.exists(ENEMY_TEXTURES["schema-wisp"])) {
    createSchemaWisp(scene);
  }
}

function makeGraphics(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  return scene.add.graphics().setVisible(false);
}

function finish(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
): void {
  graphics.generateTexture(key, 16, 16);
  graphics.destroy();
}

function createNullSprout(scene: Phaser.Scene): void {
  const graphics = makeGraphics(scene);
  graphics.fillStyle(palette.deepInk);
  graphics.fillRect(5, 5, 7, 9);
  graphics.fillRect(3, 13, 11, 2);
  graphics.fillStyle(palette.hedgeLight);
  graphics.fillRect(3, 2, 5, 4);
  graphics.fillRect(9, 1, 4, 5);
  graphics.fillStyle(palette.hedgeDark);
  graphics.fillRect(6, 4, 4, 7);
  graphics.fillStyle(palette.warning);
  graphics.fillRect(6, 8, 1, 2);
  graphics.fillRect(10, 8, 1, 2);
  finish(graphics, ENEMY_TEXTURES["null-sprout"]);
}

function createTollHound(scene: Phaser.Scene): void {
  const graphics = makeGraphics(scene);
  graphics.fillStyle(palette.deepInk);
  graphics.fillRect(2, 7, 12, 7);
  graphics.fillRect(3, 13, 3, 3);
  graphics.fillRect(11, 13, 3, 3);
  graphics.fillRect(11, 3, 4, 7);
  graphics.fillStyle(palette.stoneDark);
  graphics.fillRect(3, 6, 9, 6);
  graphics.fillRect(10, 4, 4, 6);
  graphics.fillStyle(palette.warning);
  graphics.fillRect(4, 8, 7, 2);
  graphics.fillStyle(palette.deepInk);
  graphics.fillRect(12, 6, 1, 1);
  finish(graphics, ENEMY_TEXTURES["toll-hound"]);
}

function createComputeGremlin(scene: Phaser.Scene): void {
  const graphics = makeGraphics(scene);
  graphics.fillStyle(palette.deepInk);
  graphics.fillRect(3, 4, 11, 11);
  graphics.fillRect(1, 2, 5, 5);
  graphics.fillRect(11, 1, 4, 6);
  graphics.fillStyle(palette.pipe);
  graphics.fillRect(4, 5, 8, 8);
  graphics.fillStyle(palette.context);
  graphics.fillRect(5, 7, 2, 2);
  graphics.fillRect(10, 7, 2, 2);
  graphics.fillStyle(palette.warning);
  graphics.fillRect(7, 11, 3, 1);
  finish(graphics, ENEMY_TEXTURES["compute-gremlin"]);
}

function createSchemaWisp(scene: Phaser.Scene): void {
  const graphics = makeGraphics(scene);
  graphics.fillStyle(palette.context, 0.45);
  graphics.fillRect(3, 2, 10, 11);
  graphics.fillRect(1, 5, 14, 5);
  graphics.fillStyle(palette.contextLight);
  graphics.fillRect(5, 3, 7, 8);
  graphics.fillRect(4, 11, 2, 3);
  graphics.fillRect(9, 11, 2, 4);
  graphics.fillRect(13, 10, 2, 3);
  graphics.fillStyle(palette.deepInk);
  graphics.fillRect(6, 6, 1, 2);
  graphics.fillRect(10, 6, 1, 2);
  graphics.fillStyle(palette.flowerPink);
  graphics.fillRect(8, 9, 2, 1);
  finish(graphics, ENEMY_TEXTURES["schema-wisp"]);
}
