import { useLocalization } from '../../localization/LocalizationContext';
import { ReviewMarkdown } from '../ReviewMarkdown';
import React, { useContext, useId } from 'react';
import { ReviewedMedia } from '../ReviewedMedia/ReviewedImage';
import type { ReviewComment } from '@self-review/types';
import { Button } from '../ui/button';
import { Reply as ReplyIcon } from 'lucide-react';
import { ContextMenuArea, ContextMenuItem, ContextMenuSeparator } from '../ui/context-menu';
import { CommentHeader } from './CommentHeader';
import { useCommentThread } from './useCommentThread';
import CommentInput from './CommentInput';
import ReplyInput from './ReplyInput';
import ReplyDisplay, { PROSE_CLASSES } from './ReplyDisplay';
import SuggestionBlock from './SuggestionBlock';
import { AttachmentImage } from './AttachmentImage';
import { ComposerConcealedContext } from '../../context/useReviewDrafts';
import { useSurfaceTestId } from '../../context/CommentSurfaceContext';

export interface CommentDisplayProps {
  comment: ReviewComment;
  /** Code currently visible for the comment's range; replaces a recorded original when given. */
  originalCode?: string;
  /** False when part of the range is in a gap between hunks: keeps the recorded original, marks it. */
  anchorFullyVisible?: boolean;
  /** Shows the location as a link that goes to the comment in the diff. */
  onJump?: () => void;
}

export default function CommentDisplay({
  comment,
  originalCode: originalCodeProp,
  anchorFullyVisible = true,
  onJump,
}: CommentDisplayProps) {
  const { t } = useLocalization();
  const testId = useSurfaceTestId();
  const contentId = useId();
  const {
    isEditing,
    startEditing,
    finishEditing,
    isReplying,
    startReplying,
    finishReplying,
    isCollapsed,
    toggleCollapse,
    deleteThread,
  } = useCommentThread(comment);
  // A concealing ancestor, such as a closed sheet, also hides this thread's composers.
  const concealed = useContext(ComposerConcealedContext) || isCollapsed;

  const originalCode = originalCodeProp ?? comment.suggestion?.originalCode;

  if (isEditing) {
    return (
      <div className='px-3 py-2'>
        <CommentInput
          filePath={comment.filePath}
          lineRange={comment.lineRange}
          onCancel={finishEditing}
          onSubmit={finishEditing}
          existingComment={comment}
          originalCode={originalCode}
        />
      </div>
    );
  }

  return (
    <div
      className='group font-sans text-body text-label'
      data-testid={testId(`comment-${comment.id}`)}
    >
      {/* The header owns the context menu: the body may hold a reply editor, which keeps
          the browser's own text menu. */}
      <ContextMenuArea
        render={<div />}
        menu={
          <>
            <ContextMenuItem onClick={startEditing}>{t('Edit')}</ContextMenuItem>
            <ContextMenuItem onClick={startReplying}>{t('Reply')}</ContextMenuItem>
            <ContextMenuItem onClick={toggleCollapse}>
              {t(isCollapsed ? 'Expand' : 'Collapse')}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem destructive onClick={deleteThread}>
              {t('Delete')}
            </ContextMenuItem>
          </>
        }
      >
        <CommentHeader
          comment={comment}
          contentId={contentId}
          isCollapsed={isCollapsed}
          anchorFullyVisible={anchorFullyVisible}
          onEdit={startEditing}
          onDelete={deleteThread}
          onToggleCollapse={toggleCollapse}
          onJump={onJump}
        />
      </ContextMenuArea>

      <ReviewedMedia documentPath={comment.filePath || undefined}>
        <div id={contentId} hidden={isCollapsed}>
          <ComposerConcealedContext.Provider value={concealed}>
            <div className={`px-3 pb-2 ${PROSE_CLASSES}`}>
              <ReviewMarkdown>{comment.body}</ReviewMarkdown>
            </div>

            {comment.suggestion && (
              <div className='px-3 pb-3'>
                <SuggestionBlock
                  suggestion={comment.suggestion}
                  filePath={comment.filePath}
                  lineRange={comment.lineRange}
                />
              </div>
            )}

            {comment.attachments && comment.attachments.length > 0 && (
              <div className='flex gap-2 flex-wrap px-3 pb-3'>
                {comment.attachments.map(att => (
                  <AttachmentImage key={att.id} attachment={att} />
                ))}
              </div>
            )}

            {/* Keep thread editors and Apply state mounted while disclosure hides the region. */}
            {comment.replies && comment.replies.length > 0 && (
              // A soft divider inset to the text column, not a full-width hairline.
              <div
                className='relative pt-1 before:absolute before:inset-x-3 before:top-0 before:border-t before:border-separator'
                data-testid={testId(`thread-${comment.id}`)}
              >
                {comment.replies.map(reply => (
                  <ReplyDisplay key={reply.id} commentId={comment.id} reply={reply} />
                ))}
              </div>
            )}

            {isReplying ? (
              <div className='px-3 pt-1 pb-3'>
                <ReplyInput
                  commentId={comment.id}
                  onCancel={finishReplying}
                  onSubmit={finishReplying}
                />
              </div>
            ) : (
              <div className='px-2 pb-2'>
                <Button
                  variant='glass'
                  size='sm'
                  onClick={startReplying}
                  data-testid={testId(`reply-btn-${comment.id}`)}
                >
                  <ReplyIcon aria-hidden='true' />
                  {t('Reply')}
                </Button>
              </div>
            )}
          </ComposerConcealedContext.Provider>
        </div>
      </ReviewedMedia>
    </div>
  );
}
