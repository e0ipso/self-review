import { useMemo } from 'react';
import {
  useDiffReview,
  useProgressReview,
  useReviewLevelCommentCount,
} from '../context/ReviewContext';
import type { FileProgressSummary } from '../context/review-session-indexes';
import { diffFilePath } from '../utils/diff-path';

export interface CommentTotals {
  /** Every thread shown to the reviewer: review-level plus those on visible files. */
  total: number;
  reviewLevel: number;
  /** Threads on visible files. */
  inline: number;
  /** Visible files with at least one thread. */
  files: number;
}

/** Files hidden by the configuration (untracked files) do not count. */
export function selectCommentTotals(
  summaries: readonly FileProgressSummary[],
  visiblePaths: ReadonlySet<string>,
  reviewLevel: number
): CommentTotals {
  const visible = summaries.filter(summary => visiblePaths.has(summary.path));
  const inline = visible.reduce((sum, summary) => sum + summary.commentCount, 0);
  const files = visible.filter(summary => summary.commentCount > 0).length;
  return { total: reviewLevel + inline, reviewLevel, inline, files };
}

/** The one comment count of the review, shared by the status bar and the dock. */
export function useCommentTotals(): CommentTotals {
  const { diffFiles } = useDiffReview();
  const summaries = useProgressReview();
  const reviewLevel = useReviewLevelCommentCount();
  const visiblePaths = useMemo(() => new Set(diffFiles.map(diffFilePath)), [diffFiles]);
  return useMemo(
    () => selectCommentTotals(summaries, visiblePaths, reviewLevel),
    [summaries, visiblePaths, reviewLevel]
  );
}
