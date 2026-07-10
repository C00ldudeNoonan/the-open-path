export type ChapterId =
  | "toll-garden"
  | "compute-foundry"
  | "context-archive"
  | "policy-gardens"
  | "gateway-tower";

export interface ChapterDefinition {
  id: ChapterId;
  number: string;
  name: string;
  idea: string;
  sceneKey?: string;
}

export interface CampaignProgress {
  completed: ChapterId[];
}

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: "toll-garden",
    number: "01",
    name: "THE TOLL GARDEN",
    idea: "FREE DATA INTO AN OPEN FORMAT",
    sceneKey: "garden",
  },
  {
    id: "compute-foundry",
    number: "02",
    name: "COMPUTE FOUNDRY",
    idea: "CHOOSE THE RIGHT ENGINE FOR THE JOB",
    sceneKey: "foundry",
  },
  {
    id: "context-archive",
    number: "03",
    name: "CONTEXT ARCHIVE",
    idea: "GIVE AGENTS LINEAGE AND MEANING",
  },
  {
    id: "policy-gardens",
    number: "04",
    name: "POLICY GARDENS",
    idea: "OPEN DOES NOT MEAN UNGOVERNED",
  },
  {
    id: "gateway-tower",
    number: "05",
    name: "GATEWAY TOWER",
    idea: "ONE INTERFACE ACROSS EVERY ENGINE",
  },
] as const;

const STORAGE_KEY = "the-open-path-campaign-v1";

export function loadProgress(): CampaignProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { completed: [] };
    }

    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    const completed = Array.isArray(parsed.completed)
      ? parsed.completed.filter(isChapterId)
      : [];
    return { completed };
  } catch {
    return { completed: [] };
  }
}

export function completeChapter(chapterId: ChapterId): CampaignProgress {
  const progress = loadProgress();
  const chapterIndex = CHAPTERS.findIndex((chapter) => chapter.id === chapterId);
  const completedThroughChapter = CHAPTERS.slice(0, chapterIndex + 1).map(
    (chapter) => chapter.id,
  );

  for (const completedId of completedThroughChapter) {
    if (!progress.completed.includes(completedId)) {
      progress.completed.push(completedId);
    }
  }
  progress.completed = CHAPTERS.filter((chapter) =>
    progress.completed.includes(chapter.id),
  ).map((chapter) => chapter.id);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private browsing or storage restrictions should not block play.
  }
  return progress;
}

export function isChapterUnlocked(
  chapterIndex: number,
  progress: CampaignProgress,
): boolean {
  if (chapterIndex === 0) {
    return true;
  }
  return progress.completed.includes(CHAPTERS[chapterIndex - 1].id);
}

function isChapterId(value: unknown): value is ChapterId {
  return CHAPTERS.some((chapter) => chapter.id === value);
}
