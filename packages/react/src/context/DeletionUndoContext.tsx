import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Reply, ReviewComment } from '@self-review/types';
import { DeletionUndoNotice } from '../components/DeletionUndoNotice';
import type { ReviewSessionStore } from './review-session';
import type { ReviewCommands } from './review-commands';

/** How long the undo offer stays after a delete. */
export const UNDO_WINDOW_MS = 10_000;

type Deletion =
  | { kind: 'comment'; comment: ReviewComment; index: number }
  | { kind: 'reply'; commentId: string; reply: Reply; index: number };

interface DeletionUndo {
  /** Deletes a thread and offers to restore it at its position. */
  deleteComment: (comment: ReviewComment) => void;
  /** Deletes a reply and offers to restore it at its position. */
  deleteReply: (commentId: string, reply: Reply) => void;
}

const DeletionUndoContext = createContext<DeletionUndo | null>(null);

/** Null outside a review provider; callers then delete without an undo offer. */
export function useOptionalDeletionUndo(): DeletionUndo | null {
  return useContext(DeletionUndoContext);
}

/**
 * Feedback deletes take effect at once and stay undoable for a short time, instead of asking
 * for confirmation first. An offer belongs to its session and never restores into a replacement.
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
    const threadOf = (commentId: string) =>
      store
        .getSnapshot()
        .files.flatMap(file => file.comments)
        .find(comment => comment.id === commentId);
    return {
      deleteComment: comment => {
        const siblings =
          store.getSnapshot().files.find(file => file.path === comment.filePath)?.comments ?? [];
        const index = siblings.findIndex(existing => existing.id === comment.id);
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

  const undo = useCallback(() => {
    if (!last) return;
    if (last.kind === 'comment') commands.restoreComment(last.comment, last.index);
    else commands.restoreReply(last.commentId, last.reply, last.index);
    setLast(null);
  }, [commands, last, setLast]);

  return (
    <DeletionUndoContext.Provider value={value}>
      {children}
      <DeletionUndoNotice
        deleted={last?.kind ?? null}
        onUndo={undo}
        onDismiss={() => setLast(null)}
      />
    </DeletionUndoContext.Provider>
  );
}
