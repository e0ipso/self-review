import type { DiffFile, FileReviewState, ReviewComment } from '@self-review/types';
import { diffFilePath } from './diff-path';

export interface InlineCommentGroup {
  path: string;
  comments: ReviewComment[];
}

/**
 * Where a comment shows in its file: file comments first, at the top of the body, then line
 * comments by the diff row of their first line. Lines outside the diff go last.
 */
function diffPosition(file: DiffFile, comment: ReviewComment): number {
  if (!comment.lineRange) return -1;
  const { side, start } = comment.lineRange;
  let position = 0;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if ((side === 'old' ? line.oldLineNumber : line.newLineNumber) === start) return position;
      position += 1;
    }
  }
  return Number.MAX_SAFE_INTEGER;
}

/** The threads of each file shown in the diff, in diff order; files without threads are left out. */
export function groupInlineComments(
  diffFiles: readonly DiffFile[],
  reviewFiles: readonly FileReviewState[]
): InlineCommentGroup[] {
  const commentsByPath = new Map(reviewFiles.map(file => [file.path, file.comments]));
  const groups: InlineCommentGroup[] = [];
  const seen = new Set<string>();
  for (const file of diffFiles) {
    const path = diffFilePath(file);
    const comments = commentsByPath.get(path);
    if (seen.has(path) || !comments?.length) continue;
    seen.add(path);
    const positions = new Map(comments.map(comment => [comment, diffPosition(file, comment)]));
    groups.push({
      path,
      comments: [...comments].sort((a, b) => positions.get(a)! - positions.get(b)!),
    });
  }
  return groups;
}
