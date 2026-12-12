import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';

const ROW_SELECTOR = '[role="treeitem"]';
const NAVIGATION_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
/** Held arrow keys repeat faster than a scroll lands; show at most one file per interval. */
export const SELECTION_INTERVAL_MS = 100;

export interface SourceListRow {
  /** Unique per rendered row; a diff may list the same path twice. */
  key: string;
  path: string;
}

export interface SourceListActions {
  open: (path: string, entryKey?: string) => void;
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
 * Opens the first request at once, then at most one per interval: the last
 * request of a burst still opens when the interval ends.
 */
function useThrottledOpen(open: SourceListActions['open']) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<HTMLElement | null>(null);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    []
  );
  return useCallback((row: HTMLElement) => {
    const show = (target: HTMLElement) => {
      const path = target.dataset.filePath;
      if (path !== undefined) openRef.current(path, target.dataset.rowKey);
    };
    if (timer.current !== null) {
      pending.current = row;
      return;
    }
    show(row);
    const tick = () => {
      const next = pending.current;
      pending.current = null;
      if (!next?.contains(next.ownerDocument.activeElement)) {
        timer.current = null;
        return;
      }
      show(next);
      timer.current = setTimeout(tick, SELECTION_INTERVAL_MS);
    };
    timer.current = setTimeout(tick, SELECTION_INTERVAL_MS);
  }, []);
}

/**
 * Source-list keyboard model: one tab stop; Up/Down/Home/End move focus and
 * select, so the diff shows the file; Enter opens the focused row and Space
 * toggles it. Rows are `treeitem` elements carrying `data-row-key` and
 * `data-file-path`.
 */
export function useSourceListNavigation(
  rows: readonly SourceListRow[],
  selectedKey: string | null,
  { open, toggle }: SourceListActions
) {
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const tabStopKey =
    (focusedKey !== null && rows.some(row => row.key === focusedKey) ? focusedKey : null) ??
    rows.find(row => row.key === selectedKey)?.key ??
    rows[0]?.key ??
    null;

  const select = useThrottledOpen(open);

  const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
    const key = rowOf(event.target)?.dataset.rowKey;
    if (key !== undefined) setFocusedKey(key);
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const row = rowOf(event.target);
      if (!row) return;
      if (NAVIGATION_KEYS.includes(event.key)) {
        const all = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(ROW_SELECTOR));
        event.preventDefault();
        const target = rowTarget(all, all.indexOf(row), event.key);
        if (!target || target === row) return;
        target.focus();
        select(target);
        return;
      }
      // A focused control inside the row handles its own Enter and Space.
      if (event.target !== row || (event.key !== 'Enter' && event.key !== ' ')) return;
      const path = row.dataset.filePath;
      if (path === undefined) return;
      event.preventDefault();
      if (event.key === 'Enter') open(path, row.dataset.rowKey);
      else toggle(path);
    },
    [open, toggle, select]
  );

  return { tabStopKey, onFocus, onKeyDown };
}

/** Moves focus into the list at its tab stop, for example from the filter field. */
export function focusSourceList(list: HTMLElement | null): boolean {
  const row = list?.querySelector<HTMLElement>(`${ROW_SELECTOR}[tabindex="0"]`);
  row?.focus();
  return !!row;
}
