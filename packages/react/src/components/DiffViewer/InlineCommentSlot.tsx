import React from 'react';
import type { ReviewComment } from '@self-review/types';
import { CommentThreads } from '../Comments/CommentThreads';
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
        <div className={`px-3 py-2 font-sans text-body${indentClass ? ` ${indentClass}` : ''}`}>
          <CommentThreads comments={commentsToRender} getOriginalCode={getOriginalCodeForComment} />
        </div>
      )}
      {showCommentInput && commentRange && (
        <div
          // Room around the glass composer card, which floats over the content.
          className={`px-3 py-2.5 font-sans text-body${indentClass ? ` ${indentClass}` : ''}`}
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
