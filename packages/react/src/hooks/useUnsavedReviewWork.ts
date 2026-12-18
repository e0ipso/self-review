import { useEffect, useRef, useState } from 'react';
import type { FileReviewState, ReviewComment } from '@self-review/types';
import { useReviewFiles, useReviewLevelComments } from '../context/ReviewContext';
import { useReviewDraftWork } from './useReviewDraft';

interface Feedback {
  files: FileReviewState[];
  reviewLevelComments: ReviewComment[];
}

function changedFeedback(before: Feedback, after: Feedback): boolean {
  // A replaced session starts a fresh empty list; only a list with threads is feedback.
  const reviewLevel = before.reviewLevelComments.length + after.reviewLevelComments.length > 0;
  if (reviewLevel && before.reviewLevelComments !== after.reviewLevelComments) return true;
  const byPath = new Map(after.files.map(file => [file.path, file]));
  return before.files.some(file => {
    const next = byPath.get(file.path);
    return next !== undefined && (next.viewed !== file.viewed || next.comments !== file.comments);
  });
}

/**
 * True once this mounted review holds work a close would lose: drafts, comments, viewed flags,
 * or a change to resumed feedback. Sticky, so removing the last comment still counts as work.
 */
export function useUnsavedReviewWork(): boolean {
  const drafts = useReviewDraftWork();
  const files = useReviewFiles();
  const reviewLevelComments = useReviewLevelComments();
  const previous = useRef<Feedback>({ files, reviewLevelComments });
  const [changed, setChanged] = useState(false);
  const hasWork =
    reviewLevelComments.length > 0 || files.some(file => file.viewed || file.comments.length > 0);
  useEffect(() => {
    const before = previous.current;
    const after = { files, reviewLevelComments };
    previous.current = after;
    if (!changed && (hasWork || changedFeedback(before, after))) setChanged(true);
  }, [files, reviewLevelComments, hasWork, changed]);
  return drafts || changed || hasWork;
}
