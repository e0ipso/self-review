import React from 'react';
import type { ReviewComment } from '@self-review/types';
import CommentDisplay from '../Comments/CommentDisplay';
import CommentInput from '../Comments/CommentInput';

export interface InlineCommentSlotProps {
  commentsToRender: ReviewComment[];
  showCommentInput: boolean;
  commentRange: { start: number; end: number; side: 'old' | 'new' } | null;
  filePath: string;
  originalCode: string | undefined;
  onCancel: () => void;
  onSaved: () => void;
  indentClass?: string;
  /** `undefined` for a line comment means the range is not fully visible (see `extractOriginalCode`). */
  getOriginalCodeForComment?: (comment: ReviewComment) => string | undefined;
}

export function InlineCommentSlot({
  commentsToRender,
  showCommentInput,
  commentRange,
  filePath,
  originalCode,
  onCancel,
  onSaved,
  indentClass = '',
  getOriginalCodeForComment,
}: InlineCommentSlotProps) {
  if (!showCommentInput && commentsToRender.length === 0) return null;

  return (
    <>
      {commentsToRender.length > 0 && (
        <div
          className={`space-y-2 border-y border-separator bg-window/60 px-3 py-2 font-sans text-body${indentClass ? ` ${indentClass}` : ''}`}
        >
          {commentsToRender.map(comment => {
            const visibleCode = getOriginalCodeForComment?.(comment);
            return (
              <CommentDisplay
                key={comment.id}
                comment={comment}
                originalCode={visibleCode}
                anchorFullyVisible={
                  !getOriginalCodeForComment ||
                  comment.lineRange === null ||
                  visibleCode !== undefined
                }
              />
            );
          })}
        </div>
      )}
      {showCommentInput && commentRange && (
        <div
          className={`border-y border-separator bg-window/60 px-3 py-2 font-sans text-body${indentClass ? ` ${indentClass}` : ''}`}
        >
          <CommentInput
            filePath={filePath}
            lineRange={{
              side: commentRange.side,
              start: commentRange.start,
              end: commentRange.end,
            }}
            onCancel={onCancel}
            onSubmit={onSaved}
            originalCode={originalCode}
          />
        </div>
      )}
    </>
  );
}
