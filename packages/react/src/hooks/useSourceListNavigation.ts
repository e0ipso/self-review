import { useCallback, useState, type FocusEvent, type KeyboardEvent } from 'react';

const ROW_SELECTOR = '[role="treeitem"]';

export interface SourceListRow {
  /** Unique per rendered row; a diff may list the same path twice. */
  key: string;
  path: string;
}

export interface SourceListActions {
  open: (path: string) => void;
  toggle: (path: string) => void;
}

function rowOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(ROW_SELECTOR) : null;
}

function rowTarget(rows: HTMLElement[], current: number, key: string): HTMLElement | undefined {
  if (key === 'Home') return rows[0];
  if (key === 'End') return rows[rows.length - 1];
  const next = current + (key === 'ArrowDown' ? 1 : -1);
  return rows[Math.min(rows.length - 1, Math.max(0, next))];
}

/**
 * Roving focus for a source list: one tab stop, Up/Down/Home/End move focus,
 * Enter opens the focused row and Space toggles it. Rows are `treeitem`
 * elements carrying `data-row-key` and `data-file-path`.
 */
export function useSourceListNavigation(
  rows: readonly SourceListRow[],
  selectedPath: string | null,
  { open, toggle }: SourceListActions
) {
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const tabStopKey =
    (focusedKey !== null && rows.some(row => row.key === focusedKey) ? focusedKey : null) ??
    rows.find(row => row.path === selectedPath)?.key ??
    rows[0]?.key ??
    null;

  const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
    const key = rowOf(event.target)?.dataset.rowKey;
    if (key !== undefined) setFocusedKey(key);
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const row = rowOf(event.target);
      if (!row) return;
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const all = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(ROW_SELECTOR));
        event.preventDefault();
        rowTarget(all, all.indexOf(row), event.key)?.focus();
        return;
      }
      // A focused control inside the row handles its own Enter and Space.
      if (event.target !== row || (event.key !== 'Enter' && event.key !== ' ')) return;
      const path = row.dataset.filePath;
      if (path === undefined) return;
      event.preventDefault();
      (event.key === 'Enter' ? open : toggle)(path);
    },
    [open, toggle]
  );

  return { tabStopKey, onFocus, onKeyDown };
}

/** Moves focus into the list at its tab stop, for example from the filter field. */
export function focusSourceList(list: HTMLElement | null): boolean {
  const row = list?.querySelector<HTMLElement>(`${ROW_SELECTOR}[tabindex="0"]`);
  row?.focus();
  return !!row;
}
