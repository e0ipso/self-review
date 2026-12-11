import { useLocalization } from '../../localization/LocalizationContext';
import { ReviewMarkdown } from '../ReviewMarkdown';
import React, { useState } from 'react';
import type { Reply } from '@self-review/types';
import { useReviewCommands } from '../../context/ReviewContext';
import { useOptionalDeletionUndo } from '../../context/DeletionUndoContext';
import { Button } from '../ui/button';
import { Pencil, Trash2, Bot, User } from 'lucide-react';
import ReplyInput from './ReplyInput';
import { AttachmentImage } from './AttachmentImage';

/**
 * Markdown body styling shared by a comment body and a reply body. A reply is
 * the same prose in the same gutter, so it must render identically; the string
 * lives here rather than in `CommentDisplay` only to keep the import direction
 * `CommentDisplay -> ReplyDisplay` acyclic.
 */
export const PROSE_CLASSES = [
  'text-body text-label wrap-anywhere',
  '[&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5 [&_hr]:my-2 [&_hr]:border-separator',
  '[&_h1]:my-2 [&_h1]:text-title [&_h2]:my-2 [&_h2]:text-headline [&_h3]:my-2 [&_h3]:font-semibold',
  '[&_code]:rounded-sm [&_code]:bg-code-block [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-callout',
  '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-code-block [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_a]:text-link [&_a]:underline',
  '[&_table]:border-collapse [&_th]:border [&_th]:border-separator [&_th]:px-2 [&_th]:py-1 [&_th]:text-start [&_td]:border [&_td]:border-separator [&_td]:px-2 [&_td]:py-1',
  '[&_blockquote]:border-s-2 [&_blockquote]:border-separator [&_blockquote]:ps-3 [&_blockquote]:text-label-secondary',
].join(' ');

export interface ReplyDisplayProps {
  commentId: string;
  reply: Reply;
}

/**
 * One conversation turn under a comment.
 *
 * Deliberately thin: no category, severity, confidence or suggestion, because
 * all four belong to the finding and the finding is the root comment. Edit and
 * delete are ungated exactly as they are on root comments — the human owns the
 * document, whoever authored the turn.
 */
export default function ReplyDisplay({ commentId, reply }: ReplyDisplayProps) {
  const { t } = useLocalization();
  const { deleteReply } = useReviewCommands();
  const undo = useOptionalDeletionUndo();
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <ReplyInput
        commentId={commentId}
        existingReply={reply}
        onCancel={() => setIsEditing(false)}
        onSubmit={() => setIsEditing(false)}
      />
    );
  }

  return (
    <div
      // A *named* group: the comment container above is a bare `group`, so an
      // unnamed group here would reveal every reply's controls at once.
      className='group/reply border-t border-separator pt-1.5 first:border-t-0'
      data-testid={`reply-${reply.id}`}
    >
      <div className='flex min-h-6 items-center justify-between gap-2 px-3'>
        <span
          className='flex min-w-0 max-w-48 items-center gap-1 font-semibold text-label'
          title={reply.author ?? t('You')}
        >
          {reply.author ? (
            <Bot className='size-3.5 shrink-0 text-label-secondary' aria-hidden='true' />
          ) : (
            <User className='size-3.5 shrink-0 text-label-secondary' aria-hidden='true' />
          )}
          <span className='truncate'>{reply.author ?? t('You')}</span>
        </span>
        <div className='flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover/reply:opacity-100 focus-within:opacity-100'>
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={() => setIsEditing(true)}
            data-testid={`edit-reply-btn-${reply.id}`}
            className='text-label-secondary hover:text-label'
          >
            <Pencil aria-hidden='true' />
            <span className='sr-only'>{t('Edit reply')}</span>
          </Button>
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={() =>
              undo ? undo.deleteReply(commentId, reply) : deleteReply(commentId, reply.id)
            }
            data-testid={`delete-reply-btn-${reply.id}`}
            className='text-label-secondary hover:text-danger'
          >
            <Trash2 aria-hidden='true' />
            <span className='sr-only'>{t('Delete reply')}</span>
          </Button>
        </div>
      </div>

      <div className={`px-3 pb-2 ${PROSE_CLASSES}`}>
        <ReviewMarkdown>{reply.body}</ReviewMarkdown>
      </div>

      {reply.attachments && reply.attachments.length > 0 && (
        <div className='flex gap-2 flex-wrap px-3 pb-2'>
          {reply.attachments.map(att => (
            <AttachmentImage key={att.id} attachment={att} />
          ))}
        </div>
      )}
    </div>
  );
}
