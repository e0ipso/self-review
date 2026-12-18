import React, { useMemo } from 'react';
import type { ReviewComment } from '@self-review/types';
import { useLocalization } from '../localization/LocalizationContext';
import { useAllDiffFiles, useReviewFiles } from '../context/ReviewContext';
import { groupInlineComments } from '../utils/inline-comments';
import { CommentThreads } from './Comments/CommentThreads';
import TruncatedPath from './TruncatedPath';

/**
 * The Inline part of the comments sheet: every file and line thread, also on files Show New
 * Files hides, by file in diff order. Each location is a link to the comment in the diff.
 */
export function InlineCommentsPart({ onJump }: { onJump: (comment: ReviewComment) => void }) {
  const { t } = useLocalization();
  const diffFiles = useAllDiffFiles();
  const reviewFiles = useReviewFiles();
  const groups = useMemo(
    () => groupInlineComments(diffFiles, reviewFiles),
    [diffFiles, reviewFiles]
  );

  if (groups.length === 0) {
    return (
      <p
        className='mt-2 text-callout text-glass-label-secondary'
        data-testid='review-comments-sheet-inline-empty'
      >
        {t('No inline comments yet.')}
      </p>
    );
  }
  return (
    <div className='mt-2 flex flex-col gap-4'>
      {groups.map(({ path, comments }) => (
        <div key={path}>
          <h4 className='mb-2 flex min-w-0' title={path}>
            <TruncatedPath
              path={path}
              className='text-glass-label'
              directoryClassName='text-glass-label-secondary'
            />
          </h4>
          <CommentThreads comments={comments} onJump={onJump} />
        </div>
      ))}
    </div>
  );
}
