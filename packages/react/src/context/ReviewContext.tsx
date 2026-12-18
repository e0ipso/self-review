import { useContext, useSyncExternalStore, useMemo, useRef, useLayoutEffect } from 'react';
import type { DiffFile, ReviewState } from '@self-review/types';
import { ReviewContext, SessionStoreContext } from './review-context';
import type { ReviewSessionStore } from './review-session';
import { isPlaceholderSource } from './review-session';
import { useConfiguration } from './ConfigContext';
import { useLocalization } from '../localization/LocalizationContext';
import { UnfinishedReviewDraftError } from './review-drafts';
import { useReviewServices } from './ReviewServicesContext';
import { reviewStateOf } from '../utils/review-level-comments';
export type { ReviewContextValue, ReviewProviderProps } from './review-context';
export { ReviewProvider } from '../ReviewSessionProvider';
export { reviewSessionIdentity } from './review-session';

export function useReview() {
  const context = useContext(ReviewContext);
  if (!context) throw new Error('useReview must be used within ReviewProvider');
  return context;
}
export function useOptionalReview() {
  return useContext(ReviewContext);
}
function useSessionSelection<T>(
  select: (state: ReturnType<ReviewSessionStore['getSnapshot']>) => T
): T {
  const store = useContext(SessionStoreContext);
  if (!store) throw new Error('Session selection must be used within ReviewProvider');
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.getSnapshot()),
    () => select(store.getSnapshot())
  );
}
function useStoreSelection<T>(select: (store: ReviewSessionStore) => T): T {
  const store = useContext(SessionStoreContext);
  if (!store) throw new Error('Session selection must be used within ReviewProvider');
  return useSyncExternalStore(
    store.subscribe,
    () => select(store),
    () => select(store)
  );
}
/** Indexed reads preserve canonical references and avoid one array scan per subscriber. */
export function useFileReview(filePath: string) {
  return useStoreSelection(store => store.getFile(filePath));
}
export function useReviewedFile(filePath: string) {
  return useStoreSelection(store => store.getDiffFile(filePath));
}
/** Counts and viewed flags only. Comment/reply body edits retain this projection's identity. */
export function useNavigationReview() {
  return useStoreSelection(store => store.getNavigation());
}
/** Progress counts each canonical entry, including entries with a repeated display path. */
export function useProgressReview() {
  return useStoreSelection(store => store.getProgress());
}
/** Per-file feedback state. Re-renders on feedback and viewed changes, never on diff loads. */
export function useReviewFiles() {
  return useSessionSelection(state => state.files);
}
/** Review-level comments in document order. Re-renders only when that list changes. */
export function useReviewLevelComments() {
  return useSessionSelection(state => state.reviewLevelComments);
}
/** Thread count only, so replies and edits on review-level threads do not re-render. */
export function useReviewLevelCommentCount() {
  return useSessionSelection(state => state.reviewLevelComments.length);
}
/** Recorded-versus-live head of a resumed remote review, or null. */
export function useRemoteDrift() {
  return useSessionSelection(state => state.resumedReview?.remoteDrift ?? null);
}
export function useReviewSource() {
  return useSessionSelection(state => state.diffSource);
}
/** Remote PR/MR provenance of the session, or null for a local review. */
export function useReviewRemote() {
  return useSessionSelection(state => state.remote);
}
export function useReviewSessionId() {
  return useSessionSelection(state => state.sessionId);
}
export function useReviewSnapshotId() {
  return useSessionSelection(state => state.snapshotId);
}

/** Every diff entry, including the untracked files Show New Files hides. */
export function useAllDiffFiles() {
  return useSessionSelection(state => state.allDiffFiles);
}

/** The diff stream does not subscribe to comment mutations. */
export function useDiffReview() {
  const all = useSessionSelection(state => state.allDiffFiles);
  const { config } = useConfiguration();
  const diffFiles = useMemo(
    () => (config.showUntracked ? all : all.filter(file => !file.isUntracked)),
    [all, config.showUntracked]
  );
  return {
    diffFiles,
    diffSource: useReviewSource(),
    diagnostics: useSessionSelection(state => state.diagnostics),
    isLargePayload: useSessionSelection(state => state.isLargePayload),
    sessionId: useReviewSessionId(),
  };
}

/**
 * `useDiffReview().diffFiles` with each file as loaded, before any context expansion widened
 * or merged its hunks. Parallel to `diffFiles`, and the same array while nothing is expanded.
 */
export function useLoadedDiffFiles(): DiffFile[] {
  const { diffFiles } = useDiffReview();
  const loadedFileOf = useSessionSelection(state => state.loadedFileOf);
  return useMemo(
    () =>
      loadedFileOf.size === 0 ? diffFiles : diffFiles.map(file => loadedFileOf.get(file) ?? file),
    [diffFiles, loadedFileOf]
  );
}

export interface ReviewSaveSnapshot {
  /** One ready snapshot, captured from the synchronous owner rather than a render closure. */
  state: ReviewState;
  /** False after replacement or provider disposal. Ignore all late publication replies then. */
  current: () => boolean;
  /** Release only this save after a known refusal, or explicit inspection of an unknown outcome. */
  unlock: () => void;
}
export interface ReviewSaveTransaction {
  /** Throws while diff/resume loading failed or is pending, or another save owns the snapshot.
   * Unfinished drafts must be submitted or cancelled before capture.
   * Success and unknown outcomes retain the lock. Never retry a write automatically.
   */
  begin: () => ReviewSaveSnapshot;
}

/** Host publication freezes the synchronous state owner before capturing its snapshot.
 * A known failure unlocks this owner only; a replacement session is never unlocked by an old reply.
 */
export function useReviewSaveTransaction(): ReviewSaveTransaction {
  const store = useContext(SessionStoreContext);
  if (!store) throw new Error('Save transactions require ReviewProvider');
  const { now } = useReviewServices();
  const { t } = useLocalization();
  const clock = useRef(now);
  clock.current = now;
  const live = useRef(true);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  return useMemo(
    () => ({
      begin() {
        const state = store.getSnapshot();
        if (store.drafts.hasWork())
          throw new UnfinishedReviewDraftError(
            t('Finish or cancel unfinished drafts before saving the review.')
          );
        if (
          !live.current ||
          isPlaceholderSource(state.diffSource) ||
          state.loadError !== null ||
          state.resumeError !== null ||
          state.resumePending
        )
          throw new Error('The current review has not finished loading.');
        const timestamp = clock.current().toISOString();
        const owner = store.lockMutations();
        return {
          state: reviewStateOf(timestamp, state.diffSource, state.files, state.reviewLevelComments),
          current: () =>
            live.current &&
            store.ownsMutations(owner) &&
            store.getSnapshot().sessionId === state.sessionId &&
            store.getSnapshot().snapshotId === state.snapshotId,
          unlock: () => {
            store.unlockMutations(owner);
          },
        };
      },
    }),
    [store, t]
  );
}

export {
  useReviewCommands,
  useOptionalSnapshotKey,
  useOptionalApplySession,
} from './review-session-hooks';
