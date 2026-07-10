import Phaser from "phaser";
import {
  ENEMIES,
  MOVES,
  getMove,
  type BattleResult,
  type DamagingMoveId,
  type EnemyAction,
  type EnemyDefinition,
  type EnemyId,
  type MoveDefinition,
} from "../combat/combatData";
import { ENEMY_TEXTURES, ensureEnemyTextures } from "../combat/enemyTextures";
import {
  ATTACK_TIMING_DURATION,
  DEFENSE_TIMING_DURATION,
  applyArmor,
  scoreAttackTiming,
  scoreDefenseTiming,
} from "../combat/combatRules";
import { ensureCourierTextures } from "../entities/courierTextures";
import { palette } from "../palette";
import { PixelText } from "../ui/PixelText";

interface BattleData {
  returnScene: string;
  enemyId: EnemyId;
  enemyKey: string;
}

type BattlePhase = "menu" | "timing" | "enemy" | "defense" | "won" | "lost";

const MAX_PLAYER_HP = 20;
const MAX_FOCUS = 4;

export class BattleScene extends Phaser.Scene {
  private battleData!: BattleData;
  private enemy!: EnemyDefinition;
  private phase: BattlePhase = "menu";
  private selectedMove = 0;
  private playerHp = MAX_PLAYER_HP;
  private enemyHp = 1;
  private enemyArmor = 0;
  private focus = 2;
  private guardStrength = 0;
  private scanBonus = 0;
  private weaknessKnown = false;
  private weaknessIndex = 0;
  private currentWeakness: DamagingMoveId = "transform";
  private enemyTurnIndex = 0;
  private chargeBonus = 0;
  private currentIntent!: EnemyAction;
  private pendingMove: MoveDefinition | null = null;
  private pendingEnemyAction: EnemyAction | null = null;
  private timingStartedAt = 0;
  private timingDuration = ATTACK_TIMING_DURATION;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private enemySprite!: Phaser.GameObjects.Sprite;
  private playerStats!: PixelText;
  private enemyStats!: PixelText;
  private intentText!: PixelText;
  private message!: PixelText;
  private moveLabels: PixelText[] = [];
  private moveBoxes: Phaser.GameObjects.Rectangle[] = [];
  private timingObjects: Array<Phaser.GameObjects.Rectangle | PixelText> = [];
  private timingLabel!: PixelText;
  private timingCleanTarget!: Phaser.GameObjects.Rectangle;
  private timingTarget!: Phaser.GameObjects.Rectangle;
  private timingCursor!: Phaser.GameObjects.Rectangle;
  private playerHpBar!: Phaser.GameObjects.Rectangle;
  private enemyHpBar!: Phaser.GameObjects.Rectangle;

  constructor() {
    super("battle");
  }

  create(data: BattleData): void {
    this.battleData = data;
    this.enemy = ENEMIES[data.enemyId];
    this.phase = "menu";
    this.selectedMove = 0;
    this.playerHp = MAX_PLAYER_HP;
    this.enemyHp = this.enemy.hp;
    this.enemyArmor = this.enemy.armor;
    this.focus = 2;
    this.guardStrength = 0;
    this.scanBonus = 0;
    this.weaknessKnown = false;
    this.weaknessIndex = 0;
    this.currentWeakness = this.enemy.weakness;
    this.enemyTurnIndex = 0;
    this.chargeBonus = 0;
    this.currentIntent = this.enemy.pattern[0];
    this.pendingMove = null;
    this.pendingEnemyAction = null;
    this.moveLabels = [];
    this.moveBoxes = [];
    this.timingObjects = [];

    ensureCourierTextures(this);
    ensureEnemyTextures(this);
    this.drawBattlefield();
    this.createCombatants();
    this.createInterface();
    this.createInput();
    this.updateStats();
    this.updateIntent();
    this.updateMoveSelection(false);
    this.setMessage(`${this.enemy.intro} READ ITS NEXT MOVE.`);
    this.cameras.main.fadeIn(130, 13, 21, 21);
  }

  update(time: number): void {
    if (this.phase !== "timing" && this.phase !== "defense") {
      return;
    }
    const progress = Phaser.Math.Clamp(
      (time - this.timingStartedAt) / this.timingDuration,
      0,
      1,
    );
    this.timingCursor.x =
      this.phase === "defense" ? 215 - progress * 190 : 25 + progress * 190;
    if (progress >= 1) {
      if (this.phase === "defense") {
        this.resolveDefense();
      } else {
        this.resolveTimedMove();
      }
    }
  }

  private drawBattlefield(): void {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x122126);
    graphics.fillRect(0, 0, 240, 160);
    graphics.fillStyle(0x243c3e);
    graphics.fillRect(0, 18, 240, 76);
    graphics.fillStyle(0x335759);
    for (let x = 7; x < 240; x += 23) {
      graphics.fillRect(x, 26 + (x % 3) * 4, 13, 2);
      graphics.fillRect(x + 5, 34 + (x % 4) * 5, 2, 19);
    }
    graphics.fillStyle(palette.context, 0.18);
    graphics.fillCircle(120, 61, 42);
    graphics.lineStyle(1, palette.context, 0.22);
    graphics.strokeCircle(120, 61, 31);
    graphics.strokeCircle(120, 61, 20);
    graphics.fillStyle(0x0c171a);
    graphics.fillRect(0, 87, 240, 7);
    graphics.fillStyle(palette.pipe);
    graphics.fillRect(0, 87, 240, 2);
    graphics.fillStyle(palette.deepInk, 0.98);
    graphics.fillRect(0, 94, 240, 66);
  }

  private createCombatants(): void {
    this.playerSprite = this.add
      .sprite(53, 72, "courier-idle")
      .setScale(2)
      .setDepth(10);
    this.add.sprite(29, 58, "companion").setScale(1.5).setDepth(11);
    this.enemySprite = this.add
      .sprite(177, 65, ENEMY_TEXTURES[this.enemy.id])
      .setScale(3)
      .setFlipX(true)
      .setDepth(10);
    this.tweens.add({
      targets: this.enemySprite,
      y: this.enemySprite.y - 2,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  }

  private createInterface(): void {
    this.add.rectangle(120, 9, 240, 18, palette.deepInk, 0.98).setDepth(20);
    this.playerStats = new PixelText(this, 5, 3, "", {
      color: 0xf4edcf,
    }).setDepth(21);
    this.enemyStats = new PixelText(this, 235, 3, "", {
      color: palette.warning,
      align: "right",
    }).setDepth(21);

    this.add
      .rectangle(5, 13, 82, 3, 0x4b2b2b)
      .setOrigin(0, 0.5)
      .setDepth(21);
    this.playerHpBar = this.add
      .rectangle(5, 13, 82, 3, palette.courier)
      .setOrigin(0, 0.5)
      .setDepth(22);
    this.add
      .rectangle(153, 13, 82, 3, 0x4b2b2b)
      .setOrigin(0, 0.5)
      .setDepth(21);
    this.enemyHpBar = this.add
      .rectangle(153, 13, 82, 3, palette.warning)
      .setOrigin(0, 0.5)
      .setDepth(22);

    this.add.rectangle(120, 23, 224, 9, 0x142622, 0.94).setDepth(18);
    this.intentText = new PixelText(this, 120, 23, "", {
      color: palette.warning,
      align: "center",
      verticalAlign: "middle",
      maxWidth: 216,
    }).setDepth(19);

    this.add.rectangle(120, 101, 232, 12, 0x172522, 0.98).setDepth(20);
    this.message = new PixelText(this, 120, 101, "", {
      color: palette.contextLight,
      align: "center",
      verticalAlign: "middle",
      maxWidth: 220,
    }).setDepth(21);

    const positions = [
      [60, 119],
      [180, 119],
      [60, 145],
      [180, 145],
    ] as const;
    MOVES.forEach((move, index) => {
      const [x, y] = positions[index];
      const box = this.add
        .rectangle(x, y, 112, 20, 0x1f3534, 1)
        .setStrokeStyle(1, palette.stoneDark)
        .setDepth(20);
      const label = new PixelText(this, x, y, move.name, {
        color: 0xdce3cf,
        align: "center",
        verticalAlign: "middle",
      }).setDepth(21);
      this.moveBoxes.push(box);
      this.moveLabels.push(label);
    });

    const timingPanel = this.add
      .rectangle(120, 134, 232, 50, 0x142622, 1)
      .setDepth(24)
      .setVisible(false);
    this.timingLabel = new PixelText(this, 120, 116, "SPACE TO COMPILE", {
      color: palette.contextLight,
      align: "center",
      verticalAlign: "middle",
    })
      .setDepth(25)
      .setVisible(false);
    const timingTrack = this.add
      .rectangle(120, 143, 194, 7, palette.stoneDark)
      .setDepth(25)
      .setVisible(false);
    this.timingCleanTarget = this.add
      .rectangle(120, 143, 29, 7, palette.context, 0.28)
      .setDepth(26)
      .setVisible(false);
    this.timingTarget = this.add
      .rectangle(120, 143, 9, 7, palette.context, 0.9)
      .setDepth(27)
      .setVisible(false);
    this.timingCursor = this.add
      .rectangle(25, 143, 3, 13, palette.warning)
      .setDepth(28)
      .setVisible(false);
    this.timingObjects.push(
      timingPanel,
      this.timingLabel,
      timingTrack,
      this.timingCleanTarget,
      this.timingTarget,
      this.timingCursor,
    );
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is unavailable.");
    }
    keyboard.on("keydown", this.handleKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off("keydown", this.handleKeyDown, this);
    });
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.repeat) {
      return;
    }
    const code = event.code;
    if (this.phase === "timing" || this.phase === "defense") {
      if (code === "Space" || code === "Enter" || code === "KeyE") {
        if (this.phase === "defense") {
          this.resolveDefense();
        } else {
          this.resolveTimedMove();
        }
      }
      return;
    }
    if (this.phase === "won") {
      if (code === "Enter" || code === "KeyE") {
        this.finish("win");
      }
      return;
    }
    if (this.phase === "lost") {
      if (code === "KeyR") {
        this.scene.restart(this.battleData);
      } else if (code === "Escape") {
        this.finish("retreat");
      }
      return;
    }
    if (this.phase !== "menu") {
      return;
    }
    if (code === "Enter" || code === "KeyE") {
      this.chooseMove(MOVES[this.selectedMove]);
      return;
    }
    if (code === "Escape") {
      this.finish("retreat");
      return;
    }

    let next = this.selectedMove;
    if (code === "ArrowLeft" || code === "KeyA") {
      next = next % 2 === 0 ? next + 1 : next - 1;
    }
    if (code === "ArrowRight" || code === "KeyD") {
      next = next % 2 === 0 ? next + 1 : next - 1;
    }
    if (code === "ArrowUp" || code === "KeyW") {
      next = next < 2 ? next + 2 : next - 2;
    }
    if (code === "ArrowDown" || code === "KeyS") {
      next = next < 2 ? next + 2 : next - 2;
    }
    if (next !== this.selectedMove) {
      this.selectedMove = next;
      this.updateMoveSelection(true);
    }
  }

  private updateMoveSelection(showDescription: boolean): void {
    this.moveBoxes.forEach((box, index) => {
      const selected = index === this.selectedMove;
      box
        .setFillStyle(selected ? 0x31534f : 0x1f3534, 1)
        .setStrokeStyle(
          1,
          selected ? palette.context : palette.stoneDark,
          selected ? 1 : 0.65,
        );
      this.moveLabels[index].setColor(selected ? palette.warning : 0xdce3cf);
    });
    if (showDescription) {
      const weakness = this.weaknessKnown
        ? ` WEAK: ${getMove(this.currentWeakness).name}.`
        : "";
      this.setMessage(`${MOVES[this.selectedMove].description}${weakness}`);
    }
  }

  private chooseMove(move: MoveDefinition): void {
    if (move.focusCost > this.focus) {
      this.setMessage("NOT ENOUGH FOCUS. READ THE INTENT.", palette.warning);
      this.cameras.main.shake(70, 0.002);
      return;
    }
    this.focus -= move.focusCost;
    this.pendingMove = move;

    if (move.id === "scan") {
      this.focus = Math.min(MAX_FOCUS, this.focus + (move.focusGain ?? 0));
      this.scanBonus = 3;
      this.weaknessKnown = true;
      this.updateStats();
      this.setMessage(
        `WEAK: ${getMove(this.currentWeakness).name}. PRIME +3. FOCUS +1.`,
      );
      this.enemySprite.setTint(palette.contextLight);
      this.time.delayedCall(260, () => this.enemySprite.clearTint());
      this.beginEnemyTurn(760);
      return;
    }

    this.updateStats();
    this.startTiming("timing");
    this.setMessage(`${move.name}: HIT THE NARROW CENTER WINDOW.`);
  }

  private startTiming(phase: "timing" | "defense"): void {
    this.phase = phase;
    this.timingStartedAt = this.time.now;
    this.timingDuration =
      phase === "defense" ? DEFENSE_TIMING_DURATION : ATTACK_TIMING_DURATION;
    this.setMenuVisible(false);
    this.timingCursor.x = phase === "defense" ? 215 : 25;
    this.timingLabel
      .setText(phase === "defense" ? "SPACE TO DEFEND" : "SPACE TO COMPILE")
      .setColor(phase === "defense" ? palette.warning : palette.contextLight);
    this.timingTarget
      .setDisplaySize(phase === "defense" ? 11 : 9, 7)
      .setFillStyle(phase === "defense" ? palette.courier : palette.context, 0.92);
    this.timingCleanTarget
      .setDisplaySize(phase === "defense" ? 33 : 29, 7)
      .setFillStyle(phase === "defense" ? palette.courier : palette.context, 0.28);
    this.setTimingVisible(true);
  }

  private resolveTimedMove(): void {
    if (this.phase !== "timing" || !this.pendingMove) {
      return;
    }
    const move = this.pendingMove;
    const timing = scoreAttackTiming(Math.abs(this.timingCursor.x - 120));
    const weaknessBonus = move.id === this.currentWeakness ? 2 : 0;
    if (weaknessBonus > 0) {
      this.weaknessKnown = true;
    }
    const rawDamage = move.power + timing.value + weaknessBonus + this.scanBonus;
    const armorResult = applyArmor(
      rawDamage,
      this.enemyArmor,
      move.armorPierce,
      move.armorBreak,
    );
    this.enemyArmor = armorResult.armor;
    this.enemyHp = Math.max(0, this.enemyHp - armorResult.damage);
    this.scanBonus = 0;
    if (move.guardStrength) {
      this.guardStrength = move.guardStrength;
    }
    this.updateStats();
    this.setTimingVisible(false);
    this.flashEnemy();

    const details = [
      `${timing.name} ${armorResult.damage} DMG.`,
      armorResult.absorbed > 0 ? `ARMOR ${armorResult.absorbed}.` : "",
      armorResult.broken > 0 ? `BREAK ${armorResult.broken}.` : "",
      weaknessBonus > 0 ? "WEAK!" : "",
    ]
      .filter(Boolean)
      .join(" ");
    this.setMessage(details);
    if (this.enemyHp <= 0) {
      this.winBattle();
    } else {
      this.beginEnemyTurn(760);
    }
  }

  private beginEnemyTurn(delay: number): void {
    this.phase = "enemy";
    this.setMenuVisible(false);
    this.time.delayedCall(delay, () => this.executeEnemyIntent());
  }

  private executeEnemyIntent(): void {
    if (this.phase !== "enemy") {
      return;
    }
    const action = this.currentIntent;
    if (action.kind === "attack") {
      this.pendingEnemyAction = action;
      this.startTiming("defense");
      this.setMessage(`${action.name}: DEFEND THE CENTER!`, palette.warning);
      this.enemySprite.setTint(palette.warning);
      return;
    }
    if (action.kind === "guard") {
      const gained = this.addEnemyArmor(action.armor ?? 0);
      this.enemySprite.setTint(palette.contextLight);
      this.time.delayedCall(220, () => this.enemySprite.clearTint());
      this.setMessage(`${action.name}: ARMOR +${gained}.`);
      this.completeEnemyAction(820);
      return;
    }
    if (action.kind === "charge") {
      this.chargeBonus += action.power ?? 0;
      this.enemySprite.setTint(palette.flowerPink);
      this.time.delayedCall(300, () => this.enemySprite.clearTint());
      this.setMessage(`${action.name}: NEXT ATTACK +${action.power ?? 0}.`, palette.warning);
      this.completeEnemyAction(850);
      return;
    }

    this.weaknessIndex =
      (this.weaknessIndex + 1) % this.enemy.weaknessCycle.length;
    this.currentWeakness = this.enemy.weaknessCycle[this.weaknessIndex];
    this.weaknessKnown = false;
    const gained = this.addEnemyArmor(action.armor ?? 0);
    this.enemySprite.setTint(palette.flowerBlue);
    this.time.delayedCall(300, () => this.enemySprite.clearTint());
    this.setMessage(`${action.name}: WEAKNESS SHIFTED. ARMOR +${gained}.`, palette.warning);
    this.completeEnemyAction(900);
  }

  private resolveDefense(): void {
    if (this.phase !== "defense" || !this.pendingEnemyAction) {
      return;
    }
    const action = this.pendingEnemyAction;
    const timing = scoreDefenseTiming(Math.abs(this.timingCursor.x - 120));
    const attackPower = this.getAttackPower(action);
    const damage = Math.max(
      1,
      attackPower - timing.value - this.guardStrength,
    );
    const filterBlock = this.guardStrength;
    const focusDrain = Math.min(this.focus, action.focusDrain ?? 0);
    this.guardStrength = 0;
    this.chargeBonus = 0;
    this.focus -= focusDrain;
    this.playerHp = Math.max(0, this.playerHp - damage);
    this.pendingEnemyAction = null;
    this.setTimingVisible(false);
    this.updateStats();

    const details = [
      `${timing.name} DEFENSE: ${damage} DMG.`,
      filterBlock > 0 ? `FILTER ${filterBlock}.` : "",
      focusDrain > 0 ? `FOCUS -${focusDrain}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
    this.setMessage(details, damage > 3 ? palette.warning : palette.contextLight);
    this.cameras.main.shake(110 + damage * 10, 0.0025 + damage * 0.0004);
    this.playerSprite.setTint(palette.warning);
    this.enemySprite.clearTint();
    this.time.delayedCall(180, () => this.playerSprite.clearTint());

    if (this.playerHp <= 0) {
      this.phase = "lost";
      this.time.delayedCall(520, () => {
        this.setMessage("PIPELINE BROKE. R RETRY. ESC RETREAT.", palette.warning);
      });
      return;
    }
    this.phase = "enemy";
    this.completeEnemyAction(820);
  }

  private completeEnemyAction(delay: number): void {
    this.time.delayedCall(delay, () => {
      if (this.phase !== "enemy") {
        return;
      }
      this.focus = Math.min(MAX_FOCUS, this.focus + 1);
      this.enemyTurnIndex += 1;
      this.currentIntent =
        this.enemy.pattern[this.enemyTurnIndex % this.enemy.pattern.length];
      this.pendingMove = null;
      this.updateStats();
      this.updateIntent();
      this.phase = "menu";
      this.setMenuVisible(true);
      this.updateMoveSelection(false);
      this.setMessage("READ THE INTENT. CHOOSE A MOVE. ESC RETREATS.");
    });
  }

  private addEnemyArmor(amount: number): number {
    const previous = this.enemyArmor;
    this.enemyArmor = Math.min(this.enemy.armor, this.enemyArmor + amount);
    this.updateStats();
    return this.enemyArmor - previous;
  }

  private updateIntent(): void {
    const action = this.currentIntent;
    const color = {
      attack: palette.warning,
      guard: palette.contextLight,
      charge: palette.flowerPink,
      shift: palette.flowerBlue,
    }[action.kind];
    const detail = {
      attack: `${this.getAttackPower(action)} DMG`,
      guard: `ARMOR +${action.armor ?? 0}`,
      charge: `CHARGE +${action.power ?? 0}`,
      shift: "SHIFT WEAKNESS",
    }[action.kind];
    this.intentText.setText(`NEXT ${action.name}: ${detail}`).setColor(color);
  }

  private getAttackPower(action: EnemyAction): number {
    const pressure = Math.floor(this.enemyTurnIndex / this.enemy.pattern.length);
    return (action.power ?? 0) + this.chargeBonus + pressure;
  }

  private winBattle(): void {
    this.phase = "won";
    this.setTimingVisible(false);
    this.enemySprite.clearTint();
    this.tweens.killTweensOf(this.enemySprite);
    this.tweens.add({
      targets: this.enemySprite,
      alpha: 0,
      scaleX: 0.5,
      scaleY: 0.5,
      angle: 12,
      duration: 420,
      ease: "Back.In",
    });
    this.intentText.setText("ROUTE STABLE").setColor(palette.contextLight);
    this.setMessage("ROUTE CLEARED. ENTER TO CONTINUE.", palette.warning);
  }

  private flashEnemy(): void {
    this.cameras.main.shake(90, 0.0025);
    this.enemySprite.setTint(0xffffff);
    this.tweens.add({
      targets: this.enemySprite,
      x: this.enemySprite.x + 5,
      duration: 55,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.enemySprite.clearTint(),
    });
  }

  private updateStats(): void {
    const guard = this.guardStrength > 0 ? ` G${this.guardStrength}` : "";
    this.playerStats.setText(`YOU ${this.playerHp}/${MAX_PLAYER_HP} F${this.focus}${guard}`);
    this.enemyStats.setText(
      `${this.enemy.name} ${this.enemyHp}/${this.enemy.hp} A${this.enemyArmor}`,
    );
    this.playerHpBar.displayWidth = 82 * (this.playerHp / MAX_PLAYER_HP);
    this.enemyHpBar.displayWidth = 82 * (this.enemyHp / this.enemy.hp);
  }

  private setMenuVisible(visible: boolean): void {
    for (const object of [...this.moveBoxes, ...this.moveLabels]) {
      object.setVisible(visible);
    }
  }

  private setTimingVisible(visible: boolean): void {
    for (const object of this.timingObjects) {
      object.setVisible(visible);
    }
  }

  private setMessage(text: string, color: number = palette.contextLight): void {
    this.message.setText(text).setColor(color);
  }

  private finish(outcome: BattleResult["outcome"]): void {
    const origin = this.scene.get(this.battleData.returnScene);
    origin.events.emit("battle-complete", {
      enemyKey: this.battleData.enemyKey,
      outcome,
    } satisfies BattleResult);
    this.scene.resume(this.battleData.returnScene);
    this.scene.stop();
  }
}
