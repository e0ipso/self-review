import type { DiffFile } from '@self-review/types';
import type { GuideChapter, GuideChapterNote } from '../../../core/src/guide-chapters';

/** A guide note with a check: a verification prompt the reviewer can tick. */
export interface GuideCheck {
  note: GuideChapterNote & { check: string };
  /** The chapter whose slice shows the note. */
  chapterIndex: number;
  /** The file of that slice. */
  file: DiffFile;
}

/** Every check of the chapters, in reading order. Pure. */
export function collectGuideChecks(chapters: GuideChapter[]): GuideCheck[] {
  return chapters.flatMap((chapter, chapterIndex) =>
    chapter.slices.flatMap(({ file, notes }) =>
      notes.flatMap(note =>
        note.check ? [{ note: { ...note, check: note.check }, chapterIndex, file }] : []
      )
    )
  );
}

/** Ticked checks among `checks`. IDs of checks the guide no longer has do not count. */
export function countCheckedGuideChecks(
  checks: GuideCheck[],
  checkedIds: ReadonlySet<string>
): number {
  return checks.filter(({ note }) => checkedIds.has(note.id)).length;
}
