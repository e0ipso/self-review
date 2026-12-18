import { useCallback, useRef } from 'react';
import type { LineRange, ReviewComment } from '@self-review/types';
import { useGuide } from '../context/GuideContext';
import { useReviewExpansion } from '../context/ReviewDisplayContext';
import { useOptionalDiffNavigation } from '../context/DiffNavigationContext';
import { fileHeaderControl } from '../hooks/useSheetFocus';
import { diffFilePath } from '../utils/diff-path';
import type { keyDiffEntries } from '../utils/diff-entry-keys';
import { useRevealLine, type LineReveal } from './DiffViewer/line-reveal';

type KeyedSection = ReturnType<typeof keyDiffEntries>[number];
type KeyedEntry = KeyedSection['entries'][number];

/** Where a comment shows: its file's entry, and the first line of a line comment. */
interface CommentTarget {
  path: string;
  entryKey?: string;
  line?: Pick<LineReveal, 'side' | 'line'>;
}

/** Whether an entry shows a line. A slice without parts shows its whole file, as does Flat mode. */
function entryShows({ file, slice }: KeyedEntry, side: LineRange['side'], line: number): boolean {
  if (!slice || slice.parts.length === 0) return true;
  return slice.parts.some(({ hunkIndex, start, end }) =>
    file.hunks[hunkIndex]?.lines
      .slice(start, end)
      .some(row => (side === 'old' ? row.oldLineNumber : row.newLineNumber) === line)
  );
}

/**
 * The entry that shows a comment: the one whose guide slice holds the comment's first line,
 * else the file's first entry. A file split across chapters has one entry per chapter.
 */
function commentTarget(
  sections: readonly KeyedSection[] | undefined,
  comment: ReviewComment
): CommentTarget {
  const path = comment.filePath;
  const range = comment.lineRange;
  const line = range ? { side: range.side, line: range.start } : undefined;
  const entries = (sections ?? [])
    .flatMap(section => section.entries)
    .filter(entry => diffFilePath(entry.file) === path);
  const entry = (line && entries.find(e => entryShows(e, line.side, line.line))) || entries[0];
  return { path, entryKey: entry?.key, line };
}

/**
 * Jumps from the comments sheet to a comment in the diff. The jump closes the sheet and scrolls
 * to the comment's entry, which brings its chapter on stage. Once the sheet has closed and the
 * stage is no longer inert, `takePendingFocus` (for `useSheetFocus`) focuses the file, expands
 * it and reveals the line. `sections` are the Chapter Stage's keyed sections in Guided mode.
 */
export function useCommentJump(sections?: readonly KeyedSection[]) {
  const { setCommentsSheetOpen } = useGuide();
  // Optional, as for FileSection: the diff also renders outside a navigation provider.
  const navigation = useOptionalDiffNavigation();
  const { setExpanded } = useReviewExpansion();
  const revealLine = useRevealLine();
  const pending = useRef<CommentTarget | null>(null);

  const jumpToComment = useCallback(
    (comment: ReviewComment) => {
      const target = commentTarget(sections, comment);
      pending.current = target;
      setCommentsSheetOpen(false);
      navigation?.scrollToFile(target.path, target.entryKey);
    },
    [sections, setCommentsSheetOpen, navigation]
  );

  // Runs after the stage's effects, so a fresh section has collapsed a viewed file by now:
  // expanding here wins.
  const takePendingFocus = useCallback(() => {
    const target = pending.current;
    pending.current = null;
    if (!target) return;
    fileHeaderControl(navigation?.getFileElement(target.path, target.entryKey) ?? null)?.focus({
      preventScroll: true,
    });
    setExpanded(target.path, true);
    if (target.line) revealLine({ path: target.path, entryKey: target.entryKey, ...target.line });
  }, [navigation, setExpanded, revealLine]);

  return { jumpToComment, takePendingFocus };
}
