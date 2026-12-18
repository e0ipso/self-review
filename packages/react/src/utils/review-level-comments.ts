import type { DiffSource, FileReviewState, ReviewComment, ReviewState } from '@self-review/types';

/**
 * `filePath` of a review-level comment in flat comment lists. Mirrors `REVIEW_LEVEL_FILE_PATH` in
 * core, which this browser package cannot import.
 */
export const REVIEW_LEVEL_FILE_PATH = '';

export function isReviewLevelPath(filePath: string): boolean {
  return filePath === REVIEW_LEVEL_FILE_PATH;
}

export interface ReviewFeedback {
  files: readonly FileReviewState[];
  reviewLevelComments: readonly ReviewComment[];
}

/** Every thread in document order: review-level comments first, then each file's comments. */
export function allReviewComments(review: ReviewFeedback): ReviewComment[] {
  return [...review.reviewLevelComments, ...review.files.flatMap(file => file.comments)];
}

export function findReviewComment(review: ReviewFeedback, id: string): ReviewComment | undefined {
  return (
    review.reviewLevelComments.find(comment => comment.id === id) ??
    review.files.flatMap(file => file.comments).find(comment => comment.id === id)
  );
}

/** Omits an empty review-level list, so a review without one keeps its shape on the wire. */
export function reviewStateOf(
  timestamp: string,
  source: DiffSource,
  files: FileReviewState[],
  reviewLevelComments: ReviewComment[]
): ReviewState {
  return {
    timestamp,
    source,
    files,
    ...(reviewLevelComments.length > 0 ? { reviewLevelComments } : {}),
  };
}
