import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { usePortalContainer } from '../context/ConfigContext';
import { useLocalization } from '../localization/LocalizationContext';
import { Button } from './ui/button';

/**
 * The live region stays mounted, so screen readers announce each delete when its text appears.
 * Undo and dismiss are ordinary buttons; review shortcuts are not involved.
 */
export function DeletionUndoNotice({
  deleted,
  onUndo,
  onDismiss,
}: {
  deleted: 'comment' | 'reply' | null;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const { t } = useLocalization();
  const portalContainer = usePortalContainer();
  if (!portalContainer) return null;
  return createPortal(
    <div
      aria-live='polite'
      className='pointer-events-none fixed bottom-4 start-4 z-50'
      data-testid='deletion-undo'
    >
      {deleted && (
        <div className='pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg'>
          <span>{t(deleted === 'comment' ? 'Comment deleted.' : 'Reply deleted.')}</span>
          <Button
            size='sm'
            variant='secondary'
            className='h-6 px-2 text-xs'
            onClick={onUndo}
            data-testid='deletion-undo-btn'
          >
            {t('Undo')}
          </Button>
          <Button
            size='sm'
            variant='ghost'
            className='h-6 w-6 p-0'
            onClick={onDismiss}
            aria-label={t('Dismiss')}
          >
            <X className='h-3 w-3' aria-hidden='true' />
          </Button>
        </div>
      )}
    </div>,
    portalContainer
  );
}
