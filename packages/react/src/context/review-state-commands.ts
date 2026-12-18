import type { Attachment, Reply, ReviewComment, LineRange, Suggestion } from '@self-review/types';
import type { UseReviewStateReturn } from '../hooks/useReviewState';
import { isReviewLevelPath } from '../utils/review-level-comments';

/** Returns `comments` itself when no thread has the id, so the owner keeps its identity. */
function changeComments(
  comments: ReviewComment[],
  commentId: string,
  change: (comment: ReviewComment) => ReviewComment | null
): ReviewComment[] {
  if (!comments.some(comment => comment.id === commentId)) return comments;
  return comments.flatMap(comment => {
    if (comment.id !== commentId) return [comment];
    const next = change(comment);
    return next ? [next] : [];
  });
}

/** Puts a thread back at `index`, unless it still exists. */
function insertComment(
  comments: ReviewComment[],
  comment: ReviewComment,
  index: number
): ReviewComment[] {
  if (comments.some(existing => existing.id === comment.id)) return comments;
  const next = [...comments];
  next.splice(Math.min(Math.max(index, 0), next.length), 0, comment);
  return next;
}

/**
 * Comment and viewed mutations share one updater per list, independently of React
 * subscriptions. A `filePath` of `''` puts a comment in the review-level list; every
 * id-based command looks in both lists.
 */
export function createReviewStateCommands(
  setFiles: UseReviewStateReturn['setFiles'],
  setReviewLevelComments: UseReviewStateReturn['setReviewLevelComments'],
  createId: () => string
) {
  const changeThread = (
    commentId: string,
    change: (comment: ReviewComment) => ReviewComment | null
  ) => {
    setFiles(previous => {
      let changed = false;
      const next = previous.map(file => {
        const comments = changeComments(file.comments, commentId, change);
        if (comments === file.comments) return file;
        changed = true;
        return { ...file, comments };
      });
      return changed ? next : previous;
    });
    setReviewLevelComments(previous => changeComments(previous, commentId, change));
  };
  const addComment = (
    filePath: string,
    lineRange: LineRange | null,
    body: string,
    category: string,
    suggestion: Suggestion | null,
    attachments?: Attachment[]
  ) => {
    const newComment: ReviewComment = {
      id: createId(),
      filePath,
      lineRange,
      body,
      category,
      suggestion,
      ...(attachments?.length ? { attachments } : {}),
    };

    if (isReviewLevelPath(filePath)) {
      // A review-level comment has no line and no suggestion; the v3 schema rejects both.
      const comment: ReviewComment = { ...newComment, lineRange: null, suggestion: null };
      setReviewLevelComments(previous => [...previous, comment]);
      return;
    }
    setFiles(prevFiles =>
      prevFiles.map(file =>
        file.path === filePath ? { ...file, comments: [...file.comments, newComment] } : file
      )
    );
  };

  // Edits cannot rename a thread or move it out of its owning file. Wholesale setters
  // remain available to hosts replacing state; other fields and extensions still merge.
  const updateComment = (id: string, updates: Partial<ReviewComment>) =>
    changeThread(id, comment => ({
      ...comment,
      ...updates,
      id: comment.id,
      filePath: comment.filePath,
      ...(isReviewLevelPath(comment.filePath) ? { lineRange: null, suggestion: null } : {}),
    }));
  const deleteComment = (id: string) => changeThread(id, () => null);
  /** Puts a deleted thread back at its old position. A thread that still exists is left alone. */
  const restoreComment = (comment: ReviewComment, index: number) => {
    if (isReviewLevelPath(comment.filePath)) {
      setReviewLevelComments(previous => insertComment(previous, comment, index));
      return;
    }
    setFiles(previous =>
      previous.map(file => {
        if (file.path !== comment.filePath) return file;
        const comments = insertComment(file.comments, comment, index);
        return comments === file.comments ? file : { ...file, comments };
      })
    );
  };

  /**
   * Appends a reply to a comment's thread, creating the array when absent.
   * Order is conversation order: replies are always appended, never prepended.
   */
  const addReply = (
    commentId: string,
    body: string,
    author?: string,
    attachments?: Attachment[]
  ) => {
    const newReply: Reply = {
      id: createId(),
      body,
      ...(author ? { author } : {}),
      ...(attachments?.length ? { attachments } : {}),
    };

    changeThread(commentId, comment => ({
      ...comment,
      replies: [...(comment.replies ?? []), newReply],
    }));
  };
  const updateReply = (commentId: string, replyId: string, updates: Partial<Reply>) => {
    changeThread(commentId, comment => ({
      ...comment,
      replies: comment.replies?.map(reply =>
        reply.id === replyId ? { ...reply, ...updates, id: reply.id } : reply
      ),
    }));
  };
  const deleteReply = (commentId: string, replyId: string) => {
    changeThread(commentId, comment => ({
      ...comment,
      replies: comment.replies?.filter(reply => reply.id !== replyId),
    }));
  };

  /** Puts a deleted reply back in its thread's order, if the thread still exists. */
  const restoreReply = (commentId: string, reply: Reply, index: number) =>
    changeThread(commentId, comment => {
      const replies = [...(comment.replies ?? [])];
      if (replies.some(existing => existing.id === reply.id)) return comment;
      replies.splice(Math.min(Math.max(index, 0), replies.length), 0, reply);
      return { ...comment, replies };
    });

  const toggleViewed = (filePath: string) => {
    setFiles(prevFiles =>
      prevFiles.map(file => (file.path === filePath ? { ...file, viewed: !file.viewed } : file))
    );
  };

  return {
    addComment,
    updateComment,
    deleteComment,
    restoreComment,
    addReply,
    updateReply,
    deleteReply,
    restoreReply,
    toggleViewed,
  };
}
