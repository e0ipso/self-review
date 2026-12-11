import { useEffect, useRef, useState } from 'react';
import type { FileReviewState } from '@self-review/types';
import { useReviewFiles } from '../context/ReviewContext';
import { useReviewDraftWork } from './useReviewDraft';

function changedFeedback(before: FileReviewState[], after: FileReviewState[]): boolean {
  const byPath = new Map(after.map(file => [file.path, file]));
  return before.some(file => {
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
  const previous = useRef(files);
  const [changed, setChanged] = useState(false);
  const hasWork = files.some(file => file.viewed || file.comments.length > 0);
  useEffect(() => {
    const before = previous.current;
    previous.current = files;
    if (!changed && (hasWork || changedFeedback(before, files))) setChanged(true);
  }, [files, hasWork, changed]);
  return drafts || changed || hasWork;
}
