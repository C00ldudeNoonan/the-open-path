import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  completeChapter,
  isChapterUnlocked,
  loadProgress,
} from "../src/game/campaign.ts";

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  clear(): void {
    this.values.clear();
  }
}

const storage = new MemoryStorage();
(globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = {
  localStorage: storage,
};

beforeEach(() => {
  storage.clear();
});

test("only the first chapter starts unlocked", () => {
  const progress = loadProgress();
  assert.equal(isChapterUnlocked(0, progress), true);
  assert.equal(isChapterUnlocked(1, progress), false);
});

test("completing Toll Garden unlocks Compute Foundry", () => {
  const progress = completeChapter("toll-garden");
  assert.deepEqual(progress.completed, ["toll-garden"]);
  assert.equal(isChapterUnlocked(1, progress), true);
});

test("completing a deep-linked chapter also records its prerequisites", () => {
  const progress = completeChapter("compute-foundry");
  assert.deepEqual(progress.completed, ["toll-garden", "compute-foundry"]);
  assert.equal(isChapterUnlocked(2, progress), true);
});

test("malformed saved data falls back to a clean campaign", () => {
  storage.setItem("the-open-path-campaign-v1", "not-json");
  assert.deepEqual(loadProgress(), { completed: [] });
});
