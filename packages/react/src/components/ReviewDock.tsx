import React, { useCallback, useEffect, useRef } from 'react';
import { useGuide } from '../context/GuideContext';
import { useDockKeys } from '../hooks/useDockKeys';
import { useSheetFocus } from '../hooks/useSheetFocus';
import { LiquidGlass } from './ui/liquid-glass';
import { DockLayer, DOCK_SHEET_PLACEMENT } from './DockLayer';
import { ReviewCommentsButton } from './ReviewCommentsButton';
import { ReviewCommentsSheet } from './ReviewCommentsSheet';
import { useCommentJump } from './useCommentJump';

/**
 * The dock of Flat mode: a "Review comments" pill under the comments sheet.
 * Guided mode shows `GuideDock` instead, which holds the same button.
 */
export default function ReviewDock() {
  const { commentsSheetOpen: open, setCommentsSheetOpen } = useGuide();
  const sheetRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setCommentsSheetOpen(false), [setCommentsSheetOpen]);
  const { jumpToComment, takePendingFocus } = useCommentJump();

  useSheetFocus(
    open ? 'comments' : null,
    { sheet: sheetRef, fallback: buttonRef },
    takePendingFocus
  );
  useDockKeys({ open, onEscape: close });
  // The sheet belongs to this dock: leaving Flat mode closes it.
  useEffect(() => close, [close]);

  return (
    <DockLayer
      open={open}
      onDismiss={close}
      data-testid='review-dock-layer'
      sheets={
        <ReviewCommentsSheet
          ref={sheetRef}
          className={DOCK_SHEET_PLACEMENT}
          onClose={close}
          onJumpToComment={jumpToComment}
        />
      }
    >
      <LiquidGlass
        variant='dock'
        className='pointer-events-auto h-15 w-fit max-w-full rounded-full text-body font-medium'
      >
        <div className='flex h-full items-center px-2.5 py-2'>
          <ReviewCommentsButton ref={buttonRef} />
        </div>
      </LiquidGlass>
    </DockLayer>
  );
}
