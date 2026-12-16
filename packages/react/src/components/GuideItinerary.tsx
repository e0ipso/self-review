import React, { useId } from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import { countViewed, type GuideStop } from '../utils/guide-stops';
import { cn } from '../lib/utils';
import { useChapterText } from '../hooks/useChapterText';
import { GuideStation } from './GuideStation';
import { GuideStopProgress } from './GuideStopProgress';

export interface GuideItineraryProps {
  stops: GuideStop[];
  viewed: ReadonlySet<string>;
  /** The chapter on stage; marked as the current step. */
  currentStopId?: string | null;
  onSelect?: (stop: GuideStop) => void;
}

/**
 * The walkthrough as an ordered list: one full-width button per stop with
 * its name, the author's reason for the stop, and its progress. Text wraps
 * and follows the reader's font size and direction. It lives in the Journey
 * sheet, so its text uses the glass colors.
 */
export function GuideItinerary({ stops, viewed, currentStopId, onSelect }: GuideItineraryProps) {
  const { t } = useLocalization();
  if (stops.length === 0) return null;
  return (
    <ol className='space-y-0.5' aria-label={t('Walkthrough stops')} data-testid='guide-itinerary'>
      {stops.map(stop => (
        <ItineraryStop
          key={stop.id}
          stop={stop}
          viewedCount={countViewed(stop, viewed)}
          current={stop.id === currentStopId}
          onSelect={onSelect}
        />
      ))}
    </ol>
  );
}

function ItineraryStop({
  stop,
  viewedCount,
  current,
  onSelect,
}: {
  stop: GuideStop;
  viewedCount: number;
  current: boolean;
  onSelect?: (stop: GuideStop) => void;
}) {
  const { t } = useLocalization();
  const id = useId();
  const { header, entries } = stop;
  const total = entries.length;
  const { name, rationale } = useChapterText(header);
  const content = (
    <>
      <GuideStation
        position={stop.position}
        accentIndex={stop.accentIndex}
        implicit={header.implicit}
        complete={total > 0 && viewedCount === total}
        surfaceClassName='bg-content'
        className='mt-0.5'
      />
      <span className='min-w-0 flex-1'>
        <span id={`${id}-name`} className='block break-words text-headline text-glass-label'>
          {name}
        </span>
        {rationale && (
          <span
            id={`${id}-rationale`}
            className='mt-0.5 block text-callout text-glass-label-secondary'
          >
            {rationale}
          </span>
        )}
        <span
          id={`${id}-meta`}
          className='mt-1 flex flex-wrap gap-x-2 text-caption text-glass-label-secondary'
        >
          <span>{t('files', { count: total })}</span>
          <GuideStopProgress viewed={viewedCount} total={total} />
        </span>
      </span>
    </>
  );
  const className = cn(
    'relative flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-start',
    // The current stop gets an edge in the tint color, not a fill, so its text keeps its contrast.
    current &&
      'before:absolute before:inset-y-2 before:start-0 before:w-0.5 before:rounded-full before:bg-tint'
  );
  return (
    <li data-testid={`guide-stop-${header.implicit ? 'Everything else' : header.name}`}>
      {onSelect ? (
        <button
          type='button'
          className={cn(className, 'focus-ring hover:bg-control-hover')}
          aria-current={current ? 'step' : undefined}
          aria-labelledby={`${id}-name`}
          aria-describedby={rationale ? `${id}-rationale ${id}-meta` : `${id}-meta`}
          onClick={() => onSelect(stop)}
        >
          {content}
        </button>
      ) : (
        <div className={className} aria-current={current ? 'step' : undefined}>
          {content}
        </div>
      )}
    </li>
  );
}
