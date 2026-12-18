import { useMemo } from 'react';
import {
  useDiffReview,
  useProgressReview,
  useReviewLevelCommentCount,
} from '../context/ReviewContext';
import { diffFilePath } from '../utils/diff-path';

export interface CommentTotals {
  /** Review-level threads plus those on visible files. */
  total: number;
  reviewLevel: number;
  /** Threads on visible files. */
  inline: number;
  /** Visible files with at least one thread. */
  files: number;
}

/**
 * The one comment count of the review, shared by the status bar and the dock. Files hidden by
 * the configuration (untracked files) do not count.
 */
export function useCommentTotals(): CommentTotals {
  const { diffFiles } = useDiffReview();
  const summaries = useProgressReview();
  const reviewLevel = useReviewLevelCommentCount();
  return useMemo(() => {
    const paths = new Set(diffFiles.map(diffFilePath));
    const visible = summaries.filter(summary => paths.has(summary.path));
    const inline = visible.reduce((sum, summary) => sum + summary.commentCount, 0);
    const files = visible.filter(summary => summary.commentCount > 0).length;
    return { total: reviewLevel + inline, reviewLevel, inline, files };
  }, [diffFiles, summaries, reviewLevel]);
}
