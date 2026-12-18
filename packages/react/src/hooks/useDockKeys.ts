import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePortalContainer } from '../context/ConfigContext';

/** Whether a key event is this review's: from inside it, or with nothing focused. */
function ownsKeyEvent(root: HTMLElement, event: KeyboardEvent): boolean {
  const { target } = event;
  if (target instanceof Node && target !== document.body && target !== document.documentElement) {
    return root.contains(target);
  }
  // The review the reader used last, or the only one.
  return root.hasAttribute('data-review-active') || !document.querySelector('[data-review-active]');
}

export interface DockKeyHandlers {
  /** Whether a dock sheet is open. */
  open: boolean;
  /** Close the open sheet. */
  onEscape: () => void;
  /** Any other key of this review while no sheet is open. */
  onKey?: (event: KeyboardEvent) => void;
}

/**
 * The dock's keys: Escape closes the open sheet. Keys that a control already
 * handled (a composer's Escape, a menu's) or that belong to another review on
 * the page stay theirs.
 */
export function useDockKeys(handlers: DockKeyHandlers) {
  const root = usePortalContainer();
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    if (!root) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || !ownsKeyEvent(root, event)) return;
      const { open, onEscape, onKey } = latest.current;
      if (event.key === 'Escape') {
        if (!open) return;
        event.preventDefault();
        onEscape();
        return;
      }
      if (!open) onKey?.(event);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [root]);
}
