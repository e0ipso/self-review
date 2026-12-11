import React from 'react';
import type { ReviewComment } from '@self-review/types';
import CommentDisplay from './CommentDisplay';

export interface CommentThreadsProps {
  comments: readonly ReviewComment[];
  /**
   * Code currently visible for a line comment's range, or `undefined` when part of the range is
   * outside the loaded diff. Without it, every anchor counts as fully visible.
   */
  getOriginalCode?: (comment: ReviewComment) => string | undefined;
}

/** Threads stacked in a comment band, separated by hairlines rather than boxed one by one. */
export function CommentThreads({ comments, getOriginalCode }: CommentThreadsProps) {
  return (
    <div className='divide-y divide-separator'>
      {comments.map(comment => {
        const visibleCode = getOriginalCode?.(comment);
        return (
          <CommentDisplay
            key={comment.id}
            comment={comment}
            originalCode={visibleCode}
            anchorFullyVisible={
              !getOriginalCode || comment.lineRange === null || visibleCode !== undefined
            }
          />
        );
      })}
    </div>
  );
}
