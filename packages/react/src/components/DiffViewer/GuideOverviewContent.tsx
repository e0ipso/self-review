import { useLocalization } from '../../localization/LocalizationContext';
import { ReviewMarkdown } from '../ReviewMarkdown';
import React, { useMemo } from 'react';
import { ReviewedMedia } from '../ReviewedMedia/ReviewedImage';
import { Map as MapIcon } from 'lucide-react';
import type { DiffFile } from '@self-review/types';
import { ViewedReview } from '../../context/ViewedReview';
import { useGuide } from '../../context/GuideContext';
import { useDiffReview } from '../../context/ReviewContext';
import { useOptionalDiffNavigation } from '../../context/DiffNavigationContext';
import { GuideRouteMap } from '../GuideRouteMap';
import { diffTotals } from '../../utils/diff-totals';

export interface GuideOverviewContentProps {
  /**
   * Called after a station jump is performed — the dialog passes this to
   * close itself so the jump target is visible.
   */
  onNavigate?: () => void;
}

/**
 * The walkthrough overview's content: a title row with route totals, the
 * route map (live against viewed state, stations jump to their group's
 * first file), and the guide-authored orientation prose. Rendered in two
 * places — the trailhead at the top of the review and the recall dialog
 * opened from the wayfinding HUD — so both always show the same thing.
 */
export default function GuideOverviewContent(props: GuideOverviewContentProps) {
  const { diffFiles } = useDiffReview();
  return (
    <ViewedReview match='any'>
      {viewedPaths => (
        <OverviewContent {...props} diffFiles={diffFiles} viewedPaths={viewedPaths} />
      )}
    </ViewedReview>
  );
}

function OverviewContent({
  onNavigate,
  diffFiles,
  viewedPaths,
}: GuideOverviewContentProps & {
  diffFiles: DiffFile[];
  viewedPaths: ReadonlySet<string>;
}) {
  const { t, number } = useLocalization();
  const { guide } = useGuide();
  const navigation = useOptionalDiffNavigation();

  const { additions, deletions, complete } = useMemo(() => diffTotals(diffFiles), [diffFiles]);

  if (!guide?.overview) return null;

  const groups = guide.groups;
  const totalFiles = groups.reduce((sum, group) => sum + group.files.length, 0);

  const isGroupComplete = (group: (typeof groups)[number]) =>
    group.files.length > 0 && group.files.every(file => viewedPaths.has(file.path));

  return (
    <div>
      <div className='flex select-none flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
        <h2 className='flex items-center gap-2 text-title text-label'>
          <MapIcon className='size-4 text-label-secondary' aria-hidden='true' />
          {t('Review walkthrough')}
        </h2>
        <span className='text-caption tabular-nums text-label-secondary'>
          {t('walkthrough totals', { stops: groups.length, files: totalFiles })}
          {!complete && <span> · {t('Line totals unavailable')}</span>}
          {additions > 0 && <span className='text-status-added'> +{number(additions)}</span>}
          {deletions > 0 && <span className='text-status-deleted'> −{number(deletions)}</span>}
        </span>
      </div>

      <div className='mt-3 rounded-xl border border-separator bg-content px-2 py-1'>
        <GuideRouteMap
          groups={groups}
          isGroupComplete={isGroupComplete}
          onJump={
            navigation
              ? path => {
                  navigation.scrollToFile(path);
                  onNavigate?.();
                }
              : undefined
          }
        />
      </div>

      <div className='guide-overview-prose prose prose-sm dark:prose-invert mt-4 max-w-none text-body'>
        <ReviewedMedia>
          <ReviewMarkdown diagrams>{guide.overview}</ReviewMarkdown>
        </ReviewedMedia>
      </div>
    </div>
  );
}
