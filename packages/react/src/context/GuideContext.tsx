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
import type { GuideChapterKey } from '../utils/guide-chapter-key';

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
   * Identity of the chapter on stage, or null for the first chapter. This
   * provider does not know the chapters: `useActiveChapter` resolves the key
   * to a position in `useGuideChapters()`, so a chapter keeps the stage when
   * chapters before it appear or disappear.
   */
  activeChapterKey: GuideChapterKey | null;
  setActiveChapterKey: (key: GuideChapterKey) => void;
  /** Whether a split file shows its other chapters' hunks inside a chapter. */
  isPeekExpanded: (chapter: GuideChapterKey, filePath: string) => boolean;
  togglePeek: (chapter: GuideChapterKey, filePath: string) => void;
  /** IDs (`GuideChapterNote.id`) of the checks the reviewer ticked. */
  checkedCheckIds: ReadonlySet<string>;
  toggleCheck: (checkId: string) => void;
  /** The tab the Journey sheet shows, or null while the sheet is closed. */
  journeyTab: JourneyTab | null;
  /** Open the Journey sheet on a tab, or close it with null. */
  setJourneyTab: (tab: JourneyTab | null) => void;
  /** DOM id of the Journey sheet, for the `aria-controls` of every control that opens it. */
  journeySheetId: string;
  /**
   * Whether the Review comments sheet is open. It is its own sheet, in every mode: opening it
   * closes the Journey sheet, and opening the Journey sheet closes it.
   */
  commentsSheetOpen: boolean;
  setCommentsSheetOpen: (open: boolean) => void;
  /** DOM id of the Review comments sheet, for the `aria-controls` of its dock button. */
  commentsSheetId: string;
}

/**
 * Walkthrough and dock state of one review session. It lives only here:
 * nothing in it reaches the review state or review.xml.
 */
interface GuideSessionState {
  activeChapterKey: GuideChapterKey | null;
  peeked: ReadonlySet<string>;
  checked: ReadonlySet<string>;
  journeyTab: JourneyTab | null;
  commentsSheetOpen: boolean;
}

const NOTHING: ReadonlySet<string> = new Set();
const FRESH_SESSION: GuideSessionState = {
  activeChapterKey: null,
  peeked: NOTHING,
  checked: NOTHING,
  journeyTab: null,
  commentsSheetOpen: false,
};

function peekKey(chapter: GuideChapterKey, filePath: string): string {
  return `${chapter}:${filePath}`;
}

function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

/**
 * Default value used when no GuideProvider is mounted: behaves exactly like
 * "no guide loaded", so components that consult the guide render today's
 * flat experience unchanged. The dock's sheets need the provider to open.
 */
const NO_GUIDE: GuideContextValue = {
  guide: null,
  mode: 'flat',
  setMode: () => {},
  setGuide: () => {},
  activeChapterKey: null,
  setActiveChapterKey: () => {},
  isPeekExpanded: () => false,
  togglePeek: () => {},
  checkedCheckIds: NOTHING,
  toggleCheck: () => {},
  journeyTab: null,
  setJourneyTab: () => {},
  journeySheetId: '',
  commentsSheetOpen: false,
  setCommentsSheetOpen: () => {},
  commentsSheetId: '',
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
  const sheetIdBase = useId();
  const journeySheetId = `${sheetIdBase}-journey`;
  const commentsSheetId = `${sheetIdBase}-comments`;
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

  const setActiveChapterKey = useCallback((activeChapterKey: GuideChapterKey) => {
    setSession(state =>
      state.activeChapterKey === activeChapterKey ? state : { ...state, activeChapterKey }
    );
  }, []);

  const { peeked } = session;
  const isPeekExpanded = useCallback(
    (chapter: GuideChapterKey, filePath: string) => peeked.has(peekKey(chapter, filePath)),
    [peeked]
  );

  const togglePeek = useCallback((chapter: GuideChapterKey, filePath: string) => {
    setSession(state => ({
      ...state,
      peeked: toggled(state.peeked, peekKey(chapter, filePath)),
    }));
  }, []);

  const toggleCheck = useCallback((checkId: string) => {
    setSession(state => ({ ...state, checked: toggled(state.checked, checkId) }));
  }, []);

  // One dock sheet at a time: opening either closes the other in the same update.
  const setJourneyTab = useCallback((journeyTab: JourneyTab | null) => {
    setSession(state => {
      const commentsSheetOpen = journeyTab === null && state.commentsSheetOpen;
      return state.journeyTab === journeyTab && state.commentsSheetOpen === commentsSheetOpen
        ? state
        : { ...state, journeyTab, commentsSheetOpen };
    });
  }, []);

  const setCommentsSheetOpen = useCallback((commentsSheetOpen: boolean) => {
    setSession(state => {
      const journeyTab = commentsSheetOpen ? null : state.journeyTab;
      return state.commentsSheetOpen === commentsSheetOpen && state.journeyTab === journeyTab
        ? state
        : { ...state, journeyTab, commentsSheetOpen };
    });
  }, []);

  const value = useMemo(
    () => ({
      guide,
      mode,
      setMode,
      setGuide,
      activeChapterKey: session.activeChapterKey,
      setActiveChapterKey,
      isPeekExpanded,
      togglePeek,
      checkedCheckIds: session.checked,
      toggleCheck,
      journeyTab: session.journeyTab,
      setJourneyTab,
      journeySheetId,
      commentsSheetOpen: session.commentsSheetOpen,
      setCommentsSheetOpen,
      commentsSheetId,
    }),
    [
      guide,
      mode,
      session.activeChapterKey,
      session.checked,
      setActiveChapterKey,
      isPeekExpanded,
      togglePeek,
      toggleCheck,
      session.journeyTab,
      setJourneyTab,
      journeySheetId,
      session.commentsSheetOpen,
      setCommentsSheetOpen,
      commentsSheetId,
    ]
  );

  return (
    <ReviewLifecycleContext.Provider value={onReviewIdentity}>
      <GuideContext.Provider value={value}>{children}</GuideContext.Provider>
    </ReviewLifecycleContext.Provider>
  );
}
