import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { SessionStoreContext } from './review-context';
import { draftHasWork, type ReviewDraft } from './review-drafts';

/**
 * True below a disclosure that hides its content while keeping it mounted, such as a collapsed
 * comment thread. Composers there register as hidden, so draft recovery still lists them.
 */
export const ComposerConcealedContext = createContext(false);

const noDrafts: readonly ReviewDraft[] = [];
const emptySubscribe = () => () => {};
const getNoDrafts = () => noDrafts;

export interface ReviewDrafts {
  /** Drafts with unsaved work whose composer is unmounted or hidden. */
  unreachable: readonly ReviewDraft[];
  /** The current draft for a key, or undefined once it is submitted or cancelled. */
  get: (key: string) => ReviewDraft | undefined;
  isMounted: (key: string) => boolean;
  cancel: (draft: ReviewDraft) => void;
}

const getNoneShown = () => false;

/** True while any composer of the session is shown. Outside a review session there is none. */
export function useComposerShown(): boolean {
  const store = useContext(SessionStoreContext)?.drafts ?? null;
  // A boolean snapshot, so typing in a composer does not re-render the caller.
  return useSyncExternalStore(
    store?.subscribe ?? emptySubscribe,
    store?.isAnyShown ?? getNoneShown,
    store?.isAnyShown ?? getNoneShown
  );
}

/** The session's drafts. Outside a review session there are none. */
export function useReviewDrafts(): ReviewDrafts {
  const store = useContext(SessionStoreContext)?.drafts ?? null;
  const drafts = useSyncExternalStore(
    store?.subscribe ?? emptySubscribe,
    store?.getSnapshot ?? getNoDrafts,
    store?.getSnapshot ?? getNoDrafts
  );
  return useMemo(
    () => ({
      unreachable: store
        ? drafts.filter(draft => draftHasWork(draft) && !store.isShown(draft.key))
        : noDrafts,
      get: key => drafts.find(draft => draft.key === key),
      isMounted: key => store?.isMounted(key) ?? false,
      cancel: draft => store?.clear(draft.key, draft.token),
    }),
    [drafts, store]
  );
}
