import Phaser from "phaser";
import {
  CHAPTERS,
  completeChapter,
  isChapterUnlocked,
  loadProgress,
  type CampaignProgress,
  type ChapterId,
} from "../campaign";
import { palette } from "../palette";
import { PixelText } from "../ui/PixelText";

interface CampaignSceneData {
  completed?: ChapterId;
}

const NODE_POSITIONS = [
  { x: 28, y: 83 },
  { x: 73, y: 57 },
  { x: 119, y: 83 },
  { x: 166, y: 55 },
  { x: 212, y: 81 },
] as const;

export class CampaignScene extends Phaser.Scene {
  private progress: CampaignProgress = { completed: [] };
  private selectedIndex = 0;
  private selectionRing!: Phaser.GameObjects.Arc;
  private chapterLabel!: PixelText;
  private ideaLabel!: PixelText;
  private statusLabel!: PixelText;
  private nodes: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super("campaign");
  }

  init(data?: CampaignSceneData): void {
    this.progress = data?.completed
      ? completeChapter(data.completed)
      : loadProgress();
  }

  create(): void {
    this.nodes = [];
    if (this.launchRequestedChapter()) {
      return;
    }
    this.drawMap();
    this.createLabels();
    this.createInput();

    for (let index = 0; index < CHAPTERS.length; index += 1) {
      if (isChapterUnlocked(index, this.progress) && CHAPTERS[index].sceneKey) {
        this.selectedIndex = index;
      }
    }
    this.updateSelection();
  }

  private launchRequestedChapter(): boolean {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("chapter");
    const chapter = CHAPTERS.find(
      (candidate) =>
        candidate.id === requested || candidate.sceneKey === requested,
    );

    if (!chapter?.sceneKey) {
      return false;
    }

    url.searchParams.delete("chapter");
    window.history.replaceState({}, "", url);
    this.scene.start(chapter.sceneKey);
    return true;
  }

  private drawMap(): void {
    const graphics = this.add.graphics();
    graphics.fillStyle(0x101b1d);
    graphics.fillRect(0, 0, 240, 160);

    graphics.fillStyle(0x1e3436);
    graphics.fillCircle(45, 65, 43);
    graphics.fillCircle(116, 67, 52);
    graphics.fillCircle(195, 62, 44);
    graphics.fillStyle(0x294b45);
    graphics.fillTriangle(0, 109, 70, 69, 106, 111);
    graphics.fillTriangle(68, 111, 150, 66, 190, 111);
    graphics.fillTriangle(146, 111, 215, 68, 240, 105);

    graphics.lineStyle(2, palette.pipeLight, 0.52);
    for (let index = 0; index < NODE_POSITIONS.length - 1; index += 1) {
      const start = NODE_POSITIONS[index];
      const end = NODE_POSITIONS[index + 1];
      graphics.lineBetween(start.x, start.y, end.x, end.y);
    }

    for (let index = 0; index < NODE_POSITIONS.length; index += 1) {
      const position = NODE_POSITIONS[index];
      const unlocked = isChapterUnlocked(index, this.progress);
      const completed = this.progress.completed.includes(CHAPTERS[index].id);
      const implemented = Boolean(CHAPTERS[index].sceneKey);
      const fill = completed
        ? palette.context
        : unlocked && implemented
          ? palette.warning
          : palette.stoneDark;
      const node = this.add
        .circle(position.x, position.y, 9, fill)
        .setStrokeStyle(2, unlocked ? palette.contextLight : palette.ink);
      this.nodes.push(node);

      new PixelText(this, position.x, position.y - 2, CHAPTERS[index].number, {
        color: completed || (unlocked && implemented) ? palette.ink : palette.stoneLight,
        align: "center",
        verticalAlign: "middle",
      }).setDepth(3);
    }

    this.selectionRing = this.add
      .circle(NODE_POSITIONS[0].x, NODE_POSITIONS[0].y, 13, 0x000000, 0)
      .setStrokeStyle(1, 0xf4edcf)
      .setDepth(4);

    this.add.rectangle(120, 136, 240, 48, palette.deepInk, 0.96);
  }

  private createLabels(): void {
    new PixelText(this, 8, 7, "THE OPEN PATH", {
      color: 0xf4edcf,
    });
    new PixelText(this, 232, 7, "ODI CAMPAIGN", {
      color: palette.context,
      align: "right",
    });

    this.chapterLabel = new PixelText(this, 120, 119, "", {
      color: palette.warning,
      align: "center",
    });
    this.ideaLabel = new PixelText(this, 120, 130, "", {
      color: 0xd6dccf,
      align: "center",
      maxWidth: 224,
    });
    this.statusLabel = new PixelText(this, 120, 148, "", {
      color: palette.context,
      align: "center",
    });
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is unavailable.");
    }

    keyboard.on("keydown-LEFT", () => this.moveSelection(-1));
    keyboard.on("keydown-A", () => this.moveSelection(-1));
    keyboard.on("keydown-RIGHT", () => this.moveSelection(1));
    keyboard.on("keydown-D", () => this.moveSelection(1));
    keyboard.on("keydown-ENTER", () => this.openSelectedChapter());
    keyboard.on("keydown-E", () => this.openSelectedChapter());
  }

  private moveSelection(direction: -1 | 1): void {
    this.selectedIndex = Phaser.Math.Wrap(
      this.selectedIndex + direction,
      0,
      CHAPTERS.length,
    );
    this.updateSelection();
  }

  private updateSelection(): void {
    const chapter = CHAPTERS[this.selectedIndex];
    const position = NODE_POSITIONS[this.selectedIndex];
    const unlocked = isChapterUnlocked(this.selectedIndex, this.progress);
    const completed = this.progress.completed.includes(chapter.id);

    this.selectionRing.setPosition(position.x, position.y);
    this.chapterLabel.setText(`${chapter.number} ${chapter.name}`);
    this.ideaLabel.setText(chapter.idea);
    this.statusLabel
      .setText(
        !unlocked
          ? "LOCKED"
          : !chapter.sceneKey
            ? "REGION IN DEVELOPMENT"
            : completed
              ? "COMPLETE - ENTER TO REPLAY"
              : "ENTER TO BEGIN",
      )
      .setColor(unlocked ? palette.context : palette.stoneLight);

    for (let index = 0; index < this.nodes.length; index += 1) {
      this.nodes[index].setScale(index === this.selectedIndex ? 1.08 : 1);
    }
  }

  private openSelectedChapter(): void {
    const chapter = CHAPTERS[this.selectedIndex];
    const unlocked = isChapterUnlocked(this.selectedIndex, this.progress);

    if (!unlocked) {
      this.flashStatus("COMPLETE THE PREVIOUS REGION FIRST", palette.warning);
      return;
    }
    if (!chapter.sceneKey) {
      this.flashStatus("THIS REGION IS THE NEXT BUILD TARGET", palette.warning);
      return;
    }
    this.scene.start(chapter.sceneKey);
  }

  private flashStatus(message: string, color: number): void {
    this.statusLabel.setText(message).setColor(color).setAlpha(1);
    this.tweens.add({
      targets: this.statusLabel,
      alpha: 0.4,
      duration: 120,
      yoyo: true,
    });
  }
}
