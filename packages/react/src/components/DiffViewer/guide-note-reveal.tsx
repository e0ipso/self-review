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

/**
 * A guide note the reader jumped to. Until the note's row takes focus, its
 * file shows raw lines, the only view with note rows.
 */
export interface GuideNoteReveal {
  path: string;
  noteId: string;
}

/** One pending reveal at a time, for `useSyncExternalStore`. */
export interface RevealStore<Reveal> {
  get: () => Reveal | null;
  set: (reveal: Reveal | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createRevealStore<Reveal>(): RevealStore<Reveal> {
  let current: Reveal | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: reveal => {
      if (reveal === current) return;
      current = reveal;
      listeners.forEach(listener => listener());
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const GuideNoteRevealContext = createContext<RevealStore<GuideNoteReveal> | null>(null);

/** Scope of note reveals: the Chapter Stage and the guide dock that jumps to notes. */
export function GuideNoteRevealProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createRevealStore<GuideNoteReveal>);
  return (
    <GuideNoteRevealContext.Provider value={store}>{children}</GuideNoteRevealContext.Provider>
  );
}

const noSubscription = () => () => {};

function useRevealSelection<T>(select: (reveal: GuideNoteReveal | null) => T): T {
  const store = useContext(GuideNoteRevealContext);
  const read = () => select(store?.get() ?? null);
  return useSyncExternalStore(store?.subscribe ?? noSubscription, read, read);
}

/** Starts a reveal, replacing any earlier one. Does nothing outside a provider. */
export function useRevealGuideNote(): (reveal: GuideNoteReveal) => void {
  const store = useContext(GuideNoteRevealContext);
  return useCallback((reveal: GuideNoteReveal) => store?.set(reveal), [store]);
}

/** The pending reveal of a note in this file, if any. */
export function useGuideNoteRevealIn(path: string): GuideNoteReveal | null {
  return useRevealSelection(reveal => (reveal?.path === path ? reveal : null));
}

/**
 * A note row's part of a reveal: once the reveal asks for this note, center
 * the row, focus its check (or the row), and end the reveal. Works whether
 * the row was on screen already or mounts later, after its file loads.
 */
export function useGuideNoteRevealFocus(noteId: string, row: RefObject<HTMLElement | null>) {
  const store = useContext(GuideNoteRevealContext);
  const requested = useRevealSelection(reveal => reveal?.noteId === noteId);
  useEffect(() => {
    const element = row.current;
    if (!requested || !store || !element) return;
    store.set(null);
    element.scrollIntoView({ block: 'center' });
    (element.querySelector<HTMLElement>('[role="checkbox"]') ?? element).focus({
      preventScroll: true,
    });
  }, [requested, store, row]);
}
