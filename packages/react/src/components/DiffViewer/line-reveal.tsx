import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import type { LineRange } from '@self-review/types';
import { createRevealStore, type RevealStore } from './guide-note-reveal';

/**
 * A comment's line the reader jumped to. Until the line's row is on screen, its file shows raw
 * lines, the only view with line rows.
 */
export interface LineReveal {
  path: string;
  /** The entry that shows the line. Unset matches every entry of the path. */
  entryKey?: string;
  side: LineRange['side'];
  line: number;
}

const LineRevealContext = createContext<RevealStore<LineReveal> | null>(null);

/** Scope of line reveals: the diff and the dock whose comments sheet jumps to lines. */
export function LineRevealProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createRevealStore<LineReveal>);
  return <LineRevealContext.Provider value={store}>{children}</LineRevealContext.Provider>;
}

const noSubscription = () => () => {};

/** Starts a reveal, replacing any earlier one. Does nothing outside a provider. */
export function useRevealLine(): (reveal: LineReveal) => void {
  const store = useContext(LineRevealContext);
  return useCallback((reveal: LineReveal) => store?.set(reveal), [store]);
}

/** The pending reveal of a line in this entry, if any. */
export function useLineRevealIn(path: string, entryKey?: string): LineReveal | null {
  const store = useContext(LineRevealContext);
  const read = () => {
    const reveal = store?.get() ?? null;
    const inEntry = reveal?.entryKey === undefined || reveal.entryKey === entryKey;
    return reveal?.path === path && inEntry ? reveal : null;
  };
  return useSyncExternalStore(store?.subscribe ?? noSubscription, read, read);
}

/**
 * A file section's part of a reveal: once the line's row is rendered, center it, focus its
 * comment control and end the reveal. `settled` is false while the section's lines can still
 * appear (collapsed, rendered preview, hunks loading); settled without the row, the line is
 * outside the diff and the reveal ends at the file.
 */
export function useLineRevealFocus(
  reveal: LineReveal | null,
  section: RefObject<HTMLElement | null>,
  settled: boolean
) {
  const store = useContext(LineRevealContext);
  useEffect(() => {
    const element = section.current;
    if (!reveal || !store || !element) return;
    // By its comment control: a Unified context row is labelled with its new line only.
    const control = byData(element, '[data-comment-side]', {
      commentSide: reveal.side,
      commentLine: String(reveal.line),
    });
    if (!control && !settled) return;
    store.set(null);
    if (!control) return;
    control.closest('[data-line-side]')?.scrollIntoView({ block: 'center' });
    control.focus({ preventScroll: true });
  }, [reveal, store, section, settled]);
}

/** Matches data attributes by value, so comment data never becomes part of a selector. */
function byData(root: HTMLElement, selector: string, data: Record<string, string>) {
  return (
    Array.from(root.querySelectorAll<HTMLElement>(selector)).find(element =>
      Object.entries(data).every(([key, value]) => element.dataset[key] === value)
    ) ?? null
  );
}
