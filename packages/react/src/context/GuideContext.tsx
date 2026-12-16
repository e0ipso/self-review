import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useId,
  useRef,
  ReactNode,
} from 'react';
import type { GuideLoadPayload } from '@self-review/types';
import { useAdapter } from './ReviewAdapterContext';
import { ReviewLifecycleContext } from './ReviewLifecycleContext';
import type { GuideMode } from '../utils/guide-display';

/** The tabs of the Journey sheet. */
export type JourneyTab = 'journey' | 'checks';

export interface GuideContextValue {
  /** The loaded walkthrough guide, or null when no guide was discovered. */
  guide: GuideLoadPayload | null;
  /** Current presentation mode. Only meaningful when a guide is loaded. */
  mode: GuideMode;
  setMode: (mode: GuideMode) => void;
  /** Feed a guide payload into the context (host subscription or fixture). */
  setGuide: (guide: GuideLoadPayload | null) => void;
  /**
   * Index of the chapter on stage, into `useGuideChapters()`. Not clamped to
   * the chapter count, which this provider does not know: readers clamp.
   */
  activeChapterIndex: number;
  setActiveChapterIndex: (index: number) => void;
  /** Step to the next chapter, stopping at the last of `chapterCount`. */
  nextChapter: (chapterCount: number) => void;
  /** Step to the previous chapter, stopping at the first. */
  previousChapter: (chapterCount: number) => void;
  /** Whether a split file shows its other chapters' hunks inside this chapter. */
  isPeekExpanded: (chapterIndex: number, filePath: string) => boolean;
  togglePeek: (chapterIndex: number, filePath: string) => void;
  /** IDs (`GuideChapterNote.id`) of the checks the reviewer ticked. */
  checkedCheckIds: ReadonlySet<string>;
  toggleCheck: (checkId: string) => void;
  /** The tab the Journey sheet shows, or null while the sheet is closed. */
  journeyTab: JourneyTab | null;
  /** Open the Journey sheet on a tab, or close it with null. */
  setJourneyTab: (tab: JourneyTab | null) => void;
  /** DOM id of the Journey sheet, for the `aria-controls` of every control that opens it. */
  journeySheetId: string;
}

/**
 * Walkthrough state of one review session. It lives only here: nothing in it
 * reaches the review state or review.xml.
 */
interface GuideSessionState {
  activeChapterIndex: number;
  peeked: ReadonlySet<string>;
  checked: ReadonlySet<string>;
  journeyTab: JourneyTab | null;
}

const NOTHING: ReadonlySet<string> = new Set();
const FRESH_SESSION: GuideSessionState = {
  activeChapterIndex: 0,
  peeked: NOTHING,
  checked: NOTHING,
  journeyTab: null,
};

function peekKey(chapterIndex: number, filePath: string): string {
  return `${chapterIndex}:${filePath}`;
}

function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

function lastChapter(chapterCount: number): number {
  return Math.max(chapterCount - 1, 0);
}

/**
 * Default value used when no GuideProvider is mounted: behaves exactly like
 * "no guide loaded", so components that consult the guide render today's
 * flat experience unchanged.
 */
const NO_GUIDE: GuideContextValue = {
  guide: null,
  mode: 'flat',
  setMode: () => {},
  setGuide: () => {},
  activeChapterIndex: 0,
  setActiveChapterIndex: () => {},
  nextChapter: () => {},
  previousChapter: () => {},
  isPeekExpanded: () => false,
  togglePeek: () => {},
  checkedCheckIds: NOTHING,
  toggleCheck: () => {},
  journeyTab: null,
  setJourneyTab: () => {},
  journeySheetId: '',
};

const GuideContext = createContext<GuideContextValue>(NO_GUIDE);

export function useGuide(): GuideContextValue {
  return useContext(GuideContext);
}

export interface GuideProviderProps {
  children: ReactNode;
  /** Optional: provide a guide payload directly instead of via the adapter. */
  initialGuide?: GuideLoadPayload;
}

export function GuideProvider({ children, initialGuide }: GuideProviderProps) {
  const [guide, setGuide] = useState<GuideLoadPayload | null>(initialGuide ?? null);
  // Session state only — never persisted. Guided is the default whenever a
  // guide is present; without a guide the mode is ignored by consumers.
  const [mode, setMode] = useState<GuideMode>('guided');
  const [session, setSession] = useState<GuideSessionState>(FRESH_SESSION);
  const adapter = useAdapter();
  const journeySheetId = `${useId()}-journey`;
  const [owner, setOwner] = useState(adapter);
  const identity = useRef<string | null>(null);
  // A new adapter or a new review identity starts a new review session
  // (a new `sessionId`), so everything about the old guide is discarded.
  if (owner !== adapter) {
    setOwner(adapter);
    setGuide(initialGuide ?? null);
    setMode('guided');
    setSession(FRESH_SESSION);
    identity.current = null;
  }

  const onReviewIdentity = useCallback((next: string) => {
    if (identity.current !== null && identity.current !== next) {
      setGuide(null);
      setMode('guided');
      setSession(FRESH_SESSION);
    }
    identity.current = next;
  }, []);

  useEffect(() => {
    if (initialGuide || !adapter?.onGuideLoad) return;
    return adapter.onGuideLoad(payload => setGuide(payload));
  }, [adapter, initialGuide]);

  const setActiveChapterIndex = useCallback((index: number) => {
    setSession(state => ({ ...state, activeChapterIndex: Math.max(index, 0) }));
  }, []);

  const nextChapter = useCallback((chapterCount: number) => {
    setSession(state => ({
      ...state,
      activeChapterIndex: Math.min(state.activeChapterIndex + 1, lastChapter(chapterCount)),
    }));
  }, []);

  const previousChapter = useCallback((chapterCount: number) => {
    setSession(state => ({
      ...state,
      activeChapterIndex: Math.max(
        Math.min(state.activeChapterIndex, lastChapter(chapterCount)) - 1,
        0
      ),
    }));
  }, []);

  const { peeked } = session;
  const isPeekExpanded = useCallback(
    (chapterIndex: number, filePath: string) => peeked.has(peekKey(chapterIndex, filePath)),
    [peeked]
  );

  const togglePeek = useCallback((chapterIndex: number, filePath: string) => {
    setSession(state => ({
      ...state,
      peeked: toggled(state.peeked, peekKey(chapterIndex, filePath)),
    }));
  }, []);

  const toggleCheck = useCallback((checkId: string) => {
    setSession(state => ({ ...state, checked: toggled(state.checked, checkId) }));
  }, []);

  const setJourneyTab = useCallback((journeyTab: JourneyTab | null) => {
    setSession(state => (state.journeyTab === journeyTab ? state : { ...state, journeyTab }));
  }, []);

  const value = useMemo(
    () => ({
      guide,
      mode,
      setMode,
      setGuide,
      activeChapterIndex: session.activeChapterIndex,
      setActiveChapterIndex,
      nextChapter,
      previousChapter,
      isPeekExpanded,
      togglePeek,
      checkedCheckIds: session.checked,
      toggleCheck,
      journeyTab: session.journeyTab,
      setJourneyTab,
      journeySheetId,
    }),
    [
      guide,
      mode,
      session.activeChapterIndex,
      session.checked,
      setActiveChapterIndex,
      nextChapter,
      previousChapter,
      isPeekExpanded,
      togglePeek,
      toggleCheck,
      session.journeyTab,
      setJourneyTab,
      journeySheetId,
    ]
  );

  return (
    <ReviewLifecycleContext.Provider value={onReviewIdentity}>
      <GuideContext.Provider value={value}>{children}</GuideContext.Provider>
    </ReviewLifecycleContext.Provider>
  );
}
