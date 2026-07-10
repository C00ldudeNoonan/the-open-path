import Phaser from "phaser";
import { palette } from "../palette";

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
  };
  private colliders: Phaser.GameObjects.Rectangle[] = [];
  private routeLights: Phaser.GameObjects.Rectangle[] = [];
  private noticePanel!: Phaser.GameObjects.Rectangle;
  private noticeText!: Phaser.GameObjects.Text;
  private noticeUntil = 0;
  private objectiveText!: Phaser.GameObjects.Text;
  private openSpec!: Phaser.GameObjects.Rectangle;
  private gateCollider!: Phaser.GameObjects.Rectangle;
  private questState: QuestState = "inspectRoute";
  private chapterComplete = false;
  private lastGroundedAt = -1000;
  private jumpQueuedAt = -1000;
  private lastStepFrame = 0;
  private gateRattleUntil = 0;
  private gateBars!: Phaser.GameObjects.Container;

  constructor() {
    super("garden");
  }

  create(): void {
    this.createTextures();
    this.drawWorld();
    this.createCollision();
    this.createRouteLights();
    this.createOpenSpec();
    this.createGate();
    this.createPlayer();
    this.createCompanion();
    this.createInput();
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
    this.updateMovement(time);
    this.updateCompanion(time);
    this.updateRouteLights(time);
    this.updateOpenSpec(time);
    this.updateGateRattle(time);
    this.updateChapterCompletion();

    if (this.noticeUntil > 0 && time > this.noticeUntil) {
      this.noticePanel.setVisible(false);
      this.noticeText.setVisible(false);
      this.noticeUntil = 0;
    }
  }

  private createTextures(): void {
    const graphics = this.add.graphics().setVisible(false);

    this.drawCourierTexture(graphics, false);
    graphics.generateTexture("courier-idle", 14, 16);
    graphics.clear();
    this.drawCourierTexture(graphics, true);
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

  private drawCourierTexture(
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

  private drawWorld(): void {
    const world = this.add.graphics();
    world.fillStyle(palette.sky);
    world.fillRect(0, 0, WORLD_WIDTH, 160);

    for (let band = 0; band < 4; band += 1) {
      world.fillStyle(band % 2 === 0 ? palette.haze : palette.sky, 0.22);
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
        world.lineStyle(1, palette.stoneDark, 0.35);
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

    this.add
      .text(461, 46, "APPROVED ROUTE", {
        fontFamily: "monospace",
        fontSize: "6px",
        color: "#17221f",
      })
      .setOrigin(0.5)
      .setAlpha(0.68);

    this.add
      .text(505, 119, "E  INSPECT", {
        fontFamily: "monospace",
        fontSize: "5px",
        color: "#ffc857",
      })
      .setOrigin(0.5)
      .setAlpha(0.76);

    this.add
      .text(788, 106, "NO EXIT", {
        fontFamily: "monospace",
        fontSize: "6px",
        color: "#17221f",
      })
      .setOrigin(0.5)
      .setAlpha(0.72);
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
    this.addColliderRect(244, 124, 68, 9);
    this.addColliderRect(512, 124, 42, 16);
    this.gateCollider = this.addColliderRect(GATE_X, 83, 15, 114);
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
  }

  private createCompanion(): void {
    this.companion = this.add.sprite(32, 112, "companion").setDepth(21);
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
  }

  private createHud(): void {
    this.add
      .rectangle(120, 9, 240, 18, palette.deepInk, 0.93)
      .setScrollFactor(0)
      .setDepth(100);
    this.add
      .text(6, 4, "THE TOLL GARDEN", {
        fontFamily: "monospace",
        fontSize: "7px",
        color: "#e9e4c8",
      })
      .setScrollFactor(0)
      .setDepth(101);
    this.add
      .text(234, 4, "FLOWERS 00", {
        fontFamily: "monospace",
        fontSize: "7px",
        color: "#aeb9ae",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);
    this.add
      .text(6, 13, "CONTEXT: UNAVAILABLE", {
        fontFamily: "monospace",
        fontSize: "5px",
        color: "#66c4bc",
      })
      .setScrollFactor(0)
      .setDepth(101);
    this.objectiveText = this.add
      .text(234, 13, "INSPECT ROUTE  >", {
        fontFamily: "monospace",
        fontSize: "5px",
        color: "#ffc857",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);

    this.noticePanel = this.add
      .rectangle(120, 142, 228, 27, palette.deepInk, 0.92)
      .setScrollFactor(0)
      .setDepth(100)
      .setVisible(false);
    this.noticeText = this.add
      .text(120, 142, "", {
        fontFamily: "monospace",
        fontSize: "6px",
        color: "#e9e4c8",
        align: "center",
        wordWrap: { width: 214 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101)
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
      this.jumpQueuedAt = -1000;
      this.lastGroundedAt = -1000;
    }

    if (!jumpHeld && body.velocity.y < -92) {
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

  private handleInteraction(): void {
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
      this.objectiveText.setText("FIND OPEN SPEC  <");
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
      this.objectiveText.setText("REWRITE ROUTE  >");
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
    this.objectiveText.setText("WRITING OPEN FORMAT...");
    this.showNotice("SAME DATA. NEW FORMAT. NEW ROUTE.", "context", 2800);

    for (const light of this.routeLights) {
      light.setFillStyle(palette.context, 0.92);
    }

    this.cameras.main.shake(180, 0.0025);
    this.time.delayedCall(850, () => this.openGate());
  }

  private openGate(): void {
    this.questState = "gateOpen";
    this.objectiveText.setText("LEAVE THE GARDEN  >");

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
    this.objectiveText.setText("CHAPTER 01 COMPLETE");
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

  private showNotice(
    message: string,
    kind: NoticeKind,
    duration: number,
  ): void {
    const color = {
      system: "#e9e4c8",
      context: "#8fe0d5",
      warning: "#ffc857",
    }[kind];

    this.noticeText.setText(message).setColor(color).setVisible(true);
    this.noticePanel.setVisible(true);
    this.noticeUntil = this.time.now + duration;
  }
}
