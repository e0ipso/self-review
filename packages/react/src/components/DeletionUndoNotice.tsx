import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { usePortalContainer } from '../context/ConfigContext';
import { useDeletionUndoOffer, type DeletionUndoOffer } from '../context/DeletionUndoContext';
import { modKeyLabel, usePlatform } from '../context/PlatformContext';
import { isTextInputFocused } from '../hooks/useKeyboardNavigation';
import { useLocalization } from '../localization/LocalizationContext';
import { hasOnlyPrimaryModifier } from '../utils/platform';
import { Button } from './ui/button';

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  );
}

/**
 * ⌘Z on macOS, Ctrl+Z elsewhere, restores the last deleted feedback. Text fields keep the key
 * for their own undo, and so do controls outside this review's root.
 */
export function useDeletionUndoShortcut(offer: DeletionUndoOffer | null): void {
  const platform = usePlatform();
  const root = usePortalContainer();
  const latest = useRef(offer);
  latest.current = offer;
  const apple = modKeyLabel(platform) === '⌘';
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = latest.current;
      if (!current?.deleted || event.defaultPrevented || event.isComposing) return;
      if (event.key.toLowerCase() !== 'z' || !hasOnlyPrimaryModifier(event, apple)) return;
      if (isEditable(event.target) || isTextInputFocused()) return;
      const focused = document.activeElement;
      if (focused && focused !== document.body && !root?.contains(focused)) return;
      event.preventDefault();
      current.undo();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [apple, root]);
}

/**
 * The undo hint after a delete, with the keyboard shortcut. The live region stays mounted, so
 * screen readers announce each delete when its text appears.
 */
export function DeletionUndoNotice({ inStatusBar = false }: { inStatusBar?: boolean } = {}) {
  const offer = useDeletionUndoOffer();
  const { t } = useLocalization();
  const portalContainer = usePortalContainer();
  const mod = modKeyLabel(usePlatform());
  useDeletionUndoShortcut(offer);
  if (!offer) return null;
  const { deleted, undo, dismiss } = offer;
  const shortcut = mod === '⌘' ? '⌘Z' : `${mod}+Z`;
  const notice = (
    <div
      aria-live='polite'
      className={
        inStatusBar ? 'shrink-0 empty:absolute' : 'pointer-events-none fixed bottom-10 start-4 z-50'
      }
      data-testid='deletion-undo'
    >
      {deleted && (
        <div
          className={
            inStatusBar
              ? 'flex items-center gap-1 text-label'
              : 'pointer-events-auto flex items-center gap-2 rounded-lg border border-separator bg-popover py-1.5 ps-3 pe-1.5 text-callout text-label shadow-popover'
          }
        >
          <span>{t(deleted === 'comment' ? 'Comment deleted.' : 'Reply deleted.')}</span>
          <Button
            size='mini'
            variant={inStatusBar ? 'ghost' : 'secondary'}
            onClick={undo}
            aria-keyshortcuts={mod === '⌘' ? 'Meta+Z' : 'Control+Z'}
            data-testid='deletion-undo-btn'
          >
            {t('Undo')}
            <kbd aria-hidden='true' className='font-sans text-label-secondary'>
              {shortcut}
            </kbd>
          </Button>
          <Button
            size='icon-sm'
            variant='ghost'
            className='text-label-secondary hover:text-label'
            onClick={dismiss}
            aria-label={t('Dismiss')}
          >
            <X aria-hidden='true' />
          </Button>
        </div>
      )}
    </div>
  );
  if (inStatusBar) return notice;
  return portalContainer ? createPortal(notice, portalContainer) : null;
}
