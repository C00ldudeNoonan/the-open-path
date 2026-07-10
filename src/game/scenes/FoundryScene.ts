import Phaser from "phaser";
import { EnemyEncounterSystem } from "../combat/EnemyEncounterSystem";
import { ensureCourierTextures } from "../entities/courierTextures";
import { LevelFeatureSystem } from "../exploration/LevelFeatureSystem";
import type { RelicDefinition } from "../exploration/relicData";
import { palette } from "../palette";
import { PixelText } from "../ui/PixelText";

const WORLD_WIDTH = 920;
const FLOOR_Y = 140;
const SWIFT_DOCK_X = 214;
const HEAVY_DOCK_X = 548;
const LOAD_GATE_X = 700;

type ComputeCore = "none" | "swift" | "heavy";
type NoticeKind = "system" | "context" | "warning";

export class FoundryScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private companion!: Phaser.GameObjects.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key;
    interact: Phaser.Input.Keyboard.Key;
    ability: Phaser.Input.Keyboard.Key;
    pause: Phaser.Input.Keyboard.Key;
    escape: Phaser.Input.Keyboard.Key;
    restart: Phaser.Input.Keyboard.Key;
    continue: Phaser.Input.Keyboard.Key;
  };
  private colliders: Phaser.GameObjects.Rectangle[] = [];
  private platforms: Phaser.GameObjects.Rectangle[] = [];
  private dataLights: Phaser.GameObjects.Rectangle[] = [];
  private loadGateCollider!: Phaser.GameObjects.Rectangle;
  private fastBridge!: Phaser.GameObjects.Rectangle;
  private loadGate!: Phaser.GameObjects.Container;
  private core: ComputeCore = "none";
  private coreLabel!: PixelText;
  private objectiveLabel!: PixelText;
  private promptPanel!: Phaser.GameObjects.Rectangle;
  private promptLabel!: PixelText;
  private noticePanel!: Phaser.GameObjects.Rectangle;
  private noticeLabel!: PixelText;
  private pauseOverlay!: Phaser.GameObjects.Rectangle;
  private pauseLabel!: PixelText;
  private noticeUntil = 0;
  private lastGroundedAt = -1000;
  private jumpQueuedAt = -1000;
  private jumpStartedAt = -1000;
  private lastStepFrame = 0;
  private dashUntil = 0;
  private dashDirection: -1 | 1 = 1;
  private dashReady = true;
  private loadGateOpen = false;
  private chapterComplete = false;
  private isPaused = false;
  private checkpointX = 48;
  private encounters!: EnemyEncounterSystem;
  private features!: LevelFeatureSystem;
  private relicLabel!: PixelText;

  constructor() {
    super("foundry");
  }

  create(): void {
    this.resetState();
    ensureCourierTextures(this);
    this.drawWorld();
    this.createCollision();
    this.createLoadGate();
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

    this.time.delayedCall(300, () => {
      this.showNotice(
        "OPEN DATA IS READY. NOW CHOOSE THE COMPUTE.",
        "context",
        3600,
      );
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
    this.updateDataLights(time);
    this.updatePrompt();
    this.updateCheckpointAndFalls();
    this.updateCompletion();

    if (this.noticeUntil > 0 && performance.now() > this.noticeUntil) {
      this.noticePanel.setVisible(false);
      this.noticeLabel.setVisible(false);
      this.noticeUntil = 0;
    }
  }

  private resetState(): void {
    this.colliders = [];
    this.platforms = [];
    this.dataLights = [];
    this.core = "none";
    this.noticeUntil = 0;
    this.lastGroundedAt = -1000;
    this.jumpQueuedAt = -1000;
    this.jumpStartedAt = -1000;
    this.dashUntil = 0;
    this.dashDirection = 1;
    this.dashReady = true;
    this.loadGateOpen = false;
    this.chapterComplete = false;
    this.isPaused = false;
    this.checkpointX = 48;
  }

  private drawWorld(): void {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x172126);
    graphics.fillRect(0, 0, WORLD_WIDTH, 160);

    graphics.fillStyle(0x25343a);
    graphics.fillRect(0, 24, WORLD_WIDTH, 82);
    graphics.fillStyle(0x10181d);
    for (let x = 12; x < WORLD_WIDTH; x += 48) {
      graphics.fillRect(x, 30, 28, 63);
      graphics.fillStyle(0x3b4c50);
      graphics.fillRect(x + 3, 33, 22, 3);
      graphics.fillStyle(0x10181d);
    }

    graphics.fillStyle(palette.pipe);
    graphics.fillRect(0, 64, WORLD_WIDTH, 10);
    graphics.fillStyle(palette.pipeLight);
    graphics.fillRect(0, 65, WORLD_WIDTH, 2);

    // The open lake remains fixed beneath the foundry while compute changes above it.
    graphics.fillStyle(0x18383e);
    graphics.fillRect(330, 128, 74, 32);
    graphics.fillStyle(palette.context, 0.55);
    for (let x = 334; x < 400; x += 13) {
      graphics.fillRect(x, 134 + ((x / 13) % 2) * 4, 7, 2);
    }

    this.drawGround(graphics, 0, 330);
    this.drawGround(graphics, 404, 700);
    this.drawGround(graphics, 700, WORLD_WIDTH);
    this.drawCoreDock(graphics, SWIFT_DOCK_X, palette.context, "FAST CORE");
    this.drawCoreDock(graphics, HEAVY_DOCK_X, palette.warning, "HEAVY CORE");

    new PixelText(this, 360, 111, "OPEN DATA SPAN", {
      color: palette.contextLight,
      align: "center",
    }).setAlpha(0.82);
    new PixelText(this, 658, 111, "LARGE WORKLOAD", {
      color: palette.warning,
      align: "center",
    }).setAlpha(0.88);

    for (let index = 0; index < 11; index += 1) {
      const light = this.add.rectangle(
        64 + index * 61,
        69,
        5,
        3,
        palette.context,
        0.3,
      );
      this.dataLights.push(light);
    }
  }

  private drawGround(
    graphics: Phaser.GameObjects.Graphics,
    start: number,
    end: number,
  ): void {
    graphics.fillStyle(0x0c1418);
    graphics.fillRect(start, FLOOR_Y, end - start, 20);
    graphics.fillStyle(0x4c5c5c);
    graphics.fillRect(start, FLOOR_Y, end - start, 4);
    graphics.fillStyle(0x718077);
    for (let x = start + 4; x < end; x += 16) {
      graphics.fillRect(x, FLOOR_Y + 1, 7, 1);
    }
  }

  private drawCoreDock(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    color: number,
    label: string,
  ): void {
    graphics.fillStyle(0x10181d);
    graphics.fillRect(x - 18, 103, 36, 37);
    graphics.fillStyle(0x4c5c5c);
    graphics.fillRect(x - 15, 107, 30, 29);
    graphics.fillStyle(color);
    graphics.fillRect(x - 8, 112, 16, 16);
    graphics.fillStyle(palette.deepInk);
    graphics.fillRect(x - 4, 116, 8, 8);
    new PixelText(this, x, 96, label, {
      color,
      align: "center",
    });
  }

  private createCollision(): void {
    this.addCollider(165, 150, 330, 20);
    this.addCollider(552, 150, 296, 20);
    this.addCollider(810, 150, 220, 20);
    this.fastBridge = this.addCollider(367, 133, 48, 6)
      .setFillStyle(palette.context, 0.9)
      .setVisible(false);
    const bridgeBody = this.fastBridge.body as Phaser.Physics.Arcade.StaticBody;
    bridgeBody.enable = false;
    this.loadGateCollider = this.addCollider(LOAD_GATE_X, 91, 16, 98);

    this.addPlatform(128, 111, 58);
    this.addPlatform(190, 82, 50);
    this.addPlatform(274, 107, 54);
    this.addPlatform(448, 112, 52);
    this.addPlatform(506, 84, 52);
    this.addPlatform(566, 59, 50);
    this.addPlatform(628, 88, 54);
    this.addPlatform(760, 111, 50);
    this.addPlatform(822, 82, 52);
  }

  private addCollider(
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
      .rectangle(x, y + 3, width + 4, 8, 0x0a1114, 0.82)
      .setDepth(5);
    const platform = this.add
      .rectangle(x, y, width, 5, 0x4c5c5c)
      .setStrokeStyle(1, palette.pipeLight)
      .setDepth(6);
    this.add
      .rectangle(x - width / 2 + 6, y + 8, 3, 12, palette.pipe)
      .setDepth(5);
    this.add
      .rectangle(x + width / 2 - 6, y + 8, 3, 12, palette.pipe)
      .setDepth(5);
    this.physics.add.existing(platform, true);
    this.platforms.push(platform);
  }

  private createLoadGate(): void {
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(LOAD_GATE_X, 88, 20, 104, 0x0a1114),
    ];
    for (let y = 42; y < 136; y += 13) {
      parts.push(this.add.rectangle(LOAD_GATE_X, y, 18, 7, 0x56615c));
      parts.push(this.add.rectangle(LOAD_GATE_X, y - 2, 16, 2, 0x8c927d));
    }
    parts.push(
      this.add.rectangle(LOAD_GATE_X, 91, 8, 14, palette.warning),
      this.add.rectangle(LOAD_GATE_X, 91, 4, 8, palette.deepInk),
    );
    this.loadGate = this.add.container(0, 0, parts);
  }

  private createPlayer(): void {
    this.player = this.physics.add.sprite(48, 124, "courier-idle");
    this.player.setCollideWorldBounds(true);
    this.player.setMaxVelocity(320, 330);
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
      .spawnRelic({ id: "open-table-shard", x: 190, y: 66 })
      .spawnRelic({ id: "engine-manifest", x: 566, y: 43 })
      .spawnRelic({ id: "gateway-token", x: 822, y: 66 })
      .spawnHazard({
        kind: "steam",
        label: "COLD START VENT",
        x: 320,
        y: 119,
        width: 16,
        height: 38,
        period: 1450,
        activeRatio: 0.54,
        phase: 480,
      })
      .spawnHazard({
        kind: "arc",
        label: "COMPUTE SURGE",
        x: 598,
        y: 113,
        width: 20,
        height: 50,
        period: 1700,
        activeRatio: 0.5,
        phase: 900,
      })
      .spawnHazard({
        kind: "steam",
        label: "EGRESS VENT",
        x: 736,
        y: 119,
        width: 16,
        height: 38,
        period: 1300,
        activeRatio: 0.58,
        phase: 180,
      });
  }

  private createEncounters(): void {
    this.encounters = new EnemyEncounterSystem(
      this,
      this.player,
      this.colliders,
      "foundry",
    );
    this.encounters
      .spawn({
        key: "foundry-gremlin-1",
        enemyId: "compute-gremlin",
        x: 282,
        minX: 250,
        maxX: 296,
        speed: 23,
      })
      .spawn({
        key: "foundry-wisp-1",
        enemyId: "schema-wisp",
        x: 486,
        minX: 438,
        maxX: 522,
        speed: 20,
      })
      .spawn({
        key: "foundry-gremlin-2",
        enemyId: "compute-gremlin",
        x: 790,
        minX: 750,
        maxX: 840,
        speed: 30,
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
      ability: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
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
    this.keys.ability.on("down", () => this.useCoreAbility());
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
    new PixelText(this, 6, 3, "COMPUTE FOUNDRY", {
      color: 0xf4edcf,
    })
      .setScrollFactor(0)
      .setDepth(101);
    this.coreLabel = new PixelText(this, 234, 3, "CORE: NONE", {
      color: palette.stoneLight,
      align: "right",
    })
      .setScrollFactor(0)
      .setDepth(101);
    this.relicLabel = new PixelText(this, 6, 13, "OPEN RELICS 0/3", {
      color: palette.context,
    })
      .setScrollFactor(0)
      .setDepth(101);
    this.objectiveLabel = new PixelText(this, 234, 13, "EQUIP FAST CORE", {
      color: palette.warning,
      align: "right",
    })
      .setScrollFactor(0)
      .setDepth(101);

    this.promptPanel = this.add
      .rectangle(120, 122, 120, 11, palette.deepInk, 0.92)
      .setScrollFactor(0)
      .setDepth(98)
      .setVisible(false);
    this.promptLabel = new PixelText(this, 120, 122, "", {
      color: 0xf4edcf,
      align: "center",
      verticalAlign: "middle",
    })
      .setScrollFactor(0)
      .setDepth(99)
      .setVisible(false);

    this.noticePanel = this.add
      .rectangle(120, 142, 228, 27, palette.deepInk, 0.94)
      .setScrollFactor(0)
      .setDepth(100)
      .setVisible(false);
    this.noticeLabel = new PixelText(this, 120, 142, "", {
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
      .rectangle(120, 80, 240, 160, palette.deepInk, 0.9)
      .setScrollFactor(0)
      .setDepth(200)
      .setVisible(false);
    this.pauseLabel = new PixelText(
      this,
      120,
      80,
      "PAUSED\nP RESUME  R RESTART",
      {
        color: 0xf4edcf,
        align: "center",
        verticalAlign: "middle",
        lineSpacing: 4,
      },
    )
      .setScrollFactor(0)
      .setDepth(201)
      .setVisible(false);
  }

  private updateMovement(time: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;
    const dashing = time < this.dashUntil;
    const moveLeft = this.cursors.left.isDown || this.keys.left.isDown;
    const moveRight = this.cursors.right.isDown || this.keys.right.isDown;
    const jumpHeld =
      this.cursors.up.isDown || this.keys.up.isDown || this.keys.jump.isDown;

    if (dashing) {
      body.allowGravity = false;
      body.setAcceleration(0, 0);
      body.setVelocity(this.dashDirection * 290, 0);
      this.player.setTint(palette.contextLight);
      return;
    }

    if (!body.allowGravity) {
      body.allowGravity = true;
      this.player.clearTint();
    }
    if (onGround) {
      this.lastGroundedAt = time;
      this.dashReady = true;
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
    if (this.isPaused) {
      return;
    }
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

  private updateDataLights(time: number): void {
    for (let index = 0; index < this.dataLights.length; index += 1) {
      const phase = (time / 540 + index / this.dataLights.length) % 1;
      this.dataLights[index].setAlpha(phase > 0.6 ? 0.9 : 0.2);
    }
  }

  private updatePrompt(): void {
    let prompt = "";
    if (this.chapterComplete) {
      prompt = "ENTER RETURN TO MAP";
    } else if (Math.abs(this.player.x - SWIFT_DOCK_X) < 46) {
      prompt = "E EQUIP FAST CORE";
    } else if (Math.abs(this.player.x - HEAVY_DOCK_X) < 46) {
      prompt = "E EQUIP HEAVY CORE";
    } else if (!this.loadGateOpen && Math.abs(this.player.x - LOAD_GATE_X) < 65) {
      prompt = "SHIFT APPLY HEAVY CORE";
    } else if (this.core === "swift") {
      prompt = "SHIFT DASH";
    } else if (this.core === "heavy") {
      prompt = "SHIFT GROUND SLAM";
    }

    const visible = prompt.length > 0;
    this.promptPanel.setVisible(visible);
    this.promptLabel.setText(prompt).setVisible(visible);
  }

  private updateCheckpointAndFalls(): void {
    if (this.player.x > 426 && this.checkpointX < 426) {
      this.checkpointX = 426;
      this.showNotice("CHECKPOINT: DATA STAYED PUT. COMPUTE MOVED.", "context", 2600);
    }

    if (this.loadGateOpen && this.player.x > 720 && this.checkpointX < 720) {
      this.checkpointX = 720;
    }

    if (this.player.y < 148) {
      return;
    }

    this.resetWorkload("OPEN DATA LAKE");
  }

  private collectRelic(
    relic: RelicDefinition,
    count: number,
    total: number,
  ): void {
    this.relicLabel
      .setText(`OPEN RELICS ${count}/${total}`)
      .setColor(relic.color);
    this.companion.setTint(relic.color);
    this.time.delayedCall(300, () => this.companion.clearTint());
    const complete = count === total ? " SET COMPLETE." : "";
    this.showNotice(`${relic.name}: ${relic.insight}${complete}`, "context", 4300);
  }

  private hitHazard(label: string): void {
    this.resetWorkload(label);
  }

  private resetWorkload(label: string): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    this.player.setPosition(this.checkpointX, 116);
    body.setVelocity(0, 0);
    body.setAcceleration(0, 0);
    body.allowGravity = true;
    this.dashUntil = 0;
    this.dashReady = true;
    this.lastGroundedAt = -1000;
    this.jumpQueuedAt = -1000;
    this.cameras.main.shake(180, 0.004);
    this.showNotice(
      `${label}: WORKLOAD RETRIED FROM LAST OPEN CHECKPOINT.`,
      "warning",
      3000,
    );
  }

  private updateCompletion(): void {
    if (this.chapterComplete || !this.loadGateOpen || this.player.x < 846) {
      return;
    }
    this.chapterComplete = true;
    this.setObjective("ENTER OPEN MAP");
    this.showNotice(
      "ONE DATASET. TWO ENGINES. NO FORCED MIGRATION.",
      "context",
      6000,
    );
  }

  private handleInteraction(): void {
    if (this.isPaused) {
      return;
    }
    if (Math.abs(this.player.x - SWIFT_DOCK_X) < 46) {
      this.equipCore("swift");
      return;
    }
    if (Math.abs(this.player.x - HEAVY_DOCK_X) < 46) {
      this.equipCore("heavy");
      return;
    }
    this.showNotice("NO COMPATIBLE COMPUTE DOCK IN RANGE.", "system", 2000);
  }

  private equipCore(core: Exclude<ComputeCore, "none">): void {
    this.core = core;
    const swift = core === "swift";
    this.coreLabel
      .setText(swift ? "CORE: FAST" : "CORE: HEAVY")
      .setColor(swift ? palette.context : palette.warning);
    this.player.setTint(swift ? palette.contextLight : palette.warning);
    this.time.delayedCall(220, () => this.player.clearTint());
    this.setObjective(swift ? "CROSS THE FAST BRIDGE" : "SHIFT AT LOAD GATE");
    if (swift) {
      const bridgeBody = this.fastBridge.body as Phaser.Physics.Arcade.StaticBody;
      bridgeBody.enable = true;
      this.fastBridge.setVisible(true).setAlpha(0.2);
      this.tweens.add({
        targets: this.fastBridge,
        alpha: 1,
        duration: 260,
      });
    }
    this.showNotice(
      swift
        ? "FAST CORE: LOW OVERHEAD BUILT A LIGHTWEIGHT BRIDGE."
        : "HEAVY CORE: MORE POWER FOR A LARGE WORKLOAD.",
      "context",
      3200,
    );
  }

  private useCoreAbility(): void {
    if (this.isPaused || this.chapterComplete) {
      return;
    }
    if (this.core === "none") {
      this.showNotice("EQUIP A COMPUTE CORE FIRST.", "warning", 2200);
      return;
    }

    if (this.core === "swift") {
      if (!this.dashReady) {
        return;
      }
      this.dashReady = false;
      this.dashDirection = this.player.flipX ? -1 : 1;
      this.dashUntil = this.time.now + 220;
      this.cameras.main.shake(90, 0.0018);
      return;
    }

    if (!this.loadGateOpen && Math.abs(this.player.x - LOAD_GATE_X) < 72) {
      this.openLoadGate();
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(300);
    this.cameras.main.shake(100, 0.0022);
  }

  private openLoadGate(): void {
    this.loadGateOpen = true;
    const body = this.loadGateCollider.body as Phaser.Physics.Arcade.StaticBody;
    body.enable = false;
    this.loadGateCollider.setActive(false);
    this.tweens.add({
      targets: this.loadGate,
      y: -110,
      duration: 760,
      ease: "Sine.InOut",
    });
    this.setObjective("REACH THE OUTPUT PORT");
    this.cameras.main.shake(220, 0.003);
    this.showNotice("HEAVY WORKLOAD COMPLETE. ROUTE OPEN.", "context", 3400);
  }

  private setObjective(objective: string): void {
    this.objectiveLabel.setText(objective).setAlpha(1);
    this.tweens.add({
      targets: this.objectiveLabel,
      alpha: 0.42,
      duration: 110,
      yoyo: true,
    });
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
    this.noticeLabel.setText(message).setColor(color).setVisible(true);
    this.noticePanel.setVisible(true);
    this.noticeUntil = performance.now() + duration;
  }

  private togglePause(): void {
    this.isPaused = !this.isPaused;
    this.pauseOverlay.setVisible(this.isPaused);
    this.pauseLabel.setVisible(this.isPaused);
    if (this.isPaused) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setAccelerationX(0);
      this.physics.world.pause();
      this.time.paused = true;
      this.tweens.pauseAll();
      this.promptPanel.setVisible(false);
      this.promptLabel.setVisible(false);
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
    }
    this.scene.restart();
  }

  private continueCampaign(): void {
    if (!this.chapterComplete || this.isPaused) {
      return;
    }
    this.scene.start("campaign", { completed: "compute-foundry" });
  }
}
