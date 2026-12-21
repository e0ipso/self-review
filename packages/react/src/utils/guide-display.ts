import type { DiffFile } from '@self-review/types';
import type { GuideChapter, GuideChapterSlice } from '../../../core/src/guide-chapters';

/**
 * Presentation mode for the file tree when a walkthrough guide is loaded.
 * `flat` is exactly today's ungrouped view; `guided` layers the guide's
 * ordered chapters on top of the same entries.
 */
export type GuideMode = 'guided' | 'flat';

/** Header rendered above a chapter's entries in the guided file tree. */
export interface GuideDisplayHeader {
  name: string;
  rationale?: string;
  implicit: boolean;
  /**
   * Position of the chapter in the chapter list. Stable under search
   * filtering, which omits emptied sections and shifts section positions,
   * so activation keys off it, not the section's position.
   */
  chapterIndex: number;
  /**
   * Index of the source group in the guide payload; numbering and accents
   * key off it. Absent only for a synthesized "Everything else" chapter.
   */
  groupIndex?: number;
}

/** One file tree entry, optionally annotated with the guide's one-liner. */
export interface GuideDisplayEntry {
  file: DiffFile;
  /** Guide-authored one-liner; absent for implicit-chapter files and flat mode. */
  description?: string;
  /** The chapter slice this entry shows; absent in flat mode. */
  slice?: GuideChapterSlice;
}

/** A run of entries under an optional chapter header. */
export interface GuideDisplaySection {
  header?: GuideDisplayHeader;
  entries: GuideDisplayEntry[];
}

/**
 * Derive the file tree display list from the (already search-filtered) diff
 * files, the chapters of the whole diff (`partitionGuideChapters`), and the
 * current mode.
 *
 * - Flat mode, or no chapters: a single headerless section with the files
 *   in input order — the identity layout, byte-for-byte today's tree.
 * - Guided mode: one section per chapter, one entry per chapter slice whose
 *   file is in `files`. A file split across chapters is listed under each.
 *   Sections whose files were all filtered out are omitted. `files` must
 *   come from the diff the chapters were built from; the partition already
 *   places every file in some chapter.
 *
 * Pure: no tolerance logic, no lookups outside its arguments.
 */
export function buildGuideDisplaySections(
  files: DiffFile[],
  chapters: GuideChapter[] | null,
  mode: GuideMode
): GuideDisplaySection[] {
  if (mode === 'flat' || !chapters || chapters.length === 0) {
    if (files.length === 0) return [];
    return [{ entries: files.map(file => ({ file })) }];
  }

  const visible = new Set(files);
  return chapters.flatMap((chapter, chapterIndex) => {
    const entries = chapter.slices
      .filter(slice => visible.has(slice.file))
      .map(slice => ({ file: slice.file, description: slice.description, slice }));
    if (entries.length === 0) return [];
    const { name, rationale, implicit, groupIndex } = chapter;
    return [{ header: { name, rationale, implicit, chapterIndex, groupIndex }, entries }];
  });
}
