import type {
  DiffFile,
  DiffHunk,
  DiffLine,
  GuideLineRange,
  GuideNote,
  GuideSide,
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
 * `${groupIndex}:${path}:${side}:${line}` with the index of the group that
 * wrote the note, and `#n` appended to the n-th repeat of that key in guide
 * order. It identifies the note's check.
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

/** The notes of a guide slice on one diff entry. `draft` is null when the slice claimed nothing. */
interface NoteSource {
  groupIndex: number;
  filePosition: number;
  notes: GuideNote[];
  draft: DraftSlice | null;
}

type IdentifiedNote = GuideNote & { id: string };

/** A hunk's inclusive span on one side. An empty span counts as its start line. */
function hunkSpan(hunk: DiffHunk, side: GuideSide): GuideLineRange {
  const [start, length] =
    side === 'new' ? [hunk.newStart, hunk.newLines] : [hunk.oldStart, hunk.oldLines];
  return { start, end: start + Math.max(length, 1) - 1 };
}

function rangesMeet(a: GuideLineRange, b: GuideLineRange): boolean {
  return a.start <= b.end && a.end >= b.start;
}

function sliceCovers(slice: ResolvedGuideSlice, hunk: DiffHunk): boolean {
  if (!slice.newLines && !slice.oldLines) return true;
  return (
    (slice.newLines !== undefined && rangesMeet(hunkSpan(hunk, 'new'), slice.newLines)) ||
    (slice.oldLines !== undefined && rangesMeet(hunkSpan(hunk, 'old'), slice.oldLines))
  );
}

/**
 * The hunk whose span on the note's side holds the note's line, else the
 * nearest one, the earlier on a tie. Diff hunks ascend on both sides, so a
 * binary search finds it. `hunks` is not empty.
 */
function nearestHunk(hunks: DiffHunk[], { side, line }: GuideNote): number {
  let low = 0;
  let high = hunks.length;
  // The first hunk whose span ends at or after the line.
  while (low < high) {
    const middle = (low + high) >> 1;
    if (hunkSpan(hunks[middle], side).end < line) low = middle + 1;
    else high = middle;
  }
  if (low === 0) return 0;
  if (low === hunks.length) return low - 1;
  const after = hunkSpan(hunks[low], side).start - line;
  if (after <= 0) return low;
  return line - hunkSpan(hunks[low - 1], side).end <= after ? low - 1 : low;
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

/** The row that shows each line of the parts, per side and line number. The first row wins. */
function indexLines(file: DiffFile, parts: GuideHunkPart[]) {
  const rows: Record<GuideSide, Map<number, GuideNoteAnchor>> = { new: new Map(), old: new Map() };
  const add = (side: GuideSide, line: number | null, anchor: GuideNoteAnchor) => {
    if (line !== null && !rows[side].has(line)) rows[side].set(line, anchor);
  };
  for (const { hunkIndex, start, end } of parts) {
    const lines = file.hunks[hunkIndex].lines;
    for (let lineIndex = start; lineIndex < end; lineIndex++) {
      const anchor = { hunkIndex, lineIndex };
      add('new', lines[lineIndex].newLineNumber, anchor);
      add('old', lines[lineIndex].oldLineNumber, anchor);
    }
  }
  return rows;
}

/**
 * Anchors each note to the row of the parts that shows its line, or to the
 * top of the slice. The rows are indexed once, so a slice costs its rows
 * plus its notes, however many notes miss.
 */
function anchorNotes(
  file: DiffFile,
  parts: GuideHunkPart[],
  notes: readonly IdentifiedNote[]
): GuideChapterNote[] {
  if (notes.length === 0) return [];
  const rows = indexLines(file, parts);
  return notes.map((note): GuideChapterNote => {
    const anchor = rows[note.side].get(note.line);
    return anchor
      ? { ...note, anchor, fallbackToTop: false }
      : { ...note, anchor: null, fallbackToTop: true };
  });
}

/**
 * Finds the slice that takes a moved note: the owner of the hunk that
 * `nearestHunk` picks, or the slice that shows a file without hunks whole.
 */
function noteHomes(files: DiffFile[], drafts: DraftChapter[]) {
  const byHunk = files.map(file => new Array<DraftSlice | undefined>(file.hunks.length));
  const whole = files.map((): DraftSlice | undefined => undefined);
  for (const slice of drafts.flatMap(draft => draft.slices)) {
    whole[slice.filePosition] ??= slice;
    for (const hunkIndex of slice.hunkIndexes) byHunk[slice.filePosition][hunkIndex] = slice;
  }
  return (filePosition: number, note: GuideNote): DraftSlice | undefined => {
    const { hunks } = files[filePosition];
    return hunks.length === 0
      ? whole[filePosition]
      : byHunk[filePosition][nearestHunk(hunks, note)];
  };
}

/**
 * Gives every note its ID, counted in guide order, and the slice that shows
 * it: its own, or for a slice that claimed nothing the one `noteHomes` finds.
 */
function placeNotes(
  files: DiffFile[],
  drafts: DraftChapter[],
  sources: NoteSource[]
): Map<DraftSlice, IdentifiedNote[]> {
  const placed = new Map<DraftSlice, IdentifiedNote[]>();
  const idCounts = new Map<string, number>();
  let homeOf: ReturnType<typeof noteHomes> | undefined;
  for (const { groupIndex, filePosition, notes, draft } of sources) {
    const path = diffFilePath(files[filePosition]);
    for (const note of notes) {
      const key = `${groupIndex}:${path}:${note.side}:${note.line}`;
      const repeat = idCounts.get(key) ?? 0;
      idCounts.set(key, repeat + 1);
      const home = draft ?? (homeOf ??= noteHomes(files, drafts))(filePosition, note);
      // Unreachable: the sweep gives every diff entry a slice. Skipping keeps
      // a broken invariant from failing the whole review over a guide note.
      if (!home) continue;
      const homeNotes = placed.get(home) ?? [];
      homeNotes.push({ ...note, id: repeat === 0 ? key : `${key}#${repeat}` });
      placed.set(home, homeNotes);
    }
  }
  return placed;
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
 * A dropped slice's notes stay while its file is in the diff. Each one moves
 * to the slice that owns the hunk whose span on the note's side holds its
 * line, else the nearest hunk (the earlier on a tie), or for a file without
 * hunks to the slice that shows it whole. The sweep gives every diff entry a
 * slice, so that slice exists. A moved note keeps the ID of the group that
 * wrote it and anchors like any other note: on its line when its new slice
 * shows that line, at the top of the slice otherwise. The notes of a slice
 * whose path is not in the diff go with the slice.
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
  const noteSources: NoteSource[] = [];
  let implicit: DraftChapter = { name: IMPLICIT_CHAPTER_NAME, implicit: true, slices: [] };

  groups.forEach((group, groupIndex) => {
    if (group.implicit) {
      implicit = { name: group.name, implicit: true, groupIndex, slices: [] };
      return;
    }
    const slices: DraftSlice[] = [];
    for (const source of group.slices) {
      for (const filePosition of positionsByPath.get(source.path) ?? []) {
        const hunkIndexes = claims.claim(filePosition, source);
        const draft = hunkIndexes ? { filePosition, hunkIndexes, source } : null;
        if (draft) slices.push(draft);
        noteSources.push({ groupIndex, filePosition, notes: source.notes, draft });
      }
    }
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

  const notesBySlice = placeNotes(files, drafts, noteSources);
  return drafts.map((draft, chapterIndex) => ({
    name: draft.name,
    rationale: draft.rationale,
    implicit: draft.implicit,
    groupIndex: draft.groupIndex,
    slices: draft.slices.map(slice => {
      const file = files[slice.filePosition];
      const parts = wholeHunks(file, slice.hunkIndexes);
      return {
        file,
        hunkIndexes: slice.hunkIndexes,
        parts,
        description: slice.source?.description,
        notes: anchorNotes(file, parts, notesBySlice.get(slice) ?? []),
        alsoIn: chaptersByFile[slice.filePosition].filter(index => index !== chapterIndex),
      };
    }),
  }));
}

/** A part of a current hunk and the slice that shows it: an index into the file's slices. */
interface OwnedPart extends GuideHunkPart {
  owner: number;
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
    const pieces: (GuideHunkPart & { owner: number | undefined })[] = [];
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
  const fill = (ordered: typeof parts) => {
    let known: number | undefined;
    for (const part of ordered) {
      part.owner ??= known;
      known = part.owner;
    }
  };
  fill(parts);
  fill([...parts].reverse());
  return parts.map(({ owner, ...part }) => ({ ...part, owner: owner ?? 0 }));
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
    const slices = slicesByPosition.get(position);
    if (slices) slices.push(slice);
    else slicesByPosition.set(position, [slice]);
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
    const partsByOwner = slices.map((): GuideHunkPart[] => []);
    for (const { owner, ...part } of cutHunks(files[position].hunks, owners)) {
      partsByOwner[owner].push(part);
    }
    slices.forEach((slice, owner) => partsBySlice.set(slice, partsByOwner[owner]));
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
        notes: anchorNotes(file, parts, slice.notes),
      };
    }),
  }));
}
