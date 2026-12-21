import type {
  GuideChapter,
  GuideChapterSlice,
  GuideHunkPart,
} from '../../../core/src/guide-chapters';

/** A part of a split file and the chapter that shows it. */
export interface ChapterHunkPart extends GuideHunkPart {
  chapterIndex: number;
}

/** Another chapter that shows part of the same file. */
export interface GuideSplitLink {
  chapterIndex: number;
  name: string;
  /** Entry key of the file's section in that chapter, to scroll to it. */
  entryKey?: string;
}

/** What a file section in guided mode needs to present a file split across chapters. */
export interface GuideSplitFile {
  chapterIndex: number;
  /** Display name of the chapter on stage. */
  name: string;
  /** The other chapters that show the file, ascending. Never empty. */
  links: GuideSplitLink[];
  /** Every part of the file across its chapters, in diff order. Empty for a file without hunks. */
  fullParts: ChapterHunkPart[];
}

/**
 * Every part of a slice's file, across the chapters that show it, in diff
 * order. The chapters partition the file's lines, so the parts never overlap.
 */
export function fullFileParts(
  chapters: GuideChapter[],
  chapterIndex: number,
  slice: GuideChapterSlice
): ChapterHunkPart[] {
  return [chapterIndex, ...slice.alsoIn]
    .flatMap(owner =>
      (chapters[owner]?.slices ?? [])
        .filter(candidate => candidate.file === slice.file)
        .flatMap(candidate => candidate.parts.map(part => ({ ...part, chapterIndex: owner })))
    )
    .sort((a, b) => a.hunkIndex - b.hunkIndex || a.start - b.start);
}

/** Indexes of the parts that start a run of one chapter's parts. */
export function chapterRunStarts(parts: ChapterHunkPart[]): Set<number> {
  const starts = new Set<number>();
  parts.forEach((part, index) => {
    if (index === 0 || parts[index - 1].chapterIndex !== part.chapterIndex) starts.add(index);
  });
  return starts;
}

/** A split file's presentation state on stage, with its actions bound to the file. */
export interface GuideSplitEntry extends GuideSplitFile {
  /** Whether the section shows the full file instead of the chapter's parts. */
  peeked: boolean;
  /**
   * An earlier entry of the same chapter shows the same file. While peeked,
   * that entry shows the full file, and this one only points to it.
   */
  fullFileAbove: boolean;
  onTogglePeek: () => void;
  onJump: (link: GuideSplitLink) => void;
}
