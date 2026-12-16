import type {
  DiffFile,
  DiffHunk,
  GuideLineRange,
  GuideNote,
  ResolvedGuideGroup,
  ResolvedGuideSlice,
} from '@self-review/types';
import { diffFilePath } from './diff-path';

/** Name of the trailing chapter when the payload has no implicit group of its own. */
const IMPLICIT_CHAPTER_NAME = 'Everything else';

/** The diff line a note follows: `file.hunks[hunkIndex].lines[lineIndex]`. */
export interface GuideNoteAnchor {
  hunkIndex: number;
  lineIndex: number;
}

/**
 * A guide note placed in its chapter slice. `id` is deterministic,
 * `${groupIndex}:${path}:${side}:${line}`, with `#n` appended to the n-th
 * repeat of the same key in one chapter. It identifies the note's check.
 */
export type GuideChapterNote = GuideNote & { id: string } & (
    | { anchor: GuideNoteAnchor; fallbackToTop: false }
    /** The slice shows no line with this anchor (a stale guide): show the note at its top. */
    | { anchor: null; fallbackToTop: true }
  );

/** One file of a chapter, limited to the hunks the chapter owns. */
export interface GuideChapterSlice {
  file: DiffFile;
  /**
   * Ascending indexes into `file.hunks`. Empty only for a file without
   * hunks (binary, empty, or not loaded yet), which the slice shows whole.
   */
  hunkIndexes: number[];
  /** Guide-authored one-liner; absent in the implicit chapter. */
  description?: string;
  /** In guide order; empty in the implicit chapter. */
  notes: GuideChapterNote[];
  /** Ascending indexes of the other chapters that show part of this file. */
  alsoIn: number[];
}

/** One step of the walkthrough. Its position in the chapter list is its chapter index. */
export interface GuideChapter {
  name: string;
  rationale?: string;
  /** True only for the trailing chapter of everything no slice claimed. */
  implicit: boolean;
  /**
   * Index of the source group in the payload. Absent only for a synthesized
   * implicit chapter. Accent colors and check IDs key off it.
   */
  groupIndex?: number;
  /** In guide order; never empty. */
  slices: GuideChapterSlice[];
}

interface DraftSlice {
  filePosition: number;
  hunkIndexes: number[];
  source?: ResolvedGuideSlice;
}

interface DraftChapter {
  name: string;
  rationale?: string;
  implicit: boolean;
  groupIndex?: number;
  slices: DraftSlice[];
}

/** Whether a hunk's span on one side meets the range. An empty span counts as its start line. */
function spanMeets(start: number, length: number, range: GuideLineRange): boolean {
  const end = start + Math.max(length, 1) - 1;
  return start <= range.end && end >= range.start;
}

function sliceCovers(slice: ResolvedGuideSlice, hunk: DiffHunk): boolean {
  if (!slice.newLines && !slice.oldLines) return true;
  return (
    (slice.newLines !== undefined && spanMeets(hunk.newStart, hunk.newLines, slice.newLines)) ||
    (slice.oldLines !== undefined && spanMeets(hunk.oldStart, hunk.oldLines, slice.oldLines))
  );
}

/** Tracks which hunks, and which hunkless files, a slice has already claimed. */
function createClaims(files: DiffFile[]) {
  const hunks = files.map(file => file.hunks.map(() => false));
  const hunkless = files.map(() => false);
  return {
    /** The hunks the slice takes from the file, or null when it takes nothing. */
    claim(filePosition: number, slice: ResolvedGuideSlice): number[] | null {
      const file = files[filePosition];
      if (file.hunks.length === 0) {
        // Hunks not loaded yet are unknown, so every slice naming the file shows it.
        if (hunkless[filePosition] && file.contentLoaded !== false) return null;
        hunkless[filePosition] = true;
        return [];
      }
      const claimed = hunks[filePosition];
      const taken = file.hunks.flatMap((hunk, index) =>
        !claimed[index] && sliceCovers(slice, hunk) ? [index] : []
      );
      taken.forEach(index => (claimed[index] = true));
      return taken.length > 0 ? taken : null;
    },
    /** Every hunk no slice claimed, as whole-diff-order slices. */
    leftovers(): DraftSlice[] {
      return files.flatMap((file, filePosition) => {
        if (file.hunks.length === 0) {
          return hunkless[filePosition] ? [] : [{ filePosition, hunkIndexes: [] }];
        }
        const hunkIndexes = hunks[filePosition].flatMap((claimed, i) => (claimed ? [] : [i]));
        return hunkIndexes.length > 0 ? [{ filePosition, hunkIndexes }] : [];
      });
    },
  };
}

function findAnchor(
  file: DiffFile,
  hunkIndexes: number[],
  note: GuideNote
): GuideNoteAnchor | null {
  for (const hunkIndex of hunkIndexes) {
    const lineIndex = file.hunks[hunkIndex].lines.findIndex(
      line => (note.side === 'new' ? line.newLineNumber : line.oldLineNumber) === note.line
    );
    if (lineIndex >= 0) return { hunkIndex, lineIndex };
  }
  return null;
}

function placeNotes(
  file: DiffFile,
  hunkIndexes: number[],
  notes: GuideNote[],
  groupIndex: number | undefined,
  idCounts: Map<string, number>
): GuideChapterNote[] {
  return notes.map((note): GuideChapterNote => {
    const key = `${groupIndex}:${diffFilePath(file)}:${note.side}:${note.line}`;
    const repeat = idCounts.get(key) ?? 0;
    idCounts.set(key, repeat + 1);
    const id = repeat === 0 ? key : `${key}#${repeat}`;
    const anchor = findAnchor(file, hunkIndexes, note);
    return anchor
      ? { ...note, id, anchor, fallbackToTop: false }
      : { ...note, id, anchor: null, fallbackToTop: true };
  });
}

/**
 * Split the diff into chapters at hunk level. Pure and deterministic.
 *
 * Slices are matched in guide order. A slice without a range claims every
 * unclaimed hunk of its file; a ranged slice claims each unclaimed hunk whose
 * new or old span meets its range. A file without hunks belongs whole to the
 * first slice that names it, unless its hunks are not loaded yet. Slices that
 * claim nothing, and chapters left without slices, are dropped. Every hunk no
 * slice claims lands in a trailing implicit chapter, in diff order, so the
 * chapters together show each hunk of the diff exactly once.
 *
 * The payload's implicit group only lends its name and index to that
 * chapter: the sweep rebuilds its content.
 */
export function partitionGuideChapters(
  files: DiffFile[],
  groups: ResolvedGuideGroup[]
): GuideChapter[] {
  if (groups.length === 0) return [];

  const positionsByPath = new Map<string, number[]>();
  files.forEach((file, position) => {
    const path = diffFilePath(file);
    const positions = positionsByPath.get(path) ?? [];
    positions.push(position);
    positionsByPath.set(path, positions);
  });

  const claims = createClaims(files);
  const drafts: DraftChapter[] = [];
  let implicit: DraftChapter = { name: IMPLICIT_CHAPTER_NAME, implicit: true, slices: [] };

  groups.forEach((group, groupIndex) => {
    if (group.implicit) {
      implicit = { name: group.name, implicit: true, groupIndex, slices: [] };
      return;
    }
    const slices = group.slices.flatMap(source =>
      (positionsByPath.get(source.path) ?? []).flatMap(filePosition => {
        const hunkIndexes = claims.claim(filePosition, source);
        return hunkIndexes ? [{ filePosition, hunkIndexes, source }] : [];
      })
    );
    if (slices.length > 0) {
      drafts.push({
        name: group.name,
        rationale: group.rationale,
        implicit: false,
        groupIndex,
        slices,
      });
    }
  });

  implicit.slices = claims.leftovers();
  if (implicit.slices.length > 0) drafts.push(implicit);

  const chaptersByFile = files.map(() => [] as number[]);
  drafts.forEach((draft, chapterIndex) => {
    for (const { filePosition } of draft.slices) {
      const owners = chaptersByFile[filePosition];
      if (owners[owners.length - 1] !== chapterIndex) owners.push(chapterIndex);
    }
  });

  return drafts.map((draft, chapterIndex) => {
    const idCounts = new Map<string, number>();
    return {
      name: draft.name,
      rationale: draft.rationale,
      implicit: draft.implicit,
      groupIndex: draft.groupIndex,
      slices: draft.slices.map(({ filePosition, hunkIndexes, source }) => {
        const file = files[filePosition];
        return {
          file,
          hunkIndexes,
          description: source?.description,
          notes: placeNotes(file, hunkIndexes, source?.notes ?? [], draft.groupIndex, idCounts),
          alsoIn: chaptersByFile[filePosition].filter(index => index !== chapterIndex),
        };
      }),
    };
  });
}
