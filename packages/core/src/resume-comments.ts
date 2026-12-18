// The flat comment list a resumed document contributes. Pure, so serve can bundle it by source path.
import type { ParsedReview } from './review-xml-decoder';
import type { ReviewComment } from './types';

/** Review-level comments (`filePath: ''`) first, then file comments, in document order. */
export function resumedComments(
  // Optional: an older installed parser does not return the review-level list.
  parsed: Pick<ParsedReview, 'comments'> & Partial<Pick<ParsedReview, 'reviewLevelComments'>>
): ReviewComment[] {
  const reviewLevel = parsed.reviewLevelComments ?? [];
  return reviewLevel.length === 0 ? parsed.comments : [...reviewLevel, ...parsed.comments];
}
