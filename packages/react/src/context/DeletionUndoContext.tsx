import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Reply, ReviewComment } from '@self-review/types';
import type { ReviewSessionStore } from './review-session';
import type { ReviewCommands } from './review-commands';
import { findReviewComment, isReviewLevelPath } from '../utils/review-level-comments';

/** How long the undo offer stays after a delete. */
export const UNDO_WINDOW_MS = 10_000;

type Deletion =
  | { kind: 'comment'; comment: ReviewComment; index: number }
  | { kind: 'reply'; commentId: string; reply: Reply; index: number };

/** What the last delete removed, while it can still be restored. */
export type DeletedFeedback = Deletion['kind'];

interface DeletionUndo {
  /** Deletes a thread and offers to restore it at its position. */
  deleteComment: (comment: ReviewComment) => void;
  /** Deletes a reply and offers to restore it at its position. */
  deleteReply: (commentId: string, reply: Reply) => void;
}

/** The current undo offer. Hosts present it: a notice, a shortcut, a native Undo menu item. */
export interface DeletionUndoOffer {
  /** Null when nothing can be restored. */
  deleted: DeletedFeedback | null;
  /** Restores the last deleted thread or reply. Does nothing without an offer. */
  undo: () => void;
  /** Drops the offer and keeps the delete. */
  dismiss: () => void;
}

const DeletionUndoContext = createContext<DeletionUndo | null>(null);
const DeletionUndoOfferContext = createContext<DeletionUndoOffer | null>(null);

/** Null outside a review provider; callers then delete without an undo offer. */
export function useOptionalDeletionUndo(): DeletionUndo | null {
  return useContext(DeletionUndoContext);
}

/** Null outside a review provider. Separate from the delete actions, so threads do not re-render. */
export function useDeletionUndoOffer(): DeletionUndoOffer | null {
  return useContext(DeletionUndoOfferContext);
}

/**
 * Feedback deletes take effect at once and stay undoable for a short time, instead of asking
 * for confirmation first. An offer belongs to its session and never restores into a replacement.
 * This provider holds data only; the review shell presents the offer.
 */
export function DeletionUndoProvider({
  sessionId,
  commands,
  store,
  children,
}: {
  sessionId: number;
  commands: Pick<
    ReviewCommands,
    'deleteComment' | 'deleteReply' | 'restoreComment' | 'restoreReply'
  >;
  store: ReviewSessionStore;
  children: React.ReactNode;
}) {
  const [offer, setOffer] = useState<{ sessionId: number; deletion: Deletion } | null>(null);
  const last = offer?.sessionId === sessionId ? offer.deletion : null;
  const setLast = useCallback(
    (deletion: Deletion | null) => setOffer(deletion && { sessionId, deletion }),
    [sessionId]
  );

  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), UNDO_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [last, setLast]);

  const value = useMemo<DeletionUndo>(() => {
    const threadOf = (commentId: string) => findReviewComment(store.getSnapshot(), commentId);
    const siblingsOf = (comment: ReviewComment) => {
      const snapshot = store.getSnapshot();
      if (isReviewLevelPath(comment.filePath)) return snapshot.reviewLevelComments;
      return snapshot.files.find(file => file.path === comment.filePath)?.comments ?? [];
    };
    return {
      deleteComment: comment => {
        const index = siblingsOf(comment).findIndex(existing => existing.id === comment.id);
        commands.deleteComment(comment.id);
        setLast({ kind: 'comment', comment, index: Math.max(index, 0) });
      },
      deleteReply: (commentId, reply) => {
        const index = threadOf(commentId)?.replies?.findIndex(existing => existing.id === reply.id);
        commands.deleteReply(commentId, reply.id);
        setLast({ kind: 'reply', commentId, reply, index: Math.max(index ?? 0, 0) });
      },
    };
  }, [commands, store, setLast]);

  const presented = useMemo<DeletionUndoOffer>(
    () => ({
      deleted: last?.kind ?? null,
      undo: () => {
        if (!last) return;
        if (last.kind === 'comment') commands.restoreComment(last.comment, last.index);
        else commands.restoreReply(last.commentId, last.reply, last.index);
        setLast(null);
      },
      dismiss: () => setLast(null),
    }),
    [commands, last, setLast]
  );

  return (
    <DeletionUndoContext.Provider value={value}>
      <DeletionUndoOfferContext.Provider value={presented}>
        {children}
      </DeletionUndoOfferContext.Provider>
    </DeletionUndoContext.Provider>
  );
}
