import type { DiffFile, DiffLine } from '@self-review/types';
import type { GuideChapterNote } from '../../../../core/src/guide-chapters';

export interface GuideNotePlacement {
  /** Notes whose line the slice does not show, in guide order, for the top of the slice. */
  top: GuideChapterNote[];
  /** Notes in guide order after each anchor line, keyed by the line object. */
  after: ReadonlyMap<DiffLine, GuideChapterNote[]>;
}

/** Resolves note anchors to the file's current line objects. Pure. */
export function placeGuideNotes(
  file: DiffFile,
  notes: readonly GuideChapterNote[]
): GuideNotePlacement {
  const top: GuideChapterNote[] = [];
  const after = new Map<DiffLine, GuideChapterNote[]>();
  for (const note of notes) {
    const line = note.anchor && file.hunks[note.anchor.hunkIndex]?.lines[note.anchor.lineIndex];
    if (!line) {
      top.push(note);
      continue;
    }
    const list = after.get(line);
    if (list) list.push(note);
    else after.set(line, [note]);
  }
  return { top, after };
}

/** The notes after one split row: its old line's, then its new line's, once for a shared line. */
export function splitRowNotes(
  placement: GuideNotePlacement,
  oldLine: DiffLine | null,
  newLine: DiffLine | null
): GuideChapterNote[] {
  const before = (oldLine && placement.after.get(oldLine)) || [];
  if (newLine === oldLine) return before;
  const later = (newLine && placement.after.get(newLine)) || [];
  return before.length === 0 ? later : [...before, ...later];
}
