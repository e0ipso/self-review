import { useLocalization } from '../localization/LocalizationContext';
import React, { useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { useGuide } from '../context/GuideContext';
import { ViewedReview } from '../context/ViewedReview';
import { useDiffNavigationContext } from '../context/DiffNavigationContext';
import { getGuideAccent } from '../utils/guide-accents';
import GuideOverviewDialog from './DiffViewer/GuideOverviewDialog';
import { Button } from './ui/button';

/**
 * Status bar wayfinding in guided mode: the route as
 * a row of station dots in their line colors, with the stop containing the
 * file currently in view enlarged and named. Dots jump to their group's
 * first file; the map button reopens the walkthrough overview in a dialog
 * so its orientation is one click away at any depth in the review. Tracks
 * scroll position live via the diff navigation context's active file.
 */
export default function GuideRouteHud() {
  return (
    <ViewedReview match='any'>{viewedPaths => <RouteHud viewedPaths={viewedPaths} />}</ViewedReview>
  );
}

function RouteHud({ viewedPaths }: { viewedPaths: ReadonlySet<string> }) {
  const { t } = useLocalization();
  const { guide, mode } = useGuide();
  const { activeFilePath, scrollToFile } = useDiffNavigationContext();
  const [overviewOpen, setOverviewOpen] = useState(false);

  if (mode !== 'guided' || !guide || guide.groups.length === 0) return null;

  const groups = guide.groups;
  const currentIndex = groups.findIndex(group =>
    group.files.some(file => file.path === activeFilePath)
  );
  const current = currentIndex >= 0 ? groups[currentIndex] : null;
  const hasOverview = Boolean(guide.overview);

  return (
    <div className='flex min-w-0 items-center'>
      <div className='flex min-w-0 items-center gap-2' data-testid='guide-route-hud'>
        {hasOverview && (
          <>
            <Button
              type='button'
              variant='ghost'
              size='icon-sm'
              title={t('Open the walkthrough overview')}
              onClick={() => setOverviewOpen(true)}
              className='shrink-0 rounded-full text-label-secondary hover:text-label'
              data-testid='guide-hud-overview-btn'
            >
              <MapIcon aria-hidden='true' />
              <span className='sr-only'>{t('Open the walkthrough overview')}</span>
            </Button>
            <span className='h-4 w-px bg-separator' aria-hidden='true' />
          </>
        )}

        <div className='flex items-center gap-1'>
          {groups.map((group, index) => {
            const accent = getGuideAccent(index, group.implicit);
            const isCurrent = index === currentIndex;
            const complete =
              group.files.length > 0 && group.files.every(file => viewedPaths.has(file.path));
            const firstFilePath = group.files[0]?.path;
            return (
              <Button
                key={`hud-stop-${index}-${group.name}`}
                type='button'
                variant='ghost'
                size='icon-sm'
                title={group.implicit ? t('Everything else') : group.name}
                aria-label={t('Go to stop {index}: {name}', {
                  index: index + 1,
                  name: group.implicit ? t('Everything else') : group.name,
                })}
                onClick={firstFilePath ? () => scrollToFile(firstFilePath) : undefined}
                className='shrink-0 rounded-full'
              >
                <span
                  className={
                    isCurrent
                      ? `h-3 w-3 rounded-full ${accent.dot}`
                      : complete
                        ? `h-2 w-2 rounded-full ${accent.dotSoft}`
                        : `h-2 w-2 rounded-full ${accent.dotFaint}`
                  }
                  aria-hidden='true'
                />
              </Button>
            );
          })}
        </div>
        <span className='max-w-48 truncate text-caption tabular-nums text-label-secondary'>
          {current
            ? t('{index}/{total} · {name}', {
                index: currentIndex + 1,
                total: groups.length,
                name: current.implicit ? t('Everything else') : current.name,
              })
            : t('stops', { count: groups.length })}
        </span>
      </div>

      {hasOverview && <GuideOverviewDialog open={overviewOpen} onOpenChange={setOverviewOpen} />}
    </div>
  );
}
