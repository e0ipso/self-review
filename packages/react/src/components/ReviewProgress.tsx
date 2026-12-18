import { useLocalization } from '../localization/LocalizationContext';
import React, { useMemo } from 'react';
import { useDiffReview, useProgressReview } from '../context/ReviewContext';
import { useCommentTotals } from '../hooks/useCommentTotals';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { Eye, MessageSquare } from 'lucide-react';
import { diffFilePath } from '../utils/diff-path';

export default function ReviewProgress() {
  const { t, number } = useLocalization();
  const { diffFiles } = useDiffReview();
  const summaries = useProgressReview();

  const comments = useCommentTotals();

  const viewedCount = useMemo(() => {
    const paths = new Set(diffFiles.map(diffFilePath));
    return summaries.filter(summary => summary.viewed && paths.has(summary.path)).length;
  }, [summaries, diffFiles]);
  const totalFiles = diffFiles.length;

  // Review-level comments need no files, so their total shows without file progress.
  if (totalFiles === 0 && comments.total === 0) return null;

  const percentage = totalFiles > 0 ? Math.round((viewedCount / totalFiles) * 100) : 0;

  return (
    <div className='flex items-center gap-3'>
      {totalFiles > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className='flex items-center gap-1.5 text-caption text-label-secondary'
              data-testid='review-progress'
            >
              <Eye aria-hidden='true' className='size-3' />
              <span className='tabular-nums'>
                {number(viewedCount)}/{number(totalFiles)}
              </span>
              <div
                role='progressbar'
                aria-label={t('Review progress')}
                aria-valuemin={0}
                aria-valuemax={totalFiles}
                aria-valuenow={viewedCount}
                className='h-1 w-16 overflow-hidden rounded-full bg-control-active'
              >
                <div
                  className='h-full rounded-full bg-tint transition-[width] duration-200 ease-out motion-reduce:transition-none'
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {t('files viewed', { viewed: viewedCount, total: totalFiles, percent: percentage })}
          </TooltipContent>
        </Tooltip>
      )}
      {comments.total > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className='flex items-center gap-1 text-caption text-label-secondary'
              data-testid='review-stats'
            >
              <MessageSquare aria-hidden='true' className='size-3' />
              <span className='tabular-nums'>{number(comments.total)}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {comments.reviewLevel > 0 && (
              <span className='block'>
                {t('comments on the review', { count: comments.reviewLevel })}
              </span>
            )}
            {comments.inline > 0 && (
              <span className='block'>
                {t('comments across files', { count: comments.inline, files: comments.files })}
              </span>
            )}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
