import Phaser from "phaser";
import type { BattleResult, EnemyId } from "./combatData";
import { ENEMY_TEXTURES, ensureEnemyTextures } from "./enemyTextures";

export interface EncounterSpawn {
  key: string;
  enemyId: EnemyId;
  x: number;
  y?: number;
  minX: number;
  maxX: number;
  speed?: number;
}

interface RoamingEnemy {
  spec: EncounterSpawn;
  sprite: Phaser.Physics.Arcade.Sprite;
  direction: -1 | 1;
}

export class EnemyEncounterSystem {
  private readonly enemies = new Map<string, RoamingEnemy>();
  private activeEnemyKey: string | null = null;
  private invulnerableUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Phaser.Physics.Arcade.Sprite,
    private readonly colliders: Phaser.GameObjects.Rectangle[],
    private readonly returnScene: string,
  ) {
    ensureEnemyTextures(scene);
    scene.events.off("battle-complete", this.handleBattleComplete, this);
    scene.events.on("battle-complete", this.handleBattleComplete, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  spawn(spec: EncounterSpawn): this {
    const sprite = this.scene.physics.add
      .sprite(spec.x, spec.y ?? 120, ENEMY_TEXTURES[spec.enemyId])
      .setDepth(19)
      .setCollideWorldBounds(true);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(12, 13);
    body.setOffset(2, 3);
    body.setMaxVelocity(80, 260);

    for (const collider of this.colliders) {
      this.scene.physics.add.collider(sprite, collider);
    }

    const roaming: RoamingEnemy = { spec, sprite, direction: -1 };
    this.enemies.set(spec.key, roaming);
    this.scene.physics.add.overlap(this.player, sprite, () => {
      this.beginBattle(spec.key);
    });
    return this;
  }

  update(time: number): void {
    for (const enemy of this.enemies.values()) {
      if (!enemy.sprite.active) {
        continue;
      }
      if (enemy.sprite.x <= enemy.spec.minX) {
        enemy.direction = 1;
      } else if (enemy.sprite.x >= enemy.spec.maxX) {
        enemy.direction = -1;
      }
      const body = enemy.sprite.body as Phaser.Physics.Arcade.Body;
      body.setVelocityX(enemy.direction * (enemy.spec.speed ?? 22));
      enemy.sprite.setFlipX(enemy.direction > 0);
      enemy.sprite.y += Math.sin((time + enemy.sprite.x * 9) / 210) * 0.025;
    }
  }

  private beginBattle(enemyKey: string): void {
    if (
      this.activeEnemyKey ||
      performance.now() < this.invulnerableUntil ||
      !this.scene.scene.isActive(this.returnScene)
    ) {
      return;
    }
    const enemy = this.enemies.get(enemyKey);
    if (!enemy || !enemy.sprite.active) {
      return;
    }

    this.activeEnemyKey = enemyKey;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setAccelerationX(0);
    body.setVelocityX(0);
    this.scene.scene.launch("battle", {
      returnScene: this.returnScene,
      enemyId: enemy.spec.enemyId,
      enemyKey,
    });
    this.scene.scene.pause(this.returnScene);
  }

  private handleBattleComplete(result: BattleResult): void {
    const enemy = this.enemies.get(result.enemyKey);
    if (result.outcome === "win" && enemy) {
      enemy.sprite.destroy();
      this.enemies.delete(result.enemyKey);
    } else if (enemy) {
      const retreatDirection = this.player.x < enemy.sprite.x ? -1 : 1;
      this.player.x += retreatDirection * 22;
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setVelocityX(retreatDirection * 90);
      enemy.direction = retreatDirection === 1 ? -1 : 1;
    }
    this.activeEnemyKey = null;
    this.invulnerableUntil = performance.now() + 1100;
  }

  private destroy(): void {
    this.scene.events.off("battle-complete", this.handleBattleComplete, this);
  }
}
