import { useState } from 'react';
import type { ReviewComment } from '@self-review/types';
import { useCommentDisclosure } from '../../context/ReviewDisplayContext';
import { useReviewCommands } from '../../context/ReviewContext';
import { useOptionalDeletionUndo } from '../../context/DeletionUndoContext';

/** Local editor modes and shared thread disclosure; feedback stays in the review's store. */
export function useCommentThread(comment: ReviewComment) {
  const commentId = comment.id;
  const { deleteComment } = useReviewCommands();
  const undo = useOptionalDeletionUndo();
  const { isCollapsed: readCollapsed, setCollapsed } = useCommentDisclosure();
  const [isEditing, setEditing] = useState(false);
  const [isReplying, setReplying] = useState(false);
  const isCollapsed = readCollapsed(commentId);
  return {
    isEditing,
    startEditing: () => setEditing(true),
    finishEditing: () => setEditing(false),
    isReplying,
    startReplying: () => setReplying(true),
    finishReplying: () => setReplying(false),
    isCollapsed,
    toggleCollapse: () => setCollapsed(commentId, !isCollapsed),
    deleteThread: () => (undo ? undo.deleteComment(comment) : deleteComment(commentId)),
  };
}
