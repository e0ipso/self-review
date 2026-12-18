import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const noPendingFocus = () => {};

/**
 * Moves focus into a dock sheet when it opens, and back out when it closes.
 * `shown` names what the sheet shows (a tab), or null while it is closed; a
 * change between two names keeps focus where it is. The control that opened
 * or switched the sheet from outside it is the opener; a control in another
 * dock sheet is not. On close, `takePendingFocus` runs first, so the
 * destination of a jump from the sheet takes focus; focus left in the sheet
 * (or lost) then returns to the opener, after the stage has moved focus for a
 * chapter the sheet brought on stage. The stage under the open sheet is inert,
 * so nothing on it can take focus before the sheet closes.
 */
export function useSheetFocus(
  shown: string | null,
  refs: { sheet: RefObject<HTMLElement | null>; fallback: RefObject<HTMLElement | null> },
  takePendingFocus: () => void = noPendingFocus
) {
  const { sheet: sheetRef, fallback: fallbackRef } = refs;
  const opener = useRef<HTMLElement | null>(null);
  const previous = useRef<string | null>(shown);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!shown || !sheet) return;
    const focused = document.activeElement;
    if (
      focused instanceof HTMLElement &&
      focused !== document.body &&
      !sheet.contains(focused) &&
      !focused.closest('[data-dock-sheet]')
    ) {
      opener.current = focused;
    }
    if (previous.current !== null) return;
    const first =
      sheet.querySelector<HTMLElement>('[data-pressed]') ??
      sheet.querySelector<HTMLElement>('[data-sheet-close]');
    first?.focus({ preventScroll: true });
  }, [shown, sheetRef]);

  useEffect(() => {
    const wasShown = previous.current;
    previous.current = shown;
    const sheet = sheetRef.current;
    if (shown || !wasShown || !sheet) return;
    takePendingFocus();
    const focused = document.activeElement;
    if (focused && focused !== document.body && !sheet.contains(focused)) {
      opener.current = null;
      return;
    }
    const target = opener.current?.isConnected ? opener.current : fallbackRef.current;
    opener.current = null;
    target?.focus({ preventScroll: true });
  }, [shown, sheetRef, fallbackRef, takePendingFocus]);
}

/** The header toggle of a file section: the first control after a jump from a sheet. */
export function fileHeaderControl(section: HTMLElement | null): HTMLElement | null {
  return section?.querySelector<HTMLElement>('[aria-controls]') ?? section;
}
