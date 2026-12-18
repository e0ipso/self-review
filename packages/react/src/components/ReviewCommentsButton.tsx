import React from 'react';
import { MessageSquare } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useGuide } from '../context/GuideContext';
import { useCommentTotals } from '../hooks/useCommentTotals';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

export interface ReviewCommentsButtonProps {
  /** Show the icon and the count only, for a dock that also holds other controls. */
  compact?: boolean;
}

/** The dock's "Review comments" button: the total comment count; toggles the comments sheet. */
export const ReviewCommentsButton = React.forwardRef<HTMLButtonElement, ReviewCommentsButtonProps>(
  function ReviewCommentsButton({ compact = false }, ref) {
    const { t, number } = useLocalization();
    const { commentsSheetOpen: open, setCommentsSheetOpen, commentsSheetId } = useGuide();
    const { total } = useCommentTotals();
    return (
      <Button
        ref={ref}
        type='button'
        variant='ghost'
        aria-label={t('review comments total', { count: total })}
        title={t('Review comments')}
        aria-expanded={open}
        aria-controls={commentsSheetId || undefined}
        data-testid='review-comments-button'
        onClick={() => setCommentsSheetOpen(!open)}
        className={cn(
          'h-10 shrink-0 rounded-full px-2.5 font-semibold text-glass-label hover:bg-glass-label/7 active:bg-glass-label/7 active:opacity-70 [&_svg]:size-5',
          open && 'text-glass-link'
        )}
      >
        <MessageSquare aria-hidden='true' />
        {!compact && <span>{t('Review comments')}</span>}
        <span className='tabular-nums'>{number(total)}</span>
      </Button>
    );
  }
);
