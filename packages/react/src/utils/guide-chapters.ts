import type {
  DiffFile,
  DiffHunk,
  DiffLine,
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

/** Lines `start` (inclusive) to `end` (exclusive) of `file.hunks[hunkIndex]`. */
export interface GuideHunkPart {
  hunkIndex: number;
  start: number;
  end: number;
}

/** One file of a chapter, limited to the hunks the chapter owns. */
export interface GuideChapterSlice {
  file: DiffFile;
  /**
   * Ascending indexes into `file.hunks` of the hunks the slice shows, whole
   * or in part. Empty only for a file without hunks (binary, empty, or not
   * loaded yet), which the slice shows whole.
   */
  hunkIndexes: number[];
  /**
   * The lines the slice shows, in diff order. Whole hunks, unless context
   * expansion merged hunks of different slices into one: then each slice
   * shows its part of it (`projectGuideChapters`). Empty exactly when
   * `hunkIndexes` is.
   */
  parts: GuideHunkPart[];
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

function wholeHunks(file: DiffFile, hunkIndexes: number[]): GuideHunkPart[] {
  return hunkIndexes.map(hunkIndex => ({
    hunkIndex,
    start: 0,
    end: file.hunks[hunkIndex].lines.length,
  }));
}

function findAnchor(
  file: DiffFile,
  parts: GuideHunkPart[],
  note: GuideNote
): GuideNoteAnchor | null {
  for (const { hunkIndex, start, end } of parts) {
    const lines = file.hunks[hunkIndex].lines;
    for (let lineIndex = start; lineIndex < end; lineIndex++) {
      const line = lines[lineIndex];
      if ((note.side === 'new' ? line.newLineNumber : line.oldLineNumber) === note.line) {
        return { hunkIndex, lineIndex };
      }
    }
  }
  return null;
}

function anchorNote(
  file: DiffFile,
  parts: GuideHunkPart[],
  note: GuideNote & { id: string }
): GuideChapterNote {
  const anchor = findAnchor(file, parts, note);
  return anchor
    ? { ...note, anchor, fallbackToTop: false }
    : { ...note, anchor: null, fallbackToTop: true };
}

function placeNotes(
  file: DiffFile,
  parts: GuideHunkPart[],
  notes: GuideNote[],
  groupIndex: number | undefined,
  idCounts: Map<string, number>
): GuideChapterNote[] {
  return notes.map(note => {
    const key = `${groupIndex}:${diffFilePath(file)}:${note.side}:${note.line}`;
    const repeat = idCounts.get(key) ?? 0;
    idCounts.set(key, repeat + 1);
    return anchorNote(file, parts, { ...note, id: repeat === 0 ? key : `${key}#${repeat}` });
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
        const parts = wholeHunks(file, hunkIndexes);
        return {
          file,
          hunkIndexes,
          parts,
          description: source?.description,
          notes: placeNotes(file, parts, source?.notes ?? [], draft.groupIndex, idCounts),
          alsoIn: chaptersByFile[filePosition].filter(index => index !== chapterIndex),
        };
      }),
    };
  });
}

/** A part of a current hunk and the slice that shows it: an index into the file's slices. */
interface OwnedPart extends GuideHunkPart {
  owner: number | undefined;
}

function changeKey(line: DiffLine): string | null {
  if (line.type === 'addition') return `new:${line.newLineNumber}`;
  if (line.type === 'deletion') return `old:${line.oldLineNumber}`;
  return null;
}

/**
 * Splits each hunk between the slices that own its changed lines. A cut
 * falls halfway through the unchanged lines between two owners' changes.
 */
function cutHunks(hunks: DiffHunk[], owners: Map<string, number>): OwnedPart[] {
  const parts = hunks.flatMap((hunk, hunkIndex) => {
    const pieces: OwnedPart[] = [];
    let owner: number | undefined;
    let start = 0;
    let lastChange = -1;
    hunk.lines.forEach((line, index) => {
      const key = changeKey(line);
      const next = key === null ? undefined : owners.get(key);
      if (next === undefined) return;
      if (owner !== undefined && next !== owner) {
        const cut = lastChange + 1 + Math.ceil((index - lastChange - 1) / 2);
        pieces.push({ hunkIndex, start, end: cut, owner });
        start = cut;
      }
      owner = next;
      lastChange = index;
    });
    pieces.push({ hunkIndex, start, end: hunk.lines.length, owner });
    return pieces;
  });
  // A hunk without a known change joins the slice before it, else the one after
  // it, else the first slice, so no line is left out.
  const fill = (ordered: OwnedPart[]) => {
    let known: number | undefined;
    for (const part of ordered) {
      part.owner ??= known;
      known = part.owner;
    }
  };
  fill(parts);
  fill([...parts].reverse());
  for (const part of parts) part.owner ??= 0;
  return parts;
}

/**
 * Moves chapters partitioned over the diff as loaded (`loaded`) onto the
 * diff's current hunks (`files`, parallel to `loaded`).
 *
 * Context expansion widens hunks and merges neighbors, so partitioning the
 * expanded hunks again could move a hunk into another chapter. Ownership
 * follows the changed lines instead, which expansion never alters: each one
 * stays with the slice that owned its loaded hunk, and expansion only adds
 * context around it. A hunk that merged the changes of several slices is cut
 * halfway through the unchanged lines between them, so every slice still
 * shows exactly its own changes. Pure; returns `chapters` while no hunk
 * changed.
 */
export function projectGuideChapters(
  chapters: GuideChapter[],
  loaded: DiffFile[],
  files: DiffFile[]
): GuideChapter[] {
  if (loaded.every((file, position) => file === files[position])) return chapters;

  const positions = new Map(loaded.map((file, position) => [file, position]));
  const partsBySlice = new Map<GuideChapterSlice, GuideHunkPart[]>();
  const slicesByPosition = new Map<number, GuideChapterSlice[]>();
  for (const slice of chapters.flatMap(chapter => chapter.slices)) {
    const position = positions.get(slice.file);
    if (position === undefined) continue;
    const { hunks } = files[position];
    if (slice.file.hunks === hunks || slice.file.hunks.length === 0 || hunks.length === 0) continue;
    slicesByPosition.set(position, [...(slicesByPosition.get(position) ?? []), slice]);
  }
  slicesByPosition.forEach((slices, position) => {
    const owners = new Map<string, number>();
    slices.forEach((slice, owner) => {
      for (const hunkIndex of slice.hunkIndexes) {
        for (const line of slice.file.hunks[hunkIndex].lines) {
          const key = changeKey(line);
          if (key !== null) owners.set(key, owner);
        }
      }
    });
    const parts = cutHunks(files[position].hunks, owners);
    slices.forEach((slice, owner) =>
      partsBySlice.set(
        slice,
        parts.flatMap(({ owner: partOwner, ...part }) => (partOwner === owner ? [part] : []))
      )
    );
  });

  return chapters.map(chapter => ({
    ...chapter,
    slices: chapter.slices.map(slice => {
      const position = positions.get(slice.file);
      const file = position === undefined ? slice.file : files[position];
      const parts = partsBySlice.get(slice);
      if (!parts) return file === slice.file ? slice : { ...slice, file };
      return {
        ...slice,
        file,
        parts,
        hunkIndexes: [...new Set(parts.map(part => part.hunkIndex))],
        notes: slice.notes.map(note => anchorNote(file, parts, note)),
      };
    }),
  }));
}
