import { useCallback, useEffect, useRef } from 'react';
import type { LineRange, ReviewComment } from '@self-review/types';
import { useConfiguration } from '../context/ConfigContext';
import { useGuide } from '../context/GuideContext';
import { useDiffReview } from '../context/ReviewContext';
import { useReviewExpansion } from '../context/ReviewDisplayContext';
import { useOptionalDiffNavigation } from '../context/DiffNavigationContext';
import { fileHeaderControl } from '../hooks/useSheetFocus';
import { diffFilePath } from '../utils/diff-path';
import type { keyDiffEntries } from '../utils/diff-entry-keys';
import { guideChapterKey, type GuideChapterKey } from '../utils/guide-chapter-key';
import { useRevealLine, type LineReveal } from './DiffViewer/line-reveal';

type KeyedSection = ReturnType<typeof keyDiffEntries>[number];
type KeyedEntry = KeyedSection['entries'][number];

/** Where a comment shows: its file's entry, and the first line of a line comment. */
interface CommentTarget {
  path: string;
  entryKey?: string;
  line?: Pick<LineReveal, 'side' | 'line'>;
  /** The file's hunks are still to load, so each of its entries shows it whole. */
  loading: boolean;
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
 * else the file's first entry. A file split across chapters has one entry per chapter. With
 * "Show full file" on, the chapter's first entry of the file shows all of it and the others
 * only point to it.
 */
function commentTarget(
  sections: readonly KeyedSection[] | undefined,
  comment: ReviewComment,
  peeked: (chapter: GuideChapterKey, path: string) => boolean
): CommentTarget {
  const path = comment.filePath;
  const range = comment.lineRange;
  const line = range ? { side: range.side, line: range.start } : undefined;
  const entries = (sections ?? [])
    .flatMap(section => section.entries)
    .filter(entry => diffFilePath(entry.file) === path);
  const found = (line && entries.find(e => entryShows(e, line.side, line.line))) || entries[0];
  const section = found && sections?.find(candidate => candidate.entries.includes(found));
  const entry =
    section?.header && found.slice?.alsoIn.length && peeked(guideChapterKey(section.header), path)
      ? section.entries.find(candidate => diffFilePath(candidate.file) === path)
      : found;
  return { path, entryKey: entry?.key, line, loading: entry?.file.contentLoaded === false };
}

/**
 * Jumps from the comments sheet to a comment in the diff: closes the sheet and scrolls to the
 * comment's entry, which brings its chapter on stage. Once the stage is no longer inert,
 * `takePendingFocus` focuses the file, expands it and reveals the line. `sections` are the
 * Chapter Stage's keyed sections in Guided mode.
 */
export function useCommentJump(sections?: readonly KeyedSection[]) {
  const { setCommentsSheetOpen, isPeekExpanded } = useGuide();
  // Optional, as for FileSection: the diff also renders outside a navigation provider.
  const navigation = useOptionalDiffNavigation();
  const { setExpanded } = useReviewExpansion();
  const { diffFiles } = useDiffReview();
  const { config, updateConfig } = useConfiguration();
  const revealLine = useRevealLine();
  const pending = useRef<CommentTarget | null>(null);
  const hidden = useRef<ReviewComment | null>(null);
  const loading = useRef<{ comment: ReviewComment; entryKey?: string } | null>(null);

  const jumpToComment = useCallback(
    (comment: ReviewComment) => {
      if (
        !config.showUntracked &&
        !diffFiles.some(file => diffFilePath(file) === comment.filePath)
      ) {
        // Show New Files hides the file: show it, then jump once it renders.
        hidden.current = comment;
        updateConfig({ showUntracked: true });
        return;
      }
      const target = commentTarget(sections, comment, isPeekExpanded);
      pending.current = target;
      loading.current = target.loading ? { comment, entryKey: target.entryKey } : null;
      setCommentsSheetOpen(false);
      navigation?.scrollToFile(target.path, target.entryKey);
    },
    [
      config.showUntracked,
      diffFiles,
      updateConfig,
      sections,
      isPeekExpanded,
      setCommentsSheetOpen,
      navigation,
    ]
  );

  useEffect(() => {
    const comment = hidden.current;
    if (!comment || !config.showUntracked) return;
    hidden.current = null;
    jumpToComment(comment);
  }, [config.showUntracked, jumpToComment]);

  // Once a lazily loaded file's hunks arrive, the line may be in another chapter's slice.
  useEffect(() => {
    const jump = loading.current;
    if (!jump) return;
    const target = commentTarget(sections, jump.comment, isPeekExpanded);
    if (target.loading) return;
    loading.current = null;
    const { path, entryKey, line } = target;
    if (!line || entryKey === jump.entryKey) return;
    // After the stage's scroll to the entry, so the line keeps the last scroll.
    navigation?.scrollToFile(path, entryKey, () => revealLine({ path, entryKey, ...line }));
  }, [sections, isPeekExpanded, navigation, revealLine]);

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
