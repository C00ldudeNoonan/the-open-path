import Phaser from "phaser";
import { EnemyEncounterSystem } from "../combat/EnemyEncounterSystem";
import { ensureCourierTextures } from "../entities/courierTextures";
import { LevelFeatureSystem } from "../exploration/LevelFeatureSystem";
import type { RelicDefinition } from "../exploration/relicData";
import { palette } from "../palette";
import { PixelText } from "../ui/PixelText";

const WORLD_WIDTH = 960;
const FLOOR_Y = 140;
const GATE_X = 835;

type NoticeKind = "system" | "context" | "warning";
type QuestState =
  | "inspectRoute"
  | "findOpenSpec"
  | "rewriteRoute"
  | "openingGate"
  | "gateOpen";

export class GardenScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private companion!: Phaser.GameObjects.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key;
    interact: Phaser.Input.Keyboard.Key;
    pause: Phaser.Input.Keyboard.Key;
    escape: Phaser.Input.Keyboard.Key;
    restart: Phaser.Input.Keyboard.Key;
    continue: Phaser.Input.Keyboard.Key;
  };
  private colliders: Phaser.GameObjects.Rectangle[] = [];
  private platforms: Phaser.GameObjects.Rectangle[] = [];
  private routeLights: Phaser.GameObjects.Rectangle[] = [];
  private noticePanel!: Phaser.GameObjects.Rectangle;
  private noticeText!: PixelText;
  private noticeUntil = 0;
  private objectiveText!: PixelText;
  private promptPanel!: Phaser.GameObjects.Rectangle;
  private interactionPrompt!: PixelText;
  private pauseOverlay!: Phaser.GameObjects.Rectangle;
  private pauseText!: PixelText;
  private openSpec!: Phaser.GameObjects.Rectangle;
  private gateCollider!: Phaser.GameObjects.Rectangle;
  private questState: QuestState = "inspectRoute";
  private chapterComplete = false;
  private lastGroundedAt = -1000;
  private jumpQueuedAt = -1000;
  private jumpStartedAt = -1000;
  private lastStepFrame = 0;
  private gateRattleUntil = 0;
  private gateBars!: Phaser.GameObjects.Container;
  private isPaused = false;
  private encounters!: EnemyEncounterSystem;
  private features!: LevelFeatureSystem;
  private relicLabel!: PixelText;
  private checkpointX = 48;

  constructor() {
    super("garden");
  }

  create(): void {
    this.colliders = [];
    this.platforms = [];
    this.routeLights = [];
    this.questState = "inspectRoute";
    this.chapterComplete = false;
    this.noticeUntil = 0;
    this.lastGroundedAt = -1000;
    this.jumpQueuedAt = -1000;
    this.jumpStartedAt = -1000;
    this.gateRattleUntil = 0;
    this.isPaused = false;
    this.checkpointX = 48;
    this.createTextures();
    this.drawWorld();
    this.createCollision();
    this.createRouteLights();
    this.createOpenSpec();
    this.createGate();
    this.createPlayer();
    this.createCompanion();
    this.createInput();
    this.createFeatures();
    this.createEncounters();
    this.createHud();

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, 160);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 160);
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09);
    this.cameras.main.setDeadzone(74, 34);
    this.cameras.main.roundPixels = true;

    this.time.delayedCall(350, () => {
      this.showNotice("A PERFECT GARDEN. NOTHING GROWS HERE.", "system", 3600);
    });
  }

  update(time: number): void {
    if (this.isPaused) {
      return;
    }

    this.updateMovement(time);
    this.features.update(time);
    this.encounters.update(time);
    this.updateCompanion(time);
    this.updateRouteLights(time);
    this.updateOpenSpec(time);
    this.updateGateRattle(time);
    this.updateCheckpoints();
    this.updateChapterCompletion();
    this.updateInteractionPrompt();

    if (this.noticeUntil > 0 && performance.now() > this.noticeUntil) {
      this.noticePanel.setVisible(false);
      this.noticeText.setVisible(false);
      this.noticeUntil = 0;
    }
  }

  private createTextures(): void {
    ensureCourierTextures(this);
  }

  private drawWorld(): void {
    const world = this.add.graphics();
    world.fillStyle(palette.sky);
    world.fillRect(0, 0, WORLD_WIDTH, 160);

    for (let band = 0; band < 4; band += 1) {
      world.fillStyle(band % 2 === 0 ? palette.haze : palette.sky, 0.1);
      world.fillRect(0, 10 + band * 18, WORLD_WIDTH, 9);
    }

    // The garden wall: maintained, symmetrical, and almost completely opaque.
    world.fillStyle(palette.stone);
    world.fillRect(0, 30, GATE_X + 14, 68);
    world.fillStyle(palette.stoneLight);
    world.fillRect(0, 30, GATE_X + 14, 4);
    world.fillStyle(palette.stoneDark);
    world.fillRect(0, 94, GATE_X + 14, 6);

    for (let y = 38; y < 94; y += 12) {
      for (let x = y % 24 === 0 ? 0 : 12; x < GATE_X; x += 24) {
        world.lineStyle(1, palette.stoneDark, 0.58);
        world.strokeRect(x, y, 24, 12);
      }
    }

    // A small view beyond the enclosure is visibly less controlled and more alive.
    world.fillStyle(palette.wildSky);
    world.fillRect(GATE_X + 14, 0, WORLD_WIDTH - GATE_X - 14, 140);
    world.fillStyle(palette.haze, 0.7);
    world.fillCircle(908, 26, 13);
    world.fillStyle(palette.wildGrass);
    world.fillTriangle(GATE_X + 14, 111, 900, 71, 960, 115);
    world.fillStyle(palette.hedgeLight);
    world.fillTriangle(GATE_X + 14, 125, 930, 88, 960, 119);

    this.drawWildflowers(world);

    // Topiary and planters repeat in rigid, flowerless patterns.
    for (let x = 72; x < 780; x += 118) {
      world.fillStyle(palette.stoneDark);
      world.fillRect(x - 19, 118, 38, 14);
      world.fillStyle(palette.stoneLight);
      world.fillRect(x - 18, 117, 36, 3);
      world.fillStyle(palette.hedgeDark);
      world.fillRect(x - 15, 89, 30, 29);
      world.fillStyle(palette.hedge);
      world.fillRect(x - 12, 84, 24, 31);
      world.fillStyle(palette.hedgeLight);
      world.fillRect(x - 9, 86, 5, 24);
      world.fillStyle(palette.ink, 0.25);
      world.fillRect(x, 84, 2, 31);
    }

    this.drawFountain(world, 244);
    this.drawInspectionStation(world, 512);

    // Short, evenly spaced blades reinforce monoculture rather than nature.
    for (let x = 3; x < GATE_X - 8; x += 7) {
      world.fillStyle(x % 14 === 3 ? palette.grass : palette.grassDry);
      world.fillRect(x, 133, 1, 5);
      world.fillRect(x + 2, 135, 1, 3);
    }

    world.fillStyle(palette.ink);
    world.fillRect(0, FLOOR_Y, WORLD_WIDTH, 20);
    world.fillStyle(palette.stoneDark);
    world.fillRect(0, FLOOR_Y, GATE_X + 14, 4);
    world.fillStyle(palette.wildGrass);
    world.fillRect(GATE_X + 14, FLOOR_Y, WORLD_WIDTH - GATE_X - 14, 5);

    new PixelText(this, 461, 47, "APPROVED ROUTE", {
      color: palette.ink,
      align: "center",
    }).setAlpha(0.86);

    new PixelText(this, 505, 119, "TERMINAL", {
      color: palette.warning,
      align: "center",
    }).setAlpha(0.88);

    new PixelText(this, 788, 106, "NO EXIT", {
      color: palette.ink,
      align: "center",
    }).setAlpha(0.86);
  }

  private drawWildflowers(graphics: Phaser.GameObjects.Graphics): void {
    const flowers = [
      [863, 126, palette.flowerPink],
      [878, 120, palette.flowerGold],
      [894, 131, palette.flowerBlue],
      [911, 116, palette.flowerPink],
      [926, 128, palette.flowerGold],
      [943, 118, palette.flowerBlue],
      [954, 132, palette.flowerPink],
    ] as const;

    for (const [x, y, color] of flowers) {
      graphics.fillStyle(palette.wildGrass);
      graphics.fillRect(x, y + 2, 1, 7);
      graphics.fillStyle(color);
      graphics.fillRect(x - 1, y, 3, 3);
      graphics.fillStyle(palette.haze);
      graphics.fillRect(x, y + 1, 1, 1);
    }
  }

  private drawFountain(graphics: Phaser.GameObjects.Graphics, x: number): void {
    graphics.fillStyle(palette.stoneDark);
    graphics.fillRect(x - 34, 122, 68, 16);
    graphics.fillStyle(palette.stoneLight);
    graphics.fillRect(x - 30, 118, 60, 7);
    graphics.fillStyle(palette.pipe);
    graphics.fillRect(x - 24, 120, 48, 3);
    graphics.fillStyle(palette.context, 0.38);
    graphics.fillRect(x - 22, 121, 44, 2);
    graphics.fillStyle(palette.stoneDark);
    graphics.fillRect(x - 3, 93, 6, 25);
    graphics.fillRect(x - 12, 91, 24, 4);
    graphics.fillStyle(palette.context, 0.42);
    graphics.fillRect(x - 9, 96, 2, 20);
    graphics.fillRect(x + 7, 96, 2, 20);
  }

  private drawInspectionStation(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
  ): void {
    graphics.fillStyle(palette.pipe);
    graphics.fillRect(x - 104, 67, 182, 8);
    graphics.fillStyle(palette.pipeLight);
    graphics.fillRect(x - 102, 68, 178, 2);
    graphics.fillStyle(palette.stoneDark);
    graphics.fillRect(x - 9, 80, 42, 52);
    graphics.fillStyle(palette.stone);
    graphics.fillRect(x - 6, 83, 36, 45);
    graphics.fillStyle(palette.ink);
    graphics.fillRect(x, 89, 24, 18);
    graphics.fillStyle(palette.warning);
    graphics.fillRect(x + 4, 93, 2, 2);
    graphics.fillRect(x + 9, 93, 2, 2);
    graphics.fillRect(x + 14, 93, 2, 2);
    graphics.fillStyle(palette.pipeLight);
    graphics.fillRect(x + 4, 112, 18, 3);
  }

  private createCollision(): void {
    this.addColliderRect(WORLD_WIDTH / 2, 150, WORLD_WIDTH, 20);
    this.gateCollider = this.addColliderRect(GATE_X, 83, 15, 114);

    this.addPlatform(135, 111, 58);
    this.addPlatform(205, 82, 50);
    this.addPlatform(365, 112, 58);
    this.addPlatform(430, 85, 50);
    this.addPlatform(496, 59, 52);
    this.addPlatform(610, 112, 58);
    this.addPlatform(676, 84, 54);
    this.addPlatform(742, 59, 52);
  }

  private addColliderRect(
    x: number,
    y: number,
    width: number,
    height: number,
  ): Phaser.GameObjects.Rectangle {
    const rectangle = this.add
      .rectangle(x, y, width, height, 0x000000, 0)
      .setVisible(false);
    this.physics.add.existing(rectangle, true);
    this.colliders.push(rectangle);
    return rectangle;
  }

  private addPlatform(x: number, y: number, width: number): void {
    this.add
      .rectangle(x, y + 3, width + 4, 8, palette.deepInk, 0.72)
      .setDepth(5);
    const platform = this.add
      .rectangle(x, y, width, 5, palette.stoneDark)
      .setStrokeStyle(1, palette.stoneLight)
      .setDepth(6);
    this.add
      .rectangle(x - width / 2 + 7, y + 7, 3, 9, palette.pipe)
      .setDepth(5);
    this.add
      .rectangle(x + width / 2 - 7, y + 7, 3, 9, palette.pipe)
      .setDepth(5);
    this.physics.add.existing(platform, true);
    this.platforms.push(platform);
  }

  private createRouteLights(): void {
    for (let index = 0; index < 7; index += 1) {
      const light = this.add.rectangle(
        410 + index * 22,
        71,
        4,
        3,
        palette.warning,
        0.48,
      );
      this.routeLights.push(light);
    }
  }

  private createOpenSpec(): void {
    this.openSpec = this.add
      .rectangle(244, 105, 7, 7, palette.context)
      .setAngle(45)
      .setStrokeStyle(1, palette.contextLight)
      .setDepth(18)
      .setVisible(false);
  }

  private createGate(): void {
    const parts: Phaser.GameObjects.GameObject[] = [];
    const shadow = this.add.rectangle(GATE_X, 82, 18, 112, palette.deepInk, 0.9);
    parts.push(shadow);

    for (let x = -7; x <= 7; x += 7) {
      const bar = this.add.rectangle(GATE_X + x, 82, 3, 110, palette.stoneDark);
      const highlight = this.add.rectangle(
        GATE_X + x - 1,
        82,
        1,
        108,
        palette.stoneLight,
      );
      parts.push(bar, highlight);
    }

    for (let y = 49; y <= 115; y += 33) {
      parts.push(this.add.rectangle(GATE_X, y, 18, 4, palette.stoneDark));
    }

    parts.push(
      this.add.rectangle(GATE_X, 80, 9, 10, palette.warning),
      this.add.rectangle(GATE_X, 81, 5, 6, palette.ink),
    );
    this.gateBars = this.add.container(0, 0, parts);
  }

  private createPlayer(): void {
    this.player = this.physics.add.sprite(48, 124, "courier-idle");
    this.player.setCollideWorldBounds(true);
    this.player.setMaxVelocity(120, 260);
    this.player.setDragX(700);
    this.player.setDepth(20);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(10, 14);
    body.setOffset(2, 2);

    for (const collider of this.colliders) {
      this.physics.add.collider(this.player, collider);
    }
    for (const platform of this.platforms) {
      this.physics.add.collider(
        this.player,
        platform,
        undefined,
        () => {
          const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
          const platformBody = platform.body as Phaser.Physics.Arcade.StaticBody;
          return playerBody.velocity.y >= 0 && playerBody.bottom <= platformBody.top + 8;
        },
      );
    }
  }

  private createCompanion(): void {
    this.companion = this.add.sprite(32, 112, "companion").setDepth(21);
  }

  private createFeatures(): void {
    this.features = new LevelFeatureSystem(
      this,
      this.player,
      3,
      (relic, count, total) => this.collectRelic(relic, count, total),
      (label) => this.hitHazard(label),
    );
    this.features
      .spawnRelic({ id: "portable-seed", x: 135, y: 95 })
      .spawnRelic({ id: "public-schema", x: 496, y: 43 })
      .spawnRelic({ id: "lineage-petal", x: 742, y: 43 })
      .spawnHazard({
        kind: "thorns",
        label: "CURATED THORNS",
        x: 294,
        y: 134,
        width: 36,
        height: 12,
      })
      .spawnHazard({
        kind: "arc",
        label: "INSPECTION BEAM",
        x: 568,
        y: 111,
        width: 12,
        height: 58,
        period: 1650,
        activeRatio: 0.56,
        phase: 360,
      })
      .spawnHazard({
        kind: "thorns",
        label: "LOCK-IN BRIARS",
        x: 782,
        y: 134,
        width: 34,
        height: 12,
      });
  }

  private createEncounters(): void {
    this.encounters = new EnemyEncounterSystem(
      this,
      this.player,
      this.colliders,
      "garden",
    );
    this.encounters
      .spawn({
        key: "garden-null-1",
        enemyId: "null-sprout",
        x: 350,
        minX: 318,
        maxX: 405,
        speed: 18,
      })
      .spawn({
        key: "garden-toll-1",
        enemyId: "toll-hound",
        x: 650,
        minX: 600,
        maxX: 730,
        speed: 27,
      });
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is unavailable.");
    }

    this.cursors = keyboard.createCursorKeys();
    this.keys = {
      left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      jump: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      interact: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      pause: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P),
      escape: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      restart: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R),
      continue: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
    };

    const queueJump = () => {
      this.jumpQueuedAt = this.time.now;
    };
    this.cursors.up.on("down", queueJump);
    this.keys.up.on("down", queueJump);
    this.keys.jump.on("down", queueJump);
    this.cursors.left.on("down", () => this.nudgeMovement(-1));
    this.keys.left.on("down", () => this.nudgeMovement(-1));
    this.cursors.right.on("down", () => this.nudgeMovement(1));
    this.keys.right.on("down", () => this.nudgeMovement(1));
    this.keys.interact.on("down", () => this.handleInteraction());
    this.keys.pause.on("down", () => this.togglePause());
    this.keys.escape.on("down", () => this.togglePause());
    this.keys.restart.on("down", () => this.restartChapter());
    this.keys.continue.on("down", () => this.continueCampaign());
  }

  private createHud(): void {
    this.add
      .rectangle(120, 11, 240, 22, palette.deepInk, 0.96)
      .setScrollFactor(0)
      .setDepth(100);
    new PixelText(this, 6, 3, "THE TOLL GARDEN", {
      color: 0xe9e4c8,
    })
      .setScrollFactor(0)
      .setDepth(101);
    this.relicLabel = new PixelText(this, 234, 3, "RELICS 0/3", {
      color: 0xc2c9ba,
      align: "right",
    })
      .setScrollFactor(0)
      .setDepth(101);
    new PixelText(this, 6, 13, "CONTEXT: UNAVAILABLE", {
      color: palette.context,
    })
      .setScrollFactor(0)
      .setDepth(101);
    this.objectiveText = new PixelText(this, 234, 13, "INSPECT ROUTE >", {
      color: palette.warning,
      align: "right",
    })
      .setScrollFactor(0)
      .setDepth(101);

    this.promptPanel = this.add
      .rectangle(120, 122, 112, 11, palette.deepInk, 0.9)
      .setScrollFactor(0)
      .setDepth(98)
      .setVisible(false);
    this.interactionPrompt = new PixelText(this, 120, 122, "", {
      color: 0xf4edcf,
      align: "center",
      verticalAlign: "middle",
    })
      .setScrollFactor(0)
      .setDepth(99)
      .setVisible(false);

    this.noticePanel = this.add
      .rectangle(120, 142, 228, 27, palette.deepInk, 0.92)
      .setScrollFactor(0)
      .setDepth(100)
      .setVisible(false);
    this.noticeText = new PixelText(this, 120, 142, "", {
      color: 0xe9e4c8,
      align: "center",
      verticalAlign: "middle",
      maxWidth: 214,
      lineSpacing: 3,
    })
      .setScrollFactor(0)
      .setDepth(101)
      .setVisible(false);

    this.pauseOverlay = this.add
      .rectangle(120, 80, 240, 160, palette.deepInk, 0.88)
      .setScrollFactor(0)
      .setDepth(200)
      .setVisible(false);
    this.pauseText = new PixelText(
      this,
      120,
      80,
      "PAUSED\nP RESUME  R RESTART",
      {
        color: 0xf4edcf,
        align: "center",
        verticalAlign: "middle",
        lineSpacing: 4,
      })
      .setScrollFactor(0)
      .setDepth(201)
      .setVisible(false);
  }

  private updateMovement(time: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;
    const moveLeft = this.cursors.left.isDown || this.keys.left.isDown;
    const moveRight = this.cursors.right.isDown || this.keys.right.isDown;
    const jumpHeld =
      this.cursors.up.isDown || this.keys.up.isDown || this.keys.jump.isDown;

    if (onGround) {
      this.lastGroundedAt = time;
    }

    const direction = Number(moveRight) - Number(moveLeft);
    if (direction !== 0) {
      body.setAccelerationX(direction * 760);
      body.setDragX(0);
      this.player.setFlipX(direction < 0);
    } else {
      body.setAccelerationX(0);
      body.setDragX(onGround ? 740 : 110);
    }

    if (time - this.lastGroundedAt < 105 && time - this.jumpQueuedAt < 125) {
      body.setVelocityY(-226);
      this.jumpStartedAt = time;
      this.jumpQueuedAt = -1000;
      this.lastGroundedAt = -1000;
    }

    if (!jumpHeld && body.velocity.y < -92 && time - this.jumpStartedAt > 110) {
      body.setVelocityY(-92);
    }

    if (onGround && Math.abs(body.velocity.x) > 18) {
      const frame = Math.floor(time / 115) % 2;
      if (frame !== this.lastStepFrame) {
        this.player.setTexture(frame === 0 ? "courier-idle" : "courier-step");
        this.lastStepFrame = frame;
      }
    } else {
      this.player.setTexture("courier-idle");
    }
  }

  private nudgeMovement(direction: -1 | 1): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(direction * 96);
    this.player.setFlipX(direction < 0);
  }

  private updateCompanion(time: number): void {
    const targetX = this.player.x + (this.player.flipX ? 16 : -16);
    const targetY = this.player.y - 10 + Math.sin(time / 260) * 2;
    this.companion.x = Phaser.Math.Linear(this.companion.x, targetX, 0.075);
    this.companion.y = Phaser.Math.Linear(this.companion.y, targetY, 0.075);
  }

  private updateCheckpoints(): void {
    if (this.player.x > 430 && this.checkpointX < 430) {
      this.checkpointX = 430;
    }
    if (this.player.x > 700 && this.checkpointX < 700) {
      this.checkpointX = 700;
    }
  }

  private collectRelic(
    relic: RelicDefinition,
    count: number,
    total: number,
  ): void {
    this.relicLabel.setText(`RELICS ${count}/${total}`).setColor(relic.color);
    this.companion.setTint(relic.color);
    this.time.delayedCall(300, () => this.companion.clearTint());
    const complete = count === total ? " SET COMPLETE." : "";
    this.showNotice(`${relic.name}: ${relic.insight}${complete}`, "context", 4300);
  }

  private hitHazard(label: string): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    this.player.setPosition(this.checkpointX, 116);
    body.setAcceleration(0, 0);
    body.setVelocity(0, 0);
    this.lastGroundedAt = -1000;
    this.jumpQueuedAt = -1000;
    this.cameras.main.shake(180, 0.004);
    this.showNotice(`${label}: ROUTE RESET TO LAST SAFE NODE.`, "warning", 3000);
  }

  private updateRouteLights(time: number): void {
    for (let index = 0; index < this.routeLights.length; index += 1) {
      const light = this.routeLights[index];
      const phase = (time / 650 + index / this.routeLights.length) % 1;
      const highAlpha = this.questState === "gateOpen" ? 0.92 : 0.68;
      const lowAlpha = this.questState === "gateOpen" ? 0.32 : 0.16;
      light.setAlpha(phase > 0.58 ? highAlpha : lowAlpha);
    }
  }

  private updateOpenSpec(time: number): void {
    if (!this.openSpec.visible) {
      return;
    }

    this.openSpec.y = 105 + Math.sin(time / 180) * 2;
    this.openSpec.angle = 45 + Math.sin(time / 260) * 7;
  }

  private updateInteractionPrompt(): void {
    let prompt = "";
    const nearRoute =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, 512, 112) < 62;
    const nearFountain = this.player.x > 185 && this.player.x < 305;
    const nearGate = this.player.x > GATE_X - 70;

    if (this.chapterComplete) {
      prompt = "ENTER RETURN TO MAP";
    } else if (nearRoute) {
      prompt =
        this.questState === "rewriteRoute"
          ? "E REWRITE ROUTE"
          : "E INSPECT TERMINAL";
    } else if (nearGate && this.questState !== "gateOpen") {
      prompt = "E CHECK LOCKED GATE";
    } else if (nearFountain) {
      prompt =
        this.questState === "findOpenSpec"
          ? "E TAKE OPEN SPEC"
          : "E INSPECT FOUNTAIN";
    }

    const visible = prompt.length > 0;
    this.promptPanel.setVisible(visible);
    this.interactionPrompt.setText(prompt).setVisible(visible);
  }

  private handleInteraction(): void {
    if (this.isPaused) {
      return;
    }

    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, 512, 112) < 62) {
      this.inspectRoute();
      return;
    }

    if (this.player.x > GATE_X - 70 && this.questState !== "gateOpen") {
      this.gateRattleUntil = this.time.now + 380;
      this.showNotice(
        "CTX: I CAN SEE THE MEADOW. I CANNOT SEE A WAY THROUGH.",
        "context",
        3300,
      );
      return;
    }

    if (this.player.x > 185 && this.player.x < 305) {
      this.inspectFountain();
      return;
    }

    this.showNotice("INSPECTION RECORD: FLOWER COUNT 0.", "system", 2400);
  }

  private inspectRoute(): void {
    if (this.questState === "inspectRoute") {
      this.questState = "findOpenSpec";
      this.openSpec.setVisible(true);
      this.setObjective("FIND OPEN SPEC <");
      this.showNotice(
        "ROUTE REJECTED: DATA FORMAT NOT PORTABLE.",
        "warning",
        3300,
      );
      return;
    }

    if (this.questState === "findOpenSpec") {
      this.showNotice(
        "CTX: A PUBLIC SPECIFICATION IS STILL ON THE WESTERN FOUNTAIN.",
        "context",
        3300,
      );
      return;
    }

    if (this.questState === "rewriteRoute") {
      this.beginRouteRewrite();
      return;
    }

    if (this.questState === "openingGate") {
      this.showNotice("WRITING PORTABLE FORMAT...", "system", 1600);
      return;
    }

    this.showNotice("ROUTE STATUS: OPEN AND PORTABLE.", "context", 2200);
  }

  private inspectFountain(): void {
    if (this.questState === "findOpenSpec") {
      this.questState = "rewriteRoute";
      this.openSpec.setVisible(false);
      this.setObjective("REWRITE ROUTE >");
      this.showNotice(
        "OPEN SPEC ACQUIRED: PORTABLE BY DESIGN.",
        "context",
        3200,
      );
      return;
    }

    if (this.questState === "inspectRoute") {
      this.showNotice(
        "THE WATER IS CLEAN. NOTHING HAS BEEN ALLOWED TO ROOT.",
        "system",
        3000,
      );
      return;
    }

    this.showNotice("THE PUBLIC SPECIFICATION IS IN USE.", "system", 2300);
  }

  private beginRouteRewrite(): void {
    this.questState = "openingGate";
    this.setObjective("WRITING OPEN FORMAT...");
    this.showNotice("SAME DATA. NEW FORMAT. NEW ROUTE.", "context", 2800);

    for (const light of this.routeLights) {
      light.setFillStyle(palette.context, 0.92);
    }

    this.cameras.main.shake(180, 0.0025);
    this.time.delayedCall(850, () => this.openGate());
  }

  private openGate(): void {
    this.questState = "gateOpen";
    this.setObjective("LEAVE THE GARDEN >");

    const body = this.gateCollider.body as Phaser.Physics.Arcade.StaticBody;
    body.enable = false;
    this.gateCollider.setActive(false);

    this.tweens.add({
      targets: this.gateBars,
      y: -108,
      duration: 820,
      ease: "Sine.InOut",
    });
    this.showNotice(
      "OPEN FORMAT ACCEPTED. THE WALL NO LONGER OWNS THE ROUTE.",
      "context",
      3900,
    );
  }

  private updateChapterCompletion(): void {
    if (
      this.chapterComplete ||
      this.questState !== "gateOpen" ||
      this.player.x < GATE_X + 37
    ) {
      return;
    }

    this.chapterComplete = true;
    this.setObjective("ENTER OPEN MAP");
    this.showNotice(
      "THE DATA MOVED. THE WORLD DID NOT HAVE TO.",
      "context",
      6000,
    );
  }

  private updateGateRattle(time: number): void {
    if (time < this.gateRattleUntil) {
      this.gateBars.x = Math.floor(Math.sin(time / 18) * 1.5);
    } else {
      this.gateBars.x = 0;
    }
  }

  private setObjective(objective: string): void {
    this.objectiveText.setText(objective).setAlpha(1);
    this.tweens.add({
      targets: this.objectiveText,
      alpha: 0.42,
      duration: 110,
      yoyo: true,
    });
  }

  private togglePause(): void {
    this.isPaused = !this.isPaused;
    this.pauseOverlay.setVisible(this.isPaused);
    this.pauseText.setVisible(this.isPaused);

    if (this.isPaused) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setAccelerationX(0);
      this.physics.world.pause();
      this.time.paused = true;
      this.tweens.pauseAll();
      this.promptPanel.setVisible(false);
      this.interactionPrompt.setVisible(false);
    } else {
      this.time.paused = false;
      this.tweens.resumeAll();
      this.physics.world.resume();
    }
  }

  private restartChapter(): void {
    if (this.isPaused) {
      this.time.paused = false;
      this.tweens.resumeAll();
      this.physics.world.resume();
      this.isPaused = false;
    }
    this.scene.restart();
  }

  private continueCampaign(): void {
    if (!this.chapterComplete || this.isPaused) {
      return;
    }
    this.scene.start("campaign", { completed: "toll-garden" });
  }

  private showNotice(
    message: string,
    kind: NoticeKind,
    duration: number,
  ): void {
    const color = {
      system: 0xe9e4c8,
      context: 0x8fe0d5,
      warning: palette.warning,
    }[kind];

    this.noticeText.setText(message).setColor(color).setVisible(true);
    this.noticePanel.setVisible(true);
    this.noticeUntil = performance.now() + duration;
  }
}
