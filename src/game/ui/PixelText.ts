import Phaser from "phaser";

type Glyph = readonly [string, string, string, string, string];

const GLYPHS: Record<string, Glyph> = {
  " ": ["000", "000", "000", "000", "000"],
  A: ["010", "101", "111", "101", "101"],
  B: ["110", "101", "110", "101", "110"],
  C: ["011", "100", "100", "100", "011"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"],
  H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  J: ["001", "001", "001", "101", "010"],
  K: ["101", "101", "110", "101", "101"],
  L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "111", "101", "101"],
  N: ["101", "111", "111", "111", "101"],
  O: ["010", "101", "101", "101", "010"],
  P: ["110", "101", "110", "100", "100"],
  Q: ["010", "101", "101", "111", "011"],
  R: ["110", "101", "110", "101", "101"],
  S: ["011", "100", "010", "001", "110"],
  T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"],
  V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"],
  X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"],
  Z: ["111", "001", "010", "100", "111"],
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"],
  "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "110", "101", "010"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["010", "101", "010", "101", "010"],
  "9": ["010", "101", "011", "001", "110"],
  ":": ["000", "010", "000", "010", "000"],
  ".": ["000", "000", "000", "000", "010"],
  ",": ["000", "000", "000", "010", "100"],
  "-": ["000", "000", "111", "000", "000"],
  "_": ["000", "000", "000", "000", "111"],
  "!": ["010", "010", "010", "000", "010"],
  "?": ["110", "001", "010", "000", "010"],
  "/": ["001", "001", "010", "100", "100"],
  "'": ["010", "010", "000", "000", "000"],
  ">": ["100", "010", "001", "010", "100"],
  "<": ["001", "010", "100", "010", "001"],
  "+": ["000", "010", "111", "010", "000"],
};

export interface PixelTextConfig {
  color: number;
  align?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  maxWidth?: number;
  scale?: number;
  letterSpacing?: number;
  lineSpacing?: number;
}

export class PixelText extends Phaser.GameObjects.Container {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly align: NonNullable<PixelTextConfig["align"]>;
  private readonly verticalAlign: NonNullable<
    PixelTextConfig["verticalAlign"]
  >;
  private readonly maxWidth?: number;
  private readonly pixelScale: number;
  private readonly letterSpacing: number;
  private readonly lineSpacing: number;
  private content: string;
  private color: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    config: PixelTextConfig,
  ) {
    super(scene, x, y);
    this.content = text;
    this.color = config.color;
    this.align = config.align ?? "left";
    this.verticalAlign = config.verticalAlign ?? "top";
    this.maxWidth = config.maxWidth;
    this.pixelScale = Math.max(1, Math.floor(config.scale ?? 1));
    this.letterSpacing = Math.max(1, Math.floor(config.letterSpacing ?? 1));
    this.lineSpacing = Math.max(1, Math.floor(config.lineSpacing ?? 2));
    this.graphics = scene.add.graphics();
    this.add(this.graphics);
    scene.add.existing(this);
    this.redraw();
  }

  setText(text: string): this {
    if (text !== this.content) {
      this.content = text;
      this.redraw();
    }
    return this;
  }

  setColor(color: number): this {
    if (color !== this.color) {
      this.color = color;
      this.redraw();
    }
    return this;
  }

  private redraw(): void {
    this.graphics.clear();
    this.graphics.fillStyle(this.color, 1);

    const lines = this.wrap(this.content.toUpperCase());
    const advance = 3 * this.pixelScale + this.letterSpacing;
    const lineHeight = 5 * this.pixelScale + this.lineSpacing;
    const totalHeight = Math.max(
      0,
      lines.length * lineHeight - this.lineSpacing,
    );
    const verticalOffset = {
      top: 0,
      middle: -Math.floor(totalHeight / 2),
      bottom: -totalHeight,
    }[this.verticalAlign];

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];
      const lineWidth = Math.max(0, line.length * advance - this.letterSpacing);
      const horizontalOffset = {
        left: 0,
        center: -Math.floor(lineWidth / 2),
        right: -lineWidth,
      }[this.align];

      for (let characterIndex = 0; characterIndex < line.length; characterIndex += 1) {
        const glyph = GLYPHS[line[characterIndex]] ?? GLYPHS["?"];
        const glyphX = horizontalOffset + characterIndex * advance;
        const glyphY = verticalOffset + lineIndex * lineHeight;

        for (let row = 0; row < glyph.length; row += 1) {
          for (let column = 0; column < glyph[row].length; column += 1) {
            if (glyph[row][column] === "1") {
              this.graphics.fillRect(
                glyphX + column * this.pixelScale,
                glyphY + row * this.pixelScale,
                this.pixelScale,
                this.pixelScale,
              );
            }
          }
        }
      }
    }
  }

  private wrap(text: string): string[] {
    if (!this.maxWidth) {
      return text.split("\n");
    }

    const advance = 3 * this.pixelScale + this.letterSpacing;
    const maxCharacters = Math.max(
      1,
      Math.floor((this.maxWidth + this.letterSpacing) / advance),
    );
    const output: string[] = [];

    for (const paragraph of text.split("\n")) {
      const words = paragraph.split(" ");
      let currentLine = "";

      for (const word of words) {
        const candidate = currentLine ? `${currentLine} ${word}` : word;
        if (candidate.length <= maxCharacters) {
          currentLine = candidate;
          continue;
        }

        if (currentLine) {
          output.push(currentLine);
        }

        if (word.length <= maxCharacters) {
          currentLine = word;
          continue;
        }

        for (let index = 0; index < word.length; index += maxCharacters) {
          const chunk = word.slice(index, index + maxCharacters);
          if (chunk.length === maxCharacters) {
            output.push(chunk);
          } else {
            currentLine = chunk;
          }
        }
      }

      output.push(currentLine);
    }

    return output.length > 0 ? output : [""];
  }
}
