// The flat comment list a resumed document contributes. Pure, so serve can bundle it by source path.
import type { ParsedReview } from './review-xml-decoder';
import type { ReviewComment } from './types';

/**
 * Review-level comments first, then file comments, both in document order. Review-level entries
 * keep `filePath: ''` (`REVIEW_LEVEL_FILE_PATH`), which is how the front end routes them. Hosts
 * adopt this list as `resumeComments` and record attachment origins from it, so neither drops
 * review-level comments. Returns `parsed.comments` itself when there are none.
 */
export function resumedComments(
  // Optional: an older installed parser does not return the review-level list.
  parsed: Pick<ParsedReview, 'comments'> & Partial<Pick<ParsedReview, 'reviewLevelComments'>>
): ReviewComment[] {
  const reviewLevel = parsed.reviewLevelComments ?? [];
  return reviewLevel.length === 0 ? parsed.comments : [...reviewLevel, ...parsed.comments];
}
