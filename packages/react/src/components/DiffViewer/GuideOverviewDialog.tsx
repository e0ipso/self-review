import React, { useCallback, useRef } from 'react';
import { Dialog, DialogContent } from '../ui/dialog';
import GuideOverviewContent from './GuideOverviewContent';

export interface GuideOverviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The walkthrough overview, opened from the status bar at any depth in the
 * review. Choosing a stop closes the dialog and moves focus to that stop's
 * heading; Escape returns focus to the Guide button.
 */
export default function GuideOverviewDialog({ open, onOpenChange }: GuideOverviewDialogProps) {
  const jumpTarget = useRef<HTMLElement | null>(null);

  const onNavigate = useCallback(
    (target: HTMLElement | null) => {
      jumpTarget.current = target;
      onOpenChange(false);
    },
    [onOpenChange]
  );

  // After a jump, focus the target without scrolling (the jump already scrolled there).
  // Otherwise let the dialog return focus to its trigger.
  const finalFocus = useCallback(() => {
    const target = jumpTarget.current;
    jumpTarget.current = null;
    if (!target?.isConnected) return true;
    target.focus({ preventScroll: true });
    return false;
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className='block max-w-2xl'
        finalFocus={finalFocus}
        data-testid='guide-overview-dialog'
      >
        <GuideOverviewContent variant='dialog' onNavigate={onNavigate} />
      </DialogContent>
    </Dialog>
  );
}
