import Phaser from "phaser";
import { palette } from "../palette";
import { RELICS, type RelicDefinition, type RelicId } from "./relicData";

export type HazardKind = "thorns" | "steam" | "arc";

export interface RelicSpawn {
  id: RelicId;
  x: number;
  y: number;
}

export interface HazardSpawn {
  kind: HazardKind;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  period?: number;
  activeRatio?: number;
  phase?: number;
}

interface HazardFeature {
  spec: HazardSpawn;
  zone: Phaser.GameObjects.Rectangle;
  visual: Phaser.GameObjects.Graphics;
  active: boolean;
}

const RELIC_TEXTURE = "exploration-relic";

export class LevelFeatureSystem {
  private readonly collected = new Set<RelicId>();
  private readonly hazards: HazardFeature[] = [];
  private hazardCooldownUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Phaser.Physics.Arcade.Sprite,
    private readonly totalRelics: number,
    private readonly onRelic: (
      relic: RelicDefinition,
      count: number,
      total: number,
    ) => void,
    private readonly onHazard: (label: string) => void,
  ) {
    ensureRelicTexture(scene);
  }

  spawnRelic(spec: RelicSpawn): this {
    const definition = RELICS[spec.id];
    const sprite = this.scene.physics.add
      .sprite(spec.x, spec.y, RELIC_TEXTURE)
      .setTint(definition.color)
      .setDepth(17);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setSize(8, 8);

    this.scene.tweens.add({
      targets: sprite,
      y: spec.y - 3,
      angle: 90,
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
    this.scene.physics.add.overlap(this.player, sprite, () => {
      if (!sprite.active || this.collected.has(spec.id)) {
        return;
      }
      this.collected.add(spec.id);
      this.scene.tweens.killTweensOf(sprite);
      this.burst(sprite.x, sprite.y, definition.color);
      sprite.destroy();
      this.onRelic(definition, this.collected.size, this.totalRelics);
    });
    return this;
  }

  spawnHazard(spec: HazardSpawn): this {
    const zone = this.scene.add
      .rectangle(spec.x, spec.y, spec.width, spec.height, 0x000000, 0)
      .setVisible(false);
    this.scene.physics.add.existing(zone, true);
    const visual = this.drawHazard(spec);
    const zoneBody = zone.body as Phaser.Physics.Arcade.StaticBody;
    zoneBody.enable = spec.kind === "thorns";
    visual.setAlpha(spec.kind === "thorns" ? 1 : 0.18);
    const hazard: HazardFeature = {
      spec,
      zone,
      visual,
      active: spec.kind === "thorns",
    };
    this.hazards.push(hazard);
    this.scene.physics.add.overlap(this.player, zone, () => {
      if (!hazard.active || performance.now() < this.hazardCooldownUntil) {
        return;
      }
      this.hazardCooldownUntil = performance.now() + 900;
      this.onHazard(spec.label);
    });
    return this;
  }

  update(time: number): void {
    for (const hazard of this.hazards) {
      if (hazard.spec.kind === "thorns") {
        hazard.active = true;
        continue;
      }
      const period = hazard.spec.period ?? 1500;
      const activeRatio = hazard.spec.activeRatio ?? 0.58;
      const phase = ((time + (hazard.spec.phase ?? 0)) % period) / period;
      const active = phase < activeRatio;
      if (active === hazard.active) {
        continue;
      }
      hazard.active = active;
      const body = hazard.zone.body as Phaser.Physics.Arcade.StaticBody;
      body.enable = active;
      hazard.visual.setAlpha(active ? 1 : 0.18);
    }
  }

  get collectedCount(): number {
    return this.collected.size;
  }

  private drawHazard(spec: HazardSpawn): Phaser.GameObjects.Graphics {
    const graphics = this.scene.add.graphics().setDepth(12);
    if (spec.kind === "thorns") {
      graphics.fillStyle(palette.deepInk);
      graphics.fillRect(spec.x - spec.width / 2, spec.y + spec.height / 2 - 3, spec.width, 3);
      graphics.fillStyle(palette.flowerPink);
      for (let x = spec.x - spec.width / 2; x < spec.x + spec.width / 2; x += 6) {
        graphics.fillTriangle(
          x,
          spec.y + spec.height / 2 - 3,
          x + 3,
          spec.y - spec.height / 2,
          x + 6,
          spec.y + spec.height / 2 - 3,
        );
      }
      return graphics;
    }

    if (spec.kind === "steam") {
      graphics.fillStyle(palette.pipe);
      graphics.fillRect(spec.x - spec.width / 2 - 2, spec.y + spec.height / 2 - 5, spec.width + 4, 5);
      graphics.fillStyle(palette.contextLight, 0.92);
      graphics.fillRect(spec.x - 5, spec.y - spec.height / 2 + 4, 5, 8);
      graphics.fillRect(spec.x + 1, spec.y - 5, 5, 9);
      graphics.fillRect(spec.x - 3, spec.y + 5, 6, 8);
      return graphics;
    }

    graphics.lineStyle(3, palette.warning, 0.9);
    const left = spec.x - spec.width / 2;
    graphics.lineBetween(left, spec.y - spec.height / 2, left + 7, spec.y - 7);
    graphics.lineBetween(left + 7, spec.y - 7, left + 3, spec.y + 1);
    graphics.lineBetween(left + 3, spec.y + 1, left + 13, spec.y + 8);
    graphics.lineBetween(left + 13, spec.y + 8, spec.x + spec.width / 2, spec.y + spec.height / 2);
    graphics.fillStyle(palette.pipe);
    graphics.fillRect(left - 2, spec.y - spec.height / 2 - 3, 5, 6);
    graphics.fillRect(spec.x + spec.width / 2 - 2, spec.y + spec.height / 2 - 3, 5, 6);
    return graphics;
  }

  private burst(x: number, y: number, color: number): void {
    const offsets = [
      [-7, 0],
      [7, 0],
      [0, -7],
      [0, 7],
    ] as const;
    for (const [offsetX, offsetY] of offsets) {
      const spark = this.scene.add.rectangle(x, y, 2, 2, color).setDepth(30);
      this.scene.tweens.add({
        targets: spark,
        x: x + offsetX,
        y: y + offsetY,
        alpha: 0,
        duration: 260,
        onComplete: () => spark.destroy(),
      });
    }
  }
}

function ensureRelicTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(RELIC_TEXTURE)) {
    return;
  }
  const graphics = scene.add.graphics().setVisible(false);
  graphics.fillStyle(0xffffff);
  graphics.fillRect(3, 0, 2, 8);
  graphics.fillRect(0, 3, 8, 2);
  graphics.fillRect(2, 2, 4, 4);
  graphics.fillStyle(0xddebdc);
  graphics.fillRect(3, 3, 2, 2);
  graphics.generateTexture(RELIC_TEXTURE, 8, 8);
  graphics.destroy();
}
