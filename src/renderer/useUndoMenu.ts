import { useEffect, useRef } from 'react';
import type { DesktopBridge } from '../shared/types';
import { useDeletionUndoOffer } from '../../packages/react/src/context/DeletionUndoContext';
import { isTextInputFocused } from '../../packages/react/src/hooks/useKeyboardNavigation';

type UndoMenuAPI = Pick<DesktopBridge, 'setUndoState' | 'onUndoCommand'>;

/**
 * Edit › Undo names and restores the last deleted comment or reply while the review offers
 * it. When its shortcut reaches the menu from a focused text field, the field gets its own
 * text undo instead.
 */
export function useUndoMenu(api: UndoMenuAPI): void {
  const offer = useDeletionUndoOffer();
  const deleted = offer?.deleted ?? null;
  const latest = useRef(offer);
  latest.current = offer;

  useEffect(() => {
    api.setUndoState({ deleted });
  }, [api, deleted]);
  // A closed review leaves nothing to restore.
  useEffect(() => () => api.setUndoState({ deleted: null }), [api]);

  useEffect(
    () =>
      api.onUndoCommand(command => {
        if (command === 'shortcut' && isTextInputFocused()) {
          // The native text Undo the menu item replaced; Chromium still implements it.
          document.execCommand('undo');
          return;
        }
        latest.current?.undo();
      }),
    [api]
  );
}
