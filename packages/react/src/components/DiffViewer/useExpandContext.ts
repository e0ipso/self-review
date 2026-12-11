import { useState, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import type { DiffFile, DiffHunk } from '@self-review/types';
import {
  useReviewCommands,
  useReviewSessionId,
  useReviewSnapshotId,
} from '../../context/ReviewContext';
import {
  trimHunkContext,
  getHunkChangeRange,
  countLeadingContext,
  countTrailingContext,
  type HunkChangeRange,
  type HunkContextBudget,
} from './diff-utils';
import { useAdapter } from '../../context/ReviewAdapterContext';
import { expandContext } from '../../read-service';
import { planExpansion, type ExpansionDirection, type ExpansionPosition } from './expansion-plan';
import { useExpansionScrollAnchor } from './useExpansionScrollAnchor';

interface UseExpandContextParams {
  file: DiffFile;
  filePath: string;
  isExpandable: boolean;
  sectionRef: React.RefObject<HTMLElement | null>;
  expanded?: boolean;
}

interface UseExpandContextResult {
  expandLoading: boolean;
  expandError?: boolean;
  totalLines: number | null;
  handleExpandContext: (
    direction: ExpansionDirection,
    hunkIndex: number,
    position: ExpansionPosition
  ) => void;
}

/**
 * Expansion bookkeeping for one review snapshot. Budgets and ranges are keyed by the original
 * hunk positions, so they survive the hunk merging that expansion causes.
 */
interface ExpansionCache {
  owner: object;
  originalRanges: HunkChangeRange[];
  budgets: HunkContextBudget[];
  rawHunks: DiffHunk[] | null;
  /** Context size of the cached raw hunks. */
  fetchedContext: number;
}

function createExpansionCache(owner: object, hunks: DiffHunk[]): ExpansionCache {
  return {
    owner,
    originalRanges: hunks.map(getHunkChangeRange),
    budgets: hunks.map(h => ({ above: countLeadingContext(h), below: countTrailingContext(h) })),
    rawHunks: null,
    fetchedContext: Math.max(
      ...hunks.flatMap(h => [countLeadingContext(h), countTrailingContext(h)]),
      0
    ),
  };
}

interface ExpansionStatus {
  owner: object;
  loading: boolean;
  error: boolean;
  totalLines: number | null;
}

export function useExpandContext({
  file,
  filePath,
  isExpandable,
  sectionRef,
  expanded = true,
}: UseExpandContextParams): UseExpandContextResult {
  const { isCurrentSession, updateFileHunks } = useReviewCommands();
  const adapter = useAdapter();
  const sessionId = useReviewSessionId();
  const snapshotId = useReviewSnapshotId();
  const owner = useMemo(() => ({}), [sessionId, snapshotId, adapter, filePath]);

  // Status from an earlier owner reads as the initial status, without a render-time reset.
  const [status, setStatus] = useState<ExpansionStatus>(() => ({
    owner,
    loading: false,
    error: false,
    totalLines: null,
  }));
  const current = status.owner === owner ? status : null;
  const updateStatus = useCallback(
    (requestOwner: object, change: Partial<Omit<ExpansionStatus, 'owner'>>) =>
      setStatus(previous => ({
        ...(previous.owner === requestOwner
          ? previous
          : { loading: false, error: false, totalLines: null }),
        ...change,
        owner: requestOwner,
      })),
    []
  );

  const cacheRef = useRef<ExpansionCache | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  // Latest render values for the async request; synced after commit, never during render.
  const latest = useRef({ owner, expanded, hunks: file.hunks, mounted: false });
  useLayoutEffect(() => {
    latest.current.owner = owner;
    latest.current.expanded = expanded;
    latest.current.hunks = file.hunks;
  });
  useLayoutEffect(() => {
    latest.current.mounted = true;
    return () => {
      latest.current.mounted = false;
    };
  }, []);
  // Collapsing or replacing the snapshot cancels the request it owned.
  useLayoutEffect(
    () => () => {
      requestRef.current?.abort();
      requestRef.current = null;
    },
    [owner, expanded]
  );

  const scrollAnchor = useExpansionScrollAnchor(sectionRef, file.hunks, owner);

  const handleExpandContext = useCallback(
    async (direction: ExpansionDirection, hunkIndex: number, position: ExpansionPosition) => {
      const requestOwner = latest.current.owner;
      const currentHunks = latest.current.hunks;
      if (!isExpandable || !latest.current.expanded || requestRef.current) return;
      if (currentHunks.length === 0) return;
      if (cacheRef.current?.owner !== requestOwner) {
        cacheRef.current = createExpansionCache(requestOwner, currentHunks);
      }
      const cache = cacheRef.current;
      const plan = planExpansion(
        currentHunks,
        cache.originalRanges,
        cache.budgets,
        direction,
        hunkIndex,
        position
      );
      scrollAnchor.capture(currentHunks, direction, hunkIndex, position);

      const controller = new AbortController();
      requestRef.current = controller;
      const isCurrent = () =>
        latest.current.mounted &&
        latest.current.expanded &&
        latest.current.owner === requestOwner &&
        !controller.signal.aborted &&
        (isCurrentSession?.() ?? true);
      const release = () => {
        if (requestRef.current === controller) requestRef.current = null;
      };
      updateStatus(requestOwner, { loading: true, error: false });

      let totalLines: number | undefined;
      if (plan.maxBudget > cache.fetchedContext || !cache.rawHunks) {
        let result = null;
        try {
          result = await expandContext(
            adapter,
            { filePath, contextLines: plan.maxBudget },
            controller.signal
          );
        } catch {
          // Genuine failures retain manual retry; obsolete requests never become errors.
        }
        release();
        if (!isCurrent()) return;
        if (!result) {
          // The budgets stay as they were, so a retry asks for the same step again.
          updateStatus(requestOwner, { loading: false, error: true });
          scrollAnchor.clear();
          return;
        }
        cache.rawHunks = result.hunks;
        cache.fetchedContext = plan.maxBudget;
        if (result.totalLines > 0) totalLines = result.totalLines;
      } else {
        release();
      }

      if (!isCurrent()) return;
      cache.budgets = plan.budgets;
      updateFileHunks(
        filePath,
        trimHunkContext(cache.rawHunks, cache.originalRanges, plan.budgets)
      );
      updateStatus(requestOwner, {
        loading: false,
        ...(totalLines === undefined ? {} : { totalLines }),
      });
    },
    [isExpandable, filePath, adapter, isCurrentSession, updateFileHunks, scrollAnchor, updateStatus]
  );

  return {
    expandLoading: current?.loading ?? false,
    expandError: current?.error ?? false,
    totalLines: current?.totalLines ?? null,
    handleExpandContext,
  };
}
