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
  scrollToFile: (filePath: string) => void;
  /** Lookup by path, never a CSS selector: quotes, backslashes and newlines break selectors. */
  registerFileElement: (filePath: string, element: HTMLElement) => void;
  unregisterFileElement: (filePath: string, element: HTMLElement) => void;
  getFileElement: (filePath: string) => HTMLElement | null;
}
export interface DiffNavigationContextValue extends DiffNavigationCommands {
  activeFilePath: string | null;
}

/** The file most visible in the diff pane. Changes while scrolling, so it is a separate store. */
interface ActiveFileStore {
  get: () => string | null;
  set: (path: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}
function createActiveFileStore(): ActiveFileStore {
  let active: string | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => active,
    set: path => {
      if (path === active) return;
      active = path;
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
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
/** Re-renders only when this path gains or loses the active state. */
export function useIsActiveFile(filePath: string): boolean {
  const store = useActiveFileStore();
  const read = () => store.get() === filePath;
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

export function DiffNavigationProvider({ children }: { children: ReactNode }) {
  const [activeFile] = useState(createActiveFileStore);
  const portalContainer = usePortalContainer();
  const files = useRef(new Map<string, Set<HTMLElement>>());
  // Membership also lets the observer ignore queued entries for detached sections.
  const intersections = useRef(new Map<Element, number>());
  const observer = useRef<IntersectionObserver | null>(null);
  const chooseActive = useCallback(() => {
    let path: string | null = null;
    let largest = 0;
    files.current.forEach((elements, candidate) => {
      elements.forEach(element => {
        const ratio = intersections.current.get(element) ?? 0;
        if (ratio > largest) {
          largest = ratio;
          path = candidate;
        }
      });
    });
    activeFile.set(path);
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
  const getFileElement = useCallback(
    (path: string) => files.current.get(path)?.values().next().value ?? null,
    []
  );
  const scrollToFile = useCallback(
    (path: string) => {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      getFileElement(path)?.scrollIntoView({
        behavior: reduced ? 'instant' : 'smooth',
        block: 'start',
      });
    },
    [getFileElement]
  );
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
    () => ({ scrollToFile, registerFileElement, unregisterFileElement, getFileElement }),
    [scrollToFile, registerFileElement, unregisterFileElement, getFileElement]
  );
  return (
    <DiffNavigationContext.Provider value={commands}>
      <ActiveFileContext.Provider value={activeFile}>{children}</ActiveFileContext.Provider>
    </DiffNavigationContext.Provider>
  );
}
