import type { Attachment, Reply, ReviewComment, LineRange, Suggestion } from '@self-review/types';
import type { UseReviewStateReturn } from '../hooks/useReviewState';

/** Comment and viewed mutations share one updater, independently of React subscriptions. */
export function createReviewStateCommands(
  setFiles: UseReviewStateReturn['setFiles'],
  createId: () => string
) {
  const changeThread = (
    commentId: string,
    change: (comment: ReviewComment) => ReviewComment | null
  ) => {
    setFiles(previous =>
      previous.map(file => {
        if (!file.comments.some(comment => comment.id === commentId)) return file;
        return {
          ...file,
          comments: file.comments.flatMap(comment => {
            if (comment.id !== commentId) return [comment];
            const next = change(comment);
            return next ? [next] : [];
          }),
        };
      })
    );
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
    }));
  const deleteComment = (id: string) => changeThread(id, () => null);
  /** Puts a deleted thread back at its old position. A thread that still exists is left alone. */
  const restoreComment = (comment: ReviewComment, index: number) =>
    setFiles(previous =>
      previous.map(file => {
        if (file.path !== comment.filePath) return file;
        if (file.comments.some(existing => existing.id === comment.id)) return file;
        const comments = [...file.comments];
        comments.splice(Math.min(Math.max(index, 0), comments.length), 0, comment);
        return { ...file, comments };
      })
    );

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
