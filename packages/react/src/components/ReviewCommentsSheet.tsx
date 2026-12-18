import React, { useId, useState, type ReactNode } from 'react';
import type { ReviewComment } from '@self-review/types';
import { MessageSquare, X } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useGuide } from '../context/GuideContext';
import { ComposerConcealedContext } from '../context/useReviewDrafts';
import { CommentSurfaceContext } from '../context/CommentSurfaceContext';
import { cn } from '../lib/utils';
import { LiquidGlass } from './ui/liquid-glass';
import { Button } from './ui/button';
import { ReviewLevelCommentsPart } from './ReviewLevelCommentsPart';
import { InlineCommentsPart } from './InlineCommentsPart';

export interface ReviewCommentsSheetProps {
  /** Close and leave focus to the opener. */
  onClose: () => void;
  /** Close and go to a file or line comment in the diff. */
  onJumpToComment: (comment: ReviewComment) => void;
  className?: string;
}

/**
 * The Review comments sheet over the dock, in every mode: the review-level
 * threads ("Review"), then the file and line threads ("Inline"). It is always
 * mounted, so it can morph in and out of the dock; while closed it is hidden,
 * inert and its glass filters nothing. Its content mounts on first open and
 * stays while it closes; composers in it then count as hidden. Inline threads
 * also show in the diff, so the sheet is its own comment surface.
 */
export const ReviewCommentsSheet = React.forwardRef<HTMLElement, ReviewCommentsSheetProps>(
  function ReviewCommentsSheet({ onClose, onJumpToComment, className }, ref) {
    const { t } = useLocalization();
    const { commentsSheetOpen: open, commentsSheetId } = useGuide();
    const headingId = useId();
    const [opened, setOpened] = useState(open);
    if (open && !opened) setOpened(true);

    return (
      <LiquidGlass
        as='section'
        ref={ref}
        id={commentsSheetId || undefined}
        variant='sheet'
        active={open}
        aria-labelledby={headingId}
        aria-hidden={open ? undefined : true}
        // `|| undefined`: React 18 renders `inert={false}` as an inert attribute.
        inert={!open || undefined}
        data-open={open}
        data-dock-sheet=''
        data-testid='review-comments-sheet'
        className={cn('dock-sheet rounded-[1.75rem]', className)}
      >
        {opened && (
          <CommentSurfaceContext.Provider value='sheet'>
            <ComposerConcealedContext.Provider value={!open}>
              <div className='dock-sheet-body overflow-y-auto overscroll-contain rounded-[inherit] px-6 pt-5 pb-6'>
                <div className='mb-3 flex items-center gap-3'>
                  <h2
                    id={headingId}
                    className='flex items-center gap-2 text-title text-glass-label'
                  >
                    <MessageSquare
                      className='size-4 shrink-0 text-glass-label-secondary'
                      aria-hidden='true'
                    />
                    {t('Review comments')}
                  </h2>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon-sm'
                    className='ms-auto rounded-full text-glass-label-secondary hover:bg-glass-label/7 hover:text-glass-label'
                    aria-label={t('Close')}
                    title={t('Close')}
                    aria-keyshortcuts='Escape'
                    data-sheet-close=''
                    onClick={onClose}
                  >
                    <X aria-hidden='true' />
                  </Button>
                </div>
                <div className='flex flex-col gap-5'>
                  <CommentsSheetPart title={t('Review')} testId='review-comments-sheet-review'>
                    <ReviewLevelCommentsPart />
                  </CommentsSheetPart>
                  <CommentsSheetPart title={t('Inline')} testId='review-comments-sheet-inline'>
                    <InlineCommentsPart onJump={onJumpToComment} />
                  </CommentsSheetPart>
                </div>
              </div>
            </ComposerConcealedContext.Provider>
          </CommentSurfaceContext.Provider>
        )}
      </LiquidGlass>
    );
  }
);

/** One part of the sheet under its heading. */
function CommentsSheetPart({
  title,
  testId,
  children,
}: {
  title: string;
  testId: string;
  children?: ReactNode;
}) {
  return (
    <div data-testid={testId}>
      <h3 className='text-headline text-glass-label'>{title}</h3>
      {children}
    </div>
  );
}
