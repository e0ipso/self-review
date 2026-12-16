import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { reviewElement } from '../utils/review-root';
import { usePortalContainer } from './ConfigContext';

/** Stable commands. Their identities never change while the provider is mounted. */
export interface DiffNavigationCommands {
  scrollToFile: (filePath: string, entryKey?: string) => void;
  /** Lookup by path, never a CSS selector: quotes, backslashes and newlines break selectors. */
  registerFileElement: (filePath: string, element: HTMLElement) => void;
  unregisterFileElement: (filePath: string, element: HTMLElement) => void;
  getFileElement: (filePath: string, entryKey?: string) => HTMLElement | null;
  /** Guide chapter openers, keyed by stop identity. */
  registerChapterElement: (stopId: string, element: HTMLElement) => void;
  unregisterChapterElement: (stopId: string, element: HTMLElement) => void;
  /**
   * Scroll a chapter opener to the top of the diff. With `focus`, keyboard focus moves to it
   * so the next Tab reaches the chapter's first file. Returns the opener, or null.
   */
  scrollToChapter: (stopId: string, options?: { focus?: boolean }) => HTMLElement | null;
}
export interface DiffNavigationContextValue extends DiffNavigationCommands {
  activeFilePath: string | null;
}

/** The file most visible in the diff pane. Changes while scrolling, so it is a separate store. */
interface ActiveFile {
  path: string | null;
  entryKey: string | null;
}

interface ActiveFileStore {
  get: () => ActiveFile;
  set: (path: string | null, entryKey: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}
function createActiveFileStore(): ActiveFileStore {
  let active: ActiveFile = { path: null, entryKey: null };
  const listeners = new Set<() => void>();
  return {
    get: () => active,
    set: (path, entryKey) => {
      if (path === active.path && entryKey === active.entryKey) return;
      active = { path, entryKey };
      listeners.forEach(listener => listener());
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const DiffNavigationContext = createContext<DiffNavigationCommands | null>(null);
const ActiveFileContext = createContext<ActiveFileStore | null>(null);

function useActiveFileStore(): ActiveFileStore {
  const store = useContext(ActiveFileContext);
  if (!store) throw new Error('Active file reads must be used within a DiffNavigationProvider');
  return store;
}
/** Re-renders when the most visible file changes. */
export function useActiveFilePath(): string | null {
  const store = useActiveFileStore();
  const read = () => store.get().path;
  return useSyncExternalStore(store.subscribe, read, read);
}
/** Distinguishes visible occurrences of the same path in a diff. */
export function useActiveFileEntryKey(): string | null {
  const store = useActiveFileStore();
  const read = () => store.get().entryKey;
  return useSyncExternalStore(store.subscribe, read, read);
}
/** Re-renders only when this path gains or loses the active state. */
export function useIsActiveFile(filePath: string): boolean {
  const store = useActiveFileStore();
  const read = () => store.get().path === filePath;
  return useSyncExternalStore(store.subscribe, read, read);
}
/** Commands only, so scrolling never re-renders the caller. */
export function useDiffNavigationCommands(): DiffNavigationCommands {
  const value = useContext(DiffNavigationContext);
  if (!value)
    throw new Error('useDiffNavigationCommands must be used within a DiffNavigationProvider');
  return value;
}
/** Commands plus the active file. Prefer the narrower hooks when only one part is needed. */
export function useDiffNavigationContext(): DiffNavigationContextValue {
  const commands = useContext(DiffNavigationContext);
  if (!commands)
    throw new Error('useDiffNavigationContext must be used within a DiffNavigationProvider');
  const activeFilePath = useActiveFilePath();
  return useMemo(() => ({ ...commands, activeFilePath }), [commands, activeFilePath]);
}
/** Commands for components that also render outside a provider. */
export function useOptionalDiffNavigation(): DiffNavigationCommands | null {
  return useContext(DiffNavigationContext);
}

function scrollBehavior(): ScrollBehavior {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return reduced ? 'instant' : 'smooth';
}

export function DiffNavigationProvider({ children }: { children: ReactNode }) {
  const [activeFile] = useState(createActiveFileStore);
  const portalContainer = usePortalContainer();
  const files = useRef(new Map<string, Set<HTMLElement>>());
  // Membership also lets the observer ignore queued entries for detached sections.
  const intersections = useRef(new Map<Element, number>());
  const observer = useRef<IntersectionObserver | null>(null);
  const chooseActive = useCallback(() => {
    let path: string | null = null;
    let activeElement: HTMLElement | undefined;
    let largest = 0;
    files.current.forEach((elements, candidate) => {
      elements.forEach(element => {
        const ratio = intersections.current.get(element) ?? 0;
        if (ratio > largest) {
          largest = ratio;
          path = candidate;
          activeElement = element;
        }
      });
    });
    activeFile.set(path, activeElement?.dataset.entryKey ?? null);
  }, [activeFile]);
  const registerFileElement = useCallback((path: string, element: HTMLElement) => {
    let elements = files.current.get(path);
    if (!elements) {
      elements = new Set();
      files.current.set(path, elements);
    }
    elements.add(element);
    if (!intersections.current.has(element)) intersections.current.set(element, 0);
    observer.current?.observe(element);
  }, []);
  const unregisterFileElement = useCallback(
    (path: string, element: HTMLElement) => {
      observer.current?.unobserve(element);
      intersections.current.delete(element);
      const elements = files.current.get(path);
      elements?.delete(element);
      if (elements?.size === 0) files.current.delete(path);
      chooseActive();
    },
    [chooseActive]
  );
  const getFileElement = useCallback((path: string, entryKey?: string) => {
    const elements = files.current.get(path);
    if (!elements) return null;
    if (entryKey === undefined) return elements.values().next().value ?? null;
    let unkeyed: HTMLElement | null = null;
    for (const element of elements) {
      if (element.dataset.entryKey === entryKey) return element;
      if (element.dataset.entryKey === undefined) unkeyed ??= element;
    }
    return unkeyed;
  }, []);
  const scrollToFile = useCallback(
    (path: string, entryKey?: string) => {
      getFileElement(path, entryKey)?.scrollIntoView({
        behavior: scrollBehavior(),
        block: 'start',
      });
    },
    [getFileElement]
  );
  const chapters = useRef(new Map<string, HTMLElement>());
  const registerChapterElement = useCallback((stopId: string, element: HTMLElement) => {
    chapters.current.set(stopId, element);
  }, []);
  const unregisterChapterElement = useCallback((stopId: string, element: HTMLElement) => {
    if (chapters.current.get(stopId) === element) chapters.current.delete(stopId);
  }, []);
  const scrollToChapter = useCallback((stopId: string, options?: { focus?: boolean }) => {
    const element = chapters.current.get(stopId) ?? null;
    element?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    if (options?.focus) element?.focus({ preventScroll: true });
    return element;
  }, []);
  useEffect(() => {
    const tracked = new IntersectionObserver(
      entries => {
        if (observer.current !== tracked) return;
        entries.forEach(entry => {
          if (intersections.current.has(entry.target))
            intersections.current.set(
              entry.target,
              entry.isIntersecting ? entry.intersectionRatio : 0
            );
        });
        chooseActive();
      },
      {
        root: reviewElement(portalContainer, '[data-scroll-container="diff"]'),
        threshold: [0, 0.25, 0.5, 0.75, 1],
        rootMargin: '-20% 0px -20% 0px',
      }
    );
    observer.current = tracked;
    intersections.current.clear();
    files.current.forEach(elements => {
      elements.forEach(element => {
        intersections.current.set(element, 0);
        tracked.observe(element);
      });
    });
    return () => {
      tracked.disconnect();
      if (observer.current === tracked) observer.current = null;
      intersections.current.clear();
    };
  }, [portalContainer, chooseActive]);
  const commands = useMemo(
    () => ({
      scrollToFile,
      registerFileElement,
      unregisterFileElement,
      getFileElement,
      registerChapterElement,
      unregisterChapterElement,
      scrollToChapter,
    }),
    [
      scrollToFile,
      registerFileElement,
      unregisterFileElement,
      getFileElement,
      registerChapterElement,
      unregisterChapterElement,
      scrollToChapter,
    ]
  );
  return (
    <DiffNavigationContext.Provider value={commands}>
      <ActiveFileContext.Provider value={activeFile}>{children}</ActiveFileContext.Provider>
    </DiffNavigationContext.Provider>
  );
}
