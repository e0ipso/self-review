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
  /** Shows each location as a link that goes to the comment in the diff. */
  onJump?: (comment: ReviewComment) => void;
}

/**
 * Each thread is an inset solid card on the content (no glass: threads are content). The card
 * surface is the `window/60` that `styles.tokens.test.ts` keeps distinct from guide notes. Hosts
 * pad the stack; they paint no band or hairlines around it.
 */

export function CommentThreads({ comments, getOriginalCode, onJump }: CommentThreadsProps) {
  return (
    <div className='space-y-2'>
      {comments.map(comment => {
        const visibleCode = getOriginalCode?.(comment);
        return (
          <div key={comment.id} className='comment-thread-card rounded-2xl bg-window/60'>
            <CommentDisplay
              comment={comment}
              originalCode={visibleCode}
              anchorFullyVisible={
                !getOriginalCode || comment.lineRange === null || visibleCode !== undefined
              }
              onJump={onJump && (() => onJump(comment))}
            />
          </div>
        );
      })}
    </div>
  );
}
