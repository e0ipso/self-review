import { useMemo } from 'react';
import { useProgressReview, useReviewLevelCommentCount } from '../context/ReviewContext';

export interface CommentTotals {
  /** Review-level threads plus file and line threads. */
  total: number;
  reviewLevel: number;
  /** File and line threads. */
  inline: number;
  /** Files with at least one thread. */
  files: number;
}

/**
 * The one comment count of the review, shared by the status bar and the dock. Threads on files
 * Show New Files hides count too: the review saves them.
 */
export function useCommentTotals(): CommentTotals {
  const summaries = useProgressReview();
  const reviewLevel = useReviewLevelCommentCount();
  return useMemo(() => {
    const inline = summaries.reduce((sum, summary) => sum + summary.commentCount, 0);
    const files = summaries.filter(summary => summary.commentCount > 0).length;
    return { total: reviewLevel + inline, reviewLevel, inline, files };
  }, [summaries, reviewLevel]);
}
