import { useLocalization } from '../localization/LocalizationContext';
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Map as MapIcon } from 'lucide-react';
import { useActiveFilePath, useDiffNavigationCommands } from '../context/DiffNavigationContext';
import { useGuideStops } from '../hooks/useGuideStops';
import { findStopForPath } from '../utils/guide-stops';
import GuideOverviewDialog from './DiffViewer/GuideOverviewDialog';
import { Button } from './ui/button';

/**
 * The status bar's Guide control in Guided mode: the stop that holds the
 * file in view, buttons for the previous and next stop, and a button that
 * opens the walkthrough overview. It has its own slot, so it stays visible
 * at every window width; the stop name drops first, then the position.
 */
export default function GuideRouteHud() {
  const { t } = useLocalization();
  const stops = useGuideStops();
  const activeFilePath = useActiveFilePath();
  const { scrollToChapter } = useDiffNavigationCommands();
  const [overviewOpen, setOverviewOpen] = useState(false);

  if (stops.length === 0) return null;

  const current = findStopForPath(stops, activeFilePath);
  const previous = current ? stops[current.position - 1] : undefined;
  const next = current ? stops[current.position + 1] : stops[0];
  const stopName = (stop: (typeof stops)[number]) =>
    stop.header.implicit ? t('Everything else') : stop.header.name;

  return (
    <div className='flex min-w-0 shrink-0 items-center' data-testid='guide-route-hud'>
      <Button
        type='button'
        variant='ghost'
        size='icon-sm'
        disabled={!previous}
        aria-label={
          previous ? t('Previous stop: {name}', { name: stopName(previous) }) : t('Previous stop')
        }
        title={previous ? stopName(previous) : undefined}
        onClick={previous ? () => scrollToChapter(previous.id) : undefined}
        className='text-label-secondary hover:text-label'
        data-testid='guide-hud-previous'
      >
        <ChevronLeft aria-hidden='true' className='rtl:-scale-x-100' />
      </Button>
      <Button
        type='button'
        variant='ghost'
        size='sm'
        title={t('Open the walkthrough overview')}
        onClick={() => setOverviewOpen(true)}
        className='h-6 min-w-0 gap-1.5 px-1.5 text-caption font-normal text-label-secondary hover:text-label'
        data-testid='guide-hud-overview-btn'
      >
        <MapIcon aria-hidden='true' />
        <span className='font-semibold text-label'>{t('Guide')}</span>
        {current && (
          <>
            <span className='hidden tabular-nums @[30rem]/review-status:inline'>
              {t('{index}/{total}', { index: current.position + 1, total: stops.length })}
            </span>
            <span className='hidden max-w-48 truncate @[46rem]/review-status:inline'>
              {stopName(current)}
            </span>
          </>
        )}
      </Button>
      <Button
        type='button'
        variant='ghost'
        size='icon-sm'
        disabled={!next}
        aria-label={next ? t('Next stop: {name}', { name: stopName(next) }) : t('Next stop')}
        title={next ? stopName(next) : undefined}
        onClick={next ? () => scrollToChapter(next.id) : undefined}
        className='text-label-secondary hover:text-label'
        data-testid='guide-hud-next'
      >
        <ChevronRight aria-hidden='true' className='rtl:-scale-x-100' />
      </Button>

      <GuideOverviewDialog open={overviewOpen} onOpenChange={setOverviewOpen} />
    </div>
  );
}
